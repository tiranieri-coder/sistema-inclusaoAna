# Relatório da V1 — Visual novo e movimento (parte 1)

**De:** Claude · **Para:** equipe de TI · **Data:** 09/12/2026

Feita no ramo `visual-novo` e juntada ao `main` local em 10/12/2026 (nada foi enviado ao GitHub nem publicado).
Desenho: `docs/superpowers/specs/2026-12-09-visual-novo-e-movimento-design.md`.
Plano: `docs/superpowers/plans/2026-12-09-visual-novo-e-movimento.md`.

## O que mudou

Visual "A · Clara" e movimento "Modo 1 · Discreto", como aprovados. Nenhum texto de tela
que já existia foi alterado. O único texto novo é o botão **Editar dados**, no cartão do
estudante. Não entrou nenhuma biblioteca nova: o movimento é só CSS.

| Arquivo | Mudança |
|---|---|
| `src/app/globals.css` | Cor nova `fundo` (`#f5f8fc`) para o fundo da página. Cinco animações (tela, aba, aviso, janela e fundo da janela), todas só com opacidade e deslocamento, de 0,16 a 0,22 s. A regra de "reduzir movimento" passou a cobrir também o fundo escuro da janela. Saiu a regra de foco amarelo, que só servia ao cabeçalho azul |
| `src/app/layout.tsx` | Fundo da página com a cor nova; cor do navegador no celular passou de azul para branco |
| `src/components/Cabecalho.tsx` (novo) | Cabeçalho branco com uma linha embaixo. Usado na área logada, na tela de entrar e na tela simples |
| `src/components/CascaAreaLogada.tsx` | Usa o cabeçalho novo. Marca, menu, nome de quem entrou e "Sair" numa linha só; no celular, o menu desce para a linha de baixo |
| `src/components/Marca.tsx`, `Navegacao.tsx`, `BotaoSair.tsx` | Cores trocadas para funcionar sobre branco. A opção `sobreAzul` do "Sair" virou `compacto` |
| `src/app/(area-logada)/layout.tsx`, `src/app/entrar/page.tsx` | Usam o cabeçalho novo; o cartão de entrar ganhou a animação de entrada |
| `src/lib/estudantes/iniciais.ts` (novo) | Função que tira as iniciais do nome (primeira letra do primeiro e do último nome). Ignora sujeira de texto colado: caractere invisível, pontuação e acento separado da letra |
| `src/components/ui/Iniciais.tsx` (novo) | Círculo azul-claro com as iniciais. É enfeite: leitores de tela pulam, porque o nome está ao lado |
| `src/app/(area-logada)/estudantes/[id]/CartaoDoEstudante.tsx` (novo) | Cartão no topo da ficha, igual nas três abas: iniciais, nome, começo das observações (até 3 linhas), ano e turma, necessidades, "Arquivado" e o botão "Editar dados" (que leva à aba Dados e some quando ela já está aberta) |
| `src/app/(area-logada)/estudantes/[id]/LinkEditarDados.tsx` (novo) | O botão "Editar dados". Como ele some ao abrir a aba Dados, entrega o foco do teclado à aba "Dados", para quem usa teclado ou leitor de tela não ficar perdido |
| `src/app/(area-logada)/estudantes/[id]/page.tsx` | Usa o cartão. O topo da ficha anima uma vez; o conteúdo da aba anima sozinho a cada troca de aba. As abas Adaptações e Avaliações passaram a escutar também as tabelas de necessidades e a levar as observações em conta, para o cartão não ficar desatualizado |
| `src/components/ui/Abas.tsx` | Aba aberta com fundo azul-claro, negrito e traço azul de 3 px; as outras ganham o fundo ao passar o mouse. Cada aba pode receber um `id` (usado pelo botão "Editar dados") |
| `src/app/(area-logada)/estudantes/ListaEstudantes.tsx` | Iniciais à esquerda de cada estudante; o cartão sobe 1 px e ganha sombra ao passar o mouse ou receber foco |
| `src/app/(area-logada)/estudantes/page.tsx`, `novo/page.tsx` | Animação de entrada na tela. Na lista, o contêiner animado é sempre o mesmo, para a animação não repetir enquanto a pessoa digita na busca |
| `src/components/ui/Aviso.tsx`, `JanelaConfirmacao.tsx`, `Botao.tsx` | Aviso entra suave; a janela de confirmação cresce de 98% a 100% e o fundo escurece junto; o botão afunda 2% ao ser apertado, sem perder o clique de quem aperta bem na borda |
| `testes/unidade/iniciais.test.ts` (novo) | 10 casos das iniciais |
| `testes/e2e/visual.spec.ts` (novo) | 13 casos (V-00 a V-12), descritos abaixo |

Com "reduzir movimento" ligado no aparelho, nada se mexe: nem as animações, nem o cartão
que sobe, nem o botão que afunda.

## Testes

As partes com comportamento novo (iniciais, cartão do estudante, movimento e todas as
correções da revisão) foram feitas com o teste antes do código: o teste falhou primeiro,
pelo motivo esperado, e só depois passou. As tarefas 2 (fundo e cabeçalho) e 4 (iniciais e
realce na lista) são só de estilo: foram travadas pelos testes que já existiam e pela
conferência no navegador; a única exceção é o V-00, escrito quando a conferência achou um
defeito no cabeçalho do celular.

Os testes que só "travam" um comportamento que já estava certo (V-01, V-03, V-06 e V-11)
foram provados de outro jeito: rodaram contra construções do site com um defeito
proposital e falharam, cada um no ponto esperado.

Verificação completa, duas vezes seguidas, no Supabase local e só com dados fictícios:

| Verificação | Resultado nas duas rodadas |
|---|---|
| `npm run lint` | sem erro |
| `npx tsc --noEmit` | sem erro |
| `npm test` | 295 de 295 |
| `npm run build` | sem erro |
| `npm run test:e2e` | 47 de 47 |

Depois da última rodada o banco local voltou ao seed e a porta 3001 ficou livre.

Os 13 casos novos de ponta a ponta:

| Caso | O que prova |
|---|---|
| V-00 | Em 375 px o cabeçalho cabe em duas linhas (antes da correção, o nome de quem entrou quebrava letra por letra) |
| V-01 | Na aba Dados, o nome é o título da página; o cartão mostra ano, turma e necessidades; sem observações não aparece resumo vazio; "Editar dados" não aparece |
| V-02 | "Editar dados" leva à aba Dados e mantém os filtros da lista no endereço |
| V-03 | Observações longas salvas em outra aba do navegador chegam ao cartão sem recarregar, cortadas em 3 linhas, sem repetir a animação de entrada, com um aviso para o leitor de tela e sem empurrar as abas para fora da tela |
| V-04 | Apagar as observações tira o resumo do cartão |
| V-05 | Em 375 px não há rolagem horizontal na lista nem nas três abas da ficha |
| V-06 | A tela entra animada (0,22 s, sem resíduo); digitar na busca e limpar a busca não repetem a animação, nem nos itens que voltam para a lista |
| V-07 | Com "reduzir movimento" ligado, nada se mexe: janela, fundo da janela, botão apertado e cartão da lista |
| V-08 | Em 375 e 360 px o nome fica ao lado das iniciais e o botão "Editar dados" ocupa a largura do cartão |
| V-09 | Pelo teclado, depois de "Editar dados" o foco fica na aba "Dados" |
| V-10 | O botão afunda e o cartão da lista sobe com transição de verdade; o cartão sobe também pelo foco |
| V-11 | Trocar de aba anima só o conteúdo da aba; o topo da ficha não repete |
| V-12 | Apertar um botão largo bem na borda, segurando, ainda conta como clique |

**Ajustes em testes antigos:** nenhum. Os 34 casos de ponta a ponta e os 285 de unidade que
já existiam passaram sem alteração.

## Conferência no navegador

Site de produção local (`next start` na porta 3001), entrando com a conta fictícia do seed.

| Largura | O que foi visto |
|---|---|
| 375 px | Cabeçalho em duas linhas; cartão do estudante com o botão "Editar dados" em largura total; lista com as iniciais e as etiquetas embaixo do nome; sem rolagem horizontal |
| 768 px | Cabeçalho numa linha; cartão com o botão à direita; filtros em duas colunas |
| 1280 px | Igual ao esboço A aprovado |

Também conferido: tirar uma necessidade do estudante direto no banco, com a ficha aberta na
aba Adaptações, faz a etiqueta sumir do cartão sem recarregar, com um só anúncio para o
leitor de tela; trocar de aba anima só o conteúdo da aba (o topo não repete); a janela de
arquivar abre com a animação e fecha no "Cancelar"; uma carga nova da lista não deixa erro
no console.

Os cartões escritos à mão nas abas (itens de adaptação e de avaliação e os dois
formulários) já usavam o mesmo raio, borda e sombra do cartão padrão; não precisaram de
ajuste.

## Contraste dos pares novos

Recalculado pela fórmula de luminância relativa do WCAG 2.1. Texto precisa de 4,5:1;
borda de campo, de 3:1.

| Par | Contraste | Situação |
|---|---|---|
| Texto `#16233a` sobre o fundo `#f5f8fc` | 14,76:1 | passa |
| Texto suave `#4a5568` sobre o fundo | 7,07:1 | passa |
| Azul `#0b4f9e` sobre o fundo | 7,51:1 | passa |
| Borda de campo `#6b7280` sobre o fundo | 4,54:1 | passa (precisa de 3:1) |
| Texto suave sobre o azul-claro `#e8f0fa` | 6,55:1 | passa |
| Azul sobre o azul-claro (iniciais, aba ao passar o mouse) | 6,96:1 | passa |
| Texto sobre o azul-claro (aba aberta) | 13,68:1 | passa |

O contorno de foco continua azul, de 3 px, agora também no menu e no "Sair" (sobre branco:
8,00:1).

## Revisão independente e correções

Depois das seis tarefas, o ramo inteiro passou por duas revisões só de leitura: um revisor
geral e, em seguida, cinco revisores por ângulo (acessibilidade, comportamento do Next e do
React, CSS, qualidade dos testes e regressões), com um cético conferindo cada achado
importante. **Nenhum defeito crítico.** O que foi corrigido, sempre com o teste falhando
antes:

| Achado | Correção | Teste |
|---|---|---|
| Em 375 px o nome caía para baixo do círculo das iniciais | O bloco do nome deixou de ter largura mínima | V-08 |
| Depois de "Editar dados" o foco do teclado sumia (o botão desaparece ao abrir a aba Dados) | O botão entrega o foco à aba "Dados" | V-09 |
| O afundar do botão e o subir do cartão aconteciam de uma vez, sem a transição de 0,15 s; o cartão só subia com o mouse | A transição passou a citar as propriedades certas; o cartão sobe também pelo foco | V-10 |
| Com "reduzir movimento", o cartão ainda subia e o botão ainda afundava | Os dois movimentos só valem para quem não pediu para reduzir | V-07 |
| Em botão largo, apertar bem na borda e segurar perdia o clique (o botão encolhia e saía de baixo do ponteiro) | Área invisível, só durante o aperto, cobre o tamanho original | V-12 |
| Iniciais: caractere invisível colado no nome virava uma "inicial" em branco; acento separado se perdia; pontuação virava inicial | A função limpa o começo de cada palavra | I-08 a I-10 |
| Faltava teste travando: atualização em tempo real e troca de aba sem repetir a entrada; aviso ao leitor de tela; corte em 3 linhas; itens que voltam à lista; dados do cartão | Testes reforçados e provados contra construções com defeito proposital | V-01, V-03, V-06, V-11 |

### Achados menores, não corrigidos (para decidir depois)

1. **No celular, as abas mudam de altura** (60 px) ao trocar entre Dados e as outras, porque
   o botão "Editar dados" só existe fora da aba Dados. É consequência do desenho aprovado;
   manter o botão em todas as abas resolveria.
2. **Leitor de tela e observações:** o resumo no cartão não tem o rótulo "Observações", e o
   leitor lê o texto inteiro (o corte em 3 linhas é só visual), em todas as abas.
3. **Cartão da lista pode piscar** se o mouse parar exatamente na última linha de pixel dele.
4. **Realce da aba ao passar o mouse** é muito sutil (azul-claro sobre fundo quase branco).
5. **Aviso dentro de uma tela que está entrando** anima duas vezes (os dois deslizes somam).
6. **Renomear um ano/série no catálogo** só aparece no cartão das abas Adaptações e
   Avaliações ao recarregar (já era assim no cabeçalho antigo).
7. **Fundo escuro da janela de confirmação** pode não aparecer em navegadores de 2023
   (iPhones presos no iOS 16, por exemplo). A cor já era assim antes; não foi conferido em
   aparelho.
8. **Contorno de foco do menu "Estudantes"** talvez fique cortado em cima e embaixo (já era
   assim; não conferido).
9. **Classes de espaçamento passadas por fora** de `Botao` e `Cartao` não têm efeito (por
   exemplo o `px-4` do "Sair"); já era assim.
10. **Testes:** o V-03 não espera a conexão de tempo real antes de salvar (rodado sozinho,
    logo depois de `supabase db reset`, pode falhar) e depende do V-04 para limpar as
    observações da estudante fictícia.
11. Os esboços usados no desenho ficam numa pasta que o Git ignora.

## Decisões tomadas durante a execução

1. **Teste a mais (V-00).** O plano não tinha teste para o cabeçalho no celular. A
   conferência no navegador mostrou o nome de quem entrou quebrando letra por letra em
   375 px. Escrevi o teste, vi falhar (cabeçalho com 437 px de altura) e corrigi.
2. **Tabelas do tempo real.** Em vez de repetir as duas tabelas de necessidades em cada
   aba, elas entraram na lista comum às três abas. O resultado por aba é o mesmo que o plano
   pedia.
3. **Telas de erro.** As telas "não encontrado" e "não foi possível carregar" também
   ganharam a animação de entrada; o plano só citava as telas normais.
4. **Sem pasta de trabalho separada.** O ramo `visual-novo` foi criado na própria pasta do
   projeto, sem tocar nos arquivos pendentes da B7.
5. **Foco depois de "Editar dados".** Entre manter o botão em todas as abas e levar o foco
   à aba "Dados", escolhi a segunda, que não muda o desenho aprovado.
6. **Achados menores promovidos.** A transição que não acontecia, o "reduzir movimento"
   incompleto, o clique perdido na borda e as iniciais em branco foram tratados como
   importantes e corrigidos, por serem promessas desta parte.

Uma armadilha descoberta nas provas, para a parte 2: dar a um bloco da ficha uma `key` que
muda quando chega uma atualização em tempo real faz o bloco aparecer **duplicado** na tela.
A `key` da aba (`key={aba}`) só muda por navegação, então o código atual não sofre disso.

## O que falta

- O aceite visual foi dado pelo usuário em 10/12/2026, no site local.
- O ramo foi juntado ao `main` local em 10/12/2026 e apagado. Falta enviar o `main` ao GitHub, o que publica em produção: só com o "pode" do usuário. O envio leva junto os 22 commits anteriores que ainda não tinham sido enviados.
- Os testes de ponta a ponta estouram o limite de 15 s quando a máquina fica sem memória (aconteceu em duas de cinco rodadas no `main`, com menos de 1 GB livre). Antes de rodar, vale fechar abas do navegador.
- A B7 continua devolvida e fora deste ramo; os arquivos dela não foram tocados.
