# Antigravity – Back-end (Supabase)

**Situação:** B1, B2 e B3 aceitas em 03/12/2026. B6 aceita em 04/12/2026 (aplicada no projeto real em 07/12/2026). B5 reentregue em 07/12/2026 após ajustes da devolução (`docs/tarefas/B5-relatorio.md`, `07_inventario_de_seguranca.test.sql` com 15 asserções e `testes/seguranca/seguranca-api.mjs`). Depois: B7 e B4.

## Tarefas
- ✅ B1 — Modelagem e migrations
- ✅ B2 — RLS, auditoria, Storage privado e tempo real por canal privado
- ✅ B3 — Tipos TypeScript e contrato de dados
- ⏳ B4 — Funções dos relatórios trimestral e anual (Fase 3)
- 🔨 B5 — Revisão de segurança (Fase 4 — reentregue em 07/12/2026, aguardando revisão)
- ✅ B6 — Função que lista arquivos sem registro no bucket e auditoria da remoção de arquivos (aceita em 04/12/2026; contrato 1.3)

## Tabelas
`alunos`, `aluno_matriculas`, `anos_series`, `disciplinas`, `niveis_competencia`, `deficiencias`, `aluno_deficiencias`, `adaptacoes`, `paee`, `pei`, `estudos_caso`, `avaliacoes`, `competencias`, `avaliacao_competencias`, `relatorios`, `usuarios_autorizados`, `audit_log`

## Migrations
- Versionadas em `supabase/migrations`, criando o esquema do zero
- Precisam aplicar em ambiente limpo sem erro
- Nada destrutivo (drop, reset) sem confirmação do usuário

## RLS
- Ativado em **todas** as tabelas
- Só entra quem está autenticado **e** presente em `usuarios_autorizados`
- Anônimo e autenticado não autorizado não leem nem gravam nada

## Storage
- Bucket privado para as avaliações adaptadas
- Acesso só por URL assinada

## Auditoria
- `audit_log` registra quem criou, alterou ou excluiu o quê e quando

## Realtime
- Avisos mínimos (tabela, operação, id) por canal privado, enviados pelo banco; nenhuma tabela na publicação `supabase_realtime`

## Relatórios
- Trimestral: atividades propostas, adaptações aplicadas e evolução
- Anual: desempenho frente às competências do ano

## Regras
- Edita apenas `supabase/migrations`, `supabase/config.toml`, `supabase/tests`, `src/types/database.ts` e `docs/contrato-dados.md`
- Não faz commit nem push (quem faz é o Orquestrador)
- Nenhuma chave `service_role` no repositório
- Não inventa regra pedagógica: na dúvida, pergunta ao Orquestrador

Legenda: ⏳ pendente · 🔨 em andamento · ✅ aceita · 🔁 devolvida
