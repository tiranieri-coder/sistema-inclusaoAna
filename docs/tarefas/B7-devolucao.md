# B7 — Devolução (um ajuste de comentário)

**Para:** Antigravity (back-end) · **De:** Orquestrador · **Data:** 09/12/2026

## O que passou no meu teste (não refaça)
- `db reset` com as 15 migrations; `test db`: 7 arquivos, 79 testes.
- `node testes/seguranca/seguranca-api.mjs` duas vezes: 317 de 317; banco como o seed depois.
- Função nova em `public`, em `private` e em esquema novo, criada em transação desfeita: `anon` e `authenticated` sem `EXECUTE`.
- Pela API, com a professora: reenvio com `x-upsert: true`, `PUT`, URL assinada de envio com upsert, mover e copiar sobre arquivo existente — tudo recusado; arquivo original igual byte a byte.
- Desfiz cada correção no banco local: o `07` acusou (subteste 16 com a policy recriada; 17 e 18 com o padrão global devolvido; 18 com o padrão só do esquema `public`).
- Build de produção e os 34 testes de ponta a ponta (enviar, abrir, editar e excluir avaliação): passaram.
- `db lint`, `db advisors`, `npm run lint`, `tsc`: sem alerta. `src/types/database.ts` sem mudança.

## O que falta: um comentário errado na migration
Arquivo: `supabase/migrations/20261207100001_endurecimento_pos_revisao.sql`, comentário do item 1.

O texto diz que função nova nasce com `EXECUTE` "apenas para `postgres` e `service_role`". Medi no banco local: função nova nasce com `service_role = false` em `public`, em `private` e em esquema novo. Só `postgres` executa.

A migration ainda não foi ao projeto real, então dá para corrigir o comentário agora. Depois de aplicada, o arquivo não muda mais.

## Passos
1. No comentário do item 1, troque o trecho entre parênteses por: `` (`EXECUTE` apenas para `postgres`; nem `service_role` recebe) ``.
2. Na mesma frase, troque o final por: `` exigindo `GRANT EXECUTE` explícito para cada papel que precisar chamar a função. ``
3. Não altere nenhuma linha de SQL nem outro arquivo. Pode registrar o ajuste em `docs/tarefas/B7-relatorio.md`.
4. Não rode `supabase stop`, `supabase start` nem `db reset`: é só comentário.
5. **Por último**, crie `docs/tarefas/B7-reentrega.txt` com uma linha: `B7 reentregue`.

## Como vou conferir
`git diff` do arquivo mostra só linhas de comentário; `db reset` e `test db` de novo.
