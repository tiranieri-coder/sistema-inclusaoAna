# Relatório A2-1 — Criar o projeto Next.js

**Status:** concluída (03/12/2026). Lint e build sem erros.

## Comando exato do passo 2
```
npx.cmd create-next-app@latest base-tmp --ts --tailwind --eslint --app --src-dir --import-alias "@/*" --use-npm --disable-git --yes
```
Versão do create-next-app: 16.5.0. Demais opções ficaram no padrão da ferramenta (o `--yes` inclui `AGENTS.md`).

## Versões instaladas
| Pacote | Versão |
|---|---|
| next | 16.5.0 |
| react | 19.3.1 |
| typescript | 5.9.3 |
| tailwindcss | 4.3.3 |
| @supabase/supabase-js | 2.120.0 |
| @supabase/ssr | 0.12.7 |

## Resultado
- Passos 3 e 4: conteúdo de `base-tmp` movido para a raiz sem conflito de nome. Depois `base-tmp` foi apagada (estava vazia).
- Passo 5: `"name": "plataforma-inclusao"`.
- Passo 6: `npm.cmd install @supabase/supabase-js @supabase/ssr`, sem vulnerabilidades.
- Passo 7: criadas `src/components`, `src/lib/supabase`, `src/hooks`, `src/types`, `tests` e `e2e`, cada uma com `.gitkeep` vazio.
- Passo 8: `.env.example` criado com o conteúdo exato (UTF-8 sem BOM).
- Passo 9: o `.gitignore` já tinha `.env*`, que ignora `.env.local`. Acrescentei `!.env.example` logo abaixo.
- Passo 10:
  - `npm run lint`: `eslint` terminou com código 0, sem mensagens.
  - `npm run build`: Next.js 16.5.0 (Turbopack), compilou e passou no TypeScript. Rotas `/` e `/_not-found`, ambas estáticas. Código 0.

## Desvios
1. Usei `npx.cmd` e `npm.cmd` no lugar de `npx` e `npm`, por causa da política de execução do PowerShell (conforme o adendo). A política não foi alterada.
2. A primeira tentativa com `_base` falhou porque o npm não aceita nome começando com sublinhado. A especificação foi corrigida para `base-tmp`.
3. **Incidente do disco cheio (02/12):** a instalação do passo 2 abortou com `ENOSPC` e a gravação deste relatório falhou. Em 03/12, com espaço liberado, apaguei somente a `base-tmp` incompleta e recomecei do passo 2.
4. Comandos com rede (`npx.cmd`, `npm.cmd install`) rodaram fora do sandbox. O primeiro `npm run build` no sandbox falhou ao baixar as fontes do Google (Geist, Geist Mono) por falta de rede. Repeti o build fora do sandbox e ele passou. O `next build` depende de rede enquanto o `layout.tsx` usar `next/font/google`.
5. O `create-next-app` gerou `AGENTS.md`, `README.md`, `next-env.d.ts` e `public/` na raiz. Não havia conflito com os arquivos preexistentes.
6. Ao renomear o pacote, o `Set-Content` do PowerShell 5.1 gravou um BOM no `package.json`. Removi o BOM e o resto do arquivo ficou igual.
7. O `create-next-app` gerou `next.config.ts` com `cacheComponents` ativo ("Cache Components enabled", "Partial Prefetching enabled" no build). É o padrão da versão e não foi alterado.
8. A nota "Nota - Antigravity 2" foi marcada como "🔨 A2-1" no início e não foi atualizada no fim, já que o `maestri` não deve ser usado agora.

## Intocado
`PLANO.md`, `PROMPT_ORQUESTRADOR.md`, `previa/`, `docs/notas/` e `supabase/` não foram alterados. Não houve operações de git.
