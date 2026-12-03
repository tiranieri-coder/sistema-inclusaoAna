# Relatório de Entrega — Tarefa B2 (Segurança: RLS, auditoria, Storage e Realtime) — Versão 2

**Agente:** Antigravity (back-end)  
**Data:** 03/12/2026  
**Status:** Versão 2 entregue e validada em Supabase local (após devolução nº 1: D1, D2 e D3 corrigidos; pilha enxuta mantida em execução e limpa para revisão)

---

## 1. Correções realizadas na Devolução nº 1 (D1, D2 e D3)

Nenhuma migration da B1 (`20261202120001` a `20261202120007`) foi alterada.

### D1 — Tempo real seguro via Broadcast privado a partir do banco
- **Publicação `supabase_realtime` esvaziada:** a migration `supabase/migrations/20261203100006_realtime.sql` foi reescrita para manter **0 tabelas** do esquema `public` na publicação `supabase_realtime`, eliminando completamente os vazamentos estruturais do `postgres_changes` (avisos vazios para `anon` e eventos `DELETE` com `id` para autenticados não autorizados).
- **Broadcast privado com mensagem mínima:** criada a função `private.notificar_mudanca_realtime()` (`SECURITY DEFINER`, `SET search_path = ''`, `EXECUTE` revogado de `public`/`anon`/`authenticated`) e vinculada em gatilho `AFTER INSERT OR UPDATE OR DELETE` nas **15 tabelas** pedagógicas e de catálogos (mantendo `audit_log` e `usuarios_autorizados` fora). Cada mudança chama `realtime.send(v_payload, 'mudanca', 'tabela:' || tg_table_name, true)` enviando **somente** `{ tabela, operacao, id }` — e `aluno_id` apenas quando a tabela possui essa coluna — sem nenhum campo de conteúdo de linha.
- **Autorização por RLS em `realtime.messages`:** criada uma única policy `SELECT` (`realtime_messages_select_autorizado`) `to authenticated` exigindo `extension = 'broadcast'`, `(select realtime.topic())` restrito à lista fechada dos 15 tópicos `tabela:<nome>` e `(select private.usuario_autorizado())`. Não há policy de `INSERT` (clientes não enviam broadcast), não há policy para `anon` e o Presence fica bloqueado.
- **Canais públicos:** a versão instalada da CLI (`3.5.0`) não possui chave local em `[realtime]` do `config.toml` para desativar globalmente canais públicos; no ambiente local a ausência de tabelas em `supabase_realtime` zera eventos públicos, e o item *Realtime → Settings → desligar "Allow public access"* foi incluído no checklist obrigatório do painel de produção (seção 3.3).
- **Contrato para a tarefa O6:** atualizado em `docs/contrato-dados.md` (seção 6.4) com a lista exata dos 15 tópicos `tabela:<nome>`, nome do evento (`'mudanca'`), formato JSON da mensagem e trecho TypeScript (`supabase.channel(..., { config: { private: true } })`) recarregando os dados via API (PostgREST).

### D2 — Retorno do link mágico e modelo de e-mail em português (item 5d)
- **`supabase/config.toml`:** atualizado `site_url = "http://localhost:3000"` e `additional_redirect_urls = ["http://localhost:3000/**", "http://127.0.0.1:3000/**"]`, além do bloco `[auth.email.template.magic_link]` apontando para `./supabase/templates/magic_link.html` com assunto `"Seu link de acesso — Plataforma de Inclusão (Colégio Ranieri)"`.
- **`supabase/templates/magic_link.html`:** criado modelo em português simples, sem jargão técnico, utilizando exatamente o link `{{ .SiteURL }}/auth/confirmar?token_hash={{ .TokenHash }}&type=email` (independente de cookie de navegador) e texto alternativo copiável.

### D3 — Pilha local do Supabase mais leve
- **`supabase/config.toml`:** desligados `[studio] enabled = false`, `[edge_runtime] enabled = false` e `[analytics] enabled = false` (o que também desliga o contêiner Vector). Mantidos ativos apenas banco (`postgres`), Auth, API (`kong`/`postgrest`), Storage, Realtime e caixa de e-mails de teste (`inbucket`/Mailpit).

---

## 2. Visão completa dos entregáveis da B2

1. **Novas migrations em `supabase/migrations/` (6 arquivos):**
   - `20261203100001_ajuste_ano_letivo.sql` — limite inferior de `ano_letivo` ajustado de `2020` para `2000` (mantendo `2100`) nas 9 tabelas.
   - `20261203100002_privilegios_e_funcao_autorizacao.sql` — esquema `private`, `private.usuario_autorizado()`, privilégios mínimos em `public` (`anon` sem nenhum privilégio; `authenticated` sem `TRUNCATE`/`REFERENCES`/`TRIGGER` e apenas `SELECT` em `usuarios_autorizados`/`audit_log`) e `ALTER DEFAULT PRIVILEGES`.
   - `20261203100003_policies_rls.sql` — policies explícitas em todas as 17 tabelas de `public`.
   - `20261203100004_autoria_e_auditoria.sql` — `private.preencher_autoria()` e `private.registrar_audit_log()` nas 16 tabelas (exceto `audit_log`).
   - `20261203100005_storage_privado.sql` — bucket privado `avaliacoes-adaptadas` (`10 MiB`, PDF/PNG/JPEG/WebP) e 4 policies em `storage.objects`.
   - `20261203100006_realtime.sql` — Broadcast privado a partir do banco nas 15 tabelas, 0 tabelas em `supabase_realtime` e RLS em `realtime.messages`.
2. **Testes pgTAP em `supabase/tests/` (5 arquivos, 36 verificações):**
   - `01_estrutura_e_privilegios.test.sql` (atualizado para validar 0 tabelas em `supabase_realtime`, 15 gatilhos de broadcast, 0 em `audit_log`/`usuarios_autorizados`, policy `SELECT` exclusiva para `authenticated` em `realtime.messages` e 3 funções `SECURITY DEFINER` com `search_path=""`).
   - `02_rls_todas_as_tabelas.test.sql`
   - `03_autoria_e_auditoria.test.sql`
   - `04_storage_objects.test.sql`
   - `05_realtime_broadcast.test.sql` (novo — testa payload mínimo exato em `disciplinas` e `adaptacoes` e RLS em `realtime.messages` para os 4 perfis, tópicos proibidos, `INSERT` e bloqueio de Presence).
3. **Configuração, template e documentação:**
   - `supabase/config.toml`, `supabase/.gitignore`, `supabase/templates/magic_link.html`
   - `docs/contrato-dados.md` (versão 1.2)
   - `docs/notas/antigravity.md` e nota `Nota - Antigravity` sincronizadas
   - `docs/tarefas/B2-relatorio.md` (este relatório)

---

## 3. Propostas técnicas e checklist obrigatório para o painel de produção

### 3.1. Limite do Storage (Req 5)
- **`10 MiB` (`10.485.760` bytes)** por arquivo no bucket `avaliacoes-adaptadas`, cobrindo PDFs digitalizados extensos e imagens de celular sem risco de consumo acidental excessivo de cota.

### 3.2. Política de senha (Req 5b)
- **`minimum_password_length = 10`** e **`password_requirements = "lower_upper_letters_digits"`** (mínimo de 10 caracteres combinando maiúsculas, minúsculas e dígitos).

### 3.3. Checklist de configurações no painel do Supabase do Colégio Ranieri (deploy)
Como `supabase/config.toml` vale apenas para o ambiente local, a TI deverá replicar no painel do projeto de produção:
1. **Authentication → Sign In / Providers → User Signups:** desativar **Allow new users to sign up** (`enable_signup = false`).
2. **Authentication → Sign In / Providers → Email:** manter **habilitado** (e-mail/senha e link mágico apenas para contas pré-criadas; no front-end, `signInWithOtp` sempre com `shouldCreateUser: false`).
3. **Authentication → Sign In / Providers → Phone/SMS e Anonymous Sign-Ins:** manter **desativados**.
4. **Authentication → Policies / Password Security:** configurar **Minimum password length = 10** e **Password requirements = Lowercase, uppercase, and digits**.
5. **Authentication → URL Configuration (item 5d / D2):**
   - **Site URL:** domínio oficial de produção na Vercel (ex.: `https://<dominio-do-colegio>`).
   - **Redirect URLs:** incluir `https://<dominio-do-colegio>/**` (e domínios de preview apenas se necessários, removendo `localhost`).
6. **Authentication → Email Templates → Magic Link (item 5d / D2):**
   - **Subject:** `Seu link de acesso — Plataforma de Inclusão (Colégio Ranieri)`
   - **Body HTML:** copiar integralmente `supabase/templates/magic_link.html` (com `{{ .SiteURL }}/auth/confirmar?token_hash={{ .TokenHash }}&type=email`).
7. **Realtime → Settings (D1):** desligar **"Allow public access"** (forçando canais privados com RLS em `realtime.messages`).
8. **Project Settings → Data API:** confirmar que apenas `public` (nunca `private`) está nos esquemas expostos.
9. **Authentication → Users + `public.usuarios_autorizados`:** cadastrar manualmente apenas as contas de Ana Karla e da TI e vinculá-las em `public.usuarios_autorizados` (`ativo = true`); para revogar acesso, marcar `ativo = false`.
10. **Storage:** confirmar que o bucket `avaliacoes-adaptadas` está **Private** (`public = false`) após aplicar as migrations.

---

## 4. Evidências de validação (Supabase local enxuto)

### 4.1. Pilha enxuta em execução (`docker ps`, D3)

```text
NAMES                                           STATUS
supabase_storage_plataforma-inclusao-ranieri    Up 5 minutes (healthy)
supabase_rest_plataforma-inclusao-ranieri       Up 5 minutes
supabase_realtime_plataforma-inclusao-ranieri   Up 5 minutes (healthy)
supabase_inbucket_plataforma-inclusao-ranieri   Up 6 minutes (healthy)
supabase_auth_plataforma-inclusao-ranieri       Up 6 minutes (healthy)
supabase_kong_plataforma-inclusao-ranieri       Up 6 minutes (healthy)
supabase_db_plataforma-inclusao-ranieri         Up 7 minutes (healthy)
```
*(Sem Studio, pg_meta, Edge Runtime, Analytics ou Vector.)*

### 4.2. Saída resumida de `npx.cmd --yes supabase db reset`

```text
Target: local stack (127.0.0.1:54322)
Resetting local database...
Recreating database...
Initialising schema...
Seeding globals from roles.sql...
Applying migration 20261202120001_acesso_e_auditoria.sql...
Applying migration 20261202120002_catalogos.sql...
Applying migration 20261202120003_estudantes.sql...
Applying migration 20261202120004_planos_e_estudos_caso.sql...
Applying migration 20261202120005_adaptacoes_e_avaliacoes.sql...
Applying migration 20261202120006_competencias.sql...
Applying migration 20261202120007_relatorios.sql...
Applying migration 20261203100001_ajuste_ano_letivo.sql...
Applying migration 20261203100002_privilegios_e_funcao_autorizacao.sql...
Applying migration 20261203100003_policies_rls.sql...
Applying migration 20261203100004_autoria_e_auditoria.sql...
Applying migration 20261203100005_storage_privado.sql...
Applying migration 20261203100006_realtime.sql...
no files matched pattern: supabase/seed.sql
Restarting containers...
Finished supabase db reset on branch main.
```

### 4.3. Saída resumida de `npx.cmd --yes supabase test db`

```text
Target: local stack (127.0.0.1:54322)
supabase/tests/01_estrutura_e_privilegios.test.sql .. ok
supabase/tests/02_rls_todas_as_tabelas.test.sql ..... ok
supabase/tests/03_autoria_e_auditoria.test.sql ...... ok
supabase/tests/04_storage_objects.test.sql .......... ok
supabase/tests/05_realtime_broadcast.test.sql ....... ok
All tests successful.
Files=5, Tests=36,  2 wallclock secs
Result: PASS
```

### 4.4. Verificadores da CLI

- **`npx.cmd --yes supabase db lint`:** `No schema errors found` (`extensions`, `private`, `public`).
- **`npx.cmd --yes supabase db advisors`:** `No issues found` (`"results": []` — zero `ERROR`, zero `WARN`).

### 4.5. Roteiro e resultado pela API local — D1 (Realtime) e D2 (Mailpit)

Roteiro executado contra `http://127.0.0.1:54321` e `http://127.0.0.1:54324` com 4 perfis (`anon`, autenticado não autorizado, autorizado inativo e autorizado ativo), alterando `disciplinas` (sem `aluno_id`) e `adaptacoes` (com `aluno_id`) via `service_role` com `INSERT`, `UPDATE` e `DELETE`, seguido de limpeza completa e `supabase db reset`:

| Perfil | (a) `postgres_changes` em canal público (`disciplinas` e `adaptacoes`) | (b) Canal privado `tabela:disciplinas` (`private: true`) | (b) Canal privado `tabela:adaptacoes` (`private: true`) |
|---|---|---|---|
| **Anônimo (`anon`)** | **0 eventos** (nem aviso vazio) | Entrada recusada; **0 eventos** | Entrada recusada; **0 eventos** |
| **Autenticado não autorizado** | **0 eventos** (nem `DELETE`) | Entrada recusada; **0 eventos** | Entrada recusada; **0 eventos** |
| **Autorizado inativo (`ativo = false`)** | **0 eventos** | Entrada recusada; **0 eventos** | Entrada recusada; **0 eventos** |
| **Autorizado ativo (`ativo = true`)** | **0 eventos** (`postgres_changes` desligado) | Entrada aceita (`ok`); recebeu **3 eventos** (`INSERT`, `UPDATE`, `DELETE`), evento `'mudanca'`, payload exato `[id, operacao, tabela]` | Entrada aceita (`ok`); recebeu **3 eventos** (`INSERT`, `UPDATE`, `DELETE`), evento `'mudanca'`, payload exato `[aluno_id, id, operacao, tabela]` com `aluno_id` correto e zero conteúdo |

- **Link mágico (D2 — Mailpit `http://127.0.0.1:54324`):**
  - `POST /auth/v1/otp` para usuário existente retornou `200` e entregou 1 e-mail no Mailpit.
  - Assunto conferido: `"Seu link de acesso — Plataforma de Inclusão (Colégio Ranieri)"`.
  - Corpo HTML em português contendo link exato no formato `http://localhost:3000/auth/confirmar?token_hash=...&type=email` e **nenhuma** ocorrência de `127.0.0.1`.

---

## 5. Autoavaliação contra os critérios de aceite

| Critério de aceite (`B2.md` + `B2-devolucao.md`) | Situação | Evidência |
|---|---|---|
| `supabase db reset` aplica tudo do zero sem erro | ✅ Atendido | 13 migrations aplicadas sem erros nem avisos. |
| `supabase test db` passa 100% | ✅ Atendido | `Files=5, Tests=36, Result: PASS` em 2s. |
| Nenhuma tabela de `public` sem RLS; nenhuma sem policies; nenhum privilégio para `anon` | ✅ Atendido | Validado em `01_estrutura_e_privilegios.test.sql` (17/17 tabelas). |
| Não autorizado (anônimo, autenticado fora da lista, inativo) não lê nem grava em nenhuma tabela nem no Storage | ✅ Atendido | Provado em `02_rls_todas_as_tabelas.test.sql` e `04_storage_objects.test.sql`. |
| **D1:** Tempo real sem vazamento a `anon`, não autorizado ou inativo (nem aviso vazio, nem `DELETE`); autorizado recebe só mensagem mínima em canal privado | ✅ Atendido | 0 tabelas em `supabase_realtime`; 15 gatilhos de broadcast privado; RLS em `realtime.messages`; provado em `05_realtime_broadcast.test.sql` e no teste WebSocket com os 4 perfis em `disciplinas` e `adaptacoes`. |
| **D2 (5d):** `site_url` em `localhost:3000` e e-mail do link mágico em português apontando para `/auth/confirmar?token_hash=...&type=email` | ✅ Atendido | `config.toml`, `supabase/templates/magic_link.html` e conferência direta no Mailpit. |
| **D3:** Pilha local enxuta sem `analytics`/Vector, `edge_runtime` e `studio` | ✅ Atendido | `config.toml` ajustado e confirmado em `docker ps` (apenas os 7 contêineres essenciais). |
| Verificadores sem alerta crítico (`ERROR`) ou `WARN` inexplicado | ✅ Atendido | `supabase db lint` e `supabase db advisors`: 0 erros e 0 avisos. |
| Nenhuma migration da B1 alterada; nenhum segredo ou dado real em arquivo | ✅ Atendido | `20261202120001`..`20261202120007` intactas; `supabase/.gitignore` ativo; apenas dados fictícios revertidos por `ROLLBACK`/reset. |
