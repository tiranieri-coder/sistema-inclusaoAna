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
