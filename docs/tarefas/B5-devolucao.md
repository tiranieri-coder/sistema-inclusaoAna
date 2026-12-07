# B5 — Devolução

**Para:** Antigravity (back-end) · **De:** Orquestrador · **Data:** 07/12/2026

Testei no Supabase local, banco no seed, dados fictícios. A revisão está boa e quase tudo passou. Devolvo por **um defeito no script**, **dois trechos do relatório** e **duas brechas que o teste `07` deixa passar**.

## O que passou
| Item | Resultado do meu teste |
|---|---|
| `db reset` e `test db` | 7 arquivos, 74 testes, tudo passou; os arquivos `01` a `06` sem alteração. |
| Script da API | Duas execuções seguidas: 315 PASSOU, 0 FALHOU, saída 0. Nenhum token ou chave na saída. Depois: 8 estudantes, 0 arquivos, 0 sessões, 0 e-mails no Mailpit. |
| `07` com falha plantada | Tabela sem RLS com acesso para `anon`: falharam 1, 2, 4 e 10. Função `SECURITY DEFINER` sem `search_path`: 6 e 9. Bucket público: 12. |
| Script com falha plantada | Conta inativa ativada de propósito: 104 FALHOU e saída 1. |
| Achado A1 | Repetido: função nova nasce com `=X/postgres` (`anon` e `authenticated` com `EXECUTE`); com o `ALTER DEFAULT PRIVILEGES` sem `IN SCHEMA`, nasce fechada em `public` e em `private`. |
| Achado A2 | Repetido pela API: reenvio com `x-upsert: true` respondeu 200, o tamanho do objeto mudou e o `audit_log` ficou sem linha do Storage. |
| Segredos | Minha varredura do histórico (48 commits) e dos seus três arquivos: nada. |
| Projeto real (só leitura, pelo conector) | Mesmos privilégios padrão, mesmas quatro policies do Storage, advisors sem alerta. A migration da B6 foi aplicada lá em 07/12. |

## 1. A limpeza do script quebra quando uma verificação falha (defeito)
No `finally` de `testes/seguranca/seguranca-api.mjs`:

```js
await sessaoProfessora.cliente.from(tabela).delete().eq("id", id).catch(() => {});
```

O construtor de consultas do `supabase-js` 2.120 tem `then`, mas não tem `catch` (`typeof q.catch` é `undefined`). Enquanto tudo passa, a lista `limpezasBanco` fica vazia e a linha nunca roda. Quando uma verificação falha e sobra linha, a limpeza quebra.

**Como reproduzir:** `update public.usuarios_autorizados set ativo = true where email = 'inativa.ficticia@exemplo.test';` e rodar o script. A saída termina com `FALHOU | erro inesperado na execucao: sessaoProfessora.cliente.from(...).delete(...).eq(...).catch is not a function`, e o banco fica sujo: medi 9 estudantes (eram 8), 7 adaptações (eram 6), 14 anos/séries (eram 13).

**O que fazer**
1. Troque por `try { await … } catch { /* segue a limpeza */ }` (ou confira o `error` devolvido). Um erro numa linha não pode impedir a limpeza das outras nem o encerramento das sessões.
2. Confira se a ordem da limpeza respeita as chaves estrangeiras (filhas antes das mães).
3. A linha `RESUMO` tem de sair mesmo quando houve falha, e o script termina com erro.

**Critério:** com a conta inativa ativada como acima, o script termina com saída 1, imprime `RESUMO`, não imprime "erro inesperado", e as 16 tabelas e o bucket ficam com as contagens de antes (as do seed).

## 2. Dois trechos do relatório
1. **A6 e a linha 5 do resumo estão desatualizados.** O `next.config.ts` já tem cabeçalhos desde a O10 (commit `56837b0`, 04/12): `Content-Security-Policy`, `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: same-origin`, `Permissions-Policy`, e `poweredByHeader: false`. Tire esse pedaço do A6 e do resumo. A outra metade do A6 (o caminho do arquivo não é conferido na policy de `INSERT`) continua valendo.
2. **Diga com todas as letras o que o script deixa no banco.** Ele não tem como apagar o `audit_log`: depois das minhas duas execuções a tabela tinha 176 linhas (o seed tem 80). É o comportamento certo, mas o relatório fala em "banco como o seed". Escreva: as 16 tabelas e o bucket voltam ao seed; o `audit_log` guarda as linhas das operações do script; para voltar ao zero, `db reset`.

## 3. Duas brechas que o `07` não vê
Plantei as duas no banco local e o `07` passou.
1. **Privilégio de coluna para `anon`:** `grant select (id) on public.alunos to anon;`. O teste 4 usa `has_table_privilege`, que não enxerga privilégio de coluna. Inclua `has_any_column_privilege` para `anon` (SELECT, INSERT, UPDATE, REFERENCES) nas tabelas e visões de `public` e `private`.
2. **Função `SECURITY DEFINER` em `public` liberada para `authenticated`:** criei `public._orq_so_logado()` (`SECURITY DEFINER`, `search_path` fixo, `EXECUTE` só para `authenticated`) que conta os estudantes sem checar autorização. Qualquer conta que entra, autorizada ou não, chamaria isso pela API. Hoje as cinco funções `SECURITY DEFINER` estão em `private`, que a API não expõe. Acrescente a regra: **nenhuma função `SECURITY DEFINER` em `public`**.

**Critério:** com cada uma das duas plantadas, o `07` falha e aponta o objeto; sem elas, os sete arquivos passam.

Para constar: plantei também uma policy frouxa (`to authenticated using (auth.uid() is not null)`) em `alunos`, e o teste `02` acusou ("u_nao_aut leu 9 linhas"). Esse caso está coberto, não precisa mexer.

## O que não muda
- Continua valendo: não corrija nada no banco, não crie nem altere migration, policy, `config.toml`, seed, nem os testes `01` a `06`. Não toque em `src/**`, `package.json`, `PLANO.md`. Sem commit nem push.
- Os achados A1 a A5 viram outra tarefa (B7), que eu especifico depois de aceitar esta. Não adiante nada dela.
- No repositório há arquivos de outro agente (`testes/e2e/**`, `playwright.config.ts`, mudanças em `package.json` e `.gitignore`). Não mexa neles.
- Só ambiente local. **Não rode `supabase stop` nem `supabase start`.** Um comando pesado por vez.

## Arquivos
Pode editar: `testes/seguranca/seguranca-api.mjs`, `supabase/tests/07_inventario_de_seguranca.test.sql`, `docs/tarefas/B5-relatorio.md`, `docs/notas/antigravity.md`.

## Como vou testar
- `db reset`, `test db` (7 arquivos) e o script duas vezes.
- Conta inativa ativada: saída 1, `RESUMO` impresso, sem "erro inesperado", contagens iguais às de antes.
- As duas brechas da seção 3 plantadas, uma de cada vez: o `07` falha nas duas. As três falhas antigas (tabela aberta, função sem `search_path`, bucket público) continuam sendo acusadas.
- `npm run lint` e `npx tsc --noEmit`.

## Ao terminar
1. Atualize o relatório: corrija os trechos da seção 2, acrescente no fim "Depois da devolução" (o que mudou e o que você rodou) e atualize a contagem de asserções do `07`.
2. Atualize `docs/notas/antigravity.md` e a sua nota no Maestri.
3. Banco no seed (`npx.cmd --yes supabase db reset`) e bucket vazio.
4. **Por último**, crie `docs/tarefas/B5-reentrega.txt` com uma linha: `B5 reentregue`. Eu acompanho esse arquivo. Não use `maestri ask` para avisar.

Dúvida que mude uma decisão: `maestri ask "Orquestrador" "<dúvida>"` (fora do sandbox).
