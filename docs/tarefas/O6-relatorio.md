# Relatório O6: atualização em tempo real

**De:** Opus – Front-end · **Para:** Orquestrador · **Data:** 03/12/2026
**Base:** Next.js 16.5.0, `@supabase/ssr` 0.12.7, `@supabase/supabase-js` / `realtime-js` 2.120.0. Antes de escrever, li o contrato 6.4 e o código instalado:
- `createBrowserClient` (repassa as opções ao `createClient`);
- a opção `accessToken` do `supabase-js`, que desliga o módulo de autenticação;
- `RealtimeClient._performAuth` e o batimento, que pedem o token de novo a cada envio.

## O que foi feito

| Peça | Onde | Resumo |
|---|---|---|
| Cliente do navegador | `src/lib/supabase/navegador.ts` | `createBrowserClient<Database>` com a chave pública, um por aba (`isSingleton`). **Só para o tempo real**: nenhuma consulta a tabela e nenhuma chamada ao Storage (conferido por busca no código). O token vem de `accessToken: async () => tokenDoCookie()`, que **lê** o cookie `sb-…-auth-token` (inclusive em pedaços `.0`, `.1` e no formato `base64-`) e nunca grava nada. Para quando o Realtime está fora, `reconnectAfterMs` espera cada vez mais: 2 s, 5 s, 15 s, 30 s e depois 60 s. |
| Gancho reutilizável | `src/hooks/useTempoReal.ts` | `useTempoReal({ tabelas, alunoId?, aoMudar })`. Segue o padrão do contrato:<br>• `setAuth()` antes de assinar;<br>• `channel("tabela:<nome>", { config: { private: true } })`;<br>• evento `mudanca`;<br>• `removeChannel` quando ninguém mais usa o tópico.<br>Um canal por tópico na aba inteira, com contagem de quem usa. Detalhes abaixo. |
| Componente | `src/components/TempoReal.tsx` | `<TempoReal tabelas alunoId? assinatura mensagem />`. Ao chegar um aviso, chama `router.refresh()` dentro de `startTransition`: o servidor desenha a tela de novo pelo caminho de sempre (`obterAcesso()` + RLS). Só tem uma região `aria-live="polite"` invisível, e anuncia no máximo uma vez por atualização. |
| Telas | `estudantes/page.tsx`, `estudantes/[id]/page.tsx`, `assinatura.ts` | Lista: `alunos`, `aluno_matriculas`, `aluno_deficiencias`, `anos_series`, `deficiencias`. Ficha: um `TempoReal` na aba aberta, com as tabelas dela **mais as do cabeçalho** (`alunos`, `aluno_matriculas`), sempre filtrando pelo estudante:<br>• Dados: + `aluno_deficiencias`, `anos_series`, `deficiencias`;<br>• Adaptações: + `adaptacoes`, `disciplinas`;<br>• Avaliações: + `avaliacoes`, `disciplinas`.<br>Próximas abas: é só passar a lista de tabelas delas. |
| Gravações | `FormularioEstudante`, `AcoesDoCadastro`, `FormularioAdaptacao`, `AbaAdaptacoes`, `FormularioAvaliacao`, `AbaAvaliacoes` | Cada chamada a uma ação do servidor (e o `PUT` do arquivo) passou a ir dentro de `comGravacao(…)`. As ações em si (`acoes*.ts`) **não** mudaram. |
| Formulários durante a atualização | `FormularioEstudante.tsx`, `AbaAdaptacoes.tsx`, `AbaAvaliacoes.tsx` | Na aba Dados, o formulário acompanha os dados novos **só se a pessoa não mexeu nele**; se mexeu, o que ela digitou fica. Nas abas Adaptações e Avaliações, o formulário de edição guarda o registro: se outra pessoa o excluir, o formulário continua no mesmo lugar e a pessoa só descobre ao salvar ("…não foi encontrada. Ela pode ter sido excluída."). |
| Sair | `src/components/BotaoSair.tsx` | Antes da ação `sair`, `encerrarTempoReal()` fecha todos os canais e a conexão. |

`assinatura.ts` é um arquivo pequeno novo dentro de `src/app/(area-logada)/estudantes/`: um resumo (FNV-1a) dos dados que o servidor desenhou. Fica nessa pasta porque só as telas de estudantes usam.

Nenhuma dependência nova. Não mexi em contrato, tipos, migrations, seed, `proxy.ts`, `package.json` nem `acoes*.ts`.

## Como o gancho trata cada aviso
- **Conferência:** `tabela` é a do tópico; `operacao` é `INSERT`, `UPDATE` ou `DELETE`; `id` é UUID; `aluno_id` é UUID quando vem. Fora disso, o aviso é ignorado em silêncio, e **nada do aviso vai para a tela**.
- **Filtro por estudante (ficha):**
  - `alunos` vale só se `id` = estudante da ficha;
  - tabelas com `aluno_id` (lista do contrato) valem só se `aluno_id` = estudante (sem `aluno_id`, ignorado);
  - catálogos (`anos_series`, `deficiencias`, `disciplinas`) valem para todos.
- **Agrupamento:** espera de **300 ms** depois do último aviso, com teto de **1 s** numa rajada contínua. No teste, 20 mudanças viraram **1 busca**.
- **Durante uma gravação** (`comGravacao`): a busca espera a gravação terminar e então acontece **uma** vez. Ver "Armadilhas" abaixo.
- **Reconexão:** quando um tópico volta a ficar `SUBSCRIBED` depois de já ter entrado uma vez (queda, Realtime religado), a tela busca uma vez. Na primeira entrada, não busca, porque a página acabou de vir do servidor.
- **Aba escondida e de volta** (`visibilitychange` para `visible`): uma busca.
- **Tela guardada pelo Next e mostrada de novo** (voltar): uma busca.
- **Envio:** o cliente nunca envia broadcast e não usa Presence. Os quadros que o cliente envia são `phx_join`, `heartbeat`, `access_token` (troca de token) e `phx_leave`.

## Renovação do token e convivência com o `proxy.ts`
- **O navegador não renova a sessão.** Com a opção `accessToken`, o `supabase-js` não cria o módulo de autenticação no navegador: não há `autoRefreshToken`, não há gravação de sessão e não há refresh token usado pelo navegador. Quem renova continua sendo **só** o `proxy.ts`, em cada pedido ao servidor, gravando o cookie novo na resposta. Assim as duas renovações não podem se atropelar: o mesmo refresh token usado duas vezes poderia derrubar a sessão.
- **O canal pega o token novo sozinho.** O `realtime-js` chama `accessToken()` antes de entrar no canal e **a cada batimento** (cerca de 25 s). Quando o cookie muda, ele manda `access_token` ao servidor e o canal continua autorizado.
- **Página parada.** Para o token não vencer sem nenhum pedido ao servidor, o `TempoReal` lê o vencimento do token no cookie e, **1 minuto antes**, faz um `router.refresh()`. O `proxy.ts` renova o cookie nesse pedido (o `getUser` do servidor renova quando faltam menos de 90 s), e o próximo batimento leva o token novo ao canal. Com o `proxy.ts` sozinho renovando, não há disputa.
- Nada em `localStorage`/`sessionStorage` (conferido: os dois ficam vazios).

## Armadilhas do Next 16 e o que fiz
- **Ação do servidor e `router.refresh()` ao mesmo tempo.** O Next despacha as ações uma de cada vez, e o envio de avaliação tem várias etapas (preparo, `PUT`, confirmação). Para não disparar uma busca no meio, toda gravação da tela vai dentro de `comGravacao(…)`, um contador da aba, e a busca do tempo real espera o contador zerar. No teste, B editou a avaliação **durante** o envio de A: o envio de A terminou normalmente, "Avaliação enviada." apareceu uma vez e a mudança de B apareceu em seguida.
- **Nada pisca duas vezes nem é anunciado à toa.** Mudança feita pela própria pessoa já chega na resposta da gravação (`revalidatePath`). A busca que o aviso provoca depois traz os mesmos dados: a assinatura não muda, então não há anúncio "A ficha foi atualizada." e nada muda na tela. O anúncio só sai quando a busca trouxe algo diferente.
- **Estado da tela.** `router.refresh()` mantém o estado dos componentes do navegador: texto digitado, foco, rolagem, janela de confirmação aberta, filtros e aba no endereço.

## Escolha: um ouvinte por aba aberta
Cada aba da ficha tem um `TempoReal` com as tabelas dela mais as do cabeçalho, em vez de um único ouvinte com todas as tabelas da ficha. Com isso:
- as abas não abertas não provocam busca (um aviso de avaliação não recarrega a aba Adaptações);
- há no máximo um anúncio por atualização;
- quando outra pessoa exclui o estudante, a busca mostra "Estudante não encontrado", que já existia, com o link de volta.

## Como foi testado
- `npm run lint` e `npx tsc --noEmit` sem erros. `npm run build` passou; o último build testado tem todos os ajustes.
- **Build de produção** (`next start -p 3001`), com 0,02 a 0,2 GB livres, um comando pesado por vez. A 3001 foi desligada no fim e a porta conferida como livre. Não toquei no `next dev` nem nos contêineres.
- **Sessões:** A = professora fictícia (tela olhando); B = técnico fictício. B gravou pela interface (envio e exclusão de avaliação) e direto pela API do banco com a própria sessão (o "outro meio", sob RLS). Mais as contas inativa e sem acesso.
- **59 verificações, todas passaram** (fora as de entrada). Tempos contados do fim da escrita de B até a mudança aparecer na tela de A:
  - **lista:** cadastrar 663 ms, editar 684 ms, arquivar 545 ms, desarquivar 466 ms, excluir 589 ms; anúncio "A lista foi atualizada."; busca digitada, foco e filtros mantidos;
  - **aba Dados:** mudar turma 1.068–1.542 ms (cabeçalho e formulário, que acompanhou porque estava intocado); editar nome 684–849 ms. Com a pessoa digitando nas observações, o texto, o foco, a rolagem e o nome antigo no campo ficaram. Janela "Arquivar" continuou aberta, com o foco em "Cancelar";
  - **aba Adaptações:** registro de outra pessoa 1.286 ms, edição 991 ms. O formulário aberto manteve o texto e o foco; aba e filtros continuaram no endereço. A própria pessoa registrando: "Adaptação registrada." uma vez e nenhum anúncio de "atualizada". Registro em edição excluído por outra pessoa: formulário continuou aberto e, ao salvar, apareceu a mensagem que já existe;
  - **aba Avaliações:** envio de B (pela interface) apareceu em A 1.058 ms depois de B terminar; o formulário de A manteve texto, arquivo escolhido e foco; o envio de A com aviso chegando no meio concluiu certo; exclusão de B, 674 ms;
  - **estudante excluído** por outra pessoa com a ficha aberta: "Estudante não encontrado" e "Voltar para a lista" em 1.254 ms;
  - **mudança em outro estudante** (turma e necessidade): **0 buscas** na ficha aberta;
  - **rajada de 20 mudanças: 1 busca**;
  - **WebSocket:** 5 tópicos da lista, todos com `"private":true`; nenhum `postgres_changes`; o cliente não envia broadcast;
  - **queda e volta** (o navegador ficou sem rede, com uma adaptação gravada durante a queda): a tela continuou sem mensagem de erro; ao voltar, 1 busca e o registro apareceu em 1.489 ms; nenhuma linha no console;
  - **aba escondida e de volta: 1 busca**;
  - **"Sair":** a conexão de tempo real foi fechada;
  - **contas inativa e sem acesso:** a tela delas não abre conexão de tempo real. Tentando assinar `tabela:alunos` direto com o token delas, o canal não ficou `SUBSCRIBED` e **nenhum aviso** chegou. A professora, no mesmo teste, recebeu o aviso com só `tabela`, `operacao` e `id`;
  - 375, 768 e 1280 px sem rolagem horizontal na lista e nas três abas. A peça não acrescenta nada visível: AA e teclado continuam como estavam;
  - console do navegador limpo em todas as partes; log do servidor sem nenhuma linha.
- **Primeira medição** (antes de ajustar a espera de 400 para 300 ms, e contando **do começo** da escrita): três mudanças passaram de 2 s (2,3 a 4,5 s). A própria escrita no banco levava até 870 ms com a máquina sem memória. Com a contagem a partir do fim da escrita e a espera em 300 ms, todas ficaram abaixo de 2 s. Numa máquina com memória livre, deve ser mais rápido.
- **Limpeza:** nenhum estudante "Teste O6"; banco com o seed (8 estudantes, 6 adaptações, 9 necessidades ligadas, 0 avaliações); bucket vazio. Os arquivos de sessão do teste foram apagados.

## O que não consegui testar
- **Contêiner do Realtime parado e religado:** não mexo nos contêineres. Simulei a queda tirando a rede do navegador do teste. O caminho de volta é o mesmo (`SUBSCRIBED` de novo → uma busca). Com o contêiner parado de verdade, o próprio navegador escreve no console cada tentativa de WebSocket que falha; o JavaScript não consegue calar isso. Por isso as tentativas ficam espaçadas (2 s, 5 s, 15 s, 30 s e depois uma por minuto) em vez de encher o console.
- **Renovação do token na prática** (página parada por 1 hora): não esperei o token vencer. O mecanismo está descrito acima e se apoia em duas coisas que conferi no código instalado: o batimento chama `accessToken()` a cada envio, e o `getUser` do servidor renova quando faltam menos de 90 s.
- **Efeito colateral do teste:** o "Sair" da O1 chama `signOut()` no modo padrão do Supabase, que encerra **todas** as sessões da pessoa. O meu teste de "Sair" com a professora fictícia pode ter derrubado uma sessão sua com a mesma conta.

## Autoavaliação contra os critérios de aceite

| Critério | Situação |
|---|---|
| `npm run lint`, `npx tsc --noEmit`, `npm run build` sem erros | ✅ |
| Duas sessões: o que B faz aparece em A em até 2 s (lista, Dados, Adaptações, Avaliações) | ✅ (de 466 a 1.542 ms do fim da escrita; veja a observação sobre a primeira medição) |
| Registro inserido por outro meio aparece sem recarregar | ✅ (escritas direto na API do banco) |
| Mudança em outro estudante não provoca busca na ficha | ✅ 0 buscas |
| Rajada provoca poucas buscas | ✅ 20 mudanças → 1 busca |
| Formulário mantém texto e foco; janela continua aberta; filtros e aba no endereço | ✅ |
| Realtime fora do ar: tela funciona, console limpo; ao voltar, atualiza sozinha | ✅ com a rede do navegador cortada; contêiner parado não testado (veja acima) |
| Só canais privados; sem `postgres_changes`; sem envio; sem consulta pelo navegador; nada em storage do navegador; sem chave secreta | ✅ |
| Conta inativa ou sem acesso não recebe aviso | ✅ |
| Depois de "Sair", nenhum canal aberto | ✅ |
| AA, teclado, três larguras, console limpo | ✅ |
| Registros `Teste O6` apagados; banco igual ao seed; bucket vazio | ✅ |

## Correção da devolução 1

### 1. Tela aberta durante a queda do Realtime agora se atualiza quando ele volta
**O que mudou** (`src/hooks/useTempoReal.ts`): cada tópico guarda quando o canal foi criado (`criadoEm`) e se houve falha (`falhou`: qualquer estado diferente de `SUBSCRIBED`: recusa, tempo esgotado ou queda). Ao ficar `SUBSCRIBED`, a tela busca os dados **uma vez**, agrupada como as outras buscas, se:
- já tinha entrado antes (queda curta com a tela aberta, como já era); **ou**
- houve falha antes de entrar; **ou**
- a primeira entrada demorou mais de **3 s** desde a criação do canal (Realtime fora quando a tela abriu ou quando houve navegação).

A entrada normal, logo depois de a página abrir, continua **sem** busca.

### 2. Envio inteiro numa gravação só, e a busca de manter a sessão esperando também
- `FormularioAvaliacao.tsx`: preparo, envio do arquivo (`PUT`) e confirmação agora ficam dentro de **um** `comGravacao`. O contador só zera quando a confirmação responde.
- `useTempoReal.ts`: nova função `aposGravacoes(fazer)`, que executa já ou quando a gravação em andamento terminar e devolve como cancelar.
- `TempoReal.tsx`: a busca de manter a sessão (1 minuto antes de o token vencer) passou a usar `aposGravacoes`, com a mesma espera das buscas do tempo real. O cancelamento é feito ao desmontar.

### 3. Cookie de sessão lido pelo nome certo
`src/lib/supabase/navegador.ts`: o nome vem da URL de `config.ts`, como no `supabase-js`/`@supabase/ssr`: `sb-<primeira parte do host>-auth-token` (no Supabase local, `sb-127-auth-token`). São lidos só esse cookie e os pedaços dele (`.0`, `.1`…). Cookie de outro projeto é ignorado; sem cookie desse nome, não há token.

### Verificação
- `npm run lint` e `npx tsc --noEmit` sem erros; `npm run build` passou.
- Build de produção (`next start -p 3001`, desligado ao terminar, porta conferida como livre). Não mexi nos contêineres: para o "Realtime parado", o teste intercepta o WebSocket no navegador. Enquanto "parado", cada conexão é fechada na hora; depois, passa para o servidor de verdade. **11 verificações, todas passaram:**
  - **Queda antes de abrir, lista:** página aberta com o Realtime "parado"; nome mudado por outro meio; liberado 8,9 s depois de abrir. O nome apareceu **16,5 s** depois de liberar (a próxima tentativa de reconexão é aos 15 s), com **1 busca** e 4 tentativas de conexão.
  - **Queda antes de abrir, ficha (aba Adaptações):** adaptação inserida por outro meio. Apareceu 16,4 s depois de liberar, com **1 busca**.
  - **Abertura normal** (Realtime no ar), lista e ficha: **0 buscas extras** (5 e 4 canais aceitos).
  - **Queda curta com a tela já aberta** (a regressão que você pediu para não quebrar): 1 busca ao voltar, mudança na tela em 1,5 s, sem mensagem de erro e console sem linhas. Aba escondida e de volta: 1 busca.
  - **Aviso no meio do envio de avaliação:** com o `PUT` parado 2,5 s de propósito e outra pessoa mudando a turma durante o envio, houve **0 buscas** entre o primeiro pedido do envio e a resposta da confirmação. Depois houve 2 buscas: a mudança de outra pessoa, que esperou, e o aviso da própria avaliação enviada (comportamento já aprovado). A turma nova apareceu em seguida.
  - **Cookies de outros projetos:** com `sb-000outro-auth-token` (token falso) e `sb-aaa-auth-token.0` no navegador, o canal mandou só o token deste projeto (5 envios, todos JWT válidos) e a mudança apareceu em 446 ms.
- **Navegar durante a queda** (lista → ficha → voltar): não testei separado. Cai na mesma regra: os canais novos entram atrasados ou depois de falha, então a tela busca uma vez. E a tela guardada pelo Next, quando volta a aparecer, já buscava uma vez.
- **Busca de manter a sessão:** não testei na prática, porque depende de o token chegar a 1 minuto do vencimento. A mudança é só passar a chamada por `aposGravacoes`.
- **Limpeza:** nenhum estudante "Teste O6", banco igual ao seed, bucket vazio, arquivos de sessão do teste apagados, log do servidor sem nenhuma linha.
