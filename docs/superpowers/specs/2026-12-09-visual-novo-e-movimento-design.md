# Parte 1 — Visual novo e movimento (desenho)

Data: 09/12/2026 · Projeto: Plataforma de Inclusão (AEE · Colégio Ranieri)
Estado: aprovado pelo usuário em 09/12/2026

## 1. Por que isto existe

A coordenadora de inclusão (Ana Karla) abriu um chamado pedindo uma plataforma para
registrar continuamente o acompanhamento de cada estudante de inclusão e gerar o
relatório individual no fim de cada trimestre. A plataforma já existe em parte
(login, lista, ficha com Dados, Adaptações e Avaliações, tempo real, segurança
revisada) e está publicada em `https://sistema-inclusao-ana.vercel.app`.

Em 09/12/2026 a TI pediu que o site fique "esteticamente bonito", responsivo, com
transições de tela e algumas animações, nas cores branco, azul, vermelho e amarelo, e
mandou como referência a ficha de outro produto: um cartão com os dados do estudante
no topo e as abas logo abaixo.

O trabalho foi dividido em quatro partes, nesta ordem, cada uma com desenho próprio:

1. **Visual novo e movimento** (este documento)
2. Acompanhamento e Objetivos (tabelas novas e duas abas)
3. Relatório trimestral
4. Páginas legais (Privacidade, Termos, Cookies) e aviso de cookies

A parte 1 vem primeiro porque define a moldura em que as abas novas vão nascer.

## 2. O que foi decidido pelo usuário

- **Visual "A · Clara"**: fundo claro, azul só nos detalhes, amarelo para destaque,
  vermelho só para alerta e ação destrutiva. Esboço em
  `.superpowers/brainstorm/1201-1796827918/content/ficha-visual.html` (bloco A).
- **Cartão do estudante no topo da ficha**, com as abas embaixo.
- **Movimento "Modo 1 · Discreto"**: a tela nova surge com um leve deslize; nada
  viaja pela tela. Protótipo em
  `.superpowers/brainstorm/1201-1796827918/content/movimento.html` (Modo 1).
- O resumo abaixo (seções 3 a 6) foi lido e aceito pelo usuário ("Está certo"),
  inclusive as observações do estudante aparecendo no cartão.

## 3. Objetivos, o que fica de fora e o que seria um fracasso

**Objetivos**

- Todas as telas existentes (entrar, lista, cadastro, ficha e as telas de "acesso não
  liberado", "sem conexão" e "carregando") no visual A.
- Ficha com cartão do estudante no topo e abas no estilo do esboço A.
- Movimento discreto na entrada das telas, na troca de aba e nos elementos que surgem.
- Continua responsivo em 375, 768 e 1280 px e com contraste mínimo WCAG AA.

**Fica de fora (não fazer nesta parte)**

- Abas Acompanhamento e Objetivos (parte 2). As abas continuam sendo Dados,
  Adaptações e Avaliações.
- Etiqueta "Relatório do trimestre a gerar" (parte 3).
- Rodapé, páginas legais e aviso de cookies (parte 4).
- Qualquer mudança no banco, nas regras de acesso, nas ações do servidor ou no
  mecanismo de tempo real (canais, gatilhos, `useTempoReal`, componente `TempoReal`).
  A única exceção é a da seção 6.3: quais tabelas cada aba escuta e o que entra na
  assinatura, que são parâmetros passados pela página da ficha.

**Seria um fracasso, mesmo funcionando**

- Texto de tela existente mudar (rótulos, mensagens, títulos). Os 34 testes de ponta
  a ponta localizam os elementos por texto e papel.
- Animação repetir a cada tecla digitada na busca ou a cada atualização em tempo real.
- Movimento que atrase quem lança muitos registros seguidos (nada acima de 0,22 s).
- Cor fora dos tokens da identidade, amarelo como cor de texto, vermelho como enfeite.
- Biblioteca nova instalada.
- Perder foco visível, alvos de toque de 44 px ou a leitura por leitor de tela.

## 4. Restrições

- Next.js 16.5 (App Router, `cacheComponents: true`), React 19.3, Tailwind 4.
  **Antes de escrever código, ler o guia correspondente em
  `node_modules/next/dist/docs/`** (exigência do `AGENTS.md`).
- A paleta padrão do Tailwind está desligada (`--color-*: initial` em
  `src/app/globals.css`); só existem os tokens do projeto.
- Toda página dentro de `(area-logada)` exporta `instant = false`; não remover.
- O Next mantém a página anterior escondida no documento; nos testes, contar só o
  que está visível.
- A regra de `prefers-reduced-motion` em `globals.css` já zera animações e
  transições; continua valendo para tudo o que for criado.
- Máquina com 7,7 GB de RAM: um trabalho pesado por vez (build, testes de ponta a
  ponta, Supabase local). Usar `npm.cmd`/`npx.cmd` no PowerShell.
- Dados reais nunca: só os fictícios do seed.
- Todo envio ao ramo `main` publica em produção. O trabalho é feito no ramo
  `visual-novo`; só vai para o `main` depois do aceite do usuário.
- Há alterações pendentes da tarefa B7 na pasta de trabalho (arquivos em `supabase/`,
  `testes/seguranca/`, `docs/`). Não são desta parte: não alterar e não incluir nos
  commits (adicionar arquivos pelo caminho, nunca `git add -A`).

## 5. Caminhos considerados

| Caminho | Como é | Troca |
|---|---|---|
| **1. Só CSS (escolhido)** | Animações como regras em `globals.css`, aplicadas por classe; o visual entra pelos tokens e pelos componentes compartilhados | Sem dependência, igual em todo navegador, não muda como as páginas carregam. Não anima a saída da tela antiga, o que o Modo 1 não pede |
| 2. `<ViewTransition>` do React/Next | A tela antiga também some suavemente | Só anima em navegador recente e interage com `Suspense`; é mais do que o Modo 1 precisa |
| 3. Biblioteca de animação | Controle fino de cada movimento | Dependência nova, transforma partes estáticas em componentes de cliente, site mais pesado |

O usuário deixou a escolha técnica com o construtor; a escolha do caminho 1 é
decisão minha, pelo motivo da primeira linha.

## 6. O desenho

### 6.1 Cores e fundo

Os tokens atuais ficam. Entra um só token novo:

- `--color-fundo: #f5f8fc` — fundo da página (o `body`). Os cartões continuam brancos.

Regras de uso:

- **Azul** (`azul`, `azul-escuro`, `azul-claro`): marca, links, botão principal, aba
  aberta, iniciais do estudante, etiquetas de necessidade.
- **Amarelo**: só como fundo com texto escuro (etiqueta "Arquivado", aviso de
  atenção, link "Ir para o conteúdo").
- **Vermelho**: só erro e ação destrutiva.
- `themeColor` do documento passa de azul para branco.

Recalcular o contraste dos pares que envolvem o fundo novo (texto, texto suave, azul
e borda de campo sobre `#f5f8fc`) e registrar no relatório da entrega. Texto precisa
de 4,5:1; borda de campo e indicador, de 3:1.

### 6.2 Cabeçalho

Hoje: faixa azul com texto branco e uma segunda faixa azul-escura com o menu.
Passa a ser: **uma faixa branca com linha inferior** (`border-linha`), contendo:

- a marca à esquerda: o quadrado do logotipo em azul com o desenho em branco e o
  traço amarelo; "Plataforma de Inclusão" em `texto`, "AEE · Colégio Ranieri" em
  `texto-suave`;
- o menu ("Estudantes") em azul, com um traço azul sob o item ativo;
- o nome de quem entrou em `texto-suave` e o botão "Sair" (secundário).

Em 375 px os itens quebram em duas linhas (marca; depois menu, nome e Sair), sem
rolagem horizontal.

O mesmo cabeçalho simples (só a marca) vale para `/entrar` e para as telas
"carregando", "acesso não liberado" e "sem conexão".

A classe `.sobre-azul` deixa de ter uso; remover se nada mais a usar. O foco volta a
ser sempre o contorno azul. A propriedade `sobreAzul` do botão Sair hoje decide
também o formato (compacto no cabeçalho, largura total na tela "acesso não
liberado"): a parte da cor sai, e o formato compacto continua existindo com outro
nome.

### 6.3 Cartão do estudante (ficha)

Substitui o bloco de título atual (nome + ano/turma) no topo da ficha.

```
┌──────────────────────────────────────────────────────────────┐
│ (TN)  Téo Exemplo Nogueira                    [Editar dados] │
│       Responde bem a rotinas visuais e a instruções curtas…  │
│       7º Ano · Turma B  (TEA) (TDAH)  (Arquivado)            │
└──────────────────────────────────────────────────────────────┘
  Dados   Adaptações   Avaliações
```

- **Iniciais**: círculo `azul-claro` com letras em `azul`; primeira letra do primeiro
  nome e primeira letra do último nome, em maiúsculas (um nome só: uma letra; vazio:
  `?`). É enfeite: `aria-hidden`.
- **Nome**: continua sendo o `h1` da página.
- **Resumo**: o campo `observacoes` do estudante, limitado a três linhas. Sem
  observações, a linha não aparece. O texto completo continua na aba Dados.
- **Linha de dados**: ano/série e turma, etiquetas das necessidades e "Arquivado"
  quando for o caso (mesmas etiquetas de hoje). Sem necessidade cadastrada: o mesmo
  texto que a lista já usa.
- **"Editar dados"**: link com aparência de botão secundário que leva à aba Dados,
  preservando os filtros da lista no endereço. Não aparece quando a aba Dados já
  está aberta. É o único texto novo desta parte.
- Em 375 px: iniciais e nome na primeira linha; o botão desce e ocupa a largura toda.

A aba aberta por padrão continua sendo Dados (isso só muda na parte 2).

**Cartão sempre atualizado (decisão minha).** O cartão aparece nas três abas e mostra
necessidades e observações. Hoje só a aba Dados escuta `aluno_deficiencias` e
`deficiencias`, e a assinatura das abas Adaptações e Avaliações não inclui
`observacoes` (`src/app/(area-logada)/estudantes/[id]/page.tsx`). Para o cartão não
ficar desatualizado quando outra pessoa mexe na ficha:

- as abas Adaptações e Avaliações passam a escutar também `aluno_deficiencias` e
  `deficiencias`;
- a assinatura dessas duas abas passa a incluir `observacoes`.

Conferir no navegador, nas três abas: mudar necessidades e observações por outro
meio atualiza o cartão e anuncia "A ficha foi atualizada." uma única vez.

### 6.4 Abas

Mesmo componente e mesma semântica de hoje (links de navegação com
`aria-current="page"`); muda a aparência:

- aba aberta: fundo `azul-claro`, texto `texto` em negrito, traço azul de 3 px
  embaixo, cantos superiores arredondados;
- demais: texto azul, fundo que clareia ao passar o mouse;
- a linha de base (`border-linha`) continua; as abas quebram de linha se não couberem.

A aba aberta continua se distinguindo sem depender só da cor (negrito + traço).

### 6.5 Lista de estudantes

- Cada cartão ganha as iniciais (versão menor) à esquerda do nome.
- Ao passar o mouse ou focar: borda azul, sombra leve e subida de 1 px.
- O cartão de busca e filtros, o contador e os estados vazio/sem resultado mantêm o
  conteúdo; só herdam o visual novo dos cartões.

### 6.6 Entrar, cadastro e telas de estado

Mesmo conteúdo, com cabeçalho branco, fundo `fundo` e cartões brancos.

### 6.7 Movimento (Modo 1)

Só `opacity` e `transform`; nada que mexa no tamanho ou na posição dos vizinhos.

| Onde | Movimento | Duração |
|---|---|---|
| Conteúdo de cada tela ao entrar (lista, ficha, cadastro, cartão de entrar) | surge de 8 px abaixo, com transparência | 0,22 s |
| Conteúdo da aba ao trocar de aba | o mesmo, com 6 px | 0,18 s |
| Conteúdo que chega depois do "Carregando…" | o mesmo da tela | 0,22 s |
| Avisos (sucesso, erro, atenção) ao surgir | transparência + 4 px | 0,18 s |
| Janela de confirmação | fundo escurece; a janela cresce de 98% a 100% | 0,16 s |
| Cartão da lista, abas, botões | transição de cor, borda e sombra; botão afunda 2% ao pressionar | 0,15 s |

Regras:

- A animação de entrada fica no **contêiner** da tela ou da aba, nunca em cada item
  da lista. Assim, digitar na busca ou receber atualização em tempo real não repete
  animação nenhuma.
- A troca de aba precisa remontar só o contêiner do conteúdo da aba (por exemplo,
  com `key` igual ao nome da aba); o cartão do estudante e as abas não piscam.
- `prefers-reduced-motion: reduce` desliga tudo. A regra já existe, mas hoje não
  alcança `::backdrop`; incluir, para o escurecimento do fundo da janela de
  confirmação também parar.
- Ao voltar para uma página que o Next guardou escondida, ela pode reaparecer com a
  animação de entrada ou sem ela; as duas formas são aceitas.

### 6.8 Onde mexe

- `src/app/globals.css` (token `fundo`, animações, regra `.sobre-azul`)
- `src/app/layout.tsx` (fundo e `themeColor`)
- `src/components/` : `CascaAreaLogada`, `Marca`, `Navegacao`, `BotaoSair`
- `src/components/ui/` : `Abas`, `Cartao`, `Botao`, `Aviso`, `JanelaConfirmacao`;
  componente novo de iniciais
- `src/app/(area-logada)/layout.tsx` (cabeçalho simples)
- `src/app/entrar/page.tsx`
- `src/app/(area-logada)/estudantes/` : `page.tsx`, `ListaEstudantes.tsx`,
  `novo/page.tsx`, `[id]/page.tsx` e um componente novo para o cartão do estudante
- função pura das iniciais em `src/lib/estudantes/`, com testes em `testes/unidade/`

A lista não é fechada. Há cartões com classes escritas à mão, fora do componente
`Cartao` (`[id]/AbaAdaptacoes.tsx`, `[id]/AbaAvaliacoes.tsx`,
`[id]/FormularioAdaptacao.tsx`, `[id]/FormularioAvaliacao.tsx`): eles podem ter as
classes ajustadas para acompanhar o visual, sem mudar texto nem comportamento.

Nenhum arquivo de `supabase/`, de `src/lib/supabase/` ou de ações do servidor.

## 7. Como saber que está pronto

1. `npm.cmd run lint`, verificação de tipos e `npm.cmd run build` sem erro.
2. `npm.cmd test`: os 285 casos atuais passam, mais os novos da função das iniciais.
3. `npm.cmd run test:e2e` (build de produção na porta 3001, Supabase local no seed):
   os 34 casos passam. Se algum precisar de ajuste por causa da estrutura nova, o
   ajuste é no seletor, nunca no comportamento esperado, e fica listado no relatório.
4. No navegador, com dados do seed, em 375, 768 e 1280 px: entrar, lista (com busca
   e filtros), cadastro, ficha nas três abas, janela de confirmação, telas de estado.
   Sem rolagem horizontal, console limpo, foco visível em todos os controles.
5. Contraste recalculado para os pares novos, todos em AA.
6. Digitar na busca e provocar uma atualização em tempo real não repete a animação
   de entrada.
7. Com "reduzir movimento" ligado, nada anima.
8. Nenhum texto de tela existente mudou (`git diff` só mostra o texto "Editar dados"
   como novo).

Nenhum estudante do seed tem observações. Para conferir o resumo de três linhas,
preencher as observações de um estudante fictício pela própria tela, no banco local,
sem alterar `supabase/seed.sql`.

**Onde o usuário confere (decisão minha).** O ramo `visual-novo` fica só nesta
máquina: não é enviado ao GitHub, porque o envio geraria uma prévia na Vercel que
pode apontar para o banco real. Para o aceite, o construtor sobe o build de produção
na porta 3001 com o Supabase local no seed e abre o site no navegador para o
usuário. O movimento só o usuário consegue julgar. Depois do aceite, a junção ao
`main` e o envio (que publica em produção) acontecem com o "pode" do usuário.

## 8. O que fica com quem constrói

- Nomes de classes, de componentes e de arquivos novos.
- Valores exatos de espaçamento, raio e sombra, desde que parecidos com o esboço A.
- Curvas de aceleração das animações.
- Como remontar o conteúdo da aba sem remontar o resto.
- A ordem de execução (sugestão: tokens e cabeçalho; depois abas e cartão; depois
  lista; depois movimento; depois testes e conferência).
- Atualizar o `PLANO.md` com a parte 1 e o novo jeito de trabalhar (o Claude passa a
  escrever o código, já que o Maestri está bloqueado).

## 9. Decisões minhas, para o usuário conferir

- Caminho só com CSS (seção 5).
- Token novo `fundo` `#f5f8fc` e `themeColor` branco.
- "Editar dados" some quando a aba Dados já está aberta.
- Resumo do cartão limitado a três linhas.
- Regra das iniciais (primeiro e último nome).
- Ramo `visual-novo`, fora do `main` e só nesta máquina, até o aceite; conferência
  local na porta 3001 (seção 7).
- As abas Adaptações e Avaliações passam a escutar as necessidades e as observações,
  para o cartão não ficar desatualizado (seção 6.3).
- Cartões escritos à mão nas abas e nos formulários podem ter as classes ajustadas
  (seção 6.8).
