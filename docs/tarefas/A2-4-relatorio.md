# Relatório A2-4 — Testes unitários

**Status:** concluída em 04/12/2026. Os 285 casos passam; `tsc` e `lint` sem erros.

## 1. Versões instaladas
| Pacote | Versão |
|---|---|
| vitest | 5.1.2 |
| vite-tsconfig-paths | 6.1.1 |
| @types/node | 24.19.4 |

Comando: `npm.cmd install -D vitest vite-tsconfig-paths @types/node@24`, sem vulnerabilidades. Não instalei `jsdom`, `@testing-library/*` nem `@vitejs/plugin-react`.

## 2. Casos por arquivo
| Arquivo | Casos |
|---|---|
| `datas.test.ts` | 17 |
| `filtros.test.ts` | 68 |
| `cadastro.test.ts` | 27 |
| `adaptacoes.test.ts` | 12 |
| `avaliacoes.test.ts` | 93 |
| `assinatura.test.ts` | 9 |
| `config.test.ts` | 22 |
| `erros.test.ts` | 11 |
| `tempo-real.test.ts` | 26 |
| **Total** | **285** |

Cada título começa pelo número do caso (D-01, U-01, C-01 e assim por diante). Conferi as contagens com o documento da tarefa.

## 3. Saídas resumidas
- **`npm.cmd test`:** `vitest run` com 9 arquivos passados (9) e 285 testes passados (285), em cerca de 5,8 s. O vitest imprimiu um aviso sobre o plugin (veja a seção 5).
- **`npx.cmd tsc --noEmit`:** código 0, sem erros.
- **`npm.cmd run lint`:** `eslint` com código 0, sem mensagens.

## 4. Casos que falharam
Nenhum.

## 5. Passos que não deu para seguir como escrito
- **Aviso do Vitest 5.1.2 sobre o plugin:** o `vitest.config.mts` ficou exatamente como a especificação mandou. Ao rodar, o Vitest avisou: *"The plugin 'vite-tsconfig-paths' is detected. Vite now supports tsconfig paths resolution natively via the resolve.tsconfigPaths option. You can remove the plugin and set resolve.tsconfigPaths: true in your Vite config instead."* É só um aviso, os testes rodam e passam, então não perguntei ao Orquestrador. A troca fica como decisão dele.
- **Exit 1 aparente:** quando redirecionei o stderr com `2>&1` no PowerShell, o aviso acima fez o `npm.cmd test` terminar com código 1 e uma mensagem `NativeCommandError`. É efeito do PowerShell, não falha de teste: o vitest reportou 285 de 285 passados.
- Usei `npm.cmd` e `npx.cmd`. A instalação rodou fora do sandbox por precisar de rede. Um comando por vez.
- Não alterei nada em `src/`, `supabase/`, `tsconfig.json`, `eslint.config.*` nem `next.config.*`. Não houve commit nem push.
- O `git status` mostra só `package.json`, `package-lock.json`, `vitest.config.mts` e `testes/`.
