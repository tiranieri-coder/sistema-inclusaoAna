# Visual novo e movimento (parte 1) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Pôr todas as telas da Plataforma de Inclusão no visual "A · Clara", com o cartão do estudante no topo da ficha e movimento discreto, sem mudar texto nem comportamento.

**Architecture:** O visual entra pelos tokens de `globals.css` e pelos componentes compartilhados (cabeçalho, abas, botão, aviso, janela). Dois componentes novos (iniciais e cartão do estudante) e uma função pura (`iniciais`). O movimento é só CSS: animações declaradas no `@theme` do Tailwind e aplicadas por classe nos contêineres.

**Tech Stack:** Next.js 16.5 (App Router, `cacheComponents`), React 19.3, Tailwind 4.3, Vitest, Playwright, Supabase local (Docker).

**Spec:** `docs/superpowers/specs/2026-12-09-visual-novo-e-movimento-design.md` (ler antes de começar; os esboços citados nela estão em `.superpowers/brainstorm/1201-1796827918/content/`).

## Global Constraints

- Antes de escrever código, ler em `node_modules/next/dist/docs/` os guias de CSS/Tailwind e de `Link` do App Router (exigência do `AGENTS.md`).
- Nenhum texto de tela existente muda. Único texto novo: `Editar dados`.
- Nenhuma dependência nova. Nenhuma cor fora dos tokens; único token novo: `--color-fundo: #f5f8fc`.
- Amarelo só como fundo com texto escuro; vermelho só em erro e ação destrutiva.
- Animações só com `opacity` e `transform`, no máximo 220 ms, sem `forwards`/`both` (não deixar `transform` residual no contêiner).
- Animação de entrada só em contêiner de tela ou de aba, nunca em item de lista.
- Toda página de `(area-logada)` mantém `export const instant = false`.
- Alvos de toque de 44 px (`min-h-11`), foco visível e papéis ARIA atuais ficam como estão.
- Não tocar em `supabase/`, `src/lib/supabase/`, ações do servidor, `useTempoReal` nem no componente `TempoReal`.
- Ramo `visual-novo`, só local (sem `git push`). Commits com `git add <caminhos>`, nunca `git add -A`: há arquivos pendentes da tarefa B7 que não entram.
- PowerShell: `npm.cmd` e `npx.cmd`. Um comando pesado por vez (7,7 GB de RAM).
- Só dados fictícios do seed.

**Verificação completa** (citada nas tarefas; rodar nesta ordem, um por vez):

```
npm.cmd run lint
npx.cmd tsc --noEmit
npm.cmd test
npm.cmd run build
npx.cmd --yes supabase db reset
npm.cmd run test:e2e
npx.cmd --yes supabase db reset
```

Esperado: lint e tsc sem saída de erro; Vitest com todos os casos passando; build sem erro; Playwright com todos os casos passando (ele sobe e derruba o servidor da porta 3001). Se o Supabase local não estiver no ar: `npx.cmd --yes supabase start`. Com menos de 0,5 GB de memória livre os testes de envio de arquivo podem falhar por tempo: repetir antes de investigar.

## Review Focus

1. Nome fora do comum (um só nome, espaços sobrando, minúsculas, acento, caractere fora do plano básico): as iniciais saem certas e nunca vazias. → Tarefa 1, testes I-01 a I-07.
2. Observações longas ou com quebra de linha: o resumo do cartão corta em três linhas e as abas continuam à vista. → Tarefa 3, V-03.
3. Estudante sem observações (nunca preenchidas ou apagadas depois): o cartão não mostra linha vazia. → Tarefa 3, V-01 e V-04.
4. Tela de 375 px: sem rolagem horizontal na lista e na ficha, nas três abas. → Tarefa 3, V-05 (roda de novo na tarefa 4).
5. "Reduzir movimento" ligado ou digitação na busca: nada anima no primeiro caso (inclusive o fundo da janela); a entrada não se repete no segundo. → Tarefa 5, V-06 e V-07.

---

### Task 1: Função `iniciais`

**Files:**
- Create: `src/lib/estudantes/iniciais.ts`
- Test: `testes/unidade/iniciais.test.ts`

**Interfaces:**
- Produces: `iniciais(nome: string): string` — primeira letra da primeira palavra e primeira letra da última, em maiúsculas (`pt-BR`); uma palavra só: uma letra; sem palavra: `"?"`.

- [ ] **Step 1: Escrever os testes que falham**

```ts
import { describe, expect, it } from "vitest";
import { iniciais } from "@/lib/estudantes/iniciais";

describe("iniciais", () => {
  it("I-01 primeiro e último nome", () => {
    expect(iniciais("Téo Exemplo Nogueira")).toBe("TN");
  });
  it("I-02 ignora espaços sobrando e põe em maiúsculas", () => {
    expect(iniciais("  alice   exemplo  fictícia ")).toBe("AF");
  });
  it("I-03 um nome só dá uma letra", () => {
    expect(iniciais("Érica")).toBe("É");
  });
  it("I-04 vazio ou só espaços dá ?", () => {
    expect(iniciais("")).toBe("?");
    expect(iniciais("   ")).toBe("?");
  });
  it("I-05 partícula no meio não entra", () => {
    expect(iniciais("Ana Exemplo da Silva")).toBe("AS");
  });
  it("I-06 mantém o acento", () => {
    expect(iniciais("ângela maria")).toBe("ÂM");
  });
  it("I-07 pega o caractere inteiro, não meio par substituto", () => {
    expect(iniciais("😀lia Souza")).toBe("😀S");
  });
});
```

- [ ] **Step 2: Rodar e ver falhar**

Run: `npx.cmd vitest run testes/unidade/iniciais.test.ts`
Expected: FAIL (módulo `@/lib/estudantes/iniciais` não existe).

- [ ] **Step 3: Implementar `iniciais(nome: string): string`**

Separar por espaços em branco; pegar o primeiro ponto de código de cada palavra com `Array.from`; maiúsculas com `toLocaleUpperCase("pt-BR")`.

- [ ] **Step 4: Rodar e ver passar**

Run: `npx.cmd vitest run testes/unidade/iniciais.test.ts` → 7 passando. Depois `npm.cmd test` → todos passando (285 anteriores + 7).

- [ ] **Step 5: Commit**

```bash
git add src/lib/estudantes/iniciais.ts testes/unidade/iniciais.test.ts
git commit -m "Parte 1: função das iniciais do estudante"
```

---

### Task 2: Fundo, tokens de animação e cabeçalho branco

**Files:**
- Modify: `src/app/globals.css`
- Modify: `src/app/layout.tsx` (`themeColor`, classe do `body`)
- Create: `src/components/Cabecalho.tsx`
- Modify: `src/components/CascaAreaLogada.tsx`, `src/components/Marca.tsx`, `src/components/Navegacao.tsx`, `src/components/BotaoSair.tsx`
- Modify: `src/app/(area-logada)/layout.tsx` (`TelaSimples`), `src/app/entrar/page.tsx`

**Interfaces:**
- Produces: classes `bg-fundo`, `animate-entrada`, `animate-entrada-aba`, `animate-aviso`, `animate-janela`, `animate-fundo-janela` (usadas nas tarefas 3 a 5).
- Produces: `Cabecalho({ children }: { children?: ReactNode })` — faixa branca com `border-b border-linha`, a `Marca` à esquerda e `children` à direita.
- Produces: `BotaoSair({ compacto = false }: { compacto?: boolean })` — substitui `sobreAzul`; `compacto` dá `px-4 whitespace-nowrap`, sem ele `w-full`.

- [ ] **Step 1: Ler os guias do Next** citados em Global Constraints.

- [ ] **Step 2: `globals.css`**

No `@theme`, acrescentar exatamente:

```css
  --color-fundo: #f5f8fc; /* fundo da página; cartões continuam brancos */

  --animate-entrada: entrada 220ms ease-out;
  --animate-entrada-aba: entrada-aba 180ms ease-out;
  --animate-aviso: aviso 180ms ease-out;
  --animate-janela: janela 160ms ease-out;
  --animate-fundo-janela: fundo-janela 160ms ease-out;

  @keyframes entrada { from { opacity: 0; transform: translateY(8px); } }
  @keyframes entrada-aba { from { opacity: 0; transform: translateY(6px); } }
  @keyframes aviso { from { opacity: 0; transform: translateY(4px); } }
  @keyframes janela { from { opacity: 0; transform: scale(0.98); } }
  @keyframes fundo-janela { from { opacity: 0; } }
```

`html` e `body` passam a usar `var(--color-fundo)`. Remover a regra `.sobre-azul :focus-visible`. Na regra de `prefers-reduced-motion`, acrescentar o seletor `::backdrop` à lista.

- [ ] **Step 3: `layout.tsx`** — `themeColor: "#ffffff"`; `body` com `bg-fundo` no lugar de `bg-branco`.

- [ ] **Step 4: `Cabecalho`, `Marca`, `Navegacao`, `BotaoSair`**

- `Marca`: quadrado `fill-azul`, círculo `fill-branco`, traço `stroke-branco`, barra amarela mantida; "Plataforma de Inclusão" em `text-texto`, "AEE · Colégio Ranieri" em `text-texto-suave`.
- `Navegacao`: links em `text-azul`; ativo com `border-azul`; inativo `border-transparente hover:border-linha`. `aria-current` como está.
- `CascaAreaLogada`: usa `Cabecalho`; dentro dele, `Navegacao`, o nome em `text-texto-suave` e `<BotaoSair compacto />`, numa linha só que quebra (`flex-wrap`) em telas estreitas. A segunda faixa `bg-azul-escuro` sai. O link "Ir para o conteúdo" fica igual.
- `TelaSimples` e `entrar/page.tsx`: usam `<Cabecalho />` sem filhos.

- [ ] **Step 5: Conferir que nada mais usa o que saiu**

Run: `grep -rn "sobreAzul\|sobre-azul" src`
Expected: nenhuma linha.

- [ ] **Step 6: Verificação completa** (bloco de Global Constraints). Esperado: tudo passa, 34 casos de ponta a ponta.

- [ ] **Step 7: Conferir no navegador** (`npx.cmd next start -p 3001` depois do build; entrar com `professora.ficticia@exemplo.test` por link, lido no Mailpit em `http://127.0.0.1:54324`): `/entrar`, `/estudantes` e uma ficha em 375, 768 e 1280 px. Cabeçalho branco, fundo `#f5f8fc`, sem rolagem horizontal, console limpo, foco azul visível no menu e em "Sair". Derrubar o servidor ao terminar.

- [ ] **Step 8: Commit**

```bash
git add src/app/globals.css src/app/layout.tsx src/components/Cabecalho.tsx src/components/CascaAreaLogada.tsx src/components/Marca.tsx src/components/Navegacao.tsx src/components/BotaoSair.tsx "src/app/(area-logada)/layout.tsx" src/app/entrar/page.tsx
git commit -m "Parte 1: fundo claro, cabeçalho branco e tokens de animação"
```

---

### Task 3: Cartão do estudante e abas na ficha

**Files:**
- Create: `src/components/ui/Iniciais.tsx`
- Create: `src/app/(area-logada)/estudantes/[id]/CartaoDoEstudante.tsx`
- Modify: `src/components/ui/Abas.tsx`
- Modify: `src/app/(area-logada)/estudantes/[id]/page.tsx`
- Test: `testes/e2e/visual.spec.ts` (novo)

**Interfaces:**
- Consumes: `iniciais(nome)` (tarefa 1); `classesBotao("secundario")` de `@/components/ui/Botao`; `Etiqueta`; `textoAnoTurma`; tipo `Ficha` de `@/lib/estudantes/dados`.
- Produces: `Iniciais({ nome, tamanho = "pequeno" }: { nome: string; tamanho?: "pequeno" | "grande" })` — círculo `bg-azul-claro text-azul font-bold`, `aria-hidden="true"`; pequeno `size-11 text-base`, grande `size-16 text-2xl`.
- Produces: `CartaoDoEstudante({ ficha, hrefEditar }: { ficha: Ficha; hrefEditar: string | null })`.

- [ ] **Step 1: Escrever os testes de ponta a ponta que falham** (`testes/e2e/visual.spec.ts`)

```ts
import { expect, test, type BrowserContext, type Page } from "@playwright/test";
import { ALICE, CECILIA, PROFESSORA, entrar, sufixo } from "./_apoio";

test.describe.configure({ mode: "serial" });

const MARCA = "Observação fictícia do cartão " + sufixo();
const OBS = MARCA + ". " + "Texto longo de teste. ".repeat(40) + "\nSegunda linha.";
let contexto: BrowserContext;
let pagina: Page;
let outra: Page;

const resumo = (p: Page) => p.locator('[data-parte="resumo"]').filter({ visible: true });
const editar = (p: Page) => p.getByRole("link", { name: "Editar dados" }).filter({ visible: true });

test.beforeAll(async ({ browser }) => {
  contexto = await browser.newContext();
  pagina = await contexto.newPage();
  await entrar(pagina, PROFESSORA);
  outra = await contexto.newPage();
});

test.afterAll(async () => {
  await contexto?.close();
});

test("V-01 aba Dados: nome no título, sem resumo vazio e sem 'Editar dados'", async () => {
  for (const caminho of [`/estudantes/${ALICE}`, `/estudantes/${ALICE}?aba=nao-existe`]) {
    await pagina.goto(caminho);
    await expect(
      pagina.getByRole("heading", { level: 1, name: "Alice Exemplo Fictícia", exact: true }),
    ).toBeVisible();
    await expect(resumo(pagina)).toHaveCount(0);
    await expect(editar(pagina)).toHaveCount(0);
  }
});

test("V-02 'Editar dados' leva à aba Dados e mantém os filtros da lista", async () => {
  await pagina.goto(`/estudantes/${ALICE}?situacao=todos&aba=adaptacoes`);
  await editar(pagina).click();
  await expect(pagina).toHaveURL(new RegExp(`/estudantes/${ALICE}\\?situacao=todos$`));
  await expect(pagina.getByRole("button", { name: "Salvar alterações" })).toBeVisible();
  await expect(editar(pagina)).toHaveCount(0);
});

test("V-03 observações longas chegam em tempo real ao cartão de outra aba, cortadas", async () => {
  await pagina.goto(`/estudantes/${CECILIA}?aba=adaptacoes`);
  await outra.goto(`/estudantes/${CECILIA}`);
  await outra.getByLabel("Observações").fill(OBS);
  await outra.getByRole("button", { name: "Salvar alterações" }).click();
  await expect(outra.getByText("Estudante salvo.")).toBeVisible();

  await expect(resumo(pagina)).toContainText(MARCA, { timeout: 10_000 });
  expect(await resumo(pagina).evaluate((el) => el.scrollHeight > el.clientHeight)).toBe(true);
  await expect(pagina.getByRole("link", { name: "Avaliações" })).toBeInViewport();
});

test("V-04 limpar as observações tira o resumo do cartão", async () => {
  await outra.getByLabel("Observações").fill("");
  await outra.getByRole("button", { name: "Salvar alterações" }).click();
  await expect(outra.getByText("Estudante salvo.")).toBeVisible();
  await expect(resumo(pagina)).toHaveCount(0, { timeout: 10_000 });
});

test("V-05 em 375 px não há rolagem horizontal na lista nem na ficha", async () => {
  await pagina.setViewportSize({ width: 375, height: 812 });
  for (const caminho of [
    "/estudantes",
    `/estudantes/${ALICE}`,
    `/estudantes/${ALICE}?aba=adaptacoes`,
    `/estudantes/${ALICE}?aba=avaliacoes`,
  ]) {
    await pagina.goto(caminho);
    await expect(pagina.getByRole("heading", { level: 1 }).filter({ visible: true })).toBeVisible();
    expect(
      await pagina.evaluate(
        () => document.documentElement.scrollWidth <= document.documentElement.clientWidth,
      ),
    ).toBe(true);
  }
  await pagina.setViewportSize({ width: 1280, height: 720 });
});
```

O V-03 e o V-04 deixam a Cecília como no seed (sem observações).

- [ ] **Step 2: Rodar e ver falhar**

Run: `npm.cmd run build` e depois `npx.cmd playwright test testes/e2e/visual.spec.ts`
Expected: V-02 e V-03 falham (não existe "Editar dados" nem `[data-parte="resumo"]`).

- [ ] **Step 3: `Iniciais`** conforme Interfaces.

- [ ] **Step 4: `Abas`** — mesma marcação; classes: aberta `rounded-t-lg border-b-[3px] border-azul bg-azul-claro font-bold text-texto`; demais `rounded-t-lg border-b-[3px] border-transparente font-semibold text-azul transition-colors hover:bg-azul-claro`. Manter `min-h-11`, `scroll={false}` e `aria-current`.

- [ ] **Step 5: `CartaoDoEstudante`**

Cartão `rounded-2xl border border-linha bg-branco p-5 shadow-sm`, em `flex flex-wrap gap-4`:
- `<Iniciais nome={estudante.nome} tamanho="grande" />`;
- coluna (`min-w-0 flex-1`): `h1` com o nome (`text-2xl font-bold break-words sm:text-3xl`); se `ficha.observacoes?.trim()` não for vazio, `<p data-parte="resumo" className="line-clamp-3 break-words text-texto-suave">`; linha com `textoAnoTurma(estudante)`, as etiquetas de necessidade (ou `Sem necessidade cadastrada`, com o mesmo `sr-only` "Necessidades:" que a lista usa) e a etiqueta `Arquivado` quando `!estudante.ativo`;
- se `hrefEditar` não for `null`: `<Link href={hrefEditar} scroll={false} className={classesBotao("secundario", "w-full sm:w-auto")}>Editar dados</Link>`.

- [ ] **Step 6: `[id]/page.tsx`**

- O bloco do título (nome, ano/turma, "Arquivado") dá lugar a `<CartaoDoEstudante ficha={ficha} hrefEditar={aba === "dados" ? null : enderecoDaAba("dados")} />`.
- `TABELAS_ADAPTACOES` e `TABELAS_AVALIACOES` ganham `"aluno_deficiencias"` e `"deficiencias"`.
- Nas assinaturas de `ConteudoAdaptacoes` e `ConteudoAvaliacoes`, acrescentar `observacoes: ficha.observacoes`.
- Nada mais muda (avisos, `LinkVoltar`, telas de erro e de não encontrado).

- [ ] **Step 7: Rodar e ver passar**

Run: `npm.cmd run build`, `npx.cmd --yes supabase db reset`, `npx.cmd playwright test testes/e2e/visual.spec.ts`
Expected: V-01 a V-05 passando.

- [ ] **Step 8: Verificação completa.** Esperado: 39 casos de ponta a ponta (34 + 5). Se um caso antigo quebrar pela estrutura nova, ajustar só o seletor e anotar para o relatório da tarefa 6.

- [ ] **Step 9: Conferir no navegador**, em 375, 768 e 1280 px, a ficha nas três abas com observações preenchidas pela tela (banco local): cartão como no esboço A, botão ocupando a largura toda em 375 px, aba aberta em negrito com traço azul. Em duas abas do navegador: mudar necessidades na aba Dados de uma atualiza o cartão da outra (em Adaptações) com um único anúncio "A ficha foi atualizada.". Desfazer as mudanças ou rodar `db reset`.

- [ ] **Step 10: Commit**

```bash
git add src/components/ui/Iniciais.tsx src/components/ui/Abas.tsx "src/app/(area-logada)/estudantes/[id]/CartaoDoEstudante.tsx" "src/app/(area-logada)/estudantes/[id]/page.tsx" testes/e2e/visual.spec.ts
git commit -m "Parte 1: cartão do estudante e abas novas na ficha"
```

---

### Task 4: Lista de estudantes

**Files:**
- Modify: `src/app/(area-logada)/estudantes/ListaEstudantes.tsx` (`ItemEstudante`)

**Interfaces:**
- Consumes: `Iniciais` (tarefa 3).

- [ ] **Step 1: `ItemEstudante`** — `<Iniciais nome={estudante.nome} />` à esquerda do bloco nome/ano (o link continua cobrindo o cartão inteiro pela classe `link-cartao`; o texto do link continua sendo só o nome). Trocar `transition-colors hover:border-azul` por `transition-[border-color,box-shadow,transform] duration-150 hover:-translate-y-px hover:border-azul hover:shadow-md focus-within:border-azul focus-within:shadow-md`.

- [ ] **Step 2: Verificação completa.** Esperado: 39 casos, incluindo `lista.spec.ts` e o V-05.

- [ ] **Step 3: Conferir no navegador** a lista em 375, 768 e 1280 px: iniciais alinhadas, etiquetas sem estourar, realce ao passar o mouse e ao focar pelo teclado.

- [ ] **Step 4: Commit**

```bash
git add "src/app/(area-logada)/estudantes/ListaEstudantes.tsx"
git commit -m "Parte 1: iniciais e realce nos cartões da lista"
```

---

### Task 5: Movimento discreto

**Files:**
- Modify: `src/app/(area-logada)/estudantes/[id]/page.tsx`, `src/app/(area-logada)/estudantes/page.tsx`, `src/app/(area-logada)/estudantes/novo/page.tsx`, `src/app/entrar/page.tsx`
- Modify: `src/components/ui/Aviso.tsx`, `src/components/ui/JanelaConfirmacao.tsx`, `src/components/ui/Botao.tsx`
- Test: `testes/e2e/visual.spec.ts`

**Interfaces:**
- Consumes: classes `animate-*` (tarefa 2).

- [ ] **Step 1: Acrescentar os testes que falham** ao fim de `visual.spec.ts`

```ts
const entradas = () =>
  document.getAnimations().filter((a) => (a as CSSAnimation).animationName?.startsWith("entrada"))
    .length;

test("V-06 a tela entra animada e digitar na busca não repete a entrada", async () => {
  await pagina.goto("/estudantes");
  await expect(pagina.locator(".animate-entrada").filter({ visible: true })).not.toHaveCount(0);
  await expect(pagina.getByText("Alice Exemplo Fictícia").filter({ visible: true })).toBeVisible();
  await pagina.waitForFunction(
    () =>
      document.getAnimations().filter((a) => (a as CSSAnimation).animationName?.startsWith("entrada"))
        .length === 0,
  );
  await pagina.getByLabel("Buscar por nome").pressSequentially("Ali", { delay: 40 });
  expect(await pagina.evaluate(entradas)).toBe(0);
});

test("V-07 com 'reduzir movimento' nada anima, nem o fundo da janela", async () => {
  await pagina.emulateMedia({ reducedMotion: "reduce" });
  await pagina.goto(`/estudantes/${ALICE}`);
  await pagina.getByRole("button", { name: /Arquivar/ }).click();
  const janela = pagina.getByRole("dialog", { name: "Arquivar este estudante?" });
  await expect(janela).toBeVisible();
  const duracoes = await janela.evaluate((el) => [
    getComputedStyle(el).animationDuration,
    getComputedStyle(el, "::backdrop").animationDuration,
  ]);
  for (const d of duracoes) expect(parseFloat(d)).toBeLessThan(0.001);
  await janela.getByRole("button", { name: "Cancelar" }).click();
  await pagina.emulateMedia({ reducedMotion: null });
});
```

- [ ] **Step 2: Rodar e ver falhar**

Run: `npx.cmd playwright test testes/e2e/visual.spec.ts` (com o build da tarefa 4)
Expected: V-06 falha (não há `.animate-entrada`). O V-07 pode já passar: a duração do `::backdrop` sem animação é `0s`; ele fica como trava para depois do passo 4. Se o Chromium do Playwright não devolver estilo para `::backdrop`, o teste fica só com a duração da janela, a parte do fundo é conferida à mão no navegador e isso vai anotado no relatório da tarefa 6.

- [ ] **Step 3: Entrada das telas**

- Ficha (`[id]/page.tsx`): dois irmãos, não aninhados. O primeiro `div` (voltar, aviso, cartão, abas) recebe `animate-entrada`; o conteúdo da aba vai num `<div key={aba} className="animate-entrada-aba">`. As telas de erro e de "não encontrado" recebem `animate-entrada` no `div` de fora.
- Lista (`estudantes/page.tsx`): em `ConteudoDaLista`, o `TempoReal` continua primeiro filho do fragmento; o que vem depois (lista ou cartão de lista vazia) fica dentro de um único `<div className="animate-entrada">` presente nos dois casos, para não remontar quando a lista deixa de estar vazia.
- Cadastro (`novo/page.tsx`): `animate-entrada` no `div` de fora de `ConteudoNovo`.
- Entrar (`entrar/page.tsx`): `animate-entrada` no `Cartao`.

- [ ] **Step 4: Componentes**

- `Aviso`: `animate-aviso` no `div` raiz.
- `JanelaConfirmacao`: acrescentar `open:animate-janela backdrop:animate-fundo-janela` ao `dialog`.
- `Botao` (`classesBotao`): trocar `transition-colors` por `transition-[color,background-color,border-color,transform] duration-150 active:scale-[0.98] disabled:active:scale-100`.

- [ ] **Step 5: Rodar e ver passar**

Run: `npm.cmd run build`, `npx.cmd --yes supabase db reset`, `npx.cmd playwright test testes/e2e/visual.spec.ts`
Expected: V-01 a V-07 passando.

- [ ] **Step 6: Verificação completa.** Esperado: 41 casos de ponta a ponta.

- [ ] **Step 7: Conferir no navegador**: trocar de aba não faz o cartão nem as abas piscarem; uma atualização em tempo real (duas abas do navegador) não repete a entrada; a janela de confirmação continua com foco em "Cancelar", fecha com Esc e devolve o foco.

- [ ] **Step 8: Commit**

```bash
git add "src/app/(area-logada)/estudantes/[id]/page.tsx" "src/app/(area-logada)/estudantes/page.tsx" "src/app/(area-logada)/estudantes/novo/page.tsx" src/app/entrar/page.tsx src/components/ui/Aviso.tsx src/components/ui/JanelaConfirmacao.tsx src/components/ui/Botao.tsx testes/e2e/visual.spec.ts
git commit -m "Parte 1: movimento discreto nas telas, abas, avisos e janela"
```

---

### Task 6: Conferência final e registro

**Files:**
- Create: `docs/tarefas/V1-relatorio.md`
- Modify: `PLANO.md`

- [ ] **Step 1: Conferir os textos.** Run: `git diff main..visual-novo -- src | grep "^[-+]" | grep -v "className\|import\|^+++\|^---"` e ler: nenhum texto de tela removido ou alterado; único novo: `Editar dados`.

- [ ] **Step 2: Conferir os cartões escritos à mão** (`[id]/AbaAdaptacoes.tsx:241`, `[id]/AbaAvaliacoes.tsx:322`, `[id]/FormularioAdaptacao.tsx:132`, `[id]/FormularioAvaliacao.tsx:246`) no navegador contra o esboço A. O `Cartao` não mudou de raio nem de sombra, então a expectativa é não mexer; se destoarem, ajustar só classes e repetir a verificação completa.

- [ ] **Step 3: Verificação completa**, duas vezes seguidas. Esperado nas duas: lint e tsc limpos, 292 casos de unidade, build sem erro, 41 casos de ponta a ponta; depois do último `db reset`, porta 3001 livre.

- [ ] **Step 4: Escrever `docs/tarefas/V1-relatorio.md`** com: o que mudou por arquivo; resultado da verificação completa; ajustes de seletor feitos em testes antigos (ou "nenhum"); conferência nas três larguras; e a tabela de contraste dos pares novos, recalculada pela fórmula de luminância relativa do WCAG 2.1. Valores esperados: texto `#16233a` sobre fundo `#f5f8fc` 14,76:1; texto suave `#4a5568` sobre fundo 7,07:1; azul `#0b4f9e` sobre fundo 7,51:1; borda de campo `#6b7280` sobre fundo 4,54:1 (precisa de 3:1); texto suave sobre azul-claro `#e8f0fa` 6,55:1; azul sobre azul-claro 6,96:1.

- [ ] **Step 5: Atualizar o `PLANO.md`**: na seção 1, registrar que desde 09/12/2026 o Claude escreve o código (Maestri bloqueado, P16) seguindo desenho e plano em `docs/superpowers/`; acrescentar a "Fase 5" com V1 (visual novo e movimento, em andamento), V2 (Acompanhamento e Objetivos) e V4 (páginas legais e aviso de cookies), anotando que a parte 3 (relatório trimestral) corresponde às tarefas B4 e O8 já listadas; total de tarefas passa de 29 para 32; uma linha no registro de entregas.

- [ ] **Step 6: Commit**

```bash
git add docs/tarefas/V1-relatorio.md PLANO.md
git commit -m "Parte 1: relatório da entrega e plano atualizado"
```

- [ ] **Step 7: Aceite do usuário.** Subir `npx.cmd next start -p 3001` com o Supabase local no seed, abrir o site no navegador para o usuário e pedir que confira visual e movimento. Derrubar o servidor depois. Juntar ao `main` e enviar (publica em produção) só com o "pode" dele.
