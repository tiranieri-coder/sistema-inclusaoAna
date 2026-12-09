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
const cartao = (p: Page) =>
  p.locator("[data-parte=cartao-do-estudante]").filter({ visible: true });

/** Espera as animações de entrada (da tela e da aba) terminarem. */
const semEntradaRodando = (p: Page) =>
  p.waitForFunction(
    () =>
      document.getAnimations().filter((a) => (a as CSSAnimation).animationName?.startsWith("entrada"))
        .length === 0,
  );

/** Passa a anotar toda animação que começar na página, a partir de agora. */
const vigiarAnimacoes = (p: Page) =>
  p.evaluate(() => {
    const janela = window as unknown as { __inicios?: string[] };
    if (janela.__inicios) {
      janela.__inicios.length = 0;
      return;
    }
    const inicios: string[] = [];
    janela.__inicios = inicios;
    document.addEventListener("animationstart", (e) => inicios.push(e.animationName), true);
  });

/**
 * Animações que começaram desde a vigia. Espera dois quadros antes de ler, porque o
 * navegador só avisa do começo da animação quando desenha; e junta as que estão rodando.
 */
const animacoesIniciadas = (p: Page) =>
  p.evaluate(async () => {
    await new Promise((pronto) => requestAnimationFrame(() => requestAnimationFrame(pronto)));
    const rodando = document.getAnimations().map((a) => (a as CSSAnimation).animationName ?? "");
    return [...((window as unknown as { __inicios?: string[] }).__inicios ?? []), ...rodando];
  });

test.beforeAll(async ({ browser }) => {
  contexto = await browser.newContext();
  pagina = await contexto.newPage();
  await entrar(pagina, PROFESSORA);
  outra = await contexto.newPage();
});

test.afterAll(async () => {
  await contexto?.close();
});

test("V-00 em 375 px o cabeçalho cabe em duas linhas, sem espremer o nome", async () => {
  await pagina.setViewportSize({ width: 375, height: 812 });
  await pagina.goto("/estudantes");
  const cabecalho = pagina.getByRole("banner").filter({ visible: true });
  await expect(cabecalho.getByRole("button", { name: "Sair" })).toBeVisible();
  const caixa = await cabecalho.boundingBox();
  expect(caixa!.height).toBeLessThan(160);
  await pagina.setViewportSize({ width: 1280, height: 720 });
});

test("V-01 aba Dados: nome no título, sem resumo vazio e sem 'Editar dados'", async () => {
  for (const caminho of [`/estudantes/${ALICE}`, `/estudantes/${ALICE}?aba=nao-existe`]) {
    await pagina.goto(caminho);
    await expect(
      pagina.getByRole("heading", { level: 1, name: "Alice Exemplo Fictícia", exact: true }),
    ).toBeVisible();
    await expect(cartao(pagina)).toContainText("1º Ano · Turma A");
    await expect(cartao(pagina)).toContainText("Transtorno do Espectro Autista (TEA)");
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
  await expect(pagina.getByRole("heading", { level: 1 }).filter({ visible: true })).toBeVisible();
  await semEntradaRodando(pagina);
  await vigiarAnimacoes(pagina);
  await outra.goto(`/estudantes/${CECILIA}`);
  await outra.getByLabel("Observações").fill(OBS);
  await outra.getByRole("button", { name: "Salvar alterações" }).click();
  await expect(outra.getByText("Estudante salvo.")).toBeVisible();

  await expect(resumo(pagina)).toContainText(MARCA, { timeout: 10_000 });
  // A atualização em tempo real troca o conteúdo sem repetir a entrada da tela nem da aba.
  expect((await animacoesIniciadas(pagina)).filter((n) => n.startsWith("entrada"))).toEqual([]);
  const medidas = await resumo(pagina).evaluate((el) => ({
    altura: el.clientHeight,
    linha: parseFloat(getComputedStyle(el).lineHeight),
    cortado: el.scrollHeight > el.clientHeight,
  }));
  expect(medidas.cortado).toBe(true);
  expect(medidas.altura).toBeLessThanOrEqual(medidas.linha * 3 + 1);
  // Quem usa leitor de tela é avisado, uma vez, de que o cartão mudou.
  await expect(
    pagina.locator('p[aria-live="polite"]').filter({ hasText: "A ficha foi atualizada." }),
  ).toHaveCount(1);
  await expect(
    pagina.getByRole("link", { name: "Avaliações" }).filter({ visible: true }),
  ).toBeInViewport();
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
    if (caminho === "/estudantes") {
      await expect(pagina.getByText("Alice Exemplo Fictícia").filter({ visible: true })).toBeVisible();
    }
    expect(
      await pagina.evaluate(
        () => document.documentElement.scrollWidth <= document.documentElement.clientWidth,
      ),
    ).toBe(true);
  }
  await pagina.setViewportSize({ width: 1280, height: 720 });
});

const entradas = () =>
  document.getAnimations().filter((a) => (a as CSSAnimation).animationName?.startsWith("entrada"))
    .length;

test("V-06 a tela entra animada e digitar na busca não repete a entrada", async () => {
  await pagina.goto("/estudantes");
  const tela = pagina.locator(".animate-entrada").filter({ visible: true }).first();
  expect(
    await tela.evaluate((el) => {
      const estilo = getComputedStyle(el);
      return [estilo.animationName, estilo.animationDuration, estilo.animationFillMode];
    }),
  ).toEqual(["entrada", "0.22s", "none"]);
  await expect(pagina.getByText("Alice Exemplo Fictícia").filter({ visible: true })).toBeVisible();
  await semEntradaRodando(pagina);
  await vigiarAnimacoes(pagina);
  await pagina.getByLabel("Buscar por nome").pressSequentially("Ali", { delay: 40 });
  await expect(pagina.getByText("Bento Teste Fictício").filter({ visible: true })).toHaveCount(0);
  await pagina.getByLabel("Buscar por nome").fill("");
  await expect(pagina.getByText("Bento Teste Fictício").filter({ visible: true })).toBeVisible();
  expect((await animacoesIniciadas(pagina)).filter((n) => n.startsWith("entrada"))).toEqual([]);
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

  // O botão não afunda ao ser apertado.
  const cancelar = janela.getByRole("button", { name: "Cancelar" });
  const caixa = (await cancelar.boundingBox())!;
  await pagina.mouse.move(caixa.x + caixa.width / 2, caixa.y + caixa.height / 2);
  await pagina.mouse.down();
  await pagina.waitForTimeout(100);
  expect(await cancelar.evaluate((el) => getComputedStyle(el).scale)).toBe("none");
  await pagina.mouse.up();
  await expect(janela).toBeHidden();

  // O cartão da lista não sobe com o mouse em cima.
  await pagina.goto("/estudantes");
  const nome = pagina.getByRole("link", { name: "Alice Exemplo Fictícia" }).filter({ visible: true });
  const item = pagina.getByRole("listitem").filter({ has: nome }).filter({ visible: true });
  await nome.hover();
  await expect(item).toHaveCSS("border-top-color", "rgb(11, 79, 158)");
  expect(await item.evaluate((el) => getComputedStyle(el).translate)).toBe("none");
  await pagina.emulateMedia({ reducedMotion: null });
});

test("V-08 no celular o nome fica ao lado das iniciais e o botão de editar ocupa a largura do cartão", async () => {
  for (const largura of [375, 360]) {
    await pagina.setViewportSize({ width: largura, height: 812 });
    await pagina.goto(`/estudantes/${ALICE}?aba=adaptacoes`);
    const cartao = pagina.locator("[data-parte=cartao-do-estudante]").filter({ visible: true });
    const circulo = (await cartao.locator("[data-parte=iniciais]").boundingBox())!;
    const titulo = (await cartao.getByRole("heading", { level: 1 }).boundingBox())!;
    expect(titulo.x).toBeGreaterThanOrEqual(circulo.x + circulo.width);
    expect(titulo.y).toBeLessThan(circulo.y + circulo.height);
    const botao = (await editar(pagina).boundingBox())!;
    expect(botao.width).toBeGreaterThan((await cartao.boundingBox())!.width - 50);
  }
  await pagina.setViewportSize({ width: 1280, height: 720 });
});

test("V-09 pelo teclado, o botão de editar deixa o foco na aba Dados", async () => {
  await pagina.setViewportSize({ width: 1280, height: 720 });
  await pagina.goto(`/estudantes/${ALICE}?aba=avaliacoes`);
  await editar(pagina).focus();
  await pagina.keyboard.press("Enter");
  await expect(pagina.getByRole("button", { name: "Salvar alterações" })).toBeVisible();
  await expect(
    pagina.getByRole("link", { name: "Dados", exact: true }).filter({ visible: true }),
  ).toBeFocused();
});

test("V-10 o botão afunda e o cartão da lista sobe com transição, também pelo foco", async () => {
  await pagina.goto(`/estudantes/${ALICE}`);
  const salvar = pagina.getByRole("button", { name: "Salvar alterações" });
  expect(await salvar.evaluate((el) => getComputedStyle(el).transitionProperty)).toContain("scale");

  await pagina.goto("/estudantes");
  const nome = pagina.getByRole("link", { name: "Alice Exemplo Fictícia" }).filter({ visible: true });
  const item = pagina.getByRole("listitem").filter({ has: nome }).filter({ visible: true });
  expect(await item.evaluate((el) => getComputedStyle(el).transitionProperty)).toContain("translate");
  await nome.focus();
  await expect.poll(() => item.evaluate((el) => getComputedStyle(el).translate)).not.toBe("none");
});

test("V-11 trocar de aba anima só o conteúdo da aba, não o topo da ficha", async () => {
  await pagina.goto(`/estudantes/${ALICE}`);
  await expect(pagina.getByRole("heading", { level: 1 }).filter({ visible: true })).toBeVisible();
  await semEntradaRodando(pagina);
  await vigiarAnimacoes(pagina);
  await pagina.getByRole("link", { name: "Adaptações" }).filter({ visible: true }).click();
  await expect(pagina).toHaveURL(/aba=adaptacoes/);
  await expect.poll(() => animacoesIniciadas(pagina)).toContain("entrada-aba");
  expect(await animacoesIniciadas(pagina)).not.toContain("entrada");
});

test("V-12 apertar um botão largo bem na borda ainda conta como clique", async () => {
  await pagina.setViewportSize({ width: 375, height: 812 });
  await pagina.goto(`/estudantes/${ALICE}?aba=adaptacoes`);
  const caixa = (await editar(pagina).boundingBox())!;
  await pagina.mouse.move(caixa.x + 1, caixa.y + caixa.height / 2);
  await pagina.mouse.down();
  await pagina.waitForTimeout(300); // tempo de o botão afundar por inteiro
  await pagina.mouse.up();
  await expect(pagina.getByRole("button", { name: "Salvar alterações" })).toBeVisible();
  await pagina.setViewportSize({ width: 1280, height: 720 });
});
