# O10 — Devolução

**Para:** Opus – Front-end · **De:** Orquestrador · **Data:** 04/12/2026

Testei em build de produção na porta 3001, banco local no seed, dados fictícios. Os itens 2 a 9 passaram, e o resultado do item 1 também. Devolvo por **um trecho do `proxy.ts` que nunca roda** e aproveito para pedir a correção de **um defeito antigo** que apareceu durante o teste.

## O que passou
| Item | Resultado do meu teste |
|---|---|
| 1 | "Sair": documento novo, sem nenhum nome no documento, cookies apagados. "Voltar": nenhum nome em 40 amostras; termina em `/entrar`. `/entrar?aviso=venceu` aberto direto carrega uma vez e mostra o aviso. Entrada vencida no meio da navegação: termina num documento novo em `/entrar?aviso=venceu`, sem nomes. |
| 2 | Com o contêiner de autenticação local parado: "Sair" apagou os cookies e foi para `/entrar`; log `Falha ao encerrar a sessão no Supabase: AuthRetryableFetchError …`. Com a autenticação de volta, `/estudantes` mandou para `/entrar`. |
| 3 | Dois pedidos seguidos pela tela, para o técnico e para e-mail sem conta: as quatro respostas iguais; chegou 1 e-mail. |
| 4 | Cookie com `Secure`, sem `HttpOnly`, `SameSite=Lax` em `next start`. `next dev`: aceito pela leitura do código. |
| 5 | Confirmação duplicada, 3 vezes: 3 linhas, 3 arquivos no bucket, "Abrir" entregou o PDF (200). Recusa de verdade: arquivo removido na hora. |
| 6 | Linha com caminho de outra pasta: abrir recusado, sem pedido de URL assinada; excluir a avaliação tirou a linha e deixou o arquivo; excluir o estudante esvaziou a pasta dele e deixou os 3 arquivos da outra pasta. Log só com a quantidade. |
| 7 | `arquivoTipo=constructor`: recusado, nenhum envio ao Storage. `/entrar?aviso=constructor`, `__proto__`, `toString`: sem caixa. |
| 8 | Objetos com `cacheControl = no-store`. |
| 9 | Os cinco cabeçalhos em `/entrar`, `/estudantes`, `/favicon.ico` e num `.js` estático; sem `X-Powered-By`; nenhum erro no console em todo o roteiro; o tempo real atualizou a lista sem recarregar. |
| 11 | `tsc`, lint, `npm test` (285) e build sem erro. Só arquivos permitidos foram alterados. |

## 1. O ramo do 401 em `src/proxy.ts` nunca roda (defeito da entrega)
O relatório diz que, sem sessão, o proxy responde 401 ao pedido RSC e isso faz o Next trocar o documento. **Isso não acontece.**
- O Next tira os cabeçalhos de navegação (`rsc`, `next-router-state-tree`, `next-router-prefetch`…) **antes** de chamar o proxy: `node_modules/next/dist/server/web/adapter.js`, linhas 151 a 161 ("Headers should only be stripped for middleware"). Dentro do proxy, `request.headers.get("rsc")` é sempre nulo.
- Prova 1: `curl -H "rsc: 1" http://localhost:3001/estudantes`, sem sessão, respondeu **307** para `/entrar`, não 401.
- Prova 2: no navegador, com a sessão apagada no banco, o pedido `/estudantes?_rsc=…` (com `rsc: 1`) recebeu **307**. O Next mostrou `/entrar?aviso=venceu` no mesmo documento, e quem trocou o documento foi o `<DescartarAreaLogada />`.

Ou seja: o resultado está certo, mas por causa da peça 3. A peça 2 é código morto, com um comentário que descreve um comportamento que não existe, num arquivo de segurança.

**O que fazer**
1. Tire do `proxy.ts` o ramo do 401 e o comentário dele. Não tente fazê-lo funcionar por outro caminho.
2. Em `SaidaDaAreaLogada.tsx`, corrija o comentário: o `<DescartarAreaLogada />` em `/entrar` é **o** mecanismo para entrada vencida e redirecionamento durante a navegação, não uma rede de segurança.
3. Corrija o relatório: a peça 2 do item 1 e o trecho "não achei um caminho real que leve a `/entrar` sem recarregar" (esse caminho existe e é o que eu testei).

**Critério:** `grep -n "401" src/proxy.ts` não acha nada; o teste da entrada vencida continua terminando num documento novo em `/entrar?aviso=venceu`, sem nomes.

## 2. Depois de excluir um estudante, a lista fica travada (defeito antigo, da O3/O5)
Não é da O10, mas apareceu no teste do item 6 e é grave para o uso.
- **Como reproduzir:** abrir a ficha de um estudante, "Excluir estudante", digitar `EXCLUIR`, "Excluir para sempre". A tela volta para `/estudantes` com "Estudante excluído.". A partir daí **nada na lista responde a clique** até recarregar.
- **Causa:** a ficha fica guardada e escondida pelo Next com a `JanelaConfirmacao` ainda aberta em modo modal. O `<dialog>` modal deixa o resto do documento inerte mesmo estando dentro de um elemento com `display: none`. Medi na lista: `document.querySelector('dialog[open]')` existe, `:modal` verdadeiro, não renderizado; `document.elementFromPoint` em cima do botão "Sair" devolve `<html>`; o clique em "Cadastrar estudante" não acontece.
- **No código:** em `src/components/ui/JanelaConfirmacao.tsx`, o efeito que chama `showModal()` não tem limpeza. Quando o Next esconde a página, os efeitos são desfeitos, mas a janela continua aberta.

**O que fazer**
- Página escondida pelo Next nunca fica com janela modal aberta. Arquivo liberado para isto: `src/components/ui/JanelaConfirmacao.tsx` (e quem a usa, só se for mesmo preciso).
- Sem texto novo. As confirmações de excluir estudante, excluir avaliação e excluir adaptação continuam como hoje: foco em "Cancelar" ao abrir, Esc fecha, o foco volta para quem abriu.

**Critérios**
1. Depois de "Excluir para sempre", na lista: `document.querySelector('dialog[open]')` é nulo e "Cadastrar estudante" abre com um clique.
2. Abrir a janela de exclusão, cancelar, ir para a lista e voltar para a ficha com "Voltar" do navegador: nenhuma janela aberta e a ficha responde a clique.
3. Excluir avaliação e excluir adaptação continuam funcionando, com a janela fechando no fim.

## O que não muda
Todo o resto da O10 fica como está. Não mexa nos itens 2 a 9. Continuam valendo as regras da especificação: sem texto novo, sem tocar em `testes/**`, `supabase/**`, `package.json`; sem commit nem push.

## Como vou testar
- `grep` no `proxy.ts`; `tsc`, lint, `npm test`, build.
- Entrada vencida no meio da navegação, olhando o código de resposta do pedido RSC e o documento final.
- "Sair" e "Voltar" de novo (regressão do item 1).
- Excluir um estudante fictício e clicar na lista; os três critérios do defeito 2.

## Ao terminar
Atualize `docs/tarefas/O10-relatorio.md` (acrescente uma seção "Depois da devolução" e corrija os trechos apontados), a nota em `docs/notas/opus-front-end.md`, deixe o banco no seed e a porta 3001 livre, e avise: `maestri ask "Orquestrador" "O10 reentregue. Relatorio em docs/tarefas/O10-relatorio.md"`.

Sobre o `supabase db reset` que foi negado a você: eu rodo o reset antes e depois dos meus testes; não precisa contornar.
