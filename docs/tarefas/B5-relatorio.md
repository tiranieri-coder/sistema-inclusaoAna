# Relatório da Tarefa B5 — Revisão de Segurança (Banco, Storage, Realtime, Auth e Repositório)

**Responsável:** Antigravity (back-end) · **Data:** 07/12/2026  
**Escopo auditado:** 14 migrations (`20261202120001` a `20261203160001`), `supabase/config.toml`, `supabase/seed.sql`, `supabase/tests/01..07`, código da aplicação (`O2` a `O10`) e histórico completo do Git. **Nenhuma correção foi aplicada no banco** (postura estrita de auditoria).

---

## 1. Resumo executivo (5 linhas)

1. **Núcleo atual:** **Sim, a arquitetura implementada está sólida e sem nenhum achado crítico ou alto** — RLS, privilégios mínimos, autoria forçada, `audit_log` imutável, Storage privado, Realtime por Broadcast privado e código `O2`–`O10` (incluindo os cabeçalhos HTTP de segurança em `next.config.ts`) passaram em **76/76 testes pgTAP** e **315/315 verificações na API local** (zero segredos no repositório ou histórico).
2. **Bloqueadores obrigatórios antes de receber dados reais:** concluir a configuração manual do painel Supabase em produção (desativar cadastro público e acesso público ao Realtime, configurar `Site URL`/redirecionamentos HTTPS exatos, SMTP próprio, template PT-BR de link mágico e confirmação de e-mail) e manter conferidas as migrations aplicadas (a B6 já foi aplicada no projeto real em 07/12).
3. **Proteção para as próximas migrations (Fase 3 / B4 e B7):** revogar o privilégio padrão **global** de execução em funções (`ALTER DEFAULT PRIVILEGES FOR ROLE postgres REVOKE ALL ON FUNCTIONS FROM PUBLIC, anon, authenticated;` sem `IN SCHEMA`), pois hoje funções novas em `public` ainda herdam `EXECUTE` de `PUBLIC` se a migration esquecer o `REVOKE` (agora barrado automaticamente pelo teste `07`, que também proíbe `SECURITY DEFINER` em `public` e privilégios de coluna para `anon`).
4. **Endurecimentos de médio impacto recomendados antes da produção:** remover ou auditar a policy `FOR UPDATE` em `storage.objects` (que hoje permite `upsert` direto na API por usuário autorizado sem linha em `audit_log`), ativar MFA TOTP, exigir reautenticação em troca de senha (`secure_password_change = true`), limitar duração/inatividade de sessão e reduzir `otp_expiry` para 10–15 min.
5. **Higiene complementar de superfície da Data API:** expor apenas o esquema `public` na Data API (removendo `graphql_public`), fixar `auto_expose_new_tables = false` em `supabase/config.toml` e avaliar restrição do padrão de caminho na policy `INSERT` de `storage.objects`.

---

## 2. Tabela de achados classificados

> **Contagem por gravidade:** `0` críticos · `0` altos · `3` médios · `3` baixos · `1` informativo.

| # | Gravidade | O que é | Como reproduzir | O que pode acontecer | Proposta de correção (sem aplicar) |
| :-: | :---: | --- | --- | --- | --- |
| **A1** | **Médio** | **Funções novas criadas por `postgres` em `public` (ou `private`) nascem com `EXECUTE` para `PUBLIC` (`=X/postgres`), alcançando `anon` e `authenticated` quando a migration esquece `REVOKE` explícito** (além de `supabase_admin` manter `pg_default_acl` aberto em `public`). A migration `20261203100002` usou `ALTER DEFAULT PRIVILEGES ... IN SCHEMA public REVOKE ALL ON FUNCTIONS`, mas no PostgreSQL `REVOKE` por esquema não desfaz o privilégio padrão global embutido de `PUBLIC` em funções. | Rodar no Postgres local em transação desfeita:<br>`BEGIN; CREATE FUNCTION public._prova_b5_funcao() RETURNS int LANGUAGE sql AS 'select 1'; SELECT proacl, has_function_privilege('anon', 'public._prova_b5_funcao()', 'EXECUTE') AS anon_exec, has_function_privilege('authenticated', 'public._prova_b5_funcao()', 'EXECUTE') AS auth_exec FROM pg_proc WHERE proname = '_prova_b5_funcao'; ROLLBACK;`<br>Resultado: `proacl = {=X/postgres,postgres=X/postgres,service_role=X/postgres}`, `anon_exec = t`, `auth_exec = t`. | Hoje todas as 9 funções existentes estão fechadas porque tiveram `REVOKE` explícito. Se uma migration futura (ex.: B4) esquecer o `REVOKE`: `anon` fica barrado na API apenas pela ausência de `USAGE` em `public` (camada única), mas **`authenticated` possui `USAGE` em `public`**, permitindo que contas **não autorizadas** (`sem.acesso`) ou **inativas** (`inativa`) chamem a nova RPC. Se ela for `SECURITY DEFINER` sem checar `private.usuario_autorizado()`, há vazamento/alteração de dados. *(Mitigação já entregue nesta B5: o teste `07` reprova imediatamente qualquer função com `EXECUTE` para `anon`.)* | Em migration futura, executar **sem** `IN SCHEMA`:<br>`ALTER DEFAULT PRIVILEGES FOR ROLE postgres REVOKE ALL ON FUNCTIONS FROM PUBLIC, anon, authenticated;`<br>(Validado em `ROLLBACK`: `proacl` passa a `{postgres=X/postgres,service_role=X/postgres}`, com `anon = f` e `authenticated = f`.) Definir também `auto_expose_new_tables = false` em `[api]` no `supabase/config.toml`. |
| **A2** | **Médio** | **Policy `FOR UPDATE` em `storage.objects` (`avaliacoes_adaptadas_update_autorizado`) permite sobrescrita (`upsert`) de arquivo existente por usuário autorizado ativo sem gerar linha em `public.audit_log`.** O site (`acoes-avaliacoes.ts`) nunca sobrescreve objetos (gera UUID novo e não usa `upsert`), e `storage.objects` possui gatilho de auditoria apenas para `AFTER DELETE` (B6). | Consultar `pg_policies` (`tablename = 'objects' AND cmd = 'UPDATE'`) e `pg_trigger` (`tgrelid = 'storage.objects'::regclass`): a policy `avaliacoes_adaptadas_update_autorizado` está ativa, enquanto o único gatilho de auditoria em `storage.objects` dispara `AFTER DELETE`. | Uma conta autorizada ativa (ou sessão comprometida) que chame diretamente a Storage API com `x-upsert: true` sobre um `caminho_arquivo` já vinculado em `public.avaliacoes` consegue substituir o PDF/imagem armazenado mantendo a linha original de `avaliacoes` e sem registro da substituição em `audit_log`. | Remover a policy `avaliacoes_adaptadas_update_autorizado` (validando antes que `createSignedUploadUrl` sem `upsert` exige apenas `SELECT` + `INSERT`) **ou** adicionar gatilho `AFTER UPDATE` em `storage.objects` (`WHEN (new.bucket_id = 'avaliacoes-adaptadas')`) registrando o metadado anterior e novo em `public.audit_log`. |
| **A3** | **Médio** | **Endurecimento de autenticação pendente em `supabase/config.toml` para sistema com dados sensíveis de saúde/deficiência de menores (LGPD arts. 11 e 14):** MFA TOTP desligado (`enroll_enabled = false`, `verify_enabled = false`), sessões sem tempo máximo nem expiração por inatividade (`[auth.sessions]` comentado), `secure_password_change = false`, `enable_confirmations = false` e `otp_expiry = 3600` (1 h). | Inspecionar `supabase/config.toml` nas linhas 227–236, 279–283 e 309–311. | Em computador compartilhado da escola deixado aberto, a sessão pode ser renovada indefinidamente; sem MFA TOTP, o acesso ao e-mail institucional basta para autenticar; links mágicos permanecem válidos por 60 minutos na caixa de entrada. | Habilitar `[auth.mfa.totp] enroll_enabled = true` e `verify_enabled = true` (local e painel real), `secure_password_change = true`, `enable_confirmations = true` no painel real, configurar `[auth.sessions]` (`inactivity_timeout = "8h"`, `timebox = "24h"`, se suportado pelo plano) e reduzir `otp_expiry` para `600`–`900` s (10–15 min). |
| **A4** | **Baixo** | **Tabelas novas criadas em `public` nascem com `rowsecurity = false` (padrão nativo do PostgreSQL).** Embora `postgres` já não conceda privilégios automáticos de tabela a `anon` nem a `authenticated` (`relacl = {postgres=...,service_role=...}`), basta um `GRANT ... TO authenticated` sem `ALTER TABLE ... ENABLE ROW LEVEL SECURITY` para expor a tabela a autenticados não autorizados/inativos. | Rodar em transação desfeita:<br>`BEGIN; CREATE TABLE public._prova_b5_tabela (id uuid); SELECT rowsecurity, relacl FROM pg_tables JOIN pg_class ON relname = tablename WHERE schemaname = 'public' AND tablename = '_prova_b5_tabela'; ROLLBACK;`<br>Resultado: `rowsecurity = f`. | Esquecimento de `ENABLE ROW LEVEL SECURITY` em tabela futura acompanhada de `GRANT` para `authenticated` exporia linhas a `sem.acesso` e `inativa`. *(Mitigação já entregue nesta B5: o teste `07` falha imediatamente se existir tabela sem RLS, sem policy ou sem gatilho de auditoria.)* | Manter `supabase test db` (com o teste `07`) obrigatório antes de aceitar qualquer migration e, opcionalmente, criar `EVENT TRIGGER` `ddl_command_end` para `CREATE TABLE` no esquema `public` exigindo/habilitando RLS automaticamente. |
| **A5** | **Baixo** | **Esquema `graphql_public` listado em `[api] schemas` e curinga amplo `/**` em `additional_redirect_urls` no `supabase/config.toml`.** | Ler `supabase/config.toml` na linha 13 (`schemas = ["public", "graphql_public"]`) e na linha 164 (`additional_redirect_urls = ["http://localhost:3000/**", "http://127.0.0.1:3000/**"]`). | Exposição desnecessária do esquema `graphql_public` no PostgREST (o projeto não utiliza GraphQL) e risco de redirecionamento pós-login para rotas não previstas caso o padrão curinga `/**` seja replicado no domínio de produção. | Reduzir `[api] schemas = ["public"]` em `config.toml` e nas configurações de Data API do painel real; no painel real (`URL Configuration`), cadastrar exclusivamente `https://<dominio>/auth/confirmar` (sem `localhost` e sem `/**`). |
| **A6** | **Baixo** | **Policy `INSERT` em `storage.objects` (`avaliacoes_adaptadas_insert_autorizado`) não restringe o padrão de caminho no banco.** O formato `<aluno_id>/<ano>/t<1..3>/<uuid>.<ext>` é imposto pela Server Action (`prepararEnvio`/`confirmarEnvio`), mas o `WITH CHECK` da policy confere apenas `bucket_id` e `private.usuario_autorizado()`. | Ler `supabase/migrations/20261203100005_storage_privado.sql` (linhas 35–42). | Conta autorizada ativa chamando diretamente a Storage API pode gravar caminhos fora do padrão de pastas no bucket `avaliacoes-adaptadas` (embora limitados a 10 MiB, aos 4 tipos MIME aceitos e listados após 24 h por `arquivos_sem_registro`). | Opcionalmente exigir expressão regular do formato `<uuid>/<ano>/t<1..3>/<uuid>.(pdf\|jpg\|png\|webp)` no `WITH CHECK` de `avaliacoes_adaptadas_insert_autorizado`. |
| **A7** | **Informativo** | **Leitura de `supabase.auth.getSession()` em `src/lib/estudantes/limpeza.ts` (linha 40) e 65 avisos `unused_index` (`info`) em `supabase issues` local.** | Ler `src/lib/estudantes/limpeza.ts` (linhas 39–47) e executar `npx.cmd --yes supabase issues`. | Nenhum risco atual: `clienteParaDepois()` só é chamado dentro de `confirmarEnvio()` **após** `prepararGravacao()` já ter validado o usuário com `getUser()` e conferido `usuarios_autorizados`, servindo apenas para fixar o `Bearer` JWT na tarefa `after()` sem tocar em cookies (Storage e PostgREST validam a assinatura do JWT). Os avisos `unused_index` ocorrem apenas porque o banco local tem poucas linhas do `seed.sql`. | Nenhuma alteração necessária; manter comentário explicativo em `limpeza.ts` e só avaliar uso de índices após operação real em produção. |

---

## 3. Evidências reproduzíveis (Seções 1 a 6)

### 3.1 Inventário do catálogo PostgreSQL (somente leitura)

Todas as consultas abaixo foram executadas no contêiner local `supabase_db_plataforma-inclusao-ranieri` (`PostgreSQL 17.12`).

#### 1.1 Tabelas em `public` e `private`, RLS e policies

**Consulta:**
```sql
select
  t.schemaname,
  t.tablename,
  t.rowsecurity,
  c.relforcerowsecurity as force_rls,
  count(p.policyname)::int as total_policies,
  coalesce(
    string_agg(distinct p.cmd || ':' || array_to_string(p.roles, '+'), ', ' order by p.cmd || ':' || array_to_string(p.roles, '+')),
    '(nenhuma)'
  ) as comandos_e_papeis
from pg_tables t
join pg_namespace n on n.nspname = t.schemaname
join pg_class c on c.relnamespace = n.oid and c.relname = t.tablename
left join pg_policies p on p.schemaname = t.schemaname and p.tablename = t.tablename
where t.schemaname in ('public', 'private')
group by t.schemaname, t.tablename, t.rowsecurity, c.relforcerowsecurity
order by t.schemaname, t.tablename;

select schemaname, tablename, policyname, roles, cmd, qual, with_check
from pg_policies
where schemaname in ('public', 'private')
  and (
    'anon' = any(roles)
    or 'public' = any(roles)
    or lower(btrim(coalesce(qual, ''))) in ('true', '(true)')
    or lower(btrim(coalesce(with_check, ''))) in ('true', '(true)')
  );
```

**Resultado:**
- **17 tabelas** em `public` (e **0 tabelas** em `private`), **todas com `rowsecurity = t`** (`force_rls = f`):
  - 15 tabelas (`adaptacoes`, `aluno_deficiencias`, `aluno_matriculas`, `alunos`, `anos_series`, `avaliacao_competencias`, `avaliacoes`, `competencias`, `deficiencias`, `disciplinas`, `estudos_caso`, `niveis_competencia`, `paee`, `pei`, `relatorios`) possuem **4 policies** (`DELETE:authenticated`, `INSERT:authenticated`, `SELECT:authenticated`, `UPDATE:authenticated`), todas exigindo `( SELECT private.usuario_autorizado() AS usuario_autorizado)`.
  - 2 tabelas (`audit_log` e `usuarios_autorizados`) possuem **1 policy** (`SELECT:authenticated`), também exigindo `( SELECT private.usuario_autorizado() AS usuario_autorizado)`.
- **0 policies** para `anon`, `public` (`PUBLIC`), `FOR ALL` ou com `USING (true)` / `WITH CHECK (true)`.

#### 1.2 Privilégios em esquemas, tabelas e sequências (`public`, `private`, `storage`, `realtime`)

**Consulta:**
```sql
select
  nspname as esquema,
  has_schema_privilege('public', nspname, 'USAGE') as public_usage,
  has_schema_privilege('public', nspname, 'CREATE') as public_create,
  has_schema_privilege('anon', nspname, 'USAGE') as anon_usage,
  has_schema_privilege('anon', nspname, 'CREATE') as anon_create,
  has_schema_privilege('authenticated', nspname, 'USAGE') as auth_usage,
  has_schema_privilege('authenticated', nspname, 'CREATE') as auth_create,
  has_schema_privilege('service_role', nspname, 'USAGE') as srv_usage,
  has_schema_privilege('service_role', nspname, 'CREATE') as srv_create
from pg_namespace
where nspname in ('public', 'private', 'storage', 'realtime')
order by 1;

select
  table_schema,
  table_name,
  grantee,
  string_agg(privilege_type, ', ' order by privilege_type) as privilegios
from information_schema.role_table_grants
where grantee in ('PUBLIC', 'anon', 'authenticated', 'service_role')
  and (
    table_schema in ('public', 'private')
    or (table_schema = 'storage' and table_name in ('objects', 'buckets'))
    or (table_schema = 'realtime' and table_name = 'messages')
  )
group by table_schema, table_name, grantee
order by table_schema, table_name, grantee;

select sequence_schema, sequence_name
from information_schema.sequences
where sequence_schema in ('public', 'private');
```

**Resultado:**
```text
 esquema  | public_usage | public_create | anon_usage | anon_create | auth_usage | auth_create | srv_usage | srv_create
----------+--------------+---------------+------------+-------------+------------+-------------+-----------+------------
 private  | f            | f             | f          | f           | t          | f           | t         | f
 public   | f            | f             | f          | f           | t          | f           | t         | f
 realtime | f            | f             | t          | f           | t          | f           | t         | f
 storage  | f            | f             | t          | f           | t          | f           | t         | f
```
- Em `public`: **`anon` e `PUBLIC` têm zero privilégios de tabela**; `authenticated` tem `DELETE, INSERT, SELECT, UPDATE` nas 15 tabelas graváveis e **somente `SELECT`** em `audit_log` e `usuarios_autorizados` (sem `TRUNCATE`, `REFERENCES` ou `TRIGGER`); `service_role` mantém privilégios administrativos internos.
- Em `private`: zero tabelas; `anon` e `PUBLIC` sem `USAGE` nem `CREATE`; `authenticated` apenas `USAGE` (necessário para invocar `private.usuario_autorizado()` e `private.preencher_autoria()` durante RLS/gatilhos).
- Em `storage` e `realtime`: os privilégios de tabela de `anon` e `authenticated` são os nativos gerenciados pelos serviços Supabase Storage e Realtime, integralmente contidos pelo RLS ativo em `storage.objects`, `storage.buckets` (0 policies -> listagem de buckets bloqueada para clientes) e `realtime.messages` (apenas 1 policy `SELECT` para `authenticated` autorizado ativo).
- **Sequências em `public` e `private`:** `0 rows` (todas as chaves primárias usam `uuid` via `gen_random_uuid()`).

#### 1.3 Funções de `public` e `private`

**Consulta:**
```sql
select
  n.nspname as esquema,
  p.proname as funcao,
  pg_get_function_identity_arguments(p.oid) as argumentos,
  case p.provolatile when 'i' then 'IMMUTABLE' when 's' then 'STABLE' else 'VOLATILE' end as volatilidade,
  p.prosecdef as security_definer,
  coalesce(array_to_string(p.proconfig, ', '), '(sem proconfig)') as config,
  has_function_privilege('public', p.oid, 'EXECUTE') as exec_public,
  has_function_privilege('anon', p.oid, 'EXECUTE') as exec_anon,
  has_function_privilege('authenticated', p.oid, 'EXECUTE') as exec_authenticated,
  has_function_privilege('service_role', p.oid, 'EXECUTE') as exec_service_role
from pg_proc p
join pg_namespace n on n.oid = p.pronamespace
where n.nspname in ('public', 'private')
order by n.nspname, p.proname;
```

**Resultado:**
```text
 esquema |                funcao                 |    argumentos    | volatilidade | security_definer |     config     | exec_public | exec_anon | exec_authenticated | exec_service_role
---------+---------------------------------------+------------------+--------------+------------------+----------------+-------------+-----------+--------------------+-------------------
 private | notificar_mudanca_realtime            |                  | VOLATILE     | t                | search_path="" | f           | f         | f                  | t
 private | preencher_autoria                     |                  | VOLATILE     | f                | search_path="" | f           | f         | t                  | t
 private | registrar_audit_log                   |                  | VOLATILE     | t                | search_path="" | f           | f         | f                  | t
 private | registrar_exclusao_storage_avaliacoes |                  | VOLATILE     | t                | search_path="" | f           | f         | f                  | t
 private | usuario_autorizado                    |                  | STABLE       | t                | search_path="" | f           | f         | t                  | t
 private | usuario_id_remocao_storage            |                  | STABLE       | t                | search_path="" | f           | f         | f                  | t
 public  | arquivos_sem_registro                 | p_limite integer | STABLE       | f                | search_path="" | f           | f         | t                  | f
 public  | atualizar_timestamp                   |                  | VOLATILE     | f                | search_path="" | f           | f         | t                  | t
 public  | sincronizar_matricula_aluno           |                  | VOLATILE     | f                | search_path="" | f           | f         | t                  | t
(9 rows)
```
- Todas as **9 funções** (incluindo as **5 `SECURITY DEFINER`**, todas isoladas em `private`) possuem `search_path=""` fixo.
- **Nenhuma função** de `public` ou `private` pode ser executada por `anon` ou `PUBLIC` (`exec_public = f`, `exec_anon = f` nas 9 linhas). A única função RPC chamável em `public` (`arquivos_sem_registro`) é `SECURITY INVOKER` e respeita o RLS de `storage.objects` e `public.avaliacoes`.

#### 1.4 Privilégios padrão (`pg_default_acl`) e prova prática em transação desfeita

**Consulta:**
```sql
select
  r.rolname as dono,
  coalesce(n.nspname, '<GLOBAL>') as esquema,
  d.defaclobjtype as tipo_obj,
  d.defaclacl as acl
from pg_default_acl d
join pg_roles r on r.oid = d.defaclrole
left join pg_namespace n on n.oid = d.defaclnamespace
where n.nspname in ('public', 'private') or d.defaclnamespace = 0
order by coalesce(n.nspname, ''), r.rolname, d.defaclobjtype;

begin;
create table public._prova_b5_tabela (id uuid primary key default gen_random_uuid());
create function public._prova_b5_funcao() returns int language sql immutable as $$ select 1 $$;

select
  rowsecurity as nova_tabela_rls,
  has_table_privilege('public', 'public._prova_b5_tabela', 'SELECT') as tab_public_sel,
  has_table_privilege('anon', 'public._prova_b5_tabela', 'SELECT') as tab_anon_sel,
  has_table_privilege('authenticated', 'public._prova_b5_tabela', 'SELECT') as tab_auth_sel,
  has_table_privilege('service_role', 'public._prova_b5_tabela', 'SELECT') as tab_srv_sel,
  has_function_privilege('public', 'public._prova_b5_funcao()', 'EXECUTE') as fn_public_exec,
  has_function_privilege('anon', 'public._prova_b5_funcao()', 'EXECUTE') as fn_anon_exec,
  has_function_privilege('authenticated', 'public._prova_b5_funcao()', 'EXECUTE') as fn_auth_exec,
  has_function_privilege('service_role', 'public._prova_b5_funcao()', 'EXECUTE') as fn_srv_exec
from pg_tables
where schemaname = 'public' and tablename = '_prova_b5_tabela';

select relname, relacl from pg_class where oid = 'public._prova_b5_tabela'::regclass;
select proname, proacl from pg_proc where oid = 'public._prova_b5_funcao()'::regprocedure;
rollback;
```

**Resultado:**
```text
      dono      | esquema | tipo_obj |                                                    acl
----------------+---------+----------+------------------------------------------------------------------------------------------------------------
 postgres       | public  | S        | {postgres=rwU/postgres,service_role=rwU/postgres}
 postgres       | public  | f        | {postgres=X/postgres,service_role=X/postgres}
 postgres       | public  | r        | {postgres=arwdDxtm/postgres,service_role=arwdDxtm/postgres}
 supabase_admin | public  | S        | {postgres=rwU/supabase_admin,anon=rwU/supabase_admin,authenticated=rwU/supabase_admin,service_role=rwU/supabase_admin}
 supabase_admin | public  | f        | {postgres=X/supabase_admin,anon=X/supabase_admin,authenticated=X/supabase_admin,service_role=X/supabase_admin}
 supabase_admin | public  | r        | {postgres=arwdDxtm/supabase_admin,anon=arwdDxtm/supabase_admin,authenticated=arwdDxtm/supabase_admin,service_role=arwdDxtm/supabase_admin}

 nova_tabela_rls | tab_public_sel | tab_anon_sel | tab_auth_sel | tab_srv_sel | fn_public_exec | fn_anon_exec | fn_auth_exec | fn_srv_exec
-----------------+----------------+--------------+--------------+-------------+----------------+--------------+--------------+-------------
 f               | f              | f            | f            | t           | t              | t            | t            | t

     relname      |                           relacl
------------------+-------------------------------------------------------------
 _prova_b5_tabela | {postgres=arwdDxtm/postgres,service_role=arwdDxtm/postgres}

     proname      |                          proacl
------------------+-----------------------------------------------------------
 _prova_b5_funcao | {=X/postgres,postgres=X/postgres,service_role=X/postgres}
```
- **Conclusão demonstrada:**
  1. **Tabela nova criada por `postgres` em `public`:** nasce **sem** privilégio para `anon` e **sem** privilégio para `authenticated`, mas nasce com `rowsecurity = false` (**Achado A4**).
  2. **Função nova criada por `postgres` em `public`:** nasce **com `=X/postgres` (`EXECUTE` para `PUBLIC`, herdado por `anon` e `authenticated`)** porque o `REVOKE` por esquema não remove o padrão global embutido do PostgreSQL em funções (**Achado A1**).

#### 1.5 Gatilhos de auditoria e imutabilidade de `audit_log`

**Consulta:**
```sql
select
  n.nspname as esquema,
  c.relname as tabela,
  t.tgname as gatilho,
  np.nspname || '.' || p.proname as funcao_gatilho
from pg_trigger t
join pg_class c on c.oid = t.tgrelid
join pg_namespace n on n.oid = c.relnamespace
join pg_proc p on p.oid = t.tgfoid
join pg_namespace np on np.oid = p.pronamespace
where not t.tgisinternal
  and (
    (n.nspname = 'public' and p.proname like '%audit%')
    or (n.nspname = 'storage' and c.relname = 'objects')
  )
order by n.nspname, c.relname, t.tgname;
```

**Resultado:**
- Todas as **16 tabelas de `public`** (exceto `audit_log`) possuem gatilho `<tabela>_registrar_audit_log` (`AFTER INSERT OR UPDATE OR DELETE FOR EACH ROW`) apontando para `private.registrar_audit_log`.
- `storage.objects` possui os 2 gatilhos nativos (`protect_objects_delete` -> `storage.protect_delete` e `update_objects_updated_at` -> `storage.update_updated_at_column`) mais `avaliacoes_adaptadas_registrar_exclusao_audit_log` (`AFTER DELETE`) -> `private.registrar_exclusao_storage_avaliacoes` (ver **Achado A2** sobre ausência de `AFTER UPDATE` em `storage.objects`).
- `public.audit_log` não pode ser inserida, alterada nem apagada por `authenticated`: `role_table_grants` concede apenas `SELECT` e `pg_policies` contém apenas `audit_log_select_autorizado`.

#### 1.6 Storage (buckets e policies)

**Consulta:**
```sql
select id, name, public, file_size_limit, allowed_mime_types
from storage.buckets
order by id;

select schemaname, tablename, policyname, roles, cmd, qual, with_check
from pg_policies
where schemaname = 'storage'
order by tablename, policyname;
```

**Resultado:**
- Existe **apenas 1 bucket**: `avaliacoes-adaptadas`, com `public = f`, `file_size_limit = 10485760` (10 MiB) e `allowed_mime_types = {application/pdf,image/jpeg,image/png,image/webp}`.
- `storage.buckets` possui `0` policies (clientes não listam nem alteram buckets).
- `storage.objects` possui `4` policies (`SELECT`, `INSERT`, `UPDATE`, `DELETE`), todas restritas a `{authenticated}` com `((bucket_id = 'avaliacoes-adaptadas'::text) AND ( SELECT private.usuario_autorizado() AS usuario_autorizado))`.

#### 1.7 Realtime (`supabase_realtime` e `realtime.messages`)

**Consulta:**
```sql
select pubname, schemaname, tablename
from pg_publication_tables
where pubname = 'supabase_realtime';

select schemaname, tablename, policyname, roles, cmd, qual, with_check
from pg_policies
where schemaname = 'realtime';
```

**Resultado:**
- `supabase_realtime`: **`0 rows`** (`postgres_changes` totalmente desativado).
- `realtime.messages`: **`1` única policy**, `realtime_messages_select_autorizado`, apenas `FOR SELECT TO authenticated`, restrita a `extension = 'broadcast'`, à lista fechada dos 15 tópicos `tabela:<nome>` (excluindo `audit_log` e `usuarios_autorizados`) e a `( SELECT private.usuario_autorizado() AS usuario_autorizado)`. Nenhuma policy de `INSERT` para clientes e nenhum Presence.

#### 1.8 Extensões instaladas

**Consulta:**
```sql
select e.extname, n.nspname as esquema, e.extversion
from pg_extension e
join pg_namespace n on n.oid = e.extnamespace
order by e.extname;
```

**Resultado:**
`pg_stat_statements` (`extensions`, `1.11`), `pgcrypto` (`extensions`, `1.3`), `plpgsql` (`pg_catalog`, `1.0`), `supabase_vault` (`vault`, `0.3.2`), `uuid-ossp` (`extensions`, `1.1`). *(Nota: `pgtap` só é carregada em `extensions` dentro da transação `BEGIN...ROLLBACK` dos testes.)*

---

### 3.2 Autenticação (`supabase/config.toml`)

| Item avaliado | Chave e valor atual em `supabase/config.toml` | Adequado ao projeto? | Sobe sozinho para o projeto real? |
| --- | --- | --- | :---: |
| Cadastro público por e-mail | `[auth] enable_signup = false` | **Sim** (contas criadas só por administração). | **Não** (painel) |
| Entrada anônima | `[auth] enable_anonymous_sign_ins = false` | **Sim** (desligada). | **Não** (painel) |
| Link mágico para e-mail inexistente | Bloqueado no servidor por `enable_signup = false` + `shouldCreateUser: false` em `src/app/entrar/acoes.ts:48` | **Sim** (recusado mesmo se o cliente enviar `shouldCreateUser: true`). | **Não** (depende de `enable_signup` no painel) |
| Confirmação de e-mail | `[auth.email] enable_confirmations = false`, `double_confirm_changes = true` | **Parcial:** aceitável no seed local, mas em produção **`Confirm email` deve ficar ligado (`true`)** (**Achado A3**). `double_confirm_changes = true` está certo. | **Não** (painel) |
| Reautenticação ao trocar senha | `[auth.email] secure_password_change = false` | **Não recomendado:** deve ser `true` para exigir login recente antes de alterar senha (**Achado A3**). | **Não** (painel) |
| Tamanho e força mínima de senha | `[auth] minimum_password_length = 10`, `password_requirements = "lower_upper_letters_digits"` | **Sim** (10+ caracteres com minúsculas, maiúsculas e dígitos; complementar no painel com proteção contra senhas vazadas / HIBP). | **Não** (painel) |
| Validade do JWT, OTP e rotação do refresh token | `jwt_expiry = 3600` (1 h), `enable_refresh_token_rotation = true`, `refresh_token_reuse_interval = 10`, `otp_length = 6`, `otp_expiry = 3600` | **Parcial:** JWT (1 h) e rotação de refresh token (10 s) estão certos; recomenda-se reduzir `otp_expiry` para `600`–`900` s e definir `[auth.sessions]` (**Achado A3**). | **Não** (painel) |
| Endereços de redirecionamento aceitos | `site_url = "http://localhost:3000"`, `additional_redirect_urls = ["http://localhost:3000/**", "http://127.0.0.1:3000/**"]` | **Só para ambiente local:** em produção deve usar exclusivamente `https://<dominio>` e rota exata `/auth/confirmar`, sem `localhost` e sem `/**` (**Achado A5**). | **Não** (painel) |
| Limites de tentativas (rate limit) | `email_sent = 2` (com SMTP externo), `sign_in_sign_ups = 30/5min`, `token_verifications = 30/5min`, `token_refresh = 150/5min`, `max_frequency = "1s"` | **Adequado localmente;** em produção requer SMTP próprio configurado e ajuste de `email_sent`/hora compatível com a equipe escolar (ex.: 20–30/h). | **Não** (painel) |
| Provedores externos / SMS / Web3 / OAuth Server | `[auth.sms] enabled = false`, `[auth.external.apple] enabled = false`, `[auth.web3.solana] enabled = false`, `third_party.* = false`, `oauth_server = false` | **Sim** (todos desligados; apenas e-mail habilitado). | **Não** (painel) |
| MFA (múltiplos fatores) | `[auth.mfa.totp] enroll_enabled = false, verify_enabled = false`; `[auth.mfa.phone] false` | **Não recomendado para produção:** ativar TOTP (`enroll_enabled = true`, `verify_enabled = true`) para dados sensíveis LGPD (**Achado A3**). | **Não** (painel) |

> **Importante:** `supabase db push` envia **apenas SQL de `supabase/migrations/`**. Nenhum bloco `[auth]`, `[api]`, `[realtime]` ou `[storage]` de `supabase/config.toml` nem `supabase/templates/magic_link.html` sobe automaticamente sem configuração explícita no painel do projeto real (ver Seção 4).

---

### 3.3 Prova pela API local com os quatro perfis (`testes/seguranca/seguranca-api.mjs`)

- **Script entregue:** `node testes/seguranca/seguranca-api.mjs` (Node ESM puro, sem nova dependência; lê apenas `NEXT_PUBLIC_SUPABASE_URL` e `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` de `.env.local`; autentica `sem.acesso@exemplo.test`, `inativa.ficticia@exemplo.test` e `professora.ficticia@exemplo.test` por link mágico capturado na API local do Mailpit em `127.0.0.1:54324`, apagando os e-mails de teste em seguida; jamais recebe ou imprime chave secreta nem tokens).
- **Execução dupla consecutiva realizada:**
  - 1ª execução: **`RESUMO | PASSOU: 315 | FALHOU: 0`** (código de saída `0`).
  - 2ª execução seguida: **`RESUMO | PASSOU: 315 | FALHOU: 0`** (código de saída `0`).
- **Cobertura comprovada nas 315 verificações de cada execução:**
  - **Autenticação (6 verificações):** sessões por link mágico obtidas sem `service_role`; `signUp` recusado (`Signups not allowed for this instance`); `signInWithOtp` para e-mail inexistente recusado tanto com `shouldCreateUser: false` quanto com `shouldCreateUser: true` (0 e-mails gerados no Mailpit); `signInWithPassword` com senha vazia recusado; `signInAnonymously` recusado.
  - **17 tabelas × 4 operações × 4 perfis (272 verificações):** `anon` bloqueado com `permission denied for schema public`; `sem.acesso` e `inativa` recebem `0` linhas em `SELECT`, erro de RLS/permissão em `INSERT` e `0` linhas/erro em `UPDATE` e `DELETE`; `professora` executa `INSERT`, `SELECT`, `UPDATE` e `DELETE` nas 15 tabelas graváveis e somente `SELECT` em `usuarios_autorizados` e `audit_log` (`INSERT`/`UPDATE`/`DELETE` recusados com `permission denied`).
  - **Auditoria em `public.audit_log` após `UPDATE` da professora (1 verificação):** alteração em `alunos` registrou linha `UPDATE` com `usuario_id` da professora, `dados_anteriores` e `dados_novos` exatos.
  - **Função `arquivos_sem_registro` (4 verificações):** `anon` bloqueado (`42501`); `sem.acesso` e `inativa` recebem `0` linhas via RLS (`SECURITY INVOKER`); `professora` executa com sucesso.
  - **Storage `avaliacoes-adaptadas` (26 verificações):** upload, listagem, download direto, criação de URL assinada e remoção bloqueados para `anon`, `sem.acesso` e `inativa` e permitidos para `professora`; **abertura pela URL pública (`/object/public/...`) falhou com `HTTP 400` para todos os 4 perfis (inclusive `professora`)**; remoção pela professora gravou linha `DELETE` em `public.audit_log` (`esquema = 'storage'`, `tabela = 'objects'`, `usuario_id = professora`).
  - **Realtime privado `tabela:alunos` (4 verificações):** `anon`, `sem.acesso` e `inativa` recusados (`CHANNEL_ERROR: Unauthorized: You do not have permissions to read from this Channel topic: tabela:alunos`); `professora` aceita (`SUBSCRIBED`).
  - **Limpeza final e o que fica no banco (2 verificações):** **as 16 tabelas (negócio, catálogos e `usuarios_autorizados`) e o bucket `avaliacoes-adaptadas` voltam às contagens do `seed.sql`** (inclusive quando há falhas no meio da execução, com remoção em ordem topológica de chaves estrangeiras — filhas antes das mães — e encerramento das sessões e limpeza dos e-mails do Mailpit). **O `public.audit_log`, por ser somente leitura pela API, não pode ser apagado pelo script e guarda as linhas das operações executadas** (o `seed.sql` gera 80 linhas e cada execução limpa acrescenta 48 linhas — ex.: 176 linhas após duas execuções); **para voltar também o `audit_log` ao zero do seed, roda-se `npx.cmd --yes supabase db reset`**.

---

### 3.4 Teste permanente de inventário (`supabase/tests/07_inventario_de_seguranca.test.sql`)

- **Arquivo criado:** `supabase/tests/07_inventario_de_seguranca.test.sql` (**15 asserções pgTAP genéricas** baseadas exclusivamente nos catálogos `pg_class`, `pg_namespace`, `pg_policy`, `pg_policies`, `pg_proc`, `pg_trigger`, `storage.buckets`, `pg_publication` e `pg_publication_tables`, sem listar nomes das tabelas de negócio).
- **Suíte completa após `supabase db reset`:**
  ```text
  npx.cmd --yes supabase test db
  01_estrutura_e_privilegios.test.sql .. ok
  02_rls_todas_as_tabelas.test.sql ..... ok
  03_autoria_e_auditoria.test.sql ...... ok
  04_storage_objects.test.sql .......... ok
  05_realtime_broadcast.test.sql ....... ok
  06_arquivos_sem_registro.test.sql .... ok
  07_inventario_de_seguranca.test.sql .. ok
  All tests successful.
  Files=7, Tests=76, Result: PASS
  ```
- **Prova de falha diante de violações propositais (criadas no banco local e desfeitas em seguida + `db reset`):**
  - **Caso 1 — Privilégio de coluna para `anon`** (`GRANT SELECT (id) ON public.alunos TO anon;`): falhou no subteste **5** (`has_any_column_privilege` para `anon`), apontando `{public.alunos}`.
  - **Caso 2 — Função `SECURITY DEFINER` em `public` restrita a `authenticated`** (`CREATE FUNCTION public._orq_so_logado() ... SECURITY DEFINER SET search_path = ''`, `REVOKE ALL ... FROM PUBLIC, anon`, `GRANT EXECUTE ... TO authenticated`): falhou no subteste **10** (proibição de `SECURITY DEFINER` no esquema exposto `public`), apontando `{public._orq_so_logado()}`.
  - **Caso 3 — Tabela aberta em `public`** (`CREATE TABLE public._violacao_tabela_aberta (id int); GRANT SELECT ... TO anon;`): falhou nos subtestes **1** (sem RLS), **2** (sem policy), **4** (`anon` com privilégio de tabela), **5** (`anon` com privilégio de coluna) e **12** (sem gatilho de auditoria), apontando `{public._violacao_tabela_aberta}`.
  - **Caso 4 — Função `SECURITY DEFINER` sem `search_path` fixo** (`CREATE FUNCTION private._violacao_secdef_sem_sp() ... SECURITY DEFINER` sem `SET search_path`): falhou no subteste **11**, apontando `{private._violacao_secdef_sem_sp()}`.
  - **Caso 5 — Bucket público** (`INSERT INTO storage.buckets (id, name, public) VALUES ('_violacao_bucket_publico', ..., true)`): falhou no subteste **14**, apontando `{_violacao_bucket_publico}`.
  - **Caso 6 — Tabela na publicação Realtime** (`ALTER PUBLICATION supabase_realtime ADD TABLE public.disciplinas`): falhou no subteste **15**, apontando `{public.disciplinas}`.

---

### 3.5 Busca de segredos no repositório e no histórico do Git

Varredura somente leitura executada sobre **todos os 153 arquivos versionados** (`git ls-files`), arquivos não rastreados permitidos e **todo o histórico de commits** (`git log --all -p`) procurando: `service_role`, `sb_secret_`, JWTs (`eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}`), cadeias `postgres(ql)://` com credenciais, chaves privadas PEM, chaves `sbp_`/`sk_live_` e e-mails fora de domínios fictícios (`.test`, `.local`, `example.com`).

- **Resultado:** **0 segredos reais e 0 e-mails reais encontrados** na árvore atual e no histórico.
- As únicas ocorrências textuais de palavras-chave são benignas/documentais: menções de regra proibindo `service_role` em `PLANO.md`/`docs/`, substituição `env(SUPABASE_AUTH_EXTERNAL_APPLE_SECRET)` com `enabled = false` em `supabase/config.toml:333` e o placeholder visual `nome@escola.com.br` em `src/app/entrar/acoes.ts:30`.
- **`.gitignore`:** contém `.env*` (linha 35) com exceção apenas para `!.env.example` (linha 36); `git ls-files ".env*"` retorna apenas `.env.example`.
- **`.env.example`:** contém apenas `NEXT_PUBLIC_SUPABASE_URL=`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=` e `NEXT_PUBLIC_SITE_URL=` com valores vazios.
- **`.env.local`:** ignorado pelo Git e contém exclusivamente as 3 variáveis `NEXT_PUBLIC_*` locais (nenhuma variável secreta).

---

### 3.6 Advisors, lint de banco, ESLint e TypeScript locais

- **`npx.cmd --yes supabase db lint`:**
  ```text
  Target: local stack (127.0.0.1:54322)
  Linting schema: extensions
  Linting schema: private
  Linting schema: public

  No schema errors found
  {"results":[],"message":"db lint","target":{"kind":"local","host":"127.0.0.1","port":54322}}
  ```
- **`npx.cmd --yes supabase db advisors`:**
  ```text
  supabase db advisors is planned for deprecation in a future release. It remains supported; consider supabase issues for security, performance, and health checks.
  Target: local stack (127.0.0.1:54322)
  No issues found
  {"results":[],"message":"db advisors","target":{"kind":"local","host":"127.0.0.1","port":54322}}
  ```
- **Complemento `npx.cmd --yes supabase issues` (CLI v3.5.0):** `security: complete` (**0 problemas de segurança**); `performance: complete` (apenas 65 avisos informativos `unused_index` esperados em banco local recém-semeado); `health: unavailable` (requer projeto remoto).
- **`npm.cmd run lint` e `npx.cmd tsc --noEmit`:** ambos concluídos com **código de saída `0` e zero avisos/erros** (incluindo `testes/seguranca/seguranca-api.mjs`).

---

## 4. Checklist obrigatório do painel do projeto real (Supabase Cloud)

Estes itens **não** sobem com `supabase db push` e precisam ser conferidos diretamente no painel do projeto real antes de qualquer dado verdadeiro:

1. **Migrations pendentes:** confirmar aplicação da migration `20261203160001_arquivos_sem_registro_e_auditoria_storage.sql` (B6) e de eventual migration corretiva dos achados desta B5; **nunca** executar `supabase/seed.sql` em produção.
2. **Authentication -> Providers -> Email & User Signups:**
   - `Allow new users to sign up` = **OFF** (`enable_signup = false`);
   - `Allow anonymous sign-ins` = **OFF**;
   - `Confirm email` = **ON** (`enable_confirmations = true`);
   - `Secure email change` (dupla confirmação) = **ON**;
   - `Secure password change` = **ON**;
   - Tamanho mínimo de senha = **10** com letras minúsculas, maiúsculas e números + **Prevent use of leaked passwords (HaveIBeenPwned)** = **ON** (se disponível no plano);
   - Todos os provedores externos (Phone/SMS, OAuth sociais, Web3, Third-Party Auth) = **OFF**.
3. **Authentication -> Multi-Factor (MFA) & Sessions:**
   - Habilitar **TOTP (App Authenticator)** (`Enroll` e `Verify` = **ON**) para a equipe autorizada;
   - Configurar `OTP Expiry` para **600–900 s** (10–15 min) e, se o plano permitir, `Inactivity timeout` (`8h`) e `Timebox` (`24h`).
4. **Authentication -> URL Configuration:**
   - `Site URL` = `https://<dominio-real-da-plataforma>` (HTTPS, sem barra final e **sem `localhost`**);
   - `Redirect URLs` = apenas `https://<dominio-real-da-plataforma>/auth/confirmar` (remover `localhost`, `127.0.0.1` e evitar curingas `/**`).
5. **Authentication -> Emails (SMTP & Templates):**
   - Configurar **Custom SMTP** institucional (com SPF/DKIM/DMARC do domínio) e ajustar `Rate Limits` de envio de e-mail compatíveis com a operação da escola;
   - Colar o assunto `"Seu link de acesso — Plataforma de Inclusão (Colégio Ranieri)"` e o HTML de `supabase/templates/magic_link.html` (`{{ .SiteURL }}/auth/confirmar?token_hash={{ .TokenHash }}&type=email`) no template **Magic Link**.
6. **Project Settings -> Data API:**
   - `Exposed schemas` = **somente `public`** (remover `graphql_public`; confirmar que `private` não aparece);
   - `Max rows` = `1000`.
7. **Project Settings -> Realtime:**
   - **Desligar `Allow public access`** (exigir canais privados autorizados por RLS em `realtime.messages`, impedindo criação/uso de canais públicos com a chave pública).
8. **Project Settings -> API Keys & Vercel Environment Variables:**
   - Usar apenas `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` e `NEXT_PUBLIC_SITE_URL` na Vercel; **jamais** cadastrar `service_role` / `sb_secret_` nas variáveis do site; rotacionar chaves caso algum valor de teste tenha sido reutilizado.
9. **Database / Backups / Network:**
   - Conferir backups diários / PITR compatíveis com retenção LGPD e enforcement de SSL nas conexões diretas ao banco.

---

## 5. O que não foi possível verificar neste escopo local

1. **Estado atual do painel e dos Advisors/Health do projeto Supabase remoto (produção):** conforme regra explícita da B5, nenhuma consulta, conexão ou comando CLI foi executado contra o projeto real (`health checks` do `supabase issues` exigem projeto remoto e serão rodados pelo Orquestrador via conector).
2. **Event triggers exclusivos da infraestrutura gerenciada Supabase Cloud (ex.: `pgrst_auto_expose`):** localmente listamos `pg_event_trigger` e comprovamos que `pgrst_auto_expose` não existe na imagem local, mas no projeto real convém conferir `select evtname, evtenabled from pg_event_trigger;` após aplicar as migrations.
3. **Entrega real de SMTP externo (SPF, DKIM, DMARC e reputação) e bloqueio de canais públicos do Realtime pelo toggle `Allow public access` do painel Cloud:** localmente os e-mails são capturados pelo Mailpit (`127.0.0.1:54324`) e o contêiner local do Realtime não expõe no `config.toml` a chave `Allow public access` exclusiva do painel hospedado.
4. **Recursos dependentes do plano contratado no Supabase Cloud e cabeçalhos de borda da hospedagem (Vercel):** proteção HIBP contra senhas vazadas, `auth.sessions` (`timebox`/`inactivity_timeout`), restrições de rede CIDR e políticas TLS/WAF do domínio final só podem ser validados no ambiente publicado.

---

## 6. Depois da devolução (07/12/2026)

Ajustes realizados conforme `docs/tarefas/B5-devolucao.md` (sem criar nem alterar migrations, policies, `config.toml`, `seed.sql` ou código de `src/**`):

1. **Correção da limpeza em falha em `testes/seguranca/seguranca-api.mjs`:**
   - Removidos todos os `.catch(...)` encadeados sobre construtores do `supabase-js` (que não implementam `.catch`), substituindo-os por blocos `try { await ... } catch { ... }` independentes em `desfazerResiduos()`, no desconectar do Realtime e no `signOut()`, de modo que erro em um item nunca interrompa a limpeza dos demais nem impeça a impressão de `RESUMO`.
   - Definida `ORDEM_LIMPEZA_FK` estritamente topológica (tabelas filhas antes das tabelas mães: `avaliacao_competencias`, `avaliacoes`, `adaptacoes`, `relatorios`, `estudos_caso`, `paee`, `pei`, `aluno_deficiencias`, `aluno_matriculas` -> `competencias`, `alunos` -> catálogos), além de payloads distintos por perfil bloqueado sem colisão de chave única.
   - A limpeza roda tanto antes da conferência final da seção 8 quanto como salvaguarda no `finally`, e o `RESUMO` é impresso mesmo em cenário de falha com saída `1`.
2. **Fechamento das duas brechas em `supabase/tests/07_inventario_de_seguranca.test.sql` (de 13 para 15 asserções; suíte total de 74 para 76 testes):**
   - Acrescentado o subteste **5** com `has_any_column_privilege('anon', c.oid, 'SELECT, INSERT, UPDATE, REFERENCES')` para detectar qualquer privilégio de coluna concedido a `anon` em tabelas, visões, visões materializadas ou tabelas externas de `public` e `private`.
   - Acrescentado o subteste **10** proibindo qualquer função ou procedure `SECURITY DEFINER` no esquema exposto `public` (mantendo o subteste **11** que exige `search_path` fixo nas rotinas `SECURITY DEFINER` de `private`).
3. **Ajustes textuais neste relatório:**
   - Removida da linha 5 do resumo e do achado **A6** a menção desatualizada aos cabeçalhos HTTP do Next.js (já configurados em `next.config.ts` desde a tarefa O10, commit `56837b0` de 04/12: `Content-Security-Policy`, `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: same-origin`, `Permissions-Policy` e `poweredByHeader: false`), mantendo em **A6** apenas a observação sobre o formato de caminho na policy `INSERT` de `storage.objects`.
   - Explicitado na seção 3.3 o que o script deixa no banco: as 16 tabelas e o bucket voltam ao `seed.sql`, o `audit_log` mantém as linhas imutáveis geradas pelas operações do script, e `npx.cmd --yes supabase db reset` restaura o banco inteiro (inclusive o `audit_log` de 80 linhas) ao zero do seed.
4. **Verificações executadas nesta reentrega:**
   - **Falha plantada no script** (`update public.usuarios_autorizados set ativo = true where email = 'inativa.ficticia@exemplo.test'`): `node testes/seguranca/seguranca-api.mjs` terminou com **código de saída `1`**, imprimiu `RESUMO | PASSOU: 213 | FALHOU: 102`, **sem** `"erro inesperado"`, e deixou as 16 tabelas (`alunos = 8`, `adaptacoes = 6`, `anos_series = 13`, etc.), `storage.objects` (`0`) e Mailpit (`0`) exatamente nas contagens do seed (conta restaurada para `ativo = false` em seguida).
   - **Violações plantadas no teste `07`** (uma por vez e desfeitas): `grant select (id) on public.alunos to anon` -> falhou subteste 5 (`{public.alunos}`); `public._orq_so_logado()` `SECURITY DEFINER` só para `authenticated` com `search_path = ''` -> falhou subteste 10 (`{public._orq_so_logado()}`); tabela aberta sem RLS com `SELECT` para `anon` -> falharam subtestes 1, 2, 4, 5 e 12; função `SECURITY DEFINER` em `private` sem `search_path` -> falhou subteste 11; bucket público -> falhou subteste 14; sem violações -> `1..15` todos `ok`.
   - **Duas execuções limpas seguidas de `node testes/seguranca/seguranca-api.mjs`:** ambas com `RESUMO | PASSOU: 315 | FALHOU: 0` e saída `0`.
   - **`npm.cmd run lint` e `npx.cmd tsc --noEmit`:** ambos com saída `0` e zero erros/avisos.
   - **`npx.cmd --yes supabase db reset` e `npx.cmd --yes supabase test db` finais:** banco restaurado ao seed (bucket vazio) e **7 arquivos / 76 testes pgTAP aprovados (`Result: PASS`)**.
