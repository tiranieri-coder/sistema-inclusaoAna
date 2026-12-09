# Relatório da V1 — Visual novo e movimento (parte 1)

**De:** Claude · **Para:** equipe de TI · **Data:** 09/12/2026

Ramo `visual-novo`, só nesta máquina (nada foi enviado ao GitHub nem publicado).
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
| `src/lib/estudantes/iniciais.ts` (novo) | Função que tira as iniciais do nome (primeira letra do primeiro e do último nome) |
| `src/components/ui/Iniciais.tsx` (novo) | Círculo azul-claro com as iniciais. É enfeite: leitores de tela pulam, porque o nome está ao lado |
| `src/app/(area-logada)/estudantes/[id]/CartaoDoEstudante.tsx` (novo) | Cartão no topo da ficha, igual nas três abas: iniciais, nome, começo das observações (até 3 linhas), ano e turma, necessidades, "Arquivado" e o botão "Editar dados" (que leva à aba Dados e some quando ela já está aberta) |
| `src/app/(area-logada)/estudantes/[id]/page.tsx` | Usa o cartão. O topo da ficha anima uma vez; o conteúdo da aba anima sozinho a cada troca de aba. As abas Adaptações e Avaliações passaram a escutar também as tabelas de necessidades e a levar as observações em conta, para o cartão não ficar desatualizado |
| `src/components/ui/Abas.tsx` | Aba aberta com fundo azul-claro, negrito e traço azul de 3 px; as outras ganham o fundo ao passar o mouse |
| `src/app/(area-logada)/estudantes/ListaEstudantes.tsx` | Iniciais à esquerda de cada estudante; o cartão sobe 1 px e ganha sombra ao passar o mouse ou receber foco |
| `src/app/(area-logada)/estudantes/page.tsx`, `novo/page.tsx` | Animação de entrada na tela. Na lista, o contêiner animado é sempre o mesmo, para a animação não repetir enquanto a pessoa digita na busca |
| `src/components/ui/Aviso.tsx`, `JanelaConfirmacao.tsx`, `Botao.tsx` | Aviso entra suave; a janela de confirmação cresce de 98% a 100% e o fundo escurece junto; o botão afunda 2% ao ser apertado |
| `testes/unidade/iniciais.test.ts` (novo) | 7 casos das iniciais |
| `testes/e2e/visual.spec.ts` (novo) | 8 casos (V-00 a V-07), descritos abaixo |

## Testes

Cada parte foi feita com o teste antes do código: o teste falhou primeiro, pelo motivo
esperado, e só depois passou.

Verificação completa, duas vezes seguidas, no Supabase local e só com dados fictícios:

| Verificação | Resultado nas duas rodadas |
|---|---|
| `npm run lint` | sem erro |
| `npx tsc --noEmit` | sem erro |
| `npm test` | 292 de 292 |
| `npm run build` | sem erro |
| `npm run test:e2e` | 42 de 42 |

Depois da última rodada o banco local voltou ao seed e a porta 3001 ficou livre.

Os 8 casos novos de ponta a ponta:

| Caso | O que prova |
|---|---|
| V-00 | Em 375 px o cabeçalho cabe em duas linhas (antes da correção, o nome de quem entrou quebrava letra por letra) |
| V-01 | Na aba Dados, o nome é o título da página; sem observações não aparece resumo vazio; "Editar dados" não aparece |
| V-02 | "Editar dados" leva à aba Dados e mantém os filtros da lista no endereço |
| V-03 | Observações longas salvas em outra aba do navegador chegam ao cartão sem recarregar, cortadas em 3 linhas, sem empurrar as abas para fora da tela |
| V-04 | Apagar as observações tira o resumo do cartão |
| V-05 | Em 375 px não há rolagem horizontal na lista nem nas três abas da ficha |
| V-06 | A tela entra animada, e digitar na busca não repete a animação |
| V-07 | Com "reduzir movimento" ligado, nada anima, nem a janela nem o fundo dela |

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

## Decisões tomadas durante a execução

1. **Teste a mais (V-00).** O plano não tinha teste para o cabeçalho no celular. A
   conferência no navegador mostrou o nome de quem entrou quebrando letra por letra em
   375 px. Escrevi o teste, vi falhar (cabeçalho com 437 px de altura) e corrigi. Por isso o
   total é 42 casos, e não os 41 do plano.
2. **Tabelas do tempo real.** Em vez de repetir as duas tabelas de necessidades em cada
   aba, elas entraram na lista comum às três abas. O resultado por aba é o mesmo que o plano
   pedia.
3. **Telas de erro.** As telas "não encontrado" e "não foi possível carregar" também
   ganharam a animação de entrada; o plano só citava as telas normais.
4. **Sem pasta de trabalho separada.** O ramo `visual-novo` foi criado na própria pasta do
   projeto, sem tocar nos arquivos pendentes da B7.

## O que falta

- O aceite visual do usuário, no site local.
- Juntar ao `main` e enviar, o que publica em produção: só com o "pode" do usuário.
- A B7 continua devolvida e fora deste ramo; os arquivos dela não foram tocados.
