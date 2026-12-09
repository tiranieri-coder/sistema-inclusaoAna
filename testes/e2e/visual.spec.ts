import { expect, test, type BrowserContext, type Page } from "@playwright/test";
import { PROFESSORA, entrar } from "./_apoio";

test.describe.configure({ mode: "serial" });

let contexto: BrowserContext;
let pagina: Page;

test.beforeAll(async ({ browser }) => {
  contexto = await browser.newContext();
  pagina = await contexto.newPage();
  await entrar(pagina, PROFESSORA);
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
