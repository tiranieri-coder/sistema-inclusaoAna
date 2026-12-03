# Relatório O3: ficha do estudante, abas "Dados" e "Adaptações"

**De:** Opus – Front-end · **Para:** Orquestrador · **Data:** 03/12/2026
**Base:** Next.js 16.5.0. Antes de escrever, li em `node_modules/next/dist/docs/`: *Mutating data*, *Server Actions* (segurança: toda ação é alcançável por POST direto), `refresh` e `revalidatePath`.

## O que foi feito

| Item | Onde | Resumo |
|---|---|---|
| 1. Estrutura da ficha | `src/app/(area-logada)/estudantes/[id]/page.tsx`, `src/components/ui/Abas.tsx` | Duas abas, "Dados" (padrão) e "Adaptações"; nenhuma outra aparece. A aba aberta fica no endereço (`?aba=adaptacoes`) junto com os filtros da lista, e "Voltar para a lista" continua devolvendo a mesma lista. O cabeçalho (nome, "3º Ano · Turma A", etiqueta "Arquivado") aparece nas duas abas. O aviso amarelo da O2 saiu. |
| 2. Aba "Dados" | `FormularioEstudante.tsx`, `[id]/AcoesDoCadastro.tsx`, `src/lib/estudantes/cadastro.ts` | Formulário preenchido com nome completo, ano/série, turma, ano letivo, necessidades e observações:<br>• ano/série agrupado por etapa, só os ativos, mais o atual se estiver inativo, com "(desativado)";<br>• turma com sugestões das que já existem (`datalist`), aceitando uma nova;<br>• necessidades em caixas de marcar, com as desativadas que o estudante já tem marcadas e "(desativada)";<br>• perto do ano/série, o texto "Ao mudar o ano letivo, a turma do ano anterior fica guardada no histórico.".<br>Ao salvar, só o que mudou nas necessidades é gravado. Logo abaixo: "Arquivar/Desarquivar estudante" e "Excluir estudante", cada um com sua janela de confirmação. |
| 3. Cadastro novo | `src/app/(area-logada)/estudantes/novo/page.tsx`, `LinkCadastrar.tsx` | Botão "Cadastrar estudante" no topo da lista (leva os filtros) e no estado "Ainda não há estudantes cadastrados". A página `/estudantes/novo` usa o mesmo formulário, sem arquivar/excluir, com o ano letivo atual já preenchido. Depois de salvar, vai para a ficha e mostra "Estudante cadastrado.". `novo` é um segmento fixo, que o Next resolve antes de `[id]`, e as ações conferem o formato UUID do `id`. |
| 4. Aba "Adaptações" | `[id]/AbaAdaptacoes.tsx`, `[id]/FormularioAdaptacao.tsx`, `src/lib/estudantes/adaptacoes.ts`, `src/lib/datas.ts` | Lista da mais recente para a mais antiga, com data (dd/mm/aaaa), descrição, trimestre e disciplina quando houver. O filtro de ano letivo tem como padrão o ano do estudante, mais a opção "Todos os anos", e fica no endereço (`?ano_letivo=2025` ou `todos`). O formulário de registrar/editar aparece dentro da aba:<br>• a data vem com hoje e não aceita data futura;<br>• o ano letivo acompanha a data até a pessoa mexer nele;<br>• trimestre: "Sem trimestre", 1º, 2º, 3º;<br>• disciplina: "Sem disciplina", as ativas e a atual do registro se estiver inativa.<br>Excluir pede confirmação. O trimestre não é deduzido da data. |
| 5. Regras de gravação | `src/app/(area-logada)/estudantes/acoes.ts` | Seis Server Actions: `cadastrarEstudante`, `salvarEstudante`, `alterarArquivamento`, `excluirEstudante`, `salvarAdaptacao` e `excluirAdaptacao`. Detalhes em "Segurança das gravações". |

Componentes novos em `src/components/ui/`:
- `JanelaConfirmacao` (`<dialog>` nativo modal);
- `AreaTexto`, `CaixasDeMarcar`, `Abas` e `ResumoDeErros`;
- `CampoSelecao` ganhou grupos, ajuda e erro;
- `Botao` ganhou a variante `perigoSecundario` e aceita `ref`.

Também novos:
- `src/components/AvisoDaUrl.tsx`: aviso que chega pelo endereço depois de um redirecionamento ("Estudante cadastrado.", "Estudante excluído."); é anunciado e depois sai da URL, para não se repetir ao recarregar;
- `src/hooks/useParametroNaUrl.ts`: filtro de ano letivo guardado na URL, no mesmo padrão dos filtros da lista.

Nenhuma biblioteca nova, e o `package.json` não mudou.

## Segurança das gravações

- **Acesso antes de tudo.** Cada ação começa com `obterAcesso()`:
  - quem não está liberado (sem acesso ou inativo) recebe "Seu acesso não permite fazer isso. Fale com a equipe de TI." e nada é gravado;
  - sem sessão, vai para `/entrar`;
  - sem conexão, recebe "Não foi possível salvar agora. Tente de novo.".
- **Só a sessão de quem entrou.** O cliente é o da sessão (`criarClienteServidor`), nunca a chave `service_role`. O RLS continua sendo a última barreira.
- **Validação repetida no servidor.** A mesma função pura de validação (`cadastro.ts` e `adaptacoes.ts`) roda na tela e no servidor: obrigatórios, tamanhos, faixas, UUID e data não futura (em Brasília). O servidor ainda confere no banco:
  - se o ano/série, as necessidades e a disciplina existem;
  - se estão ativos ou já são os atuais do registro;
  - se o estudante existe;
  - na edição e exclusão de adaptação, se ela pertence àquele estudante (`.eq("id").eq("aluno_id")`). Com o `id` de outro estudante, a resposta é "Esta adaptação não foi encontrada." e nada é gravado.
- **Sem dados pessoais no log.** `registrarFalha` grava só a etapa, o código, o status e no máximo 200 caracteres da mensagem do banco. Não grava nome, texto digitado, e-mail nem token. Depois de todos os testes, o log do `next start` não tinha nenhuma linha com dados pessoais.
- **A tela se atualiza sozinha.** Depois de gravar, `revalidatePath("/estudantes", "layout")` atualiza a página aberta na mesma resposta e invalida a lista e as outras fichas no cache do navegador.

## Decisões

- **Abas como links**, com `aria-current="page"`, e não como `role="tablist"`: cada aba muda o endereço, então é navegação. A aba aberta tem sublinhado grosso e negrito, sem depender só da cor. Tab e Enter funcionam como em qualquer link.
- **Formulários com estado próprio** e envio pelo `onSubmit`, chamando a Server Action numa transição. Com `<form action>`, o React limpa os campos depois do envio; assim o que a pessoa digitou nunca se perde, nem em erro nem em falha de rede. O botão fica "Salvando…" e desativado durante o envio, sem envio duplo.
- **Erros:** um resumo no topo (`role="alert"`, recebe o foco, e cada item leva ao campo) e a mensagem junto de cada campo (`aria-invalid` + `aria-describedby`). Sucessos são anunciados em `role="status"`.
- **Gravação das necessidades sem transação.** Não há função no banco para gravar tudo de uma vez, e `supabase/**` está fora do meu escopo. Então:
  - na edição, o estudante é gravado primeiro e depois as necessidades (inclui as novas, remove as desmarcadas). Se essa segunda parte falhar, aparece a mensagem de erro e a tela mostra o que ficou gravado;
  - no cadastro, se as necessidades falharem depois de o estudante ser criado, a pessoa não volta ao formulário (evita cadastro duplicado): vai para a ficha com "Estudante cadastrado, mas as necessidades não foram salvas. Marque-as de novo e salve.".

  Se quiser que isso seja atômico, é uma função no banco (tarefa do back-end).
- **Exclusão** em duas camadas:
  - a ficha confere as avaliações ao abrir: havendo alguma, mostra a mensagem pedida no lugar do botão;
  - a ação confere de novo antes de apagar e também trata a recusa do banco (código 23503).

  A palavra precisa ser exatamente `EXCLUIR` (espaços nas pontas são ignorados; "excluir" minúsculo não libera). Depois de excluir, volta para a lista com os filtros e mostra "Estudante excluído.".
- **Datas:**
  - grava `AAAA-MM-DDT12:00:00-03:00`;
  - mostra no fuso `America/Sao_Paulo`, formatado no servidor (o mesmo texto em qualquer computador, sem diferença entre servidor e navegador);
  - "hoje" é calculado em Brasília e é o mesmo limite na tela e no servidor.
- **Depois de registrar uma adaptação de outro ano**, o filtro passa para o ano dela, para o registro não "sumir" da tela.
- **Nomes dos parâmetros:** `aba` e `ano_letivo`, porque `ano` já é o filtro de ano/série da lista.
- **Campos que podem crescer:** cada campo do estudante está descrito em `src/lib/estudantes/cadastro.ts` (tipo, rótulo, leitura, validação e coluna). O comentário do topo diz os cinco pontos para acrescentar um campo quando ele existir no banco.

### Textos de tela que não estavam na especificação (para sua revisão)
- "Seu acesso não permite fazer isso. Fale com a equipe de TI." (ação chamada por quem não está liberado; a tela dessa pessoa nem mostra o formulário)
- "Não foi possível salvar. Tente de novo." (erro do banco que não é de conexão)
- "Este estudante não foi encontrado. Ele pode ter sido excluído. Volte para a lista." e "Esta adaptação não foi encontrada. Ela pode ter sido excluída."
- "Estudante arquivado." / "Estudante desarquivado." e, na janela de desarquivar, "O estudante volta para a lista de ativos, com todo o histórico."
- "Estudante cadastrado, mas as necessidades não foram salvas. Marque-as de novo e salve."
- "Nenhuma adaptação registrada." (quando o filtro é "Todos os anos"; com um ano escolhido, é o texto pedido)
- "Não foi possível carregar esta parte da ficha. Tente de novo." e "Não foi possível carregar o formulário. Tente de novo."
- Mensagens dos campos, por exemplo: "Escreva o nome completo.", "Escolha o ano/série.", "Use um ano entre 2000 e 2100, com 4 números.", "Descreva a adaptação.", "A data não pode ser depois de hoje.".

## Como reproduzir cada estado de erro

1. **Campos inválidos (tela):** em `/estudantes/novo`, clicar em "Cadastrar estudante" com tudo vazio, ou escrever 1999 no ano letivo. Numa adaptação: descrição vazia ou data futura.
2. **Campos inválidos (servidor, burlando a tela):** reenviar o POST da ação, com o cabeçalho `Next-Action` capturado no DevTools, trocando um campo (os campos vão como `_1_<nome>`). Recusados no meu teste:
   - estudante: ano/série inexistente, necessidade desativada, nome com 201 caracteres, turma vazia, `id` inválido ou inexistente;
   - adaptação: data futura, descrição só com espaços, trimestre 7, disciplina inexistente, ano 3000, `alunoId` inválido, `id` de adaptação com o `alunoId` de outro estudante.

   Em todos os casos o banco ficou sem mudança.
3. **Falha de conexão ao salvar:**
   - pelo navegador: DevTools → Network → "Offline" e clicar em salvar. Aparece "Não foi possível salvar agora. Tente de novo." e o formulário continua preenchido (testado);
   - pelo servidor: com a ficha aberta, `npx.cmd supabase stop` e salvar. A ação recebe "sem conexão" do `obterAcesso()` e mostra a mesma mensagem. Esse caso eu **não** testei, porque não mexo nos contêineres.
4. **Exclusão bloqueada por avaliação:** criar uma linha em `avaliacoes` para o estudante. A ficha mostra "Este estudante tem avaliações enviadas. Por enquanto ele não pode ser excluído; você pode arquivar." no lugar do botão. Para testar a conferência do servidor: abrir a janela, digitar `EXCLUIR`, criar a linha **antes** de confirmar e então confirmar. A mesma mensagem aparece dentro da janela e nada é apagado (testado assim).
5. **Registro que sumiu:** abrir a ficha em duas abas, excluir numa e salvar na outra. Aparece "Este estudante não foi encontrado…".
6. **Erro ao carregar uma aba:** como na O2, trocar temporariamente o nome da tabela em `carregarOpcoesCadastro()` ou em `carregarAdaptacoes()` (`src/lib/estudantes/dados.ts`). Aparece "Não foi possível carregar esta parte da ficha. Tente de novo." com "Tentar de novo".

## Contraste das cores novas (WCAG 2.1, fórmula de luminância relativa)

| Elemento | Cores | Razão | AA |
|---|---|---|---|
| Botões destrutivos ("Excluir estudante", "Excluir para sempre", "Excluir" na janela) | `branco` sobre `vermelho` | 5,62:1 | ✅ |
| Botão destrutivo no hover | `branco` sobre `vermelho-escuro` | 7,81:1 | ✅ |
| Botão "Excluir" da adaptação (perigo secundário) e título "Excluir estudante" | `vermelho-escuro` sobre `branco` | 7,81:1 | ✅ |
| "Excluir" da adaptação no hover; links do resumo de erros | `vermelho-escuro` sobre `vermelho-claro` | 6,83:1 | ✅ |
| Borda do cartão "Excluir estudante" e do botão "Excluir" (não texto, mín. 3:1) | `vermelho` sobre `branco` | 5,62:1 | ✅ |
| Texto do resumo de erros | `texto` sobre `vermelho-claro` | 13,75:1 | ✅ |
| Aba não aberta (texto) e sublinhado da aba aberta | `azul` sobre `branco` | 8,00:1 | ✅ |
| Aba aberta (texto) | `texto` sobre `branco` | 15,72:1 | ✅ |
| Sublinhado da aba no hover (não texto) | `borda` sobre `branco` | 4,83:1 | ✅ |
| Caixa de marcar marcada e borda do formulário de adaptação (não texto) | `azul` sobre `branco` | 8,00:1 | ✅ |
| Avisos de sucesso ("Estudante salvo." etc.) | `texto` sobre `azul-claro` | 13,68:1 | ✅ |
| Mensagem de erro de campo (texto pequeno em negrito) | `vermelho` sobre `branco` | 5,62:1 | ✅ |

A cortina atrás da janela (`texto` a 60%) é decorativa. Todas as cores vêm dos tokens.

## Como foi testado

- `npm run lint` e `npx tsc --noEmit`: sem erros. `npm run build`: passou (`/estudantes/novo` e `/estudantes/[id]` como Partial Prerender).
- **Build de produção** (`next start -p 3001`), como na O2, porque o `next dev` dá 500 em rotas dinâmicas com pouca memória (havia de 0,07 a 0,23 GB livres). Rodei um comando pesado por vez. Ao terminar, desliguei a 3001 e conferi que a porta ficou livre. A entrada pelo link mágico foi feita na porta 3000.
- **Navegador** (Chrome sem janela, `playwright-core` fora do projeto): **115 verificações, todas passaram**, com a professora fictícia, a inativa e a sem acesso. O console do navegador ficou limpo; a única linha foi o `ERR_INTERNET_DISCONNECTED` da desconexão que eu simulei de propósito. As verificações cobrem:
  - cadastro com TDAH + Dislexia: o estudante aparece em "Todos" logo depois do Bento (3º Ano A) e o contador vai a "9 estudantes";
  - edição de nome (espaços das pontas removidos), turma, necessidades (desmarcar Dislexia, marcar Baixa visão) e observações: ficha e lista atualizadas sem recarregar, e o banco confere;
  - 3º Ano/2026 → 4º Ano/2027: o banco ficou com 2 linhas em `aluno_matriculas` (2026 3º Ano B e 2027 4º Ano B);
  - arquivar (sai de Ativos, entra em Arquivados) e desarquivar;
  - janelas: foco inicial em "Cancelar", título e descrição ligados, `Esc` fecha e o foco volta ao botão, o Tab fica preso na janela, "Cancelar" e `Esc` não apagam nada, sem `EXCLUIR` o botão fica desativado ("excluir" minúsculo também);
  - bloqueio por avaliação, na tela e no servidor;
  - exclusão: volta à lista com os filtros e "Estudante excluído."; no banco, zero linhas em `alunos`, `aluno_deficiencias`, `aluno_matriculas`, `adaptacoes` e `avaliacoes` daquele estudante;
  - adaptações: registrar, editar e excluir; o banco guardou `2026-03-10T15:00:00+00:00` (meio-dia de Brasília) e, depois da edição, `2026-03-11T15:00:00+00:00`, que voltam como 10/03 e 11/03; o ano letivo acompanha a data; filtro por ano e "Todos os anos" no endereço;
  - aba e filtros sobrevivem a recarregar e ao "voltar";
  - envios diretos inválidos (item 2 acima);
  - contas sem acesso e inativa: ação recusada e nenhum dado no código-fonte de `/estudantes/novo`, da ficha e da aba Adaptações;
  - 375, 768 e 1280 px sem rolagem horizontal na lista, no cadastro e nas duas abas;
  - alvos de toque com pelo menos 44 px;
  - ordem do Tab: "Ir para o conteúdo" > Sair > Estudantes > Voltar para a lista > Dados > Adaptações > campos.
- No `audit_log`, as gravações aparecem com o `usuario_id` da professora fictícia.

**Um incidente no meu teste** (já corrigido e limpo): na primeira tentativa de envio direto, o script de teste trocava os campos com o prefixo errado (`1_` em vez de `_1_`). O servidor recebeu o pedido original, que era válido, e registrou a mesma adaptação de novo. Isso aconteceu 14 vezes, sempre no estudante "Teste O3". Não foi falha do código (o pedido era válido), mas o teste não tinha testado nada. As 14 cópias foram apagadas, o script passou a falhar se a troca não acontecer, e o teste foi refeito e passou. Por isso o `audit_log` mostra 16 inserções e 16 exclusões em `adaptacoes`.

**Limpeza:** os estudantes "Teste O3 Fictício Editado" (excluído pela tela) e "Teste O3 Extra" (criado e apagado pela API, com a sessão da professora) não existem mais; também não sobrou nenhuma avaliação de teste. O seed está como antes: 8 estudantes, 9 ligações de necessidade, 6 adaptações, 9 matrículas, 0 avaliações. Os arquivos de sessão do teste, que guardavam tokens, foram apagados. Nenhum estudante do seed foi alterado; o Bento só foi aberto para capturas e para a ordem do Tab, sem salvar.

**Observação para os seus testes automáticos:** o Next 16 mantém a página anterior escondida no documento (para o "voltar" ser instantâneo). Ao ir da lista para `/estudantes/novo`, por exemplo, o filtro "Ano/série" da lista continua no HTML, invisível. Um `getByLabel("Ano/série")` do Playwright encontra dois elementos; filtre os visíveis.

## Autoavaliação contra os critérios de aceite

| Critério | Situação |
|---|---|
| `npm run lint`, `npx tsc --noEmit` e `npm run build` sem erros | ✅ |
| Cadastrar com duas necessidades: posição certa na lista, contador sobe, ficha mostra tudo | ✅ |
| Editar nome, turma, necessidades (marcar e desmarcar) e observações: ficha e lista atualizadas | ✅ |
| Mudar ano letivo e ano/série: ficha mostra o novo; 2 linhas em `aluno_matriculas` | ✅ (conferido pela API com a sessão da professora) |
| Arquivar tira de "Ativos" e põe em "Arquivados"; desarquivar desfaz | ✅ |
| Excluir: Cancelar/`Esc` não apagam; sem `EXCLUIR` não libera; ao confirmar, some da lista e do banco com os ligados | ✅ |
| Estudante com avaliação não é excluído e a mensagem certa aparece | ✅ na tela e no servidor |
| Adaptações: registrar, editar, excluir; data volta igual; data futura e descrição vazia recusadas na tela e no servidor; filtro por ano no endereço | ✅ |
| Validação do servidor recusa dados inválidos com a tela burlada | ✅ 13 envios diretos recusados (6 de estudante e 7 de adaptação), banco sem mudança |
| Quem não é autorizado não vê nem grava nada (tela, código-fonte, ações) | ✅ sem acesso e inativa |
| Aba aberta e filtros da lista sobrevivem a recarregar e ao "voltar" | ✅ |
| AA, teclado (inclusive janelas), três larguras, console limpo | ✅ |
| Nada fora dos arquivos permitidos; nenhuma chave secreta; registros `Teste O3` apagados | ✅ só `src/**` e os dois arquivos de `docs/` permitidos; `service_role` e `sb_secret_` ausentes de `src` e `.next` |

## Pontos de atenção para as próximas tarefas

- **O4 em diante:** novas abas entram no array de `Abas` em `[id]/page.tsx` e num novo valor de `aba`. Novas gravações seguem o padrão de `acoes.ts`: `prepararGravacao()`, validação pura compartilhada, conferência no banco, `falhou()` para o log e `atualizarTelas()`.
- **O5:** a exclusão do estudante precisa passar a apagar os arquivos do Storage antes das linhas de `avaliacoes` (protocolo 5.2). Hoje ela é bloqueada.
- **Atomicidade:** se o Orquestrador quiser gravação atômica do estudante com as necessidades, o caminho é uma função no banco (back-end).

## Correção da devolução 1

**O que mudou:** só `src/components/ui/ResumoDeErros.tsx`.
- Cada link do resumo agora ocupa a linha inteira do item, com altura mínima de 44 px: `flex min-h-11 w-full items-center py-1 break-words`.
- Saiu o espaço de 4 px entre os itens, porque as áreas de 44 px já separam um link do outro.
- Ficaram iguais: o sublinhado, as cores (`vermelho-escuro` sobre `vermelho-claro`, 6,83:1) e o comportamento (clique ou Enter leva o foco ao campo).
- Nenhum outro arquivo mudou.

**Verificação:**
- `npm run lint`, `npx tsc --noEmit` e `npm run build` sem erros.
- No build de produção (`next start -p 3001`, desligado ao terminar e com a porta conferida como livre), medi a altura de cada link do resumo nos três formulários. Em todos, o console ficou sem erros nem avisos e não houve rolagem horizontal.

| Formulário (como o erro foi provocado) | 375 px | 768 px | 1280 px |
|---|---|---|---|
| Cadastro novo `/estudantes/novo` (enviado vazio: 3 links) | 56, 44, 44 | 44, 44, 44 | 44, 44, 44 |
| Ficha, aba Dados (nome e turma apagados: 2 links) | 56, 44 | 44, 44 | 44, 44 |
| Adaptação (descrição vazia e data futura: 2 links) | 44, 56 | 44, 44 | 44, 44 |

(em px; 56 px é quando o texto quebra em duas linhas)

- Em 375 px, a mensagem longa "Ano letivo: Use um ano entre 2000 e 2100, com 4 números." quebra em duas linhas (56 px) sem rolagem horizontal.
- Clique no link "Ano/série" leva o foco ao campo Ano/série; Enter no link "Turma" leva o foco ao campo Turma.
- Os links continuam sublinhados (`text-decoration-line: underline`).
- Nada foi gravado: a validação da tela barra o envio antes do servidor, e o Bento continua como no seed.
