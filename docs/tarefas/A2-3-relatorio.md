# Relatório A2-3 — `supabase/seed.sql`

**Status:** entregue, em revisão (03/12/2026). Nenhuma dúvida pendente.

## Resultado por passo
| Passo | Resultado |
|---|---|
| 1. Cabeçalho e trava | Comentário de aviso e bloco `do $$` que levanta `'seed.sql só pode rodar em banco local vazio'` se houver linhas em `auth.users` ou `public.alunos`. |
| 2. Auth | 4 usuários (U1 a U4) em `auth.users` e `auth.identities`, no formato dado, sem senha. |
| 3. `usuarios_autorizados` | 3 linhas (U1, U2 ativos; U3 inativo); U4 fora de propósito. |
| 4. `anos_series` | 1 linha de exemplo (educação infantil). |
| 5 a 7. Catálogos | 5 disciplinas, 6 deficiências, 3 níveis de competência. |
| 8. `alunos` | 8 linhas com id fixo; E4 inserido em 2025, 5º Ano, turma A. |
| 9. Histórico do E4 | `update` do E4 para 2026, 6º Ano, turma A, logo após o `insert`. O gatilho gerou as 2 linhas de `aluno_matriculas`. |
| 10. `aluno_deficiencias` | 9 linhas. |
| 11. Texto livre | 6 adaptações, 4 PAEE, 2 PEI e 3 estudos de caso; todo texto livre começa com `Exemplo fictício:`. |
| 12. `competencias` | 6 linhas, no formato pedido. |
| 13. Avaliações e relatórios | 12 `avaliacao_competencias` e 2 `relatorios`. |
| 14. Rodar e conferir | `db reset` e `test db` sem erros; contagens abaixo. |
| 15. Nota e relatório | Nota atualizada em `docs/notas/antigravity-2.md` e sincronizada no Maestri (`OK`). |

## Contagens (esperado × obtido)
| Tabela | Esperado | Obtido |
|---|---|---|
| `auth.users` | 4 | 4 |
| `usuarios_autorizados` | 3 | 3 |
| `anos_series` | 13 | 13 |
| `disciplinas` | 5 | 5 |
| `deficiencias` | 6 | 6 |
| `niveis_competencia` | 3 | 3 |
| `alunos` | 8 | 8 |
| `aluno_matriculas` | 9 | 9 |
| `aluno_deficiencias` | 9 | 9 |
| `adaptacoes` | 6 | 6 |
| `paee` | 4 | 4 |
| `pei` | 2 | 2 |
| `estudos_caso` | 3 | 3 |
| `avaliacoes` | 0 | 0 |
| `competencias` | 6 | 6 |
| `avaliacao_competencias` | 12 | 12 |
| `relatorios` | 2 | 2 |

As contagens vieram de `npx.cmd --yes supabase db query` (um único `select ... union all`), fora do sandbox.

## Saídas resumidas
- **`npx.cmd --yes supabase db reset`:** aplicou as 13 migrations, depois "Seeding data from supabase/seed.sql..." e "Finished supabase db reset on branch main." Código 0.
- **`npx.cmd --yes supabase test db`:** 5 arquivos, 36 testes, "All tests successful. Result: PASS".

## Observações
- **Datas das adaptações:** a especificação diz "no meio do trimestre indicado", mas não define as datas dos trimestres. Usei 15 a 17/03 para o 1º trimestre, 15 e 16/06 para o 2º, e 12/05 para a adaptação sem trimestre (E4). Se o colégio tiver outro calendário, é só ajustar.
- **Texto dos campos livres:** o texto exato não foi dado além do prefixo `Exemplo fictício:`. Escrevi frases curtas e neutras.
- **Segunda execução do seed:** não rodei o `seed.sql` uma segunda vez no mesmo banco, porque nenhum passo pedia isso. A trava do passo 1 está no arquivo, mas não foi exercitada.
- Comandos com Supabase e Maestri rodaram fora do sandbox, com `npx.cmd`, um de cada vez. Não houve commit nem push.
- Os únicos arquivos alterados foram `supabase/seed.sql`, `docs/notas/antigravity-2.md` e este relatório.
