# Relatório O1: layout base, identidade visual e login

**De:** Opus – Front-end · **Para:** Orquestrador · **Data:** 03/12/2026
**Versão do Next conferida:** 16.5.0, com `cacheComponents` e `partialPrefetching` ligados no `next.config.ts`. Antes de escrever o código li `node_modules/next/dist/docs/` (proxy, autenticação com Cache Components, `io()`, `instant`).

## O que foi feito

| Item | Onde | Resumo |
|---|---|---|
| 1. Tema e componentes | `src/app/globals.css`, `src/components/ui/*` | Tokens de cor no `@theme` do Tailwind v4, com a paleta padrão desligada (`--color-*: initial`): só os tokens existem como classe. Componentes: `Botao` (primário, secundário, destrutivo, estado "ocupado"), `CampoTexto` (rótulo, ajuda, erro), `Aviso` (informação, atenção em amarelo, erro em vermelho, sucesso), `Cartao`, `Carregando`. |
| 2. Layout da área logada | `src/app/(area-logada)/layout.tsx`, `src/components/CascaAreaLogada.tsx`, `Marca.tsx`, `Navegacao.tsx`, `BotaoSair.tsx` | Cabeçalho azul com "Plataforma de Inclusão" e "AEE · Colégio Ranieri", nome de quem entrou (`nome_exibicao`), botão "Sair" e faixa de navegação em azul escuro ("Estudantes", com `aria-current` e sublinhado amarelo). No celular a marca fica numa linha e o nome + "Sair" na de baixo; o "Sair" nunca some. Tem link "Ir para o conteúdo". |
| 3. Tela de login `/entrar` | `src/app/entrar/*` | Duas formas de entrar, escolhidas por botões ("Com senha" / "Link por e-mail"). Server Actions: `signInWithPassword` e `signInWithOtp` com `shouldCreateUser: false`. Mensagens em português simples. Sem "criar conta" e sem login social. |
| 4. Retorno do link mágico | `src/app/auth/confirmar/route.ts` | Conforme a resposta do Orquestrador: `token_hash` + `type` (`email` ou `magiclink`), verificado com `verifyOtp` no servidor; `code` (PKCE) aceito como alternativa. `next` só é aceito se for caminho interno (`destinoInterno()` rejeita `//site`, `/\site` e endereços externos). Link inválido ou vencido leva a `/entrar?aviso=link`, que mostra "Esse link não vale mais. Peça um novo." |
| 5. Proteção das rotas | `src/proxy.ts` (convenção do Next 16: Proxy, antigo Middleware) + `src/lib/acesso.ts` | O proxy renova a sessão e a valida com o Supabase (`getUser()`, não só a presença do cookie). Sem sessão, qualquer rota fora de `/entrar` e `/auth/confirmar` leva para `/entrar`; com sessão, `/entrar` leva para `/estudantes`. Se havia cookie de sessão e ele não vale mais, aparece "Sua entrada venceu, entre de novo." O layout da área logada confere tudo de novo no servidor (`obterAcesso()`, camada de acesso). |
| 6. Não autorizado | `src/app/(area-logada)/layout.tsx` | Consulta `usuarios_autorizados` com `usuario_id = id de quem entrou` e `ativo = true`. Sem linha ou com erro, falha fechada: mostra só "Seu acesso ainda não foi liberado. Fale com a equipe de TI." e "Sair". A página filha nem é renderizada, então nenhum dado aparece. |
| 7. Página inicial provisória | `src/app/(area-logada)/estudantes/page.tsx` | Título "Estudantes" e estado vazio "A lista de estudantes aparece aqui". `/` redireciona para `/estudantes`. |
| 8. Sair | `sair()` em `src/app/entrar/acoes.ts` | `signOut()` no servidor e redirecionamento para `/entrar`. |

`.env.local` tem só `NEXT_PUBLIC_SUPABASE_URL` e `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, ambas do Supabase local.

## Decisões

- **Sem revelar quem tem acesso:** o pedido de link responde sempre "Se este e-mail tiver acesso à plataforma, enviamos um link de entrada…", exista o e-mail ou não. O único erro mostrado é o limite de envios, que não revela nada.
- **Chamadas ao Auth em Server Actions**, não no navegador: o navegador não vê a resposta crua do Supabase. O front usa só a chave pública.
- **Guarda de acesso centralizada no layout.** Com dados de saúde de menores, preferi que nenhuma página nova possa "esquecer" a checagem. Efeito colateral do Next 16.5: como o layout omite a página filha para quem não está liberado, a validação de navegação instantânea acusa erro no console. A correção documentada é `export const instant = false` **na página omitida**. Já está em `/estudantes`. **Toda página nova dentro de `src/app/(area-logada)/` (O2 em diante) precisa dessa mesma linha**; está anotado no comentário do layout.
- **`await io()` em `criarClienteServidor()`:** o cliente do Supabase lê o relógio (validade da sessão). Sem isso, o Next 16.5 acusa "unstable value `Date.now()` while prerendering". `io()` adia esse trecho para a hora da requisição.
- **Fonte do sistema** (`system-ui`, Segoe UI…): saiu o `next/font/google`, e o build não depende de rede.
- **Sem bibliotecas novas.** O `package.json` não foi alterado.
- O `themeColor` do `<meta>` (`#0b4f9e`, em `src/app/layout.tsx`) é o único hex fora do `globals.css`. O metadata não lê variável CSS; o valor é o mesmo do token `azul`.

## Tabela de contraste (WCAG 2.1, calculada pela fórmula de luminância relativa)

| Texto / elemento | Fundo | Razão | Uso | AA |
|---|---|---|---|---|
| texto `#16233a` | branco `#ffffff` | 15,72:1 | texto normal | ✅ |
| branco `#ffffff` | azul `#0b4f9e` | 8,00:1 | cabeçalho, botão primário | ✅ |
| branco `#ffffff` | azul escuro `#083a75` | 11,22:1 | faixa de navegação, botão primário em hover | ✅ |
| azul `#0b4f9e` | branco `#ffffff` | 8,00:1 | links, botão secundário, contorno de foco | ✅ |
| azul `#0b4f9e` | azul claro `#e8f0fa` | 6,96:1 | botão secundário em hover, ícone do aviso | ✅ |
| texto `#16233a` | azul claro `#e8f0fa` | 13,68:1 | aviso de informação/sucesso | ✅ |
| texto `#16233a` | amarelo `#ffd23f` | 10,89:1 | aviso de atenção, link "Ir para o conteúdo" | ✅ |
| amarelo `#ffd23f` | azul `#0b4f9e` | 5,54:1 | contorno de foco no cabeçalho | ✅ (≥3:1) |
| amarelo `#ffd23f` | azul escuro `#083a75` | 7,77:1 | sublinhado do item ativo da navegação | ✅ (≥3:1) |
| branco `#ffffff` | vermelho `#c62828` | 5,62:1 | botão destrutivo | ✅ |
| branco `#ffffff` | vermelho escuro `#9f1f1f` | 7,81:1 | botão destrutivo em hover | ✅ |
| vermelho `#c62828` | branco `#ffffff` | 5,62:1 | mensagem de erro do campo, borda de campo com erro | ✅ |
| texto `#16233a` | vermelho claro `#fdecea` | 13,75:1 | aviso de erro | ✅ |
| vermelho `#c62828` | vermelho claro `#fdecea` | 4,92:1 | ícone e borda do aviso de erro | ✅ (≥3:1) |
| texto suave `#4a5568` | branco `#ffffff` | 7,53:1 | textos de apoio | ✅ |
| borda `#6b7280` | branco `#ffffff` | 4,83:1 | borda dos campos | ✅ (≥3:1) |

Amarelo nunca aparece como texto sobre branco (1,44:1) nem com texto branco: só como fundo com texto escuro, ou como contorno/sublinhado sobre azul. O token `linha` (`#d5dbe3`) serve só para a borda decorativa dos cartões, não para campos.

## Como rodar

1. Supabase local no ar (`npx.cmd supabase start`). `.env.local` já aponta para ele.
2. Servidor de desenvolvimento em `http://localhost:3000` (o do Orquestrador).
3. Usuários fictícios (recriar se o banco for recriado): `professora.ficticia@exemplo.test` e `sem.acesso@exemplo.test`, senha `Teste-O1-2026`. Foram criados pela API de administração do Auth, com a chave secreta usada só na linha de comando. Nenhum dos dois está em `usuarios_autorizados`: para testar o caminho "autorizado", inserir a linha de um deles depois da B2.
4. Link mágico antes do ajuste da B2: pedir o link em `/entrar`, abrir o e-mail em `http://127.0.0.1:54324`, copiar o valor de `token=` do link e abrir `http://localhost:3000/auth/confirmar?token_hash=<valor>&type=email`.

## Verificação feita

- `npm.cmd run lint`: sem erros nem avisos. `npx.cmd tsc --noEmit`: sem erros. `npm.cmd run build`: compilado (`/entrar` e `/estudantes` em pré-render parcial, `/auth/confirmar` dinâmica, Proxy ativo).
- Teste de navegador (Chrome headless via `playwright-core` numa pasta temporária, **fora do projeto**; o Playwright MCP estava ocupado e o portal do Maestri parou de carregar no meio). Resultado:

  Bateria completa (24 verificações), rodada depois da correção do `io()`. **Todas passaram:**
  - sem entrar, `/estudantes` e uma rota qualquer levam para `/entrar`;
  - a tela não tem "criar conta" nem cadastro;
  - com os campos vazios aparecem a mensagem geral (anunciada, com foco) e os dois campos marcados (`aria-invalid`);
  - senha errada mostra "E-mail ou senha incorretos. Confira e tente de novo.";
  - senha certa entra e mostra a tela de acesso não liberado, sem navegação e sem lista;
  - quem já entrou e abre `/entrar` vai para `/estudantes`;
  - "Sair" volta para `/entrar`, e depois disso `/estudantes` volta a pedir entrada;
  - link para e-mail inexistente: mensagem genérica e **nenhum e-mail enviado**; a mensagem é idêntica à de um e-mail existente;
  - o e-mail com o link chega na caixa de testes local; `/auth/confirmar?token_hash=…&type=email&next=//exemplo.invalid/x` entra e vai para `/estudantes` (o `next` externo é ignorado);
  - o mesmo link usado de novo e um `code` inválido levam para `/entrar?aviso=link`;
  - sem rolagem horizontal em 375, 768 e 1280 px (`/entrar`, tela de não liberado e a prévia da área logada);
  - ordem de Tab em `/entrar`: Com senha › Link por e-mail › E-mail › Senha › Entrar.

  Depois da última correção (`instant = false`), uma segunda checagem só de console (entrar, tela de não liberado, prévia, clique em "Estudantes", em 375/768/1280) deu **console limpo**. Uma terceira rodada completa foi encerrada pelo Claude Code por falta de memória na máquina, não por falha do teste. Não repeti para não sobrecarregar o ambiente.

- Console do navegador nas três larguras (375, 768 e 1280), com entrada, tela de não liberado e navegação: **limpo** depois das correções acima. Uma divergência de hidratação (`caret-color: transparent`) apareceu só nas rodadas com captura de tela: é estilo injetado pelo próprio Playwright para esconder o cursor nas capturas. Some quando o teste roda sem captura.
- O caminho **autorizado** (cabeçalho com nome, navegação, estado vazio) não pode ser exercitado com login real enquanto a B2 não liberar a leitura de `usuarios_autorizados`. Conferi a casca com uma página de prévia temporária (`/previa-o1`, nome fictício), sem rolagem horizontal em 375 px. **A prévia foi apagada** depois da conferência.
- Busca por `service_role` e `sb_secret` em `src/` e `.env.local`: nenhuma ocorrência. No pacote gerado (`.next`), `sb_secret_` aparece só dentro do próprio `supabase-js`, como verificação de prefixo (`a.startsWith("sb_secret_")`). Nenhuma chave secreta e nenhum JWT de `service_role` no pacote (busca pelo padrão da chave e do JWT: zero resultados).
- Verificação final, depois de apagar a prévia: `npm.cmd run lint` sem erros, `tsc --noEmit` sem erros, `npm.cmd run build` compilado.

## Autoavaliação contra os critérios de aceite

| Critério | Situação |
|---|---|
| `lint` e `build` sem erros | ✅ |
| Login por senha e por link mágico no Supabase local | ✅ senha; ✅ link pelo `token_hash` montado à mão (o fluxo completo pelo e-mail depende do ajuste da B2 no `config.toml` e no modelo do e-mail) |
| Rotas protegidas redirecionam; não autorizado vê só a tela do item 6 | ✅ (caminho autorizado aguarda a B2) |
| Nenhuma forma de criar conta | ✅ nenhum link ou rota; `shouldCreateUser: false`; e-mail inexistente não gera usuário nem e-mail |
| Cores por tokens, contraste AA comprovado | ✅ tabela acima |
| Sem rolagem horizontal em 375/768/1280 | ✅ |
| Console limpo | ✅ (ver a observação sobre o Playwright) |
| Nenhuma `service_role`; nada fora dos arquivos permitidos | ✅ só `src/**`, `.env.local` e este relatório |

## Pontos de atenção

1. **O2 em diante:** toda página em `(area-logada)` precisa de `export const instant = false` (ver Decisões).
2. **Ambiente:** durante a O1 o banco local foi recriado duas vezes (B2), apagando os usuários de teste. No fim, a máquina ficou com CPU em 100% e quase sem memória livre; alguns testes precisaram de tempo limite maior.
3. Fiz uma limpeza fora do projeto: um arquivo vazio que criei sem querer em `C:\DAVITO~1\placeholder.txt` foi apagado. Sobrou a pasta vazia `C:\DAVITO~1`, que a trava de segurança do Claude Code não me deixou remover; pode ser apagada à mão.
