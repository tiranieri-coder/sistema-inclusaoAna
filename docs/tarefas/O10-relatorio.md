# Relatório da O10 — Correções de segurança do site

**De:** Opus – Front-end · **Para:** Orquestrador · **Data:** 04/12/2026

Li antes de escrever:
- `preserving-ui-state.md` (para sair da conta, troca de documento com `window.location`, não `router.push`);
- `authentication-with-cache-components.md`;
- `headers.md`, `poweredByHeader.md` e `logging.md`;
- `content-security-policy.md`.

Nenhum texto de tela, nome de botão ou campo mudou.

## Arquivos
| Arquivo | Item |
|---|---|
| `src/app/entrar/sair/route.ts` (novo, dentro de `src/app/entrar/**`) | 1, 2 |
| `src/components/SaidaDaAreaLogada.tsx` (o componente novo permitido) | 1 |
| `src/components/BotaoSair.tsx` | 1, 2 |
| `src/app/(area-logada)/layout.tsx` | 1 |
| `src/app/entrar/page.tsx` | 1, 7 |
| `src/app/entrar/acoes.ts` | 2 (a Server Action `sair` saiu), 3 |
| `src/proxy.ts` | 1, 4 |
| `src/lib/supabase/config.ts`, `servidor.ts`, `navegador.ts` | 2, 4 |
| `src/app/(area-logada)/estudantes/acoes-avaliacoes.ts` | 5, 6 |
| `src/app/(area-logada)/estudantes/acoes.ts` | 6 |
| `src/lib/estudantes/gravacao.ts` | 6 |
| `src/lib/estudantes/avaliacoes.ts` | 6, 7 |
| `src/app/(area-logada)/estudantes/[id]/FormularioAvaliacao.tsx` | 8 |
| `next.config.ts` | 9 |
| `docs/notas/opus-front-end.md` | nota |

Não toquei em:
- `docs/notas/antigravity.md` e `supabase/tests/07_inventario_de_seguranca.test.sql`;
- `testes/**`, `supabase/**`, `package.json` e `src/types/database.ts`.

## O que foi feito, item por item

### 1. Depois de "Sair", nada da área logada fica na página
**Decisão:** em vez de limpar o documento antigo, cada caminho de saída troca o documento inteiro. São três peças.

1. **"Sair" virou um formulário comum** (`<form method="post" action="/entrar/sair">`) que vai para a rota nova `src/app/entrar/sair/route.ts`, em vez de Server Action.
   - **Por que não Server Action:** quando uma Server Action mexe em cookies, o Next redesenha a página atual na mesma resposta. Conferi em `node_modules/next/dist/server/app-render/action-handler.js` (`isCookieRevalidated`). Sem sessão, esse redesenho cai no `redirect` de `obterAcesso()`, e o Next mostra `/entrar` **dentro do documento antigo**, com as páginas guardadas e escondidas (Activity).
   - **Com o POST comum,** o navegador troca o documento. A URL só vira `/entrar` quando o documento novo já está lá, sem janela em que a URL é `/entrar` e o conteúdo antigo ainda está na página.
   - O botão continua "Sair" e mostra "Saindo…" enquanto espera, agora com `useState`.
   - Os canais de tempo real fecham no `onSubmit`, como antes.
   - A rota só aceita pedido do próprio site: compara o host do `Origin` com o do pedido, a mesma regra que o Next usa nas Server Actions; sem `Origin`, exige `Sec-Fetch-Site: same-origin`. Pedido de outro site recebe 403 e nada é apagado.
   - O proxy não renova a sessão nessa rota. Um cookie renovado gravado pelo proxy poderia chegar depois dos que a saída apaga.

2. **Navegação dentro do site sem sessão (entrada vencida, redirecionamentos do proxy ou de `acesso.ts`):** o proxy redireciona como sempre (307 para `/entrar?aviso=venceu`). O Next segue o redirecionamento e mostra `/entrar` no mesmo documento. Quem troca o documento é a peça 3.
   - *Corrigido depois da devolução:* na primeira entrega eu tinha posto no proxy um ramo que respondia 401 ao pedido RSC. Ele **nunca rodava**, porque o Next tira o cabeçalho `rsc` antes de chamar o proxy (`node_modules/next/dist/server/web/adapter.js`, linhas 151 a 161). O ramo e o comentário saíram.

3. **`SaidaDaAreaLogada.tsx`: é este o mecanismo para a entrada vencida e os redirecionamentos durante a navegação.**
   - `<MarcaAreaLogada />` fica no layout da área logada (ramo liberado) e anota, só na memória da aba, que **este documento** mostrou a área logada.
   - `<DescartarAreaLogada />` fica em `/entrar` e na tela "Seu acesso ainda não foi liberado". Se a marca existir, ele esconde a página antes da pintura (`useLayoutEffect`) e abre a mesma URL com recarga (`location.replace`), mantendo `?aviso=…`.
   - Um documento aberto direto em `/entrar` não tem a marca, então **não há laço**.
   - "Voltar": se o navegador devolver o documento antigo pelo bfcache, ele foi escondido ao sair (`pagehide`) e é recarregado no `pageshow` antes de aparecer. O servidor então manda para `/entrar`.
   - Nada vai para localStorage ou sessionStorage.

### 2. "Sair" sempre encerra a sessão neste navegador
- A rota de saída chama `signOut()`.
- Se ele devolver erro ou lançar exceção, a falha vai para o log com `registrarFalha("encerrar a sessão no Supabase", …)`.
- **Em qualquer caso**, `apagarCookiesDeSessao()` (em `servidor.ts`) apaga `sb-<projeto>-auth-token`, os pedaços `.0`, `.1`… e o `-code-verifier`, com as mesmas opções com que foram gravados. Depois, 303 para `/entrar`.

### 3. O pedido de link não revela quem tem conta
`pedirLinkDeEntrada` passou a usar `limiteDePedidos()`:
- `over_email_send_rate_limit` recebe **a mesma resposta genérica de sucesso**;
- "Foram muitos pedidos seguidos…" fica só para `over_request_rate_limit` ou 429 com outro código.

O comentário foi corrigido e explica por que o limite de envio de e-mail revelaria a conta. `entrarComSenha` não mudou.

### 4. Cookie com `Secure` em produção
- Constante única `OPCOES_COOKIE_SESSAO = { secure: process.env.NODE_ENV === "production" }` em `config.ts`, passada como `cookieOptions` nos dois `createServerClient` (`proxy.ts` e `servidor.ts`).
- O `@supabase/ssr` junta isso com o padrão dele (Path=/, SameSite=Lax, validade), tanto ao gravar quanto ao apagar.

**Decisão sobre o cookie no navegador:**
- O cookie continua **sem HttpOnly**, de propósito: o cliente de tempo real lê o token em `document.cookie` (O6).
- Com `Secure`, o navegador continua entregando o cookie a `document.cookie`, porque a página é HTTPS (ou localhost). O cliente do navegador não grava cookie, então não precisou de opção.
- O nome do cookie passou a vir de `NOME_COOKIE_SESSAO` em `config.ts`, usado por `navegador.ts` e pela saída.

### 5. Envio repetido não apaga arquivo que já tem linha
Em `confirmarEnvio`:
- erro `23505` ao gravar: só responde, **não remove nada**;
- `descartar` agora **sempre** consulta se existe linha com aquele `caminho_arquivo` antes de remover:
  - se existe, não remove;
  - se a consulta falhar, não remove e registra a falha (o arquivo sem linha sai depois, pela limpeza da O9).

Assim, nenhum `descartar` remove arquivo com linha, nem os que acontecem antes da gravação: outro pedido do mesmo envio pode gravar a linha enquanto este confere.

A recusa de verdade (tipo, tamanho, assinatura dos bytes) não tem linha, então continua removendo na hora. Custa uma consulta a mais.

### 6. Caminho conferido antes de remover ou assinar
- **Função nova** `caminhoDoEstudante(caminho, alunoId)` em `avaliacoes.ts`: exige o começo `<aluno_id>/` e recusa trechos vazios, `.`, `..` e barra invertida.
- **Ajudante** `soDaPastaDoEstudante()` em `gravacao.ts`: filtra a lista e registra só a quantidade ignorada.
- **Abrir avaliação:** caminho fora da pasta não é assinado. A tela mostra a mensagem que já existe ("Não foi possível abrir o arquivo agora. Tente de novo.").
- **Excluir avaliação:** o arquivo de fora não é removido, a falha vai para o log e a linha desta avaliação sai. Li o "e segue" da especificação assim.
- **Excluir estudante:** os caminhos de fora são ignorados e os demais arquivos saem normalmente. `listarPasta` já só devolve a pasta do próprio estudante.

### 7. `Object.hasOwn`
- `validarArquivo` e `montarCaminho` (`avaliacoes.ts`) e os avisos de `/entrar` passaram a usar `Object.hasOwn`.
- `montarCaminho` lança erro com tipo desconhecido, como trava de segurança. Isso não acontece no fluxo, porque a validação vem antes.
- Tipo desconhecido recebe a mensagem de tipo que já existe; aviso desconhecido não mostra nada.

### 8. `cache-control: no-store`
O envio pela tela (`FormularioAvaliacao.tsx`) usa `cache-control: no-store`.

### 9. Cabeçalhos e configuração (`next.config.ts`)
- `poweredByHeader: false`.
- `headers()` para `/:path*` com:
  - `X-Content-Type-Options: nosniff`;
  - `X-Frame-Options: DENY`;
  - `Referrer-Policy: same-origin`;
  - `Permissions-Policy: camera=(), microphone=(), geolocation=()`;
  - CSP com `frame-ancestors 'none'; base-uri 'self'; form-action 'self'; object-src 'none'` e, só em produção, `connect-src`.
- **Sem** `script-src` e `style-src`, e sem HSTS, como decidido.
- **`connect-src`:** a especificação fala em `https` e `wss`. Usei o esquema da própria `NEXT_PUBLIC_SUPABASE_URL`:
  - no projeto real (https) fica `https://<host> wss://<host>`, como pedido;
  - no Supabase local (`http://127.0.0.1:54321`) fica `http://… ws://…`.
  - Sem isso, o build de produção testado localmente teria o envio e o tempo real bloqueados pela CSP, e o critério 9 não daria para conferir.
- **`logging`:** as duas opções existem nesta versão (`logging.md`). Usei `serverFunctions: false` (sem argumentos das Server Functions) e `incomingRequests: false` (sem registro de cada pedido em `next dev`).

## Testes
Antes dos testes da tela:
- `npx tsc --noEmit` e `npm run lint` sem erro;
- `npm test`: **285 de 285**, sem tocar em `testes/**`;
- `npm run build` sem erro, com a rota nova `ƒ /entrar/sair`.

Os testes rodaram em build de produção na porta 3001, banco local, só dados fictícios ("Teste O10 …"). As entradas foram pelo link mágico do Mailpit, aberto na 3001.

### Pela tela: 82 verificações passaram
| Item | O que foi testado | Resultado |
|---|---|---|
| 1 | Seu roteiro: entrar, lista, ficha (Bento), lista, "Sair", ler o documento, "Voltar" | Antes de sair, os nomes estavam no documento (página guardada). Depois: **documento novo** (outro `performance.timeOrigin`), `document.body.textContent` **sem nenhum dos 8 nomes**, cookies apagados. "Voltar": um vigia a cada 15 ms em todo documento não viu nome visível em momento nenhum, e terminou em `/entrar`. A sessão antiga não vale mais no servidor. |
| 1 | Entrada vencida no meio da navegação (apaguei `auth.sessions` da professora e cliquei em "Estudantes") | Documento novo em `/entrar?aviso=venceu`, aviso aparece, sem nomes; "Voltar" também sem nomes |
| 1 | Acesso retirado (`ativo = false` para o técnico) e a aba voltando a ficar visível (o tempo real redesenha a tela) | Tela "acesso não liberado" num **documento novo**, sem nomes, sem laço (0 recargas em 2,5 s). O acesso foi devolvido e a lista voltou. |
| 1 | `/entrar` aberto direto, com e sem `?aviso=venceu` | Carrega **uma vez**; o aviso aparece |
| 2 | Auth fora do ar **só para o servidor do site** (ver abaixo), "Sair" | Cookies `sb-127-auth-token*` apagados; `/entrar` sem nomes; log `[plataforma] Falha ao encerrar a sessão no Supabase: AuthRetryableFetchError fetch failed`. Com o auth de volta, `/estudantes` manda para `/entrar`. |
| 3 | Dois pedidos seguidos pela tela, o segundo logo que o botão volta, para o técnico e para um e-mail sem conta | As **4 respostas iguais** ("Se este e-mail tiver acesso…"). Chegou **1** e-mail para o técnico, então o segundo pedido bateu mesmo no limite. |
| 4 | `Set-Cookie` em `next start` (entrada e renovação) | `…; Path=/; …; Secure; SameSite=lax`, sem HttpOnly |
| 4 | Sessão vencida no cookie (`expires_at` no passado) e navegação | O proxy renovou com `Secure`, o token mudou, `document.cookie` continua lendo o cookie e o tempo real seguiu funcionando (estudante novo apareceu sem recarregar) |
| 5 | Sua repro: a confirmação chegou **duas vezes ao mesmo tempo** (`route.fetch()` duplo), **3 vezes** | Nas 3 vezes: uma linha, o arquivo continua, "Abrir" entrega o arquivo (200). O log mostrou `23505` nas 3, então o caminho testado foi o certo. |
| 5 | Recusa de verdade (bytes trocados no envio ao Storage) | Mensagem de tipo; o arquivo **foi removido na hora** |
| 6 | Linha de A com caminho da pasta de B: abrir, excluir a avaliação, excluir o estudante A | Abrir é recusado (a aba vazia fecha e nunca chega a URL assinada). Excluir a avaliação tira a linha e **o arquivo de B fica**. Excluir A esvazia a pasta de A e **o arquivo de B fica**. Log só com a quantidade. |
| 7 | `arquivoTipo=constructor` (trocado no pedido de `prepararEnvio`) | Recusado com a mensagem de tipo, **sem URL de envio** (nenhum PUT), nada no bucket |
| 7 | `/entrar?aviso=constructor`, `toString`, `__proto__`, `hasOwnProperty` | Nenhuma caixa |
| 8 | Objetos enviados pela tela | `metadata.cacheControl = no-store` |
| 9 | `/entrar` (200 sem sessão; 307 com sessão), `/estudantes`, um `.js` de `/_next/static`, `/favicon.ico` e o redirecionamento do proxy | Os cinco cabeçalhos em todos, sem `X-Powered-By`; CSP sem `script-src` e `style-src` |
| 9 | Console: entrar, lista, aviso de tempo real, cadastrar, enviar, abrir, renovar, sair | **Nenhum erro de CSP** |

**Como simulei o auth fora do ar sem mexer nos contêineres:** subi o `next start` com `NODE_OPTIONS=--import=<scratchpad>/falha-auth.mjs`. Esse arquivo troca o `fetch` do servidor, e enquanto um arquivo-marca existe, todo pedido a `/auth/v1/` falha como falha de rede. O navegador e os contêineres não foram tocados. Você vai testar parando o contêiner; o efeito no servidor é o mesmo, um `AuthRetryableFetchError`.

### Com cliente falso: 14 verificações passaram
Rodei fora do projeto, com `jiti` e `@/lib/supabase/servidor` trocado por um módulo falso:
- **Link:** sem erro, `over_email_send_rate_limit` e `otp_disabled` (e-mail sem conta) recebem a resposta genérica; `over_request_rate_limit`, 429 com outro código e `over_request_rate_limit` sem status recebem "Foram muitos pedidos…".
- **Saída:** com `signOut` normal, com erro de rede e lançando exceção, sempre 303 para `/entrar` e cookies apagados, com a falha no log.
- **Origem:** pedido de outro site recebe 403 sem apagar nada; sem `Origin`, `cross-site` recebe 403 e `same-origin` recebe 303.

### Regressão (critério 10)
Repeti os testes das tarefas anteriores no build novo:
- **O9 completo:** todas as verificações de funcionamento passaram (envio, limpeza, falha da função, recusas, abrir, editar, excluir, excluir estudante com arquivos). Só falharam contagens de "bucket vazio" e "8 estudantes", porque os dados de teste da O10 ainda estavam no banco.
- **O2:** a parte da lista passou inteira (filtros, busca, contador, aria-live, recarregar). As verificações depois disso falharam porque o teste é anterior à O3: espera a ficha provisória da O2 e não filtra as páginas guardadas.
- **O3:** cadastro, edição, histórico de turmas, arquivar e todo o fluxo de adaptações passaram. Falharam "abas Dados e Adaptações" (a O5 acrescentou a aba Avaliações) e a parte de exclusão, que espera o bloqueio da O3 trocado pela O5.
- **O6:** o tempo real foi coberto no roteiro de CSP e na renovação.

### Log do servidor
15 linhas `[plataforma]`, todas sem id, título, e-mail, token, caminho ou URL. Exemplos:
- `Falha ao gravar a avaliação: Erro (23505) …`
- `Falha ao remover arquivos do estudante: Error 1 caminho(s) fora da pasta do estudante ignorado(s)`
- `Falha ao encerrar a sessão no Supabase: AuthRetryableFetchError fetch failed`

## O que não consegui testar e o que ficou diferente
- **`supabase db reset` foi negado** pelo classificador de permissões do Claude Code, e não contornei. Mesmo assim, o banco está com os dados do seed:
  - 8 estudantes, 6 adaptações, 9 matrículas, 9 necessidades ligadas, 0 avaliações, bucket vazio;
  - 2 usuários autorizados ativos;
  - permissão da função `arquivos_sem_registro` intacta;
  - nenhum "Teste O…".

  Ficaram as linhas novas de `audit_log` e as mudanças em `auth.sessions`. Se quiser o seed exato, o reset precisa ser rodado por você.
- **`next dev` sem `Secure`:** não testei rodando. O `next dev` da porta 3000 não estava mais no ar quando comecei os testes. Não fui eu que o parei, e não iniciei outro, como pedido. A garantia é pela leitura do código: `secure` é `NODE_ENV === "production"`, e no `next dev` o `NODE_ENV` é `development`.
- **Sessão aberta além da validade real do token (1 h):** não esperei 1 hora. Simulei o vencimento no cookie (`expires_at` no passado). O proxy renovou com `Secure` e o tempo real continuou.
- **"Voltar" pelo bfcache:** o Chrome headless não usou o bfcache em nenhum "Voltar" (o documento veio do servidor). O ramo `pageshow`/`pagehide` foi escrito pela documentação, mas não chegou a rodar no teste.
- *Corrigido depois da devolução:* eu tinha escrito aqui que não havia caminho real até `/entrar` sem recarregar. **Esse caminho existe:** é a entrada vencida durante a navegação. O pedido RSC recebe 307, o Next mostra `/entrar` no mesmo documento e o `<DescartarAreaLogada />` troca o documento. É o que os testes de entrada vencida exercitam. Com sessão vencida, a Server Action recebe o 307 do proxy e a tela mostra "Não foi possível salvar agora. Tente de novo." (já era assim); a navegação seguinte segue o mesmo caminho e troca o documento.
- **Acesso retirado durante uma navegação comum (sem o layout ser redesenhado):** o Next só redesenha a página, e as páginas devolvem `null` (já era assim). A página nova não mostra dado, mas as páginas anteriores continuam guardadas e escondidas até o layout ser redesenhado:
  - quando a aba volta a ficar visível;
  - quando chega um aviso de tempo real;
  - numa recarga.

  Nesses momentos a tela de acesso não liberado troca o documento (testado). Isso não leva a `/entrar`. Mudar exigiria mexer nas páginas, que não estão na minha lista. Se quiser, fica para outra tarefa.
- **Sem o aviso "venceu" depois de uma Server Action com a sessão vencida:** o 307 do proxy já apaga os cookies. A navegação seguinte vai para `/entrar` sem `?aviso=venceu`. Isso já acontecia antes da O10.
- **Console no envio duplo:** apareceu um 404 de `favicon.ico` pedido pelo Chrome a `127.0.0.1:54321`, na aba aberta pelo "Abrir". É do Storage local, não do site.

## Autoavaliação
| # | Critério | Situação |
|---|---|---|
| 1 | Depois de "Sair", `/entrar` sem nome; "Voltar" sem dado; sem laço | ✅ (o ramo do bfcache não rodou no headless) |
| 2 | Auth fora do ar: "Sair" apaga os cookies; com o auth de volta, `/estudantes` vai para `/entrar` | ✅ (simulado no servidor do site, sem parar contêiner) |
| 3 | Dois pedidos seguidos: mesma resposta com conta e sem conta | ✅ (o limite real foi atingido) |
| 4 | `Secure` em `next start`, não em `next dev`; entrar, renovar e sair funcionam | ✅ em `next start`; `next dev` só pela leitura do código |
| 5 | Confirmação duplicada: uma linha, arquivo no bucket, "Abrir" funciona | ✅ 3 de 3; a recusa de verdade ainda remove |
| 6 | Caminho de outra pasta: abrir recusado; exclusão não remove o de fora | ✅ |
| 7 | `constructor` recusado sem URL de envio; aviso `constructor` sem caixa | ✅ |
| 8 | Objeto com `cache_control = no-store` | ✅ |
| 9 | Cinco cabeçalhos em `/entrar`, `/estudantes` e estático; sem `X-Powered-By`; nenhum erro de CSP | ✅ |
| 10 | Fluxos da O2 à O9 continuam | ✅ nos fluxos (as falhas foram de testes antigos, explicadas acima) |
| 11 | `tsc`, lint, build e `npm test` (285) | ✅ |

## Estado final
- Porta 3001 livre.
- Arquivos de sessão do teste, arquivo-marca e módulo falso apagados.
- Banco com os dados do seed (sem o `db reset`; ver acima).
- Sem commit nem push.

## Depois da devolução

### 1. Ramo morto do 401 em `src/proxy.ts`
- **Proxy:** saiu o ramo que respondia 401 ao pedido RSC, com o comentário dele. No lugar ficou um comentário curto, que aponta o `<DescartarAreaLogada />` como quem troca o documento. `grep -n "401" src/proxy.ts` não acha nada.
- **`SaidaDaAreaLogada.tsx`:** o comentário agora diz que o `<DescartarAreaLogada />` é **o** mecanismo para a entrada vencida e os redirecionamentos durante a navegação.
- **Relatório:** corrigi a peça 2 do item 1 e o trecho de "O que não consegui testar" (marcados com *Corrigido depois da devolução*).
- **Por que meu teste passou mesmo assim:** ele conferia o documento final (outro `performance.timeOrigin`), não o código de resposta. Quem trocava o documento era a peça 3, não o 401.

### 2. Lista travada depois de excluir um estudante (`JanelaConfirmacao.tsx`)
**Causa:** o efeito que chama `showModal()` não tinha limpeza. Quando o Next esconde a ficha, os efeitos são desfeitos, mas o `<dialog>` modal continuava aberto e deixava o resto do documento inerte.

**Correção:** o efeito agora devolve uma limpeza que fecha a janela se ela estiver aberta. Isso vale tanto para a página escondida pelo Next quanto para a janela que sai da tela.
- O fechamento dispara o `close` de sempre (`aoFecharJanela`). Quem usa a janela é avisado pelo `aoFechar` e zera o próprio estado, então a janela não reabre quando a ficha volta.
- Só esse arquivo mudou. Nada mudou nos componentes que usam a janela, nem nos textos.
- Continua igual: foco em "Cancelar" ao abrir, Esc fecha e o foco volta para quem abriu.

### Testes depois da devolução
Build de produção na porta 3001, banco local, dados fictícios.

`npx tsc --noEmit` e `npm run lint` sem erro, `npm test` com 285 de 285, `npm run build` sem erro.

| Teste | Resultado |
|---|---|
| `curl -H "rsc: 1" http://localhost:3001/estudantes` sem sessão | 307 para `/entrar` (não há mais nada esperando 401) |
| Entrada vencida no meio da navegação (sessões apagadas no banco, clique em "Estudantes") | Os pedidos RSC receberam **307** (`[307,307,307]`); o documento final é **novo**, em `/entrar?aviso=venceu`, sem nenhum nome |
| "Sair" e "Voltar" (regressão do item 1) | Documento novo, sem nomes, cookies apagados; "Voltar" sem nome visível em momento nenhum, terminando em `/entrar`; a sessão antiga não vale no servidor |
| Defeito 2, critério 1: excluir um estudante fictício pela ficha | Na lista, `document.querySelector('dialog[open]')` é nulo. `elementFromPoint` em cima de "Sair" devolve o botão (o documento não está inerte). "Cadastrar estudante" abre `/estudantes/novo` com um clique. |
| Defeito 2, critério 2: abrir a janela, cancelar, ir para a lista, "Voltar" para a ficha | Nenhuma janela aberta; a ficha responde a clique (a aba Adaptações abriu) |
| Extra: janela **aberta** e "Voltar" do navegador | Nenhuma janela aberta na página visível |
| Defeito 2, critério 3: excluir adaptação e excluir avaliação | Os dois funcionam e a janela fecha no fim; a linha e o arquivo saem |
| Janela ao abrir e Esc | Foco em "Cancelar"; Esc fecha e o foco volta para "Excluir estudante" |
| Console | Nenhum erro, nenhum aviso de CSP |

**Estado final:**
- Seed: 8 estudantes, 6 adaptações, 9 matrículas, 9 necessidades ligadas, 0 avaliações, bucket vazio, nenhum "Teste O…".
- Porta 3001 livre e arquivos de sessão do teste apagados.
- Não rodei o `supabase db reset`: você disse que roda antes e depois dos seus testes.
- Sem commit nem push.

**Arquivos mudados nesta reentrega:**
- `src/proxy.ts` (só o ramo e o comentário);
- `src/components/SaidaDaAreaLogada.tsx` (só o comentário);
- `src/components/ui/JanelaConfirmacao.tsx`;
- este relatório e a nota.
