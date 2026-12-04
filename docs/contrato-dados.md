# Contrato de Dados — Plataforma de Inclusão (AEE · Colégio Ranieri)

**Versão:** 1.3 (Contrato atualizado — B1 + B2 + B3 + B6)  
**Data:** 04/12/2026  
**Responsável:** Back-end (Supabase / PostgreSQL 17)  
**Consumidor:** Front-end (Next.js App Router) — a interface só deve consumir tabelas, colunas, funções RPC, tipos (`src/types/database.ts`) e regras descritas neste documento.

---

## 1. Visão geral e convenções técnicas

- **Banco de dados:** PostgreSQL 17 (Supabase), esquema `public`.
- **Nomenclatura:** português, `snake_case`, sem acentos.
- **Chaves primárias:** todas as tabelas possuem `id uuid primary key default gen_random_uuid()`.
- **Datas e horários:** todas as colunas temporais utilizam `timestamptz` (sempre com fuso horário).
- **Autoria e histórico de edição:** todas as tabelas de negócio e catálogos possuem `criado_por`, `atualizado_por`, `criado_em` e `atualizado_em`. Os gatilhos `public.atualizar_timestamp()` e `private.preencher_autoria()` garantem que esses campos sejam preenchidos e protegidos **pelo banco** (o cliente nunca consegue falsificar `criado_por`, `atualizado_por` ou datas; apenas `postgres`/`service_role` sem sessão de usuário podem informar valores explícitos em seeds/painel).
- **Ano letivo e trimestres:** o ano letivo é composto por **3 trimestres** (`1`, `2` ou `3`) e aceita anos entre **`2000` e `2100`**, validados por restrições `CHECK` no banco.
- **Preservação do histórico anual:** o estudante mantém um único `alunos.id` ao longo de toda a sua trajetória escolar. A tabela `alunos` guarda a enturmação vigente (`ano_letivo`, `ano_serie_id`, `turma`), e um gatilho automático (`public.sincronizar_matricula_aluno()`) registra/atualiza o retrato anual em `aluno_matriculas` sempre que um estudante é criado ou tem seu ano/série/turma alterado. Assim, anos anteriores permanecem consultáveis com o ano/série e a turma exatos daquele período.
- **Segurança e LGPD (B2 + B6):** **RLS está habilitado em 100% das 17 tabelas** com policies explícitas restritas a usuários autenticados e ativos em `usuarios_autorizados` (via `private.usuario_autorizado()`). Privilégios mínimos aplicados (`anon` sem acesso algum ao esquema `public`; `authenticated` sem `TRUNCATE`, `REFERENCES` ou `TRIGGER`, e apenas `SELECT` em `usuarios_autorizados` e `audit_log`). Trilha de auditoria automática ativa nas 16 tabelas de `public` e na remoção de arquivos do bucket privado `avaliacoes-adaptadas` (`storage.objects`), função segura `public.arquivos_sem_registro()` para localização de arquivos sem linha após 24 horas (ver seção 6.3.1), e tempo real entregue exclusivamente por **Broadcast privado a partir do banco** (`realtime.send` + RLS em `realtime.messages`), com mensagem mínima sem dados sensíveis e **nenhuma** tabela na publicação `supabase_realtime` (ver seção 6.4).
- **Catálogos estruturais na B1:** apenas os anos/séries inequívocos (1º ao 5º ano do Fundamental I, 6º ao 9º ano do Fundamental II e 1ª à 3ª série do Ensino Médio) vêm pré-cadastrados em `anos_series`. Educação Infantil, `disciplinas`, `deficiencias` e `niveis_competencia` iniciam vazios para não inventar regras pedagógicas.

---

## 2. Mapeamento Requisito → Tabela / Coluna

| Requisito de negócio (`B1.md`) | Tabela(s) e coluna(s) que atendem |
|---|---|
| **Estudante** (nome completo; etapa, ano/série e turma; ano letivo; preservação do histórico entre anos) | `alunos` (`nome_completo`, `ano_serie_id`, `turma`, `ano_letivo`, `observacoes`, `ativo`), `anos_series` (`etapa`, `nome`, `ordem`) e `aluno_matriculas` (`aluno_id`, `ano_letivo`, `ano_serie_id`, `turma`) mantida em sincronia automática por gatilho |
| **Deficiências / necessidades** (catálogo editável; um estudante pode ter mais de uma) | `deficiencias` (`nome`, `descricao`, `ativo`) + tabela de ligação N:N `aluno_deficiencias` (`aluno_id`, `deficiencia_id`, `observacoes`) com unicidade `(aluno_id, deficiencia_id)` |
| **Adaptações realizadas** (por estudante, descrição, data, ano letivo e opcionalmente disciplina e trimestre) | `adaptacoes` (`aluno_id`, `descricao`, `data_aplicacao`, `ano_letivo`, `disciplina_id`, `trimestre`) |
| **PAEE** (1 por estudante e ano letivo; apenas colunas estruturais na B1; conteúdo entra na B1b) | `paee` (`aluno_id`, `ano_letivo`, `criado_por`, `atualizado_por`, `criado_em`, `atualizado_em`) com unicidade `(aluno_id, ano_letivo)` |
| **PEI** (1 por estudante e ano letivo; apenas colunas estruturais na B1; conteúdo entra na B1b) | `pei` (`aluno_id`, `ano_letivo`, `criado_por`, `atualizado_por`, `criado_em`, `atualizado_em`) com unicidade `(aluno_id, ano_letivo)` |
| **Estudos de caso** (registros datados, com autor e texto) | `estudos_caso` (`aluno_id`, `ano_letivo`, `titulo`, `texto`, `data_registro`, `criado_por`) |
| **Avaliações adaptadas** (PDF ou imagem em bucket privado no Storage; por estudante, disciplina, ano letivo e trimestre; caminho relativo, nunca URL pública) | `avaliacoes` (`aluno_id`, `disciplina_id`, `ano_letivo`, `trimestre`, `titulo`, `descricao`, `aplicada_em`, `caminho_arquivo`, `nome_arquivo_original`, `tipo_mime`, `tamanho_bytes`) com `CHECK` bloqueando `http://`/`https://` |
| **Competências do ano** (competências esperadas por ano/série e disciplina) | `competencias` (`ano_serie_id`, `disciplina_id`, `codigo`, `descricao`, `ordem`, `ativo`) |
| **Escala configurável de níveis** (tabela editável: nome, ordem, descrição, ativo; sem enum nem carga inicial) | `niveis_competencia` (`nome`, `ordem`, `descricao`, `ativo`) |
| **Nível alcançado** (por estudante e competência, em ano letivo e trimestre, usando catálogo de níveis, observação opcional) | `avaliacao_competencias` (`aluno_id`, `competencia_id`, `ano_letivo`, `trimestre`, `nivel_id`, `observacao`) com unicidade `(aluno_id, competencia_id, ano_letivo, trimestre)` |
| **Relatórios** (trimestral ou anual, estudante, ano letivo, trimestre quando trimestral, quem gerou, quando e retrato dos dados usados) | `relatorios` (`aluno_id`, `tipo`, `ano_letivo`, `trimestre`, `dados_retrato`, `observacoes`, `criado_por`, `criado_em`) com `CHECK` cruzado `tipo × trimestre` |
| **Usuários autorizados** (ligado ao `auth.users`, sem papéis, acesso total) | `usuarios_autorizados` (`usuario_id`, `nome_exibicao`, `email`, `ativo`) |
| **Log de auditoria** (quem criou, alterou ou excluiu o quê e quando) | `audit_log` (`esquema`, `tabela`, `operacao`, `registro_id`, `dados_anteriores`, `dados_novos`, `usuario_id`, `criado_em`) |

---

## 3. Diagrama Entidade-Relacionamento

```mermaid
erDiagram
    auth_users {
        uuid id PK
    }

    usuarios_autorizados {
        uuid id PK
        uuid usuario_id UK
        text nome_exibicao
        text email
        boolean ativo
    }

    audit_log {
        uuid id PK
        text esquema
        text tabela
        text operacao
        uuid registro_id
        jsonb dados_anteriores
        jsonb dados_novos
        uuid usuario_id FK
        timestamptz criado_em
    }

    anos_series {
        uuid id PK
        text etapa
        text nome
        smallint ordem
        boolean ativo
    }

    disciplinas {
        uuid id PK
        text nome UK
        text codigo UK
        smallint ordem
        boolean ativo
    }

    deficiencias {
        uuid id PK
        text nome UK
        text descricao
        boolean ativo
    }

    niveis_competencia {
        uuid id PK
        text nome UK
        smallint ordem
        text descricao
        boolean ativo
    }

    alunos {
        uuid id PK
        text nome_completo
        uuid ano_serie_id FK
        text turma
        smallint ano_letivo
        text observacoes
        boolean ativo
    }

    aluno_matriculas {
        uuid id PK
        uuid aluno_id FK
        smallint ano_letivo
        uuid ano_serie_id FK
        text turma
    }

    aluno_deficiencias {
        uuid id PK
        uuid aluno_id FK
        uuid deficiencia_id FK
        text observacoes
    }

    paee {
        uuid id PK
        uuid aluno_id FK
        smallint ano_letivo
    }

    pei {
        uuid id PK
        uuid aluno_id FK
        smallint ano_letivo
    }

    estudos_caso {
        uuid id PK
        uuid aluno_id FK
        smallint ano_letivo
        text titulo
        text texto
        timestamptz data_registro
    }

    adaptacoes {
        uuid id PK
        uuid aluno_id FK
        text descricao
        timestamptz data_aplicacao
        smallint ano_letivo
        smallint trimestre
        uuid disciplina_id FK
    }

    avaliacoes {
        uuid id PK
        uuid aluno_id FK
        uuid disciplina_id FK
        smallint ano_letivo
        smallint trimestre
        text titulo
        text caminho_arquivo UK
        text tipo_mime
    }

    competencias {
        uuid id PK
        uuid ano_serie_id FK
        uuid disciplina_id FK
        text codigo
        text descricao
        smallint ordem
        boolean ativo
    }

    avaliacao_competencias {
        uuid id PK
        uuid aluno_id FK
        uuid competencia_id FK
        smallint ano_letivo
        smallint trimestre
        uuid nivel_id FK
        text observacao
    }

    relatorios {
        uuid id PK
        uuid aluno_id FK
        text tipo
        smallint ano_letivo
        smallint trimestre
        jsonb dados_retrato
    }

    auth_users ||--o| usuarios_autorizados : "autoriza"
    auth_users ||--o{ audit_log : "registra_acao"

    anos_series ||--o{ alunos : "enturmacao_atual"
    anos_series ||--o{ aluno_matriculas : "enturmacao_anual"
    anos_series ||--o{ competencias : "define"

    disciplinas ||--o{ adaptacoes : "associa_opcional"
    disciplinas ||--o{ avaliacoes : "classifica"
    disciplinas ||--o{ competencias : "agrupa"

    deficiencias ||--o{ aluno_deficiencias : "vincula"
    niveis_competencia ||--o{ avaliacao_competencias : "classifica_nivel"

    alunos ||--o{ aluno_matriculas : "possui_historico"
    alunos ||--o{ aluno_deficiencias : "possui"
    alunos ||--o{ paee : "possui_anual"
    alunos ||--o{ pei : "possui_anual"
    alunos ||--o{ estudos_caso : "possui"
    alunos ||--o{ adaptacoes : "recebe"
    alunos ||--o{ avaliacoes : "realiza"
    alunos ||--o{ avaliacao_competencias : "alcanca"
    alunos ||--o{ relatorios : "gera"

    competencias ||--o{ avaliacao_competencias : "avaliada_em"
```

> Nota: para legibilidade do diagrama, as colunas padrão de autoria (`criado_por`, `atualizado_por`, que referenciam `auth.users.id`) e timestamps (`criado_em`, `atualizado_em`) estão omitidas nas caixas do diagrama, mas detalhadas integralmente na seção 4.

---

## 4. Detalhamento das tabelas

Todas as 17 tabelas ficam no esquema `public` e têm `ROW LEVEL SECURITY` habilitado.

### 4.1. `usuarios_autorizados` (Migration 01)
Lista fechada de usuários autenticados pelo Supabase Auth autorizados a operar a plataforma (Ana Karla e equipe de TI). Não existem papéis: todos os ativos têm acesso total.

| Coluna | Tipo | Obrigatória | Padrão | Significado |
|---|---|---|---|---|
| `id` | `uuid` | Sim (PK) | `gen_random_uuid()` | Identificador único do registro de autorização |
| `usuario_id` | `uuid` | Sim (UK, FK → `auth.users.id`) | — | Identificador do usuário no Supabase Auth (relação 1:1) |
| `nome_exibicao` | `text` | Sim | — | Nome amigável exibido na interface (ex.: autor de estudos de caso e relatórios) |
| `email` | `text` | Sim | — | E-mail de identificação do usuário (validado com `@`) |
| `ativo` | `boolean` | Sim | `true` | Indica se o acesso do usuário está ativo (`false` suspende o acesso sem apagar histórico) |
| `criado_por` | `uuid` | Não (FK → `auth.users.id`) | `auth.uid()` | Usuário que cadastrou esta autorização (opcional para permitir o bootstrap inicial pela TI) |
| `atualizado_por` | `uuid` | Não (FK → `auth.users.id`) | `auth.uid()` | Último usuário que alterou este registro |
| `criado_em` | `timestamptz` | Sim | `now()` | Data e hora da criação do registro |
| `atualizado_em` | `timestamptz` | Sim | `now()` | Data e hora da última atualização (mantida por gatilho) |

**Restrições e índices relevantes:** `UNIQUE (usuario_id)`; `CHECK` impedindo `nome_exibicao` vazio e exigindo `@` em `email`; índice parcial `(usuario_id) WHERE ativo = true` para leitura rápida nas policies de RLS (B2); índice em `lower(btrim(email))`; índices nas FKs `criado_por` e `atualizado_por`.

---

### 4.2. `audit_log` (Migration 01)
Trilha imutável de auditoria (LGPD) registrando criações, alterações e exclusões. É preenchida automaticamente:
1. pelo gatilho `private.registrar_audit_log()` em todas as 16 tabelas do esquema `public` (exceto a própria `audit_log`), ignorando `UPDATE` sem mudança efetiva; e
2. pelo gatilho `AFTER DELETE` `avaliacoes_adaptadas_registrar_exclusao_audit_log` em `storage.objects` (`private.registrar_exclusao_storage_avaliacoes()`), registrando toda remoção de arquivo do bucket `avaliacoes-adaptadas` (`esquema = 'storage'`, `tabela = 'objects'`, `operacao = 'DELETE'`).

Pela API, `audit_log` é somente leitura para usuários autorizados ativos.

| Coluna | Tipo | Obrigatória | Padrão | Significado |
|---|---|---|---|---|
| `id` | `uuid` | Sim (PK) | `gen_random_uuid()` | Identificador único do evento de auditoria |
| `esquema` | `text` | Sim | `'public'` | Esquema da tabela auditada (ex.: `public` ou `storage`) |
| `tabela` | `text` | Sim | — | Nome da tabela afetada pela operação |
| `operacao` | `text` | Sim | — | Tipo da operação: `'INSERT'`, `'UPDATE'` ou `'DELETE'` |
| `registro_id` | `uuid` | Não | — | Identificador (`id`) do registro afetado, quando aplicável |
| `dados_anteriores` | `jsonb` | Não | — | Retrato da linha antes da operação (obrigatório em `UPDATE` e `DELETE`; nulo em `INSERT`) |
| `dados_novos` | `jsonb` | Não | — | Retrato da linha após a operação (obrigatório em `INSERT` e `UPDATE`; nulo em `DELETE`) |
| `usuario_id` | `uuid` | Não (FK → `auth.users.id`) | `auth.uid()` | Usuário que realizou a ação (nulo se originada por rotina interna/migração ou se a conta for removida) |
| `criado_em` | `timestamptz` | Sim | `now()` | Data e hora exatas em que a operação ocorreu |

**Restrições e índices relevantes:** `CHECK` garantindo `operacao IN ('INSERT', 'UPDATE', 'DELETE')` e coerência entre `operacao`, `dados_anteriores` e `dados_novos`; índices em `(tabela, registro_id)`, `(usuario_id)` e `(criado_em DESC)`.

---

### 4.3. `anos_series` (Migration 02)
Catálogo de anos e séries organizados por etapa de ensino. Já vem preenchido com os 12 itens estruturais inequívocos (1º ao 5º ano do Fundamental I, 6º ao 9º ano do Fundamental II e 1ª à 3ª série do Ensino Médio); a faixa de `ordem` `1..10` fica livre para a Educação Infantil assim que a nomenclatura da escola for confirmada.

| Coluna | Tipo | Obrigatória | Padrão | Significado |
|---|---|---|---|---|
| `id` | `uuid` | Sim (PK) | `gen_random_uuid()` | Identificador único do ano/série |
| `etapa` | `text` | Sim | — | Etapa de ensino: `'educacao_infantil'`, `'fundamental_1'`, `'fundamental_2'` ou `'ensino_medio'` |
| `nome` | `text` | Sim | — | Rótulo exibido na interface (ex.: `'3º Ano'`, `'1ª Série'`) |
| `ordem` | `smallint` | Sim | — | Ordem pedagógica crescente de exibição (`> 0`) |
| `ativo` | `boolean` | Sim | `true` | Indica se o ano/série está disponível para novos cadastros |
| `criado_por` | `uuid` | Não (FK → `auth.users.id`) | `auth.uid()` | Usuário que cadastrou o item (nulo na carga estrutural da migration) |
| `atualizado_por` | `uuid` | Não (FK → `auth.users.id`) | `auth.uid()` | Último usuário que editou o item |
| `criado_em` | `timestamptz` | Sim | `now()` | Data e hora da criação |
| `atualizado_em` | `timestamptz` | Sim | `now()` | Data e hora da última atualização |

**Restrições e índices relevantes:** `UNIQUE (etapa, nome)` e índice único case-insensitive `(etapa, lower(btrim(nome)))`; `CHECK` nos 4 códigos de `etapa`, `nome` não vazio e `ordem > 0`; índices em `(etapa, ordem)`, `(ativo, ordem)`, `criado_por` e `atualizado_por`.

---

### 4.4. `disciplinas` (Migration 02)
Catálogo editável de disciplinas / componentes curriculares. Inicia vazio na migration.

| Coluna | Tipo | Obrigatória | Padrão | Significado |
|---|---|---|---|---|
| `id` | `uuid` | Sim (PK) | `gen_random_uuid()` | Identificador único da disciplina |
| `nome` | `text` | Sim (UK) | — | Nome da disciplina (ex.: Língua Portuguesa, Matemática) |
| `codigo` | `text` | Não (UK) | — | Sigla ou código curto opcional (ex.: `PORT`, `MAT`) |
| `ordem` | `smallint` | Sim | `1` | Ordem de exibição nas telas e relatórios (`> 0`) |
| `ativo` | `boolean` | Sim | `true` | Indica se a disciplina está ativa para seleção |
| `criado_por` | `uuid` | Não (FK → `auth.users.id`) | `auth.uid()` | Usuário que criou a disciplina |
| `atualizado_por` | `uuid` | Não (FK → `auth.users.id`) | `auth.uid()` | Último usuário que alterou a disciplina |
| `criado_em` | `timestamptz` | Sim | `now()` | Data e hora da criação |
| `atualizado_em` | `timestamptz` | Sim | `now()` | Data e hora da última atualização |

**Restrições e índices relevantes:** `UNIQUE (nome)`, `UNIQUE (codigo)` e índice único `lower(btrim(nome))`; `CHECK` para `nome` não vazio, `codigo` não vazio quando informado e `ordem > 0`; índices em `(ativo, ordem)`, `criado_por` e `atualizado_por`.

---

### 4.5. `deficiencias` (Migration 02)
Catálogo editável de deficiências, transtornos e necessidades educacionais específicas. Inicia vazio na migration.

| Coluna | Tipo | Obrigatória | Padrão | Significado |
|---|---|---|---|---|
| `id` | `uuid` | Sim (PK) | `gen_random_uuid()` | Identificador único da deficiência/necessidade |
| `nome` | `text` | Sim (UK) | — | Nome da deficiência ou necessidade específica |
| `descricao` | `text` | Não | — | Descrição complementar opcional definida pela equipe de AEE |
| `ativo` | `boolean` | Sim | `true` | Indica se o item está ativo para novos vínculos |
| `criado_por` | `uuid` | Não (FK → `auth.users.id`) | `auth.uid()` | Usuário que cadastrou o item |
| `atualizado_por` | `uuid` | Não (FK → `auth.users.id`) | `auth.uid()` | Último usuário que editou o item |
| `criado_em` | `timestamptz` | Sim | `now()` | Data e hora da criação |
| `atualizado_em` | `timestamptz` | Sim | `now()` | Data e hora da última atualização |

**Restrições e índices relevantes:** `UNIQUE (nome)` e índice único `lower(btrim(nome))`; `CHECK` para `nome` não vazio; índices em `(ativo, nome)`, `criado_por` e `atualizado_por`.

---

### 4.6. `niveis_competencia` (Migration 02)
Escala configurável de níveis de desempenho nas competências (Decisão 1). Não utiliza `enum` nem lista fixa, e inicia vazia para que a professora Ana Karla defina exatamente os níveis que utiliza.

| Coluna | Tipo | Obrigatória | Padrão | Significado |
|---|---|---|---|---|
| `id` | `uuid` | Sim (PK) | `gen_random_uuid()` | Identificador único do nível |
| `nome` | `text` | Sim (UK) | — | Nome do nível definido pela professora de AEE |
| `ordem` | `smallint` | Sim | — | Ordem crescente na escala de evolução (`>= 0`) |
| `descricao` | `text` | Não | — | Explicação do critério pedagógico daquele nível |
| `ativo` | `boolean` | Sim | `true` | Indica se o nível pode ser escolhido em novas avaliações |
| `criado_por` | `uuid` | Não (FK → `auth.users.id`) | `auth.uid()` | Usuário que cadastrou o nível |
| `atualizado_por` | `uuid` | Não (FK → `auth.users.id`) | `auth.uid()` | Último usuário que editou o nível |
| `criado_em` | `timestamptz` | Sim | `now()` | Data e hora da criação |
| `atualizado_em` | `timestamptz` | Sim | `now()` | Data e hora da última atualização |

**Restrições e índices relevantes:** `UNIQUE (nome)` e índice único `lower(btrim(nome))`; `CHECK` para `nome` não vazio e `ordem >= 0`; índices em `(ativo, ordem)`, `criado_por` e `atualizado_por`.

---

### 4.7. `alunos` (Migration 03)
Cadastro principal de cada estudante atendido pelo AEE, contendo sua enturmação vigente. A etapa de ensino é obtida pela relação com `anos_series` (evitando inconsistência entre etapa e ano/série).

| Coluna | Tipo | Obrigatória | Padrão | Significado |
|---|---|---|---|---|
| `id` | `uuid` | Sim (PK) | `gen_random_uuid()` | Identificador permanente do estudante em todos os anos letivos |
| `nome_completo` | `text` | Sim | — | Nome completo do estudante |
| `ano_serie_id` | `uuid` | Sim (FK → `anos_series.id`) | — | Ano/série atual do estudante (que também define sua `etapa`) |
| `turma` | `text` | Sim | — | Identificação da turma atual (ex.: `'A'`, `'B'`, `'Manhã'`) |
| `ano_letivo` | `smallint` | Sim | — | Ano letivo vigente desta enturmação (entre `2000` e `2100`) |
| `observacoes` | `text` | Não | — | Observações gerais opcionais do cadastro |
| `ativo` | `boolean` | Sim | `true` | Permite arquivar estudantes egressos/transferidos mantendo todo o histórico |
| `criado_por` | `uuid` | Sim (FK → `auth.users.id`) | `auth.uid()` | Usuário que cadastrou o estudante |
| `atualizado_por` | `uuid` | Não (FK → `auth.users.id`) | `auth.uid()` | Último usuário que atualizou o cadastro |
| `criado_em` | `timestamptz` | Sim | `now()` | Data e hora do cadastro |
| `atualizado_em` | `timestamptz` | Sim | `now()` | Data e hora da última alteração |

**Restrições, índices e gatilhos relevantes:** `CHECK` impedindo `nome_completo`/`turma` vazios e restringindo `ano_letivo` entre `2000` e `2100`; índices em `(ano_serie_id)`, `(ano_letivo, ano_serie_id, turma)`, `(ativo, nome_completo)`, `criado_por` e `atualizado_por`; gatilho `alunos_sincronizar_matricula` mantém `aluno_matriculas` atualizada automaticamente.

---

### 4.8. `aluno_matriculas` (Migration 03)
Histórico anual de enturmação (ano/série e turma) de cada estudante. Garante que, ao virar o ano letivo e atualizar `alunos`, os anos anteriores continuem mostrando exatamente em qual ano/série e turma o estudante estava — essencial para consultar competências esperadas e relatórios de anos passados.

| Coluna | Tipo | Obrigatória | Padrão | Significado |
|---|---|---|---|---|
| `id` | `uuid` | Sim (PK) | `gen_random_uuid()` | Identificador único do registro anual de enturmação |
| `aluno_id` | `uuid` | Sim (FK → `alunos.id`) | — | Estudante ao qual a matrícula anual pertence |
| `ano_letivo` | `smallint` | Sim | — | Ano letivo correspondente (entre `2000` e `2100`) |
| `ano_serie_id` | `uuid` | Sim (FK → `anos_series.id`) | — | Ano/série cursado pelo estudante naquele ano letivo |
| `turma` | `text` | Sim | — | Turma cursada pelo estudante naquele ano letivo |
| `criado_por` | `uuid` | Sim (FK → `auth.users.id`) | `auth.uid()` | Usuário responsável pelo registro |
| `atualizado_por` | `uuid` | Não (FK → `auth.users.id`) | `auth.uid()` | Último usuário que ajustou o registro |
| `criado_em` | `timestamptz` | Sim | `now()` | Data e hora de criação |
| `atualizado_em` | `timestamptz` | Sim | `now()` | Data e hora da última atualização |

**Restrições e índices relevantes:** `UNIQUE (aluno_id, ano_letivo)` (uma enturmação por estudante/ano); `CHECK` para `ano_letivo` (`2000..2100`) e `turma` não vazia; índices em `(ano_serie_id)`, `(ano_letivo, ano_serie_id)`, `criado_por` e `atualizado_por`.

---

### 4.9. `aluno_deficiencias` (Migration 03)
Ligação N:N entre estudantes e o catálogo de deficiências/necessidades. Permite associar quantas necessidades forem pertinentes ao mesmo estudante sem duplicidade.

| Coluna | Tipo | Obrigatória | Padrão | Significado |
|---|---|---|---|---|
| `id` | `uuid` | Sim (PK) | `gen_random_uuid()` | Identificador único do vínculo |
| `aluno_id` | `uuid` | Sim (FK → `alunos.id`) | — | Estudante vinculado |
| `deficiencia_id` | `uuid` | Sim (FK → `deficiencias.id`) | — | Deficiência/necessidade do catálogo |
| `observacoes` | `text` | Não | — | Detalhes específicos da necessidade para este estudante |
| `criado_por` | `uuid` | Sim (FK → `auth.users.id`) | `auth.uid()` | Usuário que criou o vínculo |
| `atualizado_por` | `uuid` | Não (FK → `auth.users.id`) | `auth.uid()` | Último usuário que alterou o vínculo |
| `criado_em` | `timestamptz` | Sim | `now()` | Data e hora da criação |
| `atualizado_em` | `timestamptz` | Sim | `now()` | Data e hora da última atualização |

**Restrições e índices relevantes:** `UNIQUE (aluno_id, deficiencia_id)`; índices em `(deficiencia_id)` (filtro da lista de estudantes por necessidade), `criado_por` e `atualizado_por`.

---

### 4.10. `paee` (Migration 04)
Plano de Atendimento Educacional Especializado — exatamente **um por estudante e por ano letivo**. Conforme a Decisão 2, contém apenas as colunas estruturais nesta etapa; as seções de conteúdo do modelo oficial da Ana Karla entrarão em migration aditiva futura (`B1b`).

| Coluna | Tipo | Obrigatória | Padrão | Significado |
|---|---|---|---|---|
| `id` | `uuid` | Sim (PK) | `gen_random_uuid()` | Identificador único do PAEE |
| `aluno_id` | `uuid` | Sim (FK → `alunos.id`) | — | Estudante ao qual o plano pertence |
| `ano_letivo` | `smallint` | Sim | — | Ano letivo de vigência do PAEE (entre `2000` e `2100`) |
| `criado_por` | `uuid` | Sim (FK → `auth.users.id`) | `auth.uid()` | Usuário autor do plano |
| `atualizado_por` | `uuid` | Não (FK → `auth.users.id`) | `auth.uid()` | Último usuário que editou o plano |
| `criado_em` | `timestamptz` | Sim | `now()` | Data e hora da criação |
| `atualizado_em` | `timestamptz` | Sim | `now()` | Data e hora da última atualização |

**Restrições e índices relevantes:** `UNIQUE (aluno_id, ano_letivo)`; `CHECK` para `ano_letivo` (`2000..2100`); índices em `(ano_letivo)`, `criado_por` e `atualizado_por`.

---

### 4.11. `pei` (Migration 04)
Plano Educacional Individualizado — exatamente **um por estudante e por ano letivo**. Assim como `paee`, segue a Decisão 2 (colunas de conteúdo entram na `B1b`).

| Coluna | Tipo | Obrigatória | Padrão | Significado |
|---|---|---|---|---|
| `id` | `uuid` | Sim (PK) | `gen_random_uuid()` | Identificador único do PEI |
| `aluno_id` | `uuid` | Sim (FK → `alunos.id`) | — | Estudante ao qual o plano pertence |
| `ano_letivo` | `smallint` | Sim | — | Ano letivo de vigência do PEI (entre `2000` e `2100`) |
| `criado_por` | `uuid` | Sim (FK → `auth.users.id`) | `auth.uid()` | Usuário autor do plano |
| `atualizado_por` | `uuid` | Não (FK → `auth.users.id`) | `auth.uid()` | Último usuário que editou o plano |
| `criado_em` | `timestamptz` | Sim | `now()` | Data e hora da criação |
| `atualizado_em` | `timestamptz` | Sim | `now()` | Data e hora da última atualização |

**Restrições e índices relevantes:** `UNIQUE (aluno_id, ano_letivo)`; `CHECK` para `ano_letivo` (`2000..2100`); índices em `(ano_letivo)`, `criado_por` e `atualizado_por`.

---

### 4.12. `estudos_caso` (Migration 04)
Registros cronológicos de estudo de caso por estudante, com data, autoria e texto livre.

| Coluna | Tipo | Obrigatória | Padrão | Significado |
|---|---|---|---|---|
| `id` | `uuid` | Sim (PK) | `gen_random_uuid()` | Identificador único do estudo de caso |
| `aluno_id` | `uuid` | Sim (FK → `alunos.id`) | — | Estudante ao qual o estudo de caso se refere |
| `ano_letivo` | `smallint` | Não | — | Ano letivo opcional para agrupar/filtrar por ano (`2000..2100`) |
| `titulo` | `text` | Não | — | Título ou assunto resumido opcional do registro |
| `texto` | `text` | Sim | — | Conteúdo completo do estudo de caso |
| `data_registro` | `timestamptz` | Sim | `now()` | Data e hora do atendimento/registro do estudo de caso |
| `criado_por` | `uuid` | Sim (FK → `auth.users.id`) | `auth.uid()` | Usuário autor do registro |
| `atualizado_por` | `uuid` | Não (FK → `auth.users.id`) | `auth.uid()` | Último usuário que editou o registro |
| `criado_em` | `timestamptz` | Sim | `now()` | Data e hora da criação no sistema |
| `atualizado_em` | `timestamptz` | Sim | `now()` | Data e hora da última atualização |

**Restrições e índices relevantes:** `CHECK` para `texto` não vazio, `titulo` não vazio quando informado e `ano_letivo` (`2000..2100`) quando informado; índices em `(aluno_id, data_registro DESC)`, `(ano_letivo)`, `criado_por` e `atualizado_por`.

---

### 4.13. `adaptacoes` (Migration 05)
Adaptações pedagógicas realizadas para cada estudante. O relatório trimestral consulta as adaptações associadas ao estudante no ano letivo e trimestre.

| Coluna | Tipo | Obrigatória | Padrão | Significado |
|---|---|---|---|---|
| `id` | `uuid` | Sim (PK) | `gen_random_uuid()` | Identificador único da adaptação |
| `aluno_id` | `uuid` | Sim (FK → `alunos.id`) | — | Estudante que recebeu a adaptação |
| `descricao` | `text` | Sim | — | Descrição da adaptação aplicada |
| `data_aplicacao` | `timestamptz` | Sim | `now()` | Data e hora em que a adaptação foi realizada/registrada |
| `ano_letivo` | `smallint` | Sim | — | Ano letivo em que a adaptação ocorreu (`2000..2100`) |
| `trimestre` | `smallint` | Não | — | Trimestre opcional (`1`, `2` ou `3`), preenchido quando fizer sentido |
| `disciplina_id` | `uuid` | Não (FK → `disciplinas.id`) | — | Disciplina opcional associada à adaptação |
| `criado_por` | `uuid` | Sim (FK → `auth.users.id`) | `auth.uid()` | Usuário que registrou a adaptação |
| `atualizado_por` | `uuid` | Não (FK → `auth.users.id`) | `auth.uid()` | Último usuário que editou o registro |
| `criado_em` | `timestamptz` | Sim | `now()` | Data e hora da criação |
| `atualizado_em` | `timestamptz` | Sim | `now()` | Data e hora da última atualização |

**Restrições e índices relevantes:** `CHECK` para `descricao` não vazia, `ano_letivo` (`2000..2100`) e `trimestre IS NULL OR trimestre BETWEEN 1 AND 3`; índices em `(aluno_id, ano_letivo, trimestre)`, `(disciplina_id)`, `(ano_letivo, trimestre)`, `criado_por` e `atualizado_por`.

---

### 4.14. `avaliacoes` (Migration 05)
Histórico de avaliações adaptadas (arquivos PDF ou imagem) guardadas no bucket privado do Supabase Storage, formando a linha do tempo entre disciplinas e anos letivos.

| Coluna | Tipo | Obrigatória | Padrão | Significado |
|---|---|---|---|---|
| `id` | `uuid` | Sim (PK) | `gen_random_uuid()` | Identificador único da avaliação |
| `aluno_id` | `uuid` | Sim (FK → `alunos.id`) | — | Estudante avaliado |
| `disciplina_id` | `uuid` | Sim (FK → `disciplinas.id`) | — | Disciplina da avaliação |
| `ano_letivo` | `smallint` | Sim | — | Ano letivo da avaliação (`2000..2100`) |
| `trimestre` | `smallint` | Sim | — | Trimestre da avaliação (`1`, `2` ou `3`) |
| `titulo` | `text` | Sim | — | Título/identificação da avaliação ou atividade adaptada |
| `descricao` | `text` | Não | — | Observações pedagógicas opcionais sobre a atividade/avaliação |
| `aplicada_em` | `timestamptz` | Sim | `now()` | Data e hora de aplicação ou registro da avaliação |
| `caminho_arquivo` | `text` | Sim (UK) | — | Caminho relativo do objeto no bucket privado do Storage (nunca URL pública) |
| `nome_arquivo_original` | `text` | Sim | — | Nome original do arquivo enviado para exibição/download amigável |
| `tipo_mime` | `text` | Sim | — | Tipo MIME aceito: `'application/pdf'`, `'image/jpeg'`, `'image/png'` ou `'image/webp'` |
| `tamanho_bytes` | `bigint` | Não | — | Tamanho do arquivo em bytes (`> 0` quando informado) |
| `criado_por` | `uuid` | Sim (FK → `auth.users.id`) | `auth.uid()` | Usuário que enviou o registro |
| `atualizado_por` | `uuid` | Não (FK → `auth.users.id`) | `auth.uid()` | Último usuário que editou os metadados |
| `criado_em` | `timestamptz` | Sim | `now()` | Data e hora da criação |
| `atualizado_em` | `timestamptz` | Sim | `now()` | Data e hora da última atualização |

**Bucket privado e convenção de caminho no Storage (implementado na B2):**
- **Nome do bucket:** `avaliacoes-adaptadas` (`public = false`, limite `10 MiB` / `10.485.760` bytes, tipos `application/pdf`, `image/jpeg`, `image/png`, `image/webp`).
- **Padrão do caminho (`caminho_arquivo`):** `<aluno_id>/<ano_letivo>/t<trimestre>/<uuid_arquivo>.<ext>`
- **Leitura:** exclusivamente via **URL assinada de curta duração** (`supabase.storage.from('avaliacoes-adaptadas').createSignedUrl(caminho_arquivo, 60)`). URLs públicas são bloqueadas pelo bucket privado, e a restrição `CHECK` em `caminho_arquivo` impede gravar URLs (`http://`, `https://`) ou caminhos com barra inicial (`/`).

**Restrições e índices relevantes:** `UNIQUE (caminho_arquivo)`; `CHECK` para `ano_letivo` (`2000..2100`), `trimestre` (`1..3`), `titulo`/`nome_arquivo_original` não vazios, `caminho_arquivo` relativo sem protocolo HTTP(S), `tipo_mime` restrito a PDF/imagens e `tamanho_bytes > 0`; índices em `(aluno_id, ano_letivo, trimestre)`, `(aluno_id, disciplina_id, ano_letivo)`, `(disciplina_id)`, `(ano_letivo, trimestre)`, `criado_por` e `atualizado_por`.

---

### 4.15. `competencias` (Migration 06)
Catálogo de competências curriculares esperadas por ano/série e disciplina.

| Coluna | Tipo | Obrigatória | Padrão | Significado |
|---|---|---|---|---|
| `id` | `uuid` | Sim (PK) | `gen_random_uuid()` | Identificador único da competência |
| `ano_serie_id` | `uuid` | Sim (FK → `anos_series.id`) | — | Ano/série em que esta competência é esperada |
| `disciplina_id` | `uuid` | Sim (FK → `disciplinas.id`) | — | Disciplina à qual a competência pertence |
| `codigo` | `text` | Não | — | Código curricular opcional (ex.: BNCC ou código interno do colégio) |
| `descricao` | `text` | Sim | — | Enunciado da competência esperada |
| `ordem` | `smallint` | Sim | `1` | Ordem de exibição dentro do par ano/série + disciplina (`> 0`) |
| `ativo` | `boolean` | Sim | `true` | Permite desativar competências antigas sem apagar avaliações históricas |
| `criado_por` | `uuid` | Sim (FK → `auth.users.id`) | `auth.uid()` | Usuário que cadastrou a competência |
| `atualizado_por` | `uuid` | Não (FK → `auth.users.id`) | `auth.uid()` | Último usuário que editou a competência |
| `criado_em` | `timestamptz` | Sim | `now()` | Data e hora da criação |
| `atualizado_em` | `timestamptz` | Sim | `now()` | Data e hora da última atualização |

**Restrições e índices relevantes:** índice único parcial `(ano_serie_id, disciplina_id, lower(btrim(codigo))) WHERE codigo IS NOT NULL`; `CHECK` para `descricao` não vazia, `codigo` não vazio quando informado e `ordem > 0`; índices em `(ano_serie_id, disciplina_id, ordem)`, `(disciplina_id)`, `criado_por` e `atualizado_por`.

---

### 4.16. `avaliacao_competencias` (Migration 06)
Registro do nível alcançado por cada estudante em cada competência esperada, por ano letivo e trimestre, utilizando a escala configurável `niveis_competencia`.

| Coluna | Tipo | Obrigatória | Padrão | Significado |
|---|---|---|---|---|
| `id` | `uuid` | Sim (PK) | `gen_random_uuid()` | Identificador único do registro |
| `aluno_id` | `uuid` | Sim (FK → `alunos.id`) | — | Estudante avaliado |
| `competencia_id` | `uuid` | Sim (FK → `competencias.id`) | — | Competência avaliada |
| `ano_letivo` | `smallint` | Sim | — | Ano letivo da avaliação (`2000..2100`) |
| `trimestre` | `smallint` | Sim | — | Trimestre da avaliação (`1`, `2` ou `3`) |
| `nivel_id` | `uuid` | Sim (FK → `niveis_competencia.id`) | — | Nível alcançado no catálogo configurável de níveis |
| `observacao` | `text` | Não | — | Observação pedagógica opcional sobre o desempenho ou eficácia da adaptação |
| `criado_por` | `uuid` | Sim (FK → `auth.users.id`) | `auth.uid()` | Usuário que registrou a avaliação |
| `atualizado_por` | `uuid` | Não (FK → `auth.users.id`) | `auth.uid()` | Último usuário que atualizou o nível/observação |
| `criado_em` | `timestamptz` | Sim | `now()` | Data e hora da criação |
| `atualizado_em` | `timestamptz` | Sim | `now()` | Data e hora da última atualização |

**Restrições e índices relevantes:** `UNIQUE (aluno_id, competencia_id, ano_letivo, trimestre)` (um registro por estudante, competência, ano e trimestre, formando a curva evolutiva entre T1, T2 e T3); `CHECK` para `ano_letivo` (`2000..2100`) e `trimestre` (`1..3`); índices em `(aluno_id, ano_letivo, trimestre)`, `(competencia_id)`, `(nivel_id)`, `criado_por` e `atualizado_por`.

---

### 4.17. `relatorios` (Migration 07)
Registro histórico de cada relatório trimestral ou anual emitido para um estudante, preservando o retrato (`jsonb`) dos dados usados no momento da geração.

| Coluna | Tipo | Obrigatória | Padrão | Significado |
|---|---|---|---|---|
| `id` | `uuid` | Sim (PK) | `gen_random_uuid()` | Identificador único do relatório gerado |
| `aluno_id` | `uuid` | Sim (FK → `alunos.id`) | — | Estudante objeto do relatório |
| `tipo` | `text` | Sim | — | Tipo do relatório: `'trimestral'` ou `'anual'` |
| `ano_letivo` | `smallint` | Sim | — | Ano letivo de referência (`2000..2100`) |
| `trimestre` | `smallint` | Condicional | — | Trimestre (`1`, `2` ou `3`): **obrigatório** quando `tipo = 'trimestral'` e **obrigatoriamente nulo** quando `tipo = 'anual'` |
| `dados_retrato` | `jsonb` | Sim | `'{}'::jsonb` | Retrato estruturado (objeto JSON) dos dados consolidados no instante da emissão (formato detalhado na Fase 3 / tarefa B4) |
| `observacoes` | `text` | Não | — | Considerações ou síntese textual opcional incluída na emissão |
| `criado_por` | `uuid` | Sim (FK → `auth.users.id`) | `auth.uid()` | Usuário que gerou o relatório |
| `atualizado_por` | `uuid` | Não (FK → `auth.users.id`) | `auth.uid()` | Último usuário que alterou observações/metadados do registro |
| `criado_em` | `timestamptz` | Sim | `now()` | Data e hora em que o relatório foi gerado |
| `atualizado_em` | `timestamptz` | Sim | `now()` | Data e hora da última atualização |

**Restrições e índices relevantes:** `CHECK` garantindo `tipo IN ('trimestral', 'anual')`, coerência cruzada `(tipo = 'trimestral' AND trimestre IS NOT NULL) OR (tipo = 'anual' AND trimestre IS NULL)`, `trimestre` entre `1` e `3` quando preenchido, `ano_letivo` (`2000..2100`) e `jsonb_typeof(dados_retrato) = 'object'`; índices em `(aluno_id, ano_letivo, tipo, trimestre)`, `(ano_letivo, tipo)`, `criado_por` e `atualizado_por`.

---

## 5. Regras de exclusão (`ON DELETE`) e protocolo seguro

Todas as chaves estrangeiras tiveram seu comportamento `ON DELETE` escolhido explicitamente para proteger dados sensíveis (LGPD), evitar registros órfãos e impedir arquivos esquecidos no Storage.

### 5.1. Matriz de chaves estrangeiras e justificativas

| Origem (tabela.coluna) | Destino | Regra `ON DELETE` | Justificativa |
|---|---|---|---|
| `usuarios_autorizados.usuario_id` | `auth.users.id` | `CASCADE` | Se uma conta for removida do Supabase Auth, sua entrada na lista de autorizados não deve permanecer órfã. |
| `audit_log.usuario_id` | `auth.users.id` | `SET NULL` | A trilha de auditoria LGPD precisa sobreviver intacta mesmo que uma conta de autenticação seja removida no futuro. |
| `*.criado_por` em catálogos e `usuarios_autorizados` | `auth.users.id` | `SET NULL` | Itens de catálogo e lista de acesso não dependem da permanência vitalícia da conta de quem os cadastrou. |
| `*.criado_por` nas tabelas de negócio (`alunos`, `aluno_matriculas`, `aluno_deficiencias`, `paee`, `pei`, `estudos_caso`, `adaptacoes`, `avaliacoes`, `competencias`, `avaliacao_competencias`, `relatorios`) | `auth.users.id` | `RESTRICT` | Impede a exclusão acidental de uma conta de usuário que seja autora de documentos pedagógicos/clínicos (PAEE, PEI, estudos de caso, relatórios). Para revogar acesso de um profissional, a TI desativa `usuarios_autorizados.ativo = false` sem apagar a conta. |
| `*.atualizado_por` (todas as tabelas com a coluna) | `auth.users.id` | `SET NULL` | Preserva o registro principal caso a conta do último editor seja removida (sem violar integridade). |
| `alunos.ano_serie_id`, `aluno_matriculas.ano_serie_id`, `competencias.ano_serie_id` | `anos_series.id` | `RESTRICT` | Impede apagar um ano/série já utilizado por estudantes ou competências. Itens descontinuados devem ser marcados como `ativo = false`. |
| `adaptacoes.disciplina_id`, `avaliacoes.disciplina_id`, `competencias.disciplina_id` | `disciplinas.id` | `RESTRICT` | Protege o histórico de avaliações, adaptações e competências contra exclusão de disciplina em uso. Usar `ativo = false` para desativar. |
| `aluno_deficiencias.deficiencia_id` | `deficiencias.id` | `RESTRICT` | Impede apagar do catálogo uma necessidade já vinculada a estudantes. Usar `ativo = false` para desativar. |
| `avaliacao_competencias.nivel_id` | `niveis_competencia.id` | `RESTRICT` | Impede apagar um nível da escala já usado em avaliações históricas. Usar `ativo = false` para aposentá-lo. |
| `avaliacao_competencias.competencia_id` | `competencias.id` | `RESTRICT` | Impede apagar uma competência que já possui histórico de níveis alcançados. Usar `ativo = false`. |
| `aluno_matriculas.aluno_id`, `aluno_deficiencias.aluno_id`, `paee.aluno_id`, `pei.aluno_id`, `estudos_caso.aluno_id`, `adaptacoes.aluno_id`, `avaliacao_competencias.aluno_id`, `relatorios.aluno_id` | `alunos.id` | `CASCADE` | Ao confirmar a exclusão definitiva de um estudante, todos os seus registros textuais/relacionais dependentes são removidos atomicamente pelo banco, sem deixar linhas órfãs. |
| **`avaliacoes.aluno_id`** | **`alunos.id`** | **`RESTRICT`** | **Proteção ativa contra arquivos esquecidos no Storage (LGPD):** como o Postgres não remove arquivos no bucket do Supabase Storage em cascata, o banco bloqueia a exclusão direta de `alunos` enquanto existirem registros em `avaliacoes`. |

### 5.2. Protocolo obrigatório na interface para excluir um estudante ou avaliação

1. **Preferir inativação para estudantes egressos/transferidos:** atualizar `alunos.ativo = false` preserva todo o histórico pedagógico e os arquivos no Storage.
2. **Exclusão definitiva de uma avaliação (`avaliacoes`):**
   1. Remover o arquivo no bucket privado via Supabase Storage API (`supabase.storage.from('avaliacoes-adaptadas').remove([avaliacao.caminho_arquivo])`). *(O Supabase bloqueia `DELETE` direto em `storage.objects` via SQL pelo gatilho `storage.protect_delete()`; a remoção precisa ocorrer pela Storage API.)*
   2. Somente após confirmação da remoção no Storage, executar `DELETE FROM avaliacoes WHERE id = ...`.
3. **Exclusão definitiva de um estudante (`alunos`, com confirmação na tela O3):**
   1. Consultar todos os `caminho_arquivo` em `avaliacoes` pertencentes ao `aluno_id`.
   2. Se houver arquivos: removê-los em lote via `supabase.storage.from('avaliacoes-adaptadas').remove(caminhos)` e, em seguida, excluir as linhas correspondentes em `avaliacoes`.
   3. Executar `DELETE FROM alunos WHERE id = <aluno_id>`. O banco removerá automaticamente em cascata `aluno_matriculas`, `aluno_deficiencias`, `paee`, `pei`, `estudos_caso`, `adaptacoes`, `avaliacao_competencias` e `relatorios`, garantindo **zero registros órfãos no banco e zero arquivos esquecidos no Storage**.

---

## 6. Segurança e acesso

### 6.1. Matriz de permissões por perfil

A autorização é avaliada pela função `private.usuario_autorizado()` (`SECURITY DEFINER`, `STABLE`, `SET search_path = ''`, fora dos esquemas expostos pela Data API), invocada como `(select private.usuario_autorizado())` em todas as policies de RLS.

| Perfil | 15 tabelas pedagógicas e catálogos | `usuarios_autorizados` | `audit_log` | Bucket `avaliacoes-adaptadas` (Storage) | RPC `public.arquivos_sem_registro` | Tempo real (Broadcast privado em `realtime.messages`) |
|---|---|---|---|---|---|---|
| **Anônimo (`anon`)** | Sem nenhum privilégio no esquema `public` (erro `42501` / HTTP `401`) | Bloqueado | Bloqueado | Bloqueado (nem URL pública funciona) | Sem `EXECUTE` (`42501` / HTTP `401`) | Entrada no canal recusada; 0 eventos (nem avisos vazios) |
| **Autenticado não autorizado** (sem linha em `usuarios_autorizados`) | Leitura vazia (`[]`); escrita negada (`42501` / HTTP `403`) | Leitura vazia; escrita negada | Leitura vazia; escrita negada | Bloqueado (upload, leitura, URL assinada, alteração e remoção negados) | Retorna `[]` (0 linhas) | Entrada no canal recusada; 0 eventos (nem `DELETE`) |
| **Autorizado inativo** (`usuarios_autorizados.ativo = false`) | Leitura vazia (`[]`); escrita negada (corte imediato) | Leitura vazia; escrita negada | Leitura vazia; escrita negada | Bloqueado imediatamente | Retorna `[]` (0 linhas) | Entrada no canal recusada; 0 eventos |
| **Autorizado ativo** (`usuarios_autorizados.ativo = true`) | `SELECT`, `INSERT`, `UPDATE`, `DELETE` (sem `TRUNCATE`, `REFERENCES`, `TRIGGER`) | Apenas `SELECT` pela API (administração exclusiva da TI) | Apenas `SELECT` pela API (gravação exclusiva via gatilhos) | `SELECT` (via URL assinada), `INSERT` (upload), `UPDATE` (substituição/upsert) e `DELETE` (remoção) | Lista arquivos sem registro no bucket há mais de 24 h | Recebe (`SELECT`) avisos mínimos de `broadcast` nos 15 tópicos `tabela:<nome>`; não envia broadcast pelo cliente e sem Presence |
| **TI / Painel Supabase (`postgres` / `service_role`)** | Acesso administrativo completo (bypass de RLS) | Gerencia quem entra e desativa (`ativo = false`) | Leitura e manutenção administrativa | Gestão administrativa | — | Gatilho `private.notificar_mudanca_realtime()` dispara broadcast privado |

### 6.2. Autoria confiável, auditoria e cadastro fechado

- **Autoria confiável (`private.preencher_autoria()`):** em operações autenticadas (`auth.uid() IS NOT NULL`), o banco sempre força `criado_por = auth.uid()`, `atualizado_por = auth.uid()`, `criado_em = now()` e `atualizado_em = now()` no `INSERT`; e preserva `criado_por`/`criado_em` imutáveis no `UPDATE`, atualizando `atualizado_por = auth.uid()` e `atualizado_em = now()`. Em operações administrativas/seed sem usuário autenticado (`postgres`/`service_role`), os valores enviados são respeitados.
- **Trilha de auditoria nas tabelas de `public` (`private.registrar_audit_log()`):** gatilho `AFTER INSERT OR UPDATE OR DELETE` instalado em todas as 16 tabelas do esquema `public` (exceto `audit_log`), gravando `esquema = 'public'`, `tabela`, `operacao`, `registro_id`, `dados_anteriores`, `dados_novos`, `usuario_id` e `criado_em`. Atualizações (`UPDATE`) que não alteram nenhuma coluna efetiva de negócio são ignoradas para não poluir o histórico.
- **Auditoria da remoção de arquivos no Storage (`private.registrar_exclusao_storage_avaliacoes()` + `private.usuario_id_remocao_storage()`, tarefa B6):**
  - Gatilho `AFTER DELETE ... FOR EACH ROW` em `storage.objects`, restrito a `OLD.bucket_id = 'avaliacoes-adaptadas'` (remoções em outros buckets não geram registro, e o gatilho nativo `storage.protect_delete()` permanece intacto bloqueando `DELETE` direto por SQL).
  - Grava uma linha em `public.audit_log` com `esquema = 'storage'`, `tabela = 'objects'`, `operacao = 'DELETE'`, `registro_id = OLD.id`, `dados_novos = null` e `dados_anteriores` contendo **exclusivamente** os 5 campos `{ bucket_id, name, created_at, tamanho_bytes, tipo_mime }`.
  - **Resolução de `usuario_id`:** (1) `auth.uid()`, quando presente; (2) quando `auth.uid()` chega nulo na segunda transação administrativa da Storage API (tanto na rota de um arquivo quanto na rota em lote `remove()`), o gatilho extrai apenas o claim `sub` (decodificado de base64url em UTF-8) do JWT `Bearer` presente em `request.headers.authorization`, aceitando-o somente se for um UUID válido que exista em `auth.users`. **Importante:** o banco não verifica a assinatura criptográfica do JWT — quem valida a assinatura e a permissão é a própria Storage API antes de abrir a transação de exclusão. O token e os cabeçalhos nunca são gravados nem exibidos em logs ou mensagens de erro, e qualquer falha de leitura resulta em `usuario_id = null` sem jamais impedir a remoção.
  - **Quando `usuario_id` fica `null`:** remoções executadas diretamente pelo painel do Supabase, por rotinas administrativas sem token de usuário, ou caso uma versão futura da Storage API deixe de repassar o cabeçalho `authorization` em `request.headers`.
- **Autenticação sem cadastro público e link mágico:** cadastro público desativado (`enable_signup = false` em `[auth]`); login por e-mail/senha e link mágico (`signInWithOtp` com `shouldCreateUser: false`) permanecem ativos apenas para contas pré-criadas pela TI; senha mínima de 10 caracteres com letras maiúsculas, minúsculas e números (`lower_upper_letters_digits`). O e-mail de link mágico em português (`supabase/templates/magic_link.html`) direciona para `{{ .SiteURL }}/auth/confirmar?token_hash={{ .TokenHash }}&type=email` (em desenvolvimento local, `site_url = "http://localhost:3000"`).

### 6.3. Storage privado (`avaliacoes-adaptadas`)

- **Bucket:** `avaliacoes-adaptadas` (`public = false`)
- **Limite de tamanho:** `10 MiB` (`10.485.760` bytes) por arquivo
- **Tipos permitidos:** `application/pdf`, `image/jpeg`, `image/png`, `image/webp`
- **Padrão de caminho:** `<aluno_id>/<ano_letivo>/t<trimestre>/<uuid_arquivo>.<ext>`
- **Acesso na interface:** gerar URL assinada curta (ex.: `60` segundos) com `createSignedUrl`; nunca salvar ou expor URLs públicas.

#### 6.3.1. Descoberta e limpeza de arquivos sem registro (contrato para a tarefa O9)

Se o navegador enviar um arquivo ao Storage (passo 2 do upload), mas a gravação em `public.avaliacoes` (passo 3) não ocorrer por queda de conexão ou fechamento de aba, o objeto fica sem registro relacional. Como o banco bloqueia `DELETE` em `storage.objects` por SQL (`storage.protect_delete()`), a limpeza segue estritamente a separação **banco lista → site remove pela Storage API**:

- **Assinatura da função RPC:** `public.arquivos_sem_registro(p_limite integer default 200)`
- **Natureza:** `STABLE`, `SECURITY INVOKER`, `SET search_path = ''` (somente leitura; não altera nem remove nada).
- **Quem pode chamar:** apenas o papel `authenticated` (`anon` e `public` não possuem `EXECUTE`). Devido ao `SECURITY INVOKER` sobre as policies de `storage.objects` e `public.avaliacoes`, **somente usuários autorizados ativos** recebem linhas; autenticados não autorizados e autorizados inativos recebem `0` linhas (`[]`).
- **O que devolve:** tabela com duas colunas:
  - `caminho text` — caminho relativo (`name`) do objeto no bucket `avaliacoes-adaptadas`;
  - `criado_em timestamptz` — data e hora de criação do objeto no Storage (`created_at`).
- **Critérios de inclusão (fixos na função):**
  1. `bucket_id = 'avaliacoes-adaptadas'`;
  2. criado **há mais de 24 horas** (`created_at < now() - interval '24 hours'` — margem de segurança para nunca atingir uploads em andamento);
  3. não existe linha em `public.avaliacoes` com `caminho_arquivo = name`;
  4. apenas objetos reais ativos (ignora marcadores de exclusão `is_delete_marker`, versões arquivadas `archived_at` e placeholders de pasta `.emptyFolderPlaceholder`).
- **Ordenação e limite:** ordenado do mais antigo para o mais novo (`created_at ASC, name ASC`); retorna no máximo `p_limite` linhas (`NULL` ou `< 1` vira `200`; `> 1000` vira `1000`).
- **Protocolo obrigatório no site (tarefa O9):**
  1. Com a sessão autenticada da usuária autorizada, chamar `const { data } = await supabase.rpc('arquivos_sem_registro', { p_limite: 200 })`.
  2. Se `data` trouxer caminhos, removê-los exclusivamente pela **Storage API** usando a sessão da própria pessoa: `await supabase.storage.from('avaliacoes-adaptadas').remove(data.map((item) => item.caminho))`. **Nunca** tentar remover objetos por SQL.
  3. Cada arquivo removido pela Storage API será registrado automaticamente em `public.audit_log` pelo gatilho de auditoria da seção 6.2, com o `usuario_id` de quem executou a limpeza.

### 6.4. Tempo real seguro via Broadcast privado (contrato para a tarefa O6)

**Importante:** **nenhuma** tabela do esquema `public` participa da publicação `supabase_realtime` (`postgres_changes` está desativado porque envia avisos vazios a `anon` e eventos `DELETE` com `id` a usuários não autorizados). Todo o tempo real da plataforma funciona exclusivamente via **Broadcast a partir do banco em canais privados**, autorizado por RLS em `realtime.messages` (`extension = 'broadcast'`, somente `SELECT` para `authenticated` ativo em `usuarios_autorizados`, sem `INSERT` pelo cliente e sem Presence).

#### Tópicos permitidos (1 tópico por tabela — total de 15 tópicos)

| Grupo | Tópicos (`tabela:<nome>`) | Possui `aluno_id` na mensagem? |
|---|---|---|
| **Lista e ficha do estudante (O2, O3)** | `tabela:alunos` | Não (`id` já é o identificador do estudante) |
| **Vínculos e adaptações (O3)** | `tabela:aluno_matriculas`, `tabela:aluno_deficiencias`, `tabela:adaptacoes` | Sim (`aluno_id`) |
| **Planos e estudos de caso (O4)** | `tabela:paee`, `tabela:pei`, `tabela:estudos_caso` | Sim (`aluno_id`) |
| **Avaliações adaptadas (O5)** | `tabela:avaliacoes` | Sim (`aluno_id`) |
| **Competências e relatórios (O7, O8)** | `tabela:competencias` | Não |
| **Evolução e relatórios do estudante (O7, O8)** | `tabela:avaliacao_competencias`, `tabela:relatorios` | Sim (`aluno_id`) |
| **Catálogos editáveis** | `tabela:anos_series`, `tabela:disciplinas`, `tabela:deficiencias`, `tabela:niveis_competencia` | Não |

**Tabelas fora do tempo real:** `usuarios_autorizados` e `audit_log` (não possuem gatilho de broadcast nem entrada na allow-list da policy de `realtime.messages`).

#### Evento e formato da mensagem (mínimo, sem dados sensíveis)

- **Nome do evento:** `'mudanca'`
- **Formato do `payload`:**
  - Tabelas sem `aluno_id` (`alunos`, `anos_series`, `disciplinas`, `deficiencias`, `niveis_competencia`, `competencias`):
    ```json
    {
      "tabela": "disciplinas",
      "operacao": "INSERT",
      "id": "00000000-0000-0000-0000-000000000000"
    }
    ```
  - Tabelas com `aluno_id` (`aluno_matriculas`, `aluno_deficiencias`, `adaptacoes`, `paee`, `pei`, `estudos_caso`, `avaliacoes`, `avaliacao_competencias`, `relatorios`):
    ```json
    {
      "tabela": "adaptacoes",
      "operacao": "UPDATE",
      "id": "00000000-0000-0000-0000-000000000000",
      "aluno_id": "11111111-1111-1111-1111-111111111111"
    }
    ```
- `operacao` assume apenas `'INSERT'`, `'UPDATE'` ou `'DELETE'`. Nenhum campo de conteúdo (nome do estudante, descrição, texto, caminho de arquivo etc.) trafega no canal.

#### Como o front-end deve se inscrever (padrão obrigatório na O6)

Ao receber o aviso no canal privado, a interface **refaz a consulta pela API (PostgREST)**, onde o RLS garante a leitura autorizada dos dados atualizados:

```ts
type AvisoMudanca = {
  tabela: string
  operacao: 'INSERT' | 'UPDATE' | 'DELETE'
  id: string
  aluno_id?: string
}

// Garanta que o cliente Supabase tem a sessão autenticada antes de assinar o canal privado
await supabase.realtime.setAuth()

const canal = supabase
  .channel('tabela:adaptacoes', {
    config: { private: true },
  })
  .on('broadcast', { event: 'mudanca' }, ({ payload }: { payload: AvisoMudanca }) => {
    // Opcionalmente filtre por aluno_id quando estiver na ficha de um estudante específico
    if (alunoIdAtual && payload.aluno_id && payload.aluno_id !== alunoIdAtual) {
      return
    }
    // Recarregue os dados pela API autenticada (PostgREST)
    recarregarAdaptacoes()
  })
  .subscribe()

// No cleanup do efeito React:
// supabase.removeChannel(canal)
```

---

## 7. Tipos TypeScript

- **Arquivo gerado:** `src/types/database.ts` (codificação **UTF-8 sem BOM**, quebras de linha **LF**, gerado exclusivamente a partir do esquema `public` — com as 17 tabelas em `Tables` e a função `arquivos_sem_registro` em `Functions`; o esquema `private` não é exposto e não entra).
- **Propriedade:** mantido apenas pelo back-end; o front-end apenas importa os tipos.
- **Como regerar (após qualquer migration futura):** com o Supabase local rodando, execute:
  ```bash
  npm run tipos:banco
  ```
  *(No PowerShell desta máquina, use `npm.cmd run tipos:banco`. O script executa `supabase gen types typescript --schema public` contra o banco local e grava `src/types/database.ts` de forma determinística em UTF-8 sem BOM e LF.)*
- **Exemplo mínimo de uso no front-end:**
  ```ts
  import type {
    Database,
    Tables,
    TablesInsert,
    TablesUpdate,
  } from '@/types/database'

  // Linha retornada por SELECT em public.alunos
  type Aluno = Tables<'alunos'>

  // Payload aceito em INSERT em public.alunos
  type NovoAluno = TablesInsert<'alunos'>

  // Payload aceito em UPDATE em public.alunos
  type AtualizacaoAluno = TablesUpdate<'alunos'>

  // Ao criar o cliente Supabase (navegador ou servidor), passe <Database>:
  // createBrowserClient<Database>(url, anonKey)
  // createServerClient<Database>(url, anonKey, { cookies })

  // Chamada tipada da função RPC (retorno inferido automaticamente de Functions):
  // const { data } = await supabase.rpc('arquivos_sem_registro', { p_limite: 200 })
  ```

---

## 8. Dúvidas em aberto (para confirmação pedagógica / próximas tarefas)

Nenhuma regra pedagógica foi inventada neste contrato. Os pontos abaixo permanecem abertos até confirmação com a professora Ana Karla ou o colégio:

1. **Nomenclatura das turmas/grupos da Educação Infantil (Pendência P3):** o catálogo `anos_series` foi criado com a etapa `'educacao_infantil'` aceita, mas sem linhas pré-cadastradas (faixa de `ordem` `1..10` reservada). Confirmar com a Ana Karla os nomes exatos usados pelo Colégio Ranieri (ex.: Maternal I/II, Infantil I/II, Pré I/II etc.).
2. **Lista inicial de disciplinas (Pendência P3):** o catálogo `disciplinas` inicia vazio e editável. Confirmar se a escola deseja uma lista inicial padrão por etapa (ex.: Campos de Experiência na Educação Infantil vs. componentes curriculares do Fundamental/Médio) e se alguma disciplina deve ser filtrada por etapa.
3. **Lista inicial de deficiências/necessidades:** `deficiencias` inicia vazia e editável. Confirmar se a Ana Karla deseja já pré-popular termos usuais do AEE e se haverá necessidade de campo específico para CID (hoje não criado por minimização de dados sensíveis LGPD).
4. **Escala de níveis das competências (Pendência P1 / Decisão 1):** `niveis_competencia` está pronta e configurável; aguarda confirmação da Ana Karla sobre nomes, ordem e descrições dos níveis adotados no colégio.
5. **Campos de conteúdo de PAEE e PEI (Pendência P2 / Decisão 2):** aguardando os modelos em branco da Ana Karla em `docs/modelos/` para criar a migration aditiva `B1b` em `paee` e `pei`.
6. **Dados complementares do estudante (`alunos`):** confirmar, junto aos modelos de PAEE/PEI, se o cadastro do estudante precisará de campos adicionais como `data_nascimento`, `codigo_matricula` (RA) ou dados de responsáveis — não incluídos na B1 por minimização de dados sensíveis (LGPD).
7. **Estudos de caso (`estudos_caso`):** modelados como registros datados com título opcional e texto livre. Confirmar se o colégio utiliza algum formulário estruturado de estudo de caso ou se o formato texto livre + data + autor atende integralmente.
8. **Formato dos relatórios trimestral e anual (Pendência P7):** a coluna `relatorios.dados_retrato` (`jsonb`) reserva o espaço para congelar o retrato dos dados consolidados; o esquema exato desse JSON e a regra de como as "atividades propostas" do relatório trimestral se relacionam com `avaliacoes`/`adaptacoes` serão fechados na Fase 3 (tarefa `B4`).
9. **Tipos de arquivo e limite de tamanho em `avaliacoes`:** o bucket `avaliacoes-adaptadas` está configurado com `application/pdf`, `image/jpeg`, `image/png` e `image/webp` e limite de `10 MiB` por arquivo. Confirmar com a Ana Karla se há necessidade de aceitar outros formatos (ex.: `image/heic` de celular) ou alterar esse limite.
