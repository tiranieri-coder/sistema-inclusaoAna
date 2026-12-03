# Relatório de Entrega — Tarefa B1 (Modelagem do banco e migrations)

**Agente:** Antigravity (back-end)  
**Data:** 03/12/2026  
**Status:** Entregue e validada em Supabase local (instância local mantida em execução para revisão do Orquestrador)

---

## 1. O que foi feito

### 1.1. Verificação pós-retomada
Os 5 arquivos gravados antes da pausa por espaço em disco (`supabase/config.toml` e as migrations `20261202120001` a `20261202120004`) foram relidos integralmente e confirmados íntegros, sem truncamento ou corrupção.

### 1.2. Entregáveis criados/atualizados
1. **`supabase/config.toml`** — inicializado via `npx.cmd --yes supabase@2 init --with-vscode-settings=false --with-intellij-settings=false`, com `project_id = "plataforma-inclusao-ranieri"` e `[auth] enable_signup = false` (bloqueando cadastro público também no ambiente local). Validado com `npx.cmd --yes supabase` (CLI v3.5.0).
2. **`supabase/migrations/` (7 migrations versionadas por assunto, criando 17 tabelas no esquema `public`):**
   - `20261202120001_acesso_e_auditoria.sql` — função `public.atualizar_timestamp()`, tabelas `usuarios_autorizados` e `audit_log`.
   - `20261202120002_catalogos.sql` — tabelas `anos_series` (com carga estrutural inequívoca de Fundamental I, Fundamental II e Ensino Médio; Educação Infantil vazia), `disciplinas`, `deficiencias` e `niveis_competencia` (vazia e configurável).
   - `20261202120003_estudantes.sql` — tabelas `alunos`, `aluno_matriculas` (com função/gatilho `public.sincronizar_matricula_aluno()`) e `aluno_deficiencias`.
   - `20261202120004_planos_e_estudos_caso.sql` — tabelas `paee`, `pei` (apenas colunas estruturais; sem campos de conteúdo inventados) e `estudos_caso`.
   - `20261202120005_adaptacoes_e_avaliacoes.sql` — tabelas `adaptacoes` e `avaliacoes`.
   - `20261202120006_competencias.sql` — tabelas `competencias` e `avaliacao_competencias`.
   - `20261202120007_relatorios.sql` — tabela `relatorios`.
3. **`docs/contrato-dados.md`** — mapeamento explícito `requisito → tabela/coluna`, diagrama Mermaid `erDiagram`, dicionário completo das 17 tabelas (100% conferido contra o SQL com 0 divergências), matriz de regras `ON DELETE` e protocolo de exclusão segura, proposta de tabelas para Realtime na B2 e seção **Dúvidas em aberto**.
4. **`docs/tarefas/B1-relatorio.md`** — este relatório.

---

## 2. Decisões de modelagem e justificativas

1. **Preservação do histórico anual do estudante (`alunos` + `aluno_matriculas`):**
   - Cada estudante mantém um único `alunos.id` por toda a sua trajetória escolar. A tabela `alunos` armazena a enturmação vigente (`ano_letivo`, `ano_serie_id`, `turma`) para buscas e filtros simples na lista principal (`O2`/`O3`), enquanto `aluno_matriculas` (`UNIQUE (aluno_id, ano_letivo)`) preserva qual ano/série e turma o estudante cursou em cada ano letivo.
   - Um gatilho `SECURITY INVOKER` (`public.sincronizar_matricula_aluno()`, com `SET search_path = ''`) sincroniza `aluno_matriculas` automaticamente ao inserir ou alterar `ano_letivo`/`ano_serie_id`/`turma` em `alunos`, evitando que relatórios ou competências de anos passados percam a referência do ano/série daquele período.
2. **Etapa normalizada em `anos_series`:**
   - Em vez de duplicar `etapa` em `alunos` (o que permitiria incoerências como etapa "Ensino Médio" com "3º Ano"), a etapa reside em `anos_series.etapa` (`educacao_infantil`, `fundamental_1`, `fundamental_2`, `ensino_medio`). A faixa de `ordem` `1..10` ficou reservada para a Educação Infantil, que inicia sem linhas pré-cadastradas (Regra 6).
3. **Proteção contra arquivos órfãos no Storage (`avaliacoes.aluno_id` com `ON DELETE RESTRICT`):**
   - Enquanto tabelas exclusivamente relacionais filhas de `alunos` (`aluno_matriculas`, `aluno_deficiencias`, `paee`, `pei`, `estudos_caso`, `adaptacoes`, `avaliacao_competencias`, `relatorios`) usam `ON DELETE CASCADE` (evitando linhas órfãs), `avaliacoes.aluno_id` usa **`ON DELETE RESTRICT`** porque o Postgres não exclui objetos no Supabase Storage em cascata.
   - Assim, o próprio banco impede excluir um estudante que ainda tenha arquivos sensíveis (LGPD) em `avaliacoes`, exigindo que a interface siga o protocolo documentado na seção 5.2 de `docs/contrato-dados.md` (remover arquivos via Storage API → excluir linhas de `avaliacoes` → excluir `alunos`).
4. **Proteção de caminhos no Storage (`avaliacoes.caminho_arquivo`):**
   - Restrição `UNIQUE` e `CHECK` bloqueando strings vazias, prefixos `http://`/`https://` e barra inicial (`/`), garantindo no nível do banco que jamais será gravada uma URL pública.
5. **Autoria e ciclo de vida de usuários (`criado_por` / `atualizado_por`):**
   - Nas tabelas de negócio, `criado_por` é `NOT NULL DEFAULT auth.uid()` com `ON DELETE RESTRICT`, preservando a autoria de documentos pedagógicos/clínicos (para revogar acesso de um profissional, desativa-se `usuarios_autorizados.ativo = false` sem apagar `auth.users`). Em catálogos, `usuarios_autorizados` e `audit_log`, a referência de autoria é anulável com `ON DELETE SET NULL` para suportar carga estrutural da migration, bootstrap do primeiro administrador e retenção perpétua do log de auditoria.
6. **Zero invenção de regras pedagógicas:**
   - `niveis_competencia` é 100% configurável (sem `enum`, sem `check` de valores fixos e sem carga inicial).
   - `paee` e `pei` contêm apenas `id`, `aluno_id`, `ano_letivo`, autoria e timestamps, com `UNIQUE (aluno_id, ano_letivo)`.
   - `disciplinas`, `deficiencias` e Educação Infantil em `anos_series` iniciam vazios.
   - `relatorios.dados_retrato` (`jsonb`, `CHECK jsonb_typeof(...) = 'object'`) reserva o espaço para o retrato consolidado da Fase 3, com `CHECK` cruzado garantindo `trimestre` obrigatório em `'trimestral'` e nulo em `'anual'`.
7. **Segurança e performance desde a criação:**
   - RLS habilitado na mesma migration de criação em todas as 17 tabelas, sem policies (tudo negado por padrão).
   - Todas as chaves estrangeiras (incluindo `criado_por` e `atualizado_por`) possuem índice B-tree com a coluna FK na posição líder.
   - Todas as funções utilitárias são `SECURITY INVOKER`, com `SET search_path = ''` e `EXECUTE` revogado de `PUBLIC` (concedido apenas a `postgres`, `authenticated` e `service_role`).

---

## 3. Evidências de validação em Supabase local

Todos os testes foram executados exclusivamente no Supabase local (`127.0.0.1:54322`), sem `supabase login`, `supabase link` ou `supabase db push`. A instância local permanece ativa para os testes do Orquestrador.

### 3.1. Saída resumida de `npx.cmd --yes supabase db reset`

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
no files matched pattern: supabase/seed.sql
Restarting containers...
Finished supabase db reset.
```

> Nota operacional: a CLI v3.5.0 exibiu apenas dois avisos de depreciação de formato no `config.toml` (`auth.email.enable_signup` e `auth.sms.enable_signup`, gerados pelo template do `supabase@2 init`), sem impacto na execução.

### 3.2. Conferência de RLS (`select tablename, rowsecurity from pg_tables where schemaname = 'public' order by 1;`)

```text
       tablename        | rowsecurity
------------------------+-------------
 adaptacoes             | t
 aluno_deficiencias     | t
 aluno_matriculas       | t
 alunos                 | t
 anos_series            | t
 audit_log              | t
 avaliacao_competencias | t
 avaliacoes             | t
 competencias           | t
 deficiencias           | t
 disciplinas            | t
 estudos_caso           | t
 niveis_competencia     | t
 paee                   | t
 pei                    | t
 relatorios             | t
 usuarios_autorizados   | t
(17 rows)
```

### 3.3. Demais verificações executadas no banco local

- **Índices nas chaves estrangeiras:** consulta sobre `pg_constraint` × `pg_index` confirmou **0 chaves estrangeiras sem índice líder** no esquema `public`.
- **Supabase Database Advisors (`npx.cmd --yes supabase db advisors --local`):** `No issues found` (`"results": []`).
- **Coerência SQL × Contrato:** verificação automática comparando todas as colunas das 7 migrations com a seção 4 de `docs/contrato-dados.md` retornou `DIFFS=0` (17 tabelas, 100% idênticas).
- **Testes funcionais e negativos (executados em transação com `ROLLBACK`, mantendo o banco limpo):**
  - Catálogos iniciais: `anos_series` com exatamente 12 linhas (5 Fundamental I, 4 Fundamental II, 3 Ensino Médio, 0 Educação Infantil); `disciplinas`, `deficiencias` e `niveis_competencia` vazias.
  - Isolamento por RLS: leituras como `anon` e como `authenticated` retornaram **0 linhas em todas as 17 tabelas** (inclusive em `anos_series`, que contém 12 registros).
  - Histórico de matrícula: atualização de `alunos` de 2026 para 2027 preservou automaticamente ambos os anos em `aluno_matriculas`.
  - Dados inválidos recusados pelo banco:
    - Dois `paee` para o mesmo estudante e ano letivo → recusado (`unique_violation`).
    - `trimestre = 4` em `avaliacoes` → recusado (`check_violation`).
    - URL `https://...` em `avaliacoes.caminho_arquivo` → recusado (`check_violation`).
    - `nivel_id` inexistente em `avaliacao_competencias` → recusado (`foreign_key_violation`).
    - `relatorios` com `tipo = 'anual'` e `trimestre = 1` → recusado (`check_violation`).
    - `DELETE FROM alunos` havendo registro vinculado em `avaliacoes` → recusado (`foreign_key_violation`, protegendo arquivos no Storage).

---

## 4. Autoavaliação contra os critérios de aceite

| Critério de aceite (`docs/tarefas/B1.md`) | Situação | Evidência |
|---|---|---|
| Todas as tabelas obrigatórias existem, com os nomes exatos | ✅ Atendido | Todas as 12 obrigatórias (`alunos`, `deficiencias`, `adaptacoes`, `paee`, `pei`, `estudos_caso`, `avaliacoes`, `competencias`, `avaliacao_competencias`, `relatorios`, `usuarios_autorizados`, `audit_log`) + 5 de apoio (`anos_series`, `disciplinas`, `niveis_competencia`, `aluno_matriculas`, `aluno_deficiencias`) presentes em `pg_tables`. |
| Cada requisito de dados é atendido e mapeado no contrato (`requisito → tabela/coluna`) | ✅ Atendido | Seção 2 de `docs/contrato-dados.md` mapeia todos os requisitos item a item. |
| RLS habilitado em 100% das tabelas, na migration de criação | ✅ Atendido | `alter table ... enable row level security` logo após cada `create table`; `pg_tables` confirma `rowsecurity = t` em 17/17 tabelas e leitura zerada para `anon` e `authenticated`. |
| Migrations aplicam em banco limpo, na ordem, sem erro | ✅ Atendido | Validado em `npx.cmd --yes supabase start` e `npx.cmd --yes supabase db reset` com saída 0. |
| Nenhuma regra pedagógica inventada | ✅ Atendido | `niveis_competencia` editável e vazia; `paee` e `pei` sem campos de conteúdo; Educação Infantil sem nomes inventados; dúvidas registradas na seção 7 do contrato. |
| Contrato completo e coerente com o SQL | ✅ Atendido | Conferência automatizada de todas as colunas das 17 tabelas com `DIFFS=0`. |
| Nada fora dos arquivos permitidos | ✅ Atendido | Alterações estritamente limitadas a `supabase/**`, `docs/contrato-dados.md` e `docs/tarefas/B1-relatorio.md`. Nenhum comando `git` ou remoto executado. |
