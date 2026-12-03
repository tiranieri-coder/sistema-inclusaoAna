# Relatório O2: lista de estudantes com busca e filtros

**De:** Opus – Front-end · **Para:** Orquestrador · **Data:** 03/12/2026
**Base:** Next.js 16.5.0 (`cacheComponents` e `partialPrefetching` ligados). Antes de escrever, li em `node_modules/next/dist/docs/` as partes de `useSearchParams`, History API nativa (`replaceState`), Suspense/streaming e `instant`.

## O que foi feito

| Item | Onde | Resumo |
|---|---|---|
| 1. Lista `/estudantes` | `src/app/(area-logada)/estudantes/page.tsx`, `ListaEstudantes.tsx` | Cada estudante aparece como cartão com nome completo, "3º Ano · Turma A" e as necessidades como etiquetas. Sem necessidade: "Sem necessidade cadastrada", em texto discreto. Ordem: `anos_series.ordem`, depois turma, depois nome. O nome é o link para `/estudantes/<id>` e cobre o cartão inteiro (área de toque de 90 a 127 px de altura). Cartões empilhados em todas as larguras, sem tabela. Contador acima da lista. |
| 2. Busca por nome | `src/lib/estudantes/filtros.ts` (`normalizar`) | Campo "Buscar por nome" com rótulo visível. Ignora maiúsculas, minúsculas e acentos (NFD + remoção das marcas), acha qualquer parte do nome e responde a cada tecla, sem botão. |
| 3. Filtros | `filtros.ts`, `src/hooks/useFiltrosNaUrl.ts` | Etapa, Ano/série (só os da etapa escolhida), Turma, Necessidade (só as ativas do catálogo) e Situação (Ativos padrão, Arquivados, Todos). Os filtros se combinam entre si e com a busca. "Limpar filtros" só aparece quando há busca ou filtro (situação diferente de Ativos conta) e volta tudo ao padrão. Busca e filtros ficam na URL; valor inválido é ignorado. O novo total é anunciado numa região `aria-live="polite"`, com espera de 0,6 s para não falar a cada tecla. |
| 4. Estados | `page.tsx`, `ListaEstudantes.tsx` | **Carregando:** `Carregando` da O1, "Carregando os estudantes…". **Nenhum cadastrado:** "Ainda não há estudantes cadastrados. Quando um estudante for cadastrado, ele aparece aqui." (sem botão de cadastro). **Nenhum resultado:** "Nenhum estudante encontrado" + "Limpar filtros". **Erro:** aviso vermelho "Não foi possível carregar os estudantes. Tente de novo." + botão "Tentar de novo". |
| 5. Ficha mínima `/estudantes/<id>` | `src/app/(area-logada)/estudantes/[id]/page.tsx` | "Voltar para a lista" (com os mesmos filtros), nome, ano/série e turma, ano letivo, necessidades, etiqueta "Arquivado" quando for o caso e o aviso amarelo "As outras informações deste estudante chegam em breve." Para `id` inexistente ou que não é UUID, mostra "Estudante não encontrado" com o link de volta. O UUID é conferido antes da consulta, então não há erro de conversão no banco nem no console. |
| Pendência O1 nº 1: tipos | `src/lib/supabase/servidor.ts`, `src/proxy.ts`, `src/lib/acesso.ts` | `createServerClient<Database>` nos dois clientes. As consultas passam a ser checadas pelo `tsc`, e saiu o tipo escrito à mão em `obterAcesso()`. |
| Pendência O1 nº 2: `emailRedirectTo` | `src/lib/supabase/config.ts` (`enderecoDoSite()`), `src/app/entrar/acoes.ts`, `.env.local`, `.env.example` | O endereço vem de `NEXT_PUBLIC_SITE_URL` (local: `http://localhost:3000`; no `.env.example` vai só o nome). O cabeçalho `Host` não é mais lido. Veja abaixo o que acontece quando a variável falta. |
| Pendência O1 nº 3: `instant` | as duas páginas novas | `export const instant = false` em `/estudantes` e em `/estudantes/[id]`. |
| Falha de conexão (aprovado na conversa) | `src/lib/supabase/erros.ts`, `src/lib/acesso.ts`, `src/proxy.ts`, `src/app/(area-logada)/layout.tsx`, `src/components/ui/BotaoTentarDeNovo.tsx` | Tela "Não foi possível conectar à plataforma agora. Tente de novo." com botão "Tentar de novo". Detalhes abaixo. |

Componentes novos e reutilizáveis em `src/components/ui/`: `Etiqueta` (necessidade e "Arquivado"), `CampoSelecao` (rótulo visível, mesmo padrão do `CampoTexto`) e `BotaoTentarDeNovo` (`router.refresh()` numa transição, com estado "Tentando…").

## Decisões

- **Uma consulta, filtro no navegador.** O servidor busca de uma vez a lista inteira (limite de ~500 estudantes, sem paginação) e os dois catálogos dos filtros, com o cliente da sessão (RLS). A busca e os filtros rodam no navegador sobre esses dados. Assim a lista responde a cada tecla sem ir ao servidor. Nada é gravado em `localStorage` nem em `sessionStorage` (conferido: os dois ficam vazios).
- **Filtros na URL sem ida ao servidor.** Cada mudança vai para a URL com `history.replaceState`, que o Next integra ao `useSearchParams`. O "voltar" não ganha uma entrada por letra digitada. A tela usa estado próprio, porque o Next atualiza `useSearchParams` numa transição e um campo de texto preso a ele perderia letras. O gancho guarda as URLs que ele mesmo escreveu: quando a URL muda por outro motivo (link "Estudantes" do menu, voltar ou avançar), a tela passa a seguir a URL. No teste, a primeira versão desse reconhecimento falhou no link do menu e foi corrigida.
- **A ficha carrega os filtros na própria URL** (`/estudantes/<id>?busca=...`). Assim "Voltar para a lista", recarregar a ficha e o "voltar" do navegador devolvem a mesma lista. Os valores são relidos pelo mesmo leitor da lista, que descarta o que for inválido; o link de volta é montado por nós, nunca copiado da URL.
- **Toda leitura de dados passa por `obterAcesso()`.** `carregarListaDeEstudantes()` e `carregarEstudante()` chamam `obterAcesso()` antes de consultar e não consultam nada para quem não está liberado. Isso vale mesmo com a guarda do layout, porque o Next 16 monta o resultado da página separado do layout. Resultado conferido: para as contas inativa e sem acesso, o código-fonte de `/estudantes`, `/estudantes?situacao=todos` e da ficha não contém nenhum nome, necessidade nem ano/série.
- **Contador**, conforme a sua resposta: o total é o da situação escolhida, e "Ativos" é o padrão. Exemplos: "7 estudantes"; "1 de 7 estudantes" com filtro; "Arquivados" sozinho dá "1 estudante" e "Todos" sozinho dá "8 estudantes". A situação sozinha não vira "N de N", mas conta como filtro para o botão "Limpar filtros".
- **Turmas no filtro** são as que existem entre os estudantes da situação, da etapa e do ano/série escolhidos. A busca e a necessidade não mudam a lista de turmas. Se a turma escolhida deixa de existir (ao trocar o ano, por exemplo), ela é limpa. O mesmo vale para um ano/série de outra etapa.
- **Anos/séries no filtro:** os ativos do catálogo, mais os inativos que ainda tenham estudante.
- **Necessidades do estudante:** as etiquetas mostram todas as ligadas a ele, mesmo que o item tenha sido desativado no catálogo depois. O filtro mostra só as ativas, como pede a tarefa.
- **"Estudante não encontrado"** é desenhado pela própria página, sem `notFound()`. A área logada já começou a ser enviada (streaming), e assim não aparece erro em nenhum console.
- **Menu:** "Estudantes" fica com `aria-current="page"` só na própria lista; dentro da ficha passa a `aria-current="true"`.
- **Cartão clicável:** o link é o nome, estendido por cima do cartão com `::after`. O leitor de tela ouve só o nome do estudante, e o contorno de foco aparece em volta do cartão todo (regra `.link-cartao` no `globals.css`).
- **Sem bibliotecas novas.** O `package.json` não mudou.

### `NEXT_PUBLIC_SITE_URL` ausente em produção

`enderecoDoSite()` devolve `null` quando a variável falta ou não é um endereço `http(s)` válido. Nesse caso o pedido de link é feito **sem** `emailRedirectTo`, e o Supabase usa o "Site URL" configurado no painel dele. A página não quebra, nada é lançado e a mensagem para a pessoa é a mesma. Duas observações:
- variáveis `NEXT_PUBLIC_*` entram no build: na Vercel, ela precisa estar definida **antes** do build, e mudar o valor exige um novo deploy;
- o modelo de e-mail da B2 usa `{{ .SiteURL }}/auth/confirmar?...`. Hoje, portanto, o link do e-mail segue o "Site URL" do Supabase de qualquer forma; o `emailRedirectTo` também precisa estar na lista de endereços permitidos do Auth.

### Falha de conexão (condições a, b, c e d da sua resposta)

- **a) Falha fechada.** `falhaDeConexao()` (`src/lib/supabase/erros.ts`) só devolve verdadeiro para:
  - `AuthRetryableFetchError` do supabase-js, que cobre fetch que falhou ou tempo esgotado, além de respostas 5xx do Auth;
  - status 0 ou 5xx do PostgREST.

  Qualquer outro erro segue o caminho de antes: sem sessão vai para `/entrar`; outro erro na liberação vira "acesso não liberado". Conferi a regra com a biblioteca real:

  | Situação | Erro devolvido | Tratado como |
  |---|---|---|
  | `getUser` com servidor fora do ar | `AuthRetryableFetchError`, status 0 | sem conexão |
  | Token inválido com servidor no ar | `AuthApiError` 403 | `/entrar` |
  | Sem sessão | `AuthSessionMissingError` | `/entrar` |
  | Consulta com servidor fora | status 0 | sem conexão |
  | Consulta negada (anônimo) | status 401, código 42501 | não é conexão |

  O proxy só deixa passar sem redirecionar no caso de conexão.
- **b)** Nessa tela o layout **não renderiza os filhos**: nada de menu, nome de quem entrou ou dados. Conferido no navegador: navegação 0, nome ausente, nenhum dado de estudante. As páginas também não consultam nada, porque `obterAcesso()` devolve "sem-conexao" e elas retornam vazio.
- **c)** O texto é "Não foi possível conectar à plataforma agora." (título) e "Tente de novo.", os dois dentro de `role="alert"`, com o botão "Tentar de novo". O detalhe técnico vai só para o log do servidor (`[plataforma] Falha ao ...`): nome do erro, código, status e no máximo 200 caracteres da mensagem, sem e-mail, token ou cookie.
- **d)** O aviso vermelho da lista continua existindo para quando só a consulta da lista falha.

**Como reproduzir cada caso:**

1. **Só a consulta da lista falha** (aviso vermelho da lista). A tela "sem conexão" **não** serve para isso: parar só o contêiner do PostgREST também derruba a checagem de liberação, e aparece a tela de conexão. Duas formas:
   - *pelo banco* (desfaz com o `grant`), entrando antes como a professora:
     `docker exec -i supabase_db_plataforma-inclusao-ranieri psql -U postgres -c "revoke select on public.alunos from authenticated;"`
     → abrir `/estudantes` mostra o aviso vermelho (a consulta volta com 42501, que não é erro de conexão). Para desfazer:
     `docker exec -i supabase_db_plataforma-inclusao-ranieri psql -U postgres -c "grant select on public.alunos to authenticated;"`
   - *pelo código* (foi assim que eu testei, sem tocar no banco): em `src/lib/estudantes/dados.ts`, trocar temporariamente `supabase.from("alunos").select(CAMPOS_ESTUDANTE)` por `supabase.from("alunos_simulacao_teste" as "alunos").select(CAMPOS_ESTUDANTE)` e abrir `/estudantes`. Desfazer depois.
2. **Falha de conexão** (tela do layout): entrar como a professora, parar o Supabase local (`npx.cmd supabase stop`) e recarregar `/estudantes`. Para voltar, `npx.cmd supabase start` e depois "Tentar de novo". Sem nenhum cookie de sessão, a pessoa vai para `/entrar`, como antes, porque aí não há o que conferir. Eu **não** parei os contêineres (você pediu para não mexer). Testei as telas forçando `obterAcesso()` a devolver "sem-conexao" por alguns segundos no servidor de desenvolvimento e desfiz em seguida; `cmp` confirmou os arquivos idênticos ao original. A classificação dos erros foi testada à parte, com a biblioteca real (tabela acima).

Observações:
- quando só a consulta da lista falha por rede, o supabase-js tenta de novo três vezes (1 s, 2 s e 4 s) antes de devolver o erro: o "Carregando" fica uns 7 s na tela;
- em desenvolvimento, o Next repete no console do navegador os `console.error` do servidor, com a marca "Server". Nos dois estados de erro aparece ali a linha `[plataforma] Falha ao ...`. No build de produção ela fica só no log do servidor.

## Limitação do ambiente: ficha testada no build de produção

No `next dev` da porta 3000, qualquer rota dinâmica (`/estudantes/<id>`) respondia **500**. Cada pedido tenta iniciar o processo auxiliar do Next que confere caminhos dinâmicos. Esse processo encerrava na hora com o erro `Next.js static paths worker exited with code: 3221225794` (0xC0000142, falha de inicialização de processo no Windows, típica de falta de memória ou de recursos). Nesse momento havia de 0,7 a 1 GB livres. A lista (rota sem parâmetro) funcionava normalmente.

Com a sua autorização:
- rodei `npm run build` (passou);
- subi `next start -p 3001` só durante os testes e desliguei em seguida (porta 3001 livre ao terminar).

O build foi refeito uma vez, depois da correção do link do menu, e também passou. O teste completo foi feito nesse build de produção. A entrada pelo link mágico continuou na porta 3000 (o cookie de sessão vale para as duas portas). O `next dev` da porta 3000 e os contêineres do Supabase não foram tocados.

## Contraste das cores novas (WCAG 2.1, fórmula de luminância relativa)

| Elemento | Cores | Razão | AA |
|---|---|---|---|
| Etiqueta de necessidade (texto) | `azul-escuro` sobre `azul-claro` | 9,76:1 | ✅ |
| Borda da etiqueta de necessidade | `azul` sobre `azul-claro` | 6,96:1 | ✅ |
| Etiqueta "Arquivado" (texto e borda) | `texto` sobre `amarelo` | 10,89:1 | ✅ |
| Nome do estudante (link) e "Voltar para a lista" | `azul` sobre `branco` | 8,00:1 | ✅ |
| Ano/série e turma; "Sem necessidade cadastrada"; rótulos da ficha | `texto-suave` sobre `branco` | 7,53:1 | ✅ |
| Opção escolhida nos campos de seleção | `texto` sobre `branco` | 15,72:1 | ✅ |
| Borda dos campos de seleção (não texto, mínimo 3:1) | `borda` sobre `branco` | 4,83:1 | ✅ |
| Seta dos campos de seleção | `texto` sobre `branco` | 15,72:1 | ✅ |
| Borda do cartão no hover e contorno de foco do cartão | `azul` sobre `branco` | 8,00:1 | ✅ |
| Faixa vermelha da tela "sem conexão" (não texto) | `vermelho` sobre `branco` | 5,62:1 | ✅ |
| Aviso de erro da lista (texto) | `texto` sobre `vermelho-claro` | 13,75:1 | ✅ |
| Aviso amarelo da ficha (da O1) | `texto` sobre `amarelo` | 10,89:1 | ✅ |

Nenhuma cor fora dos tokens: a paleta padrão do Tailwind continua desligada.

## Como foi testado

- `npx tsc --noEmit`: sem erros. `npm run lint`: sem avisos. `npm run build`: passou (`/estudantes` e `/estudantes/[id]` como Partial Prerender).
- Navegador (Chrome sem janela, `playwright-core` numa pasta temporária fora do projeto): **57 verificações, todas passaram**, contra o build de produção na porta 3001, com o seed da A2-3. Entrada pelo link mágico lido na caixa de testes. **Console do navegador: nenhum erro nem aviso.** Principais verificações:
  - contagens: Ativos 7 ("7 estudantes"), Arquivados 1 ("1 estudante", com etiqueta), Todos 8 ("8 estudantes");
  - ordem exibida: Íris (Ed. Infantil) · Alice (1º A) · Bento (3º A) · Cecília (3º B) · João (6º A) · Érica (9º B) · Otávio (1ª Série A); com "Todos", Zeca (5º A) entra antes de João;
  - busca "joao" → João, "erica" → Érica, "iris" → Íris, "araujo" e "ÁRAÚJO" → João Fictício de Araújo; digitação rápida tecla a tecla mantém o texto e a URL;
  - 3º Ano + TDAH → só "Bento Teste Fictício", contador "1 de 7 estudantes", anúncio `aria-live` com o mesmo texto;
  - filtros mantidos ao recarregar, ao usar "Voltar para a lista" e ao usar o "voltar" do navegador; o link "Estudantes" do menu volta à lista sem filtros;
  - etapa Ensino Médio → o ano/série mostra só 1ª, 2ª e 3ª Série, turmas "A", resultado só Otávio;
  - nenhum resultado → "Nenhum estudante encontrado" + "Limpar filtros"; "Limpar filtros" volta a 7 e leva o foco para a busca;
  - URL com valores inválidos (`etapa=xx&ano=abc&turma=ZZ&necessidade=123&situacao=zzz`) → 7 estudantes, sem erro; ano de outra etapa é ignorado;
  - ficha: dados corretos, "Arquivado" no Zeca, "Sem necessidade cadastrada" na Íris, link de volta com os filtros; `id` inexistente, `abc` e `';--` → "Estudante não encontrado";
  - 375, 768 e 1280 px: sem rolagem horizontal na lista e na ficha;
  - teclado: "Ir para o conteúdo" > Sair > Estudantes > Buscar por nome > Etapa > Ano/série > Turma > Necessidade > Situação > estudantes, um por um; Enter abre a ficha;
  - contas inativa e sem acesso: tela de acesso não liberado e código-fonte sem nenhum dado (lista, lista com "Todos" e ficha).
- Estados de erro: veja "Como reproduzir" acima (testados por simulação temporária, já desfeita).
- Busca por segredos: `service_role` só aparece no comentário de aviso do `.env.example` (já existia). Nenhuma chave `sb_secret_` ou JWT de serviço em `src`, `.env.example` nem `.next`.

## Autoavaliação contra os critérios de aceite

| Critério | Situação |
|---|---|
| `npm run lint`, `npx tsc --noEmit` e `npm run build` sem erros | ✅ `npm run lint` e `tsc` limpos; build passou (duas vezes, a segunda após a correção do menu). |
| Seed: 7 Ativos, 1 Arquivado, 8 Todos | ✅ |
| Busca sem acento e em minúsculas acha nomes acentuados | ✅ joao, erica, iris, araujo |
| Filtros combinam (3º Ano + TDAH → só Bento) | ✅ |
| Filtros e busca sobrevivem a recarregar e a ir à ficha e voltar | ✅ recarregar, "Voltar para a lista" e "voltar" do navegador |
| Os quatro estados existem, com texto simples | ✅ carregando, nenhum cadastrado, nenhum resultado e erro. O estado "nenhum cadastrado" não pôde ser visto com o seed (há 8 estudantes) e não criei dados; o código é simples (lista vazia → mensagem). |
| Quem não é autorizado não vê nenhum dado (lista, ficha, código-fonte) | ✅ inativa e sem acesso conferidas no HTML bruto |
| AA, teclado, três larguras e console limpo | ✅ (em desenvolvimento, o estado de erro repete o log do servidor no console; veja acima) |
| As três pendências herdadas da O1 | ✅ tipos `Database`, `NEXT_PUBLIC_SITE_URL`, `instant = false` nas páginas novas |
| Nada fora dos arquivos permitidos; nenhuma chave secreta | ✅ só `src/**`, `.env.local`, `.env.example` e este relatório/nota |

Sobre o relatório da O1: o marcador `RESULTADO_TESTES` já tinha sido preenchido antes da sua observação (a busca no arquivo dá 0 ocorrências).

## Pontos de atenção para as próximas tarefas

- Toda página nova em `src/app/(area-logada)/` precisa de `export const instant = false`, e toda leitura de dados deve chamar `obterAcesso()` antes (como em `src/lib/estudantes/dados.ts`).
- A O6 (tempo real) pode recarregar a lista com `router.refresh()`: os filtros ficam no estado da tela e na URL, e não se perdem.
- O erro 0xC0000142 do `next dev` deve voltar enquanto a máquina estiver com pouca memória livre. Rotas dinâmicas (as fichas da O3 em diante) podem precisar ser testadas no build de produção, como aqui.
