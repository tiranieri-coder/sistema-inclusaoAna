import { expect, test, type BrowserContext, type Page } from "@playwright/test";
import { CECILIA, PROFESSORA, entrar, sufixo } from "./_apoio";

test.describe.configure({ mode: "serial" });

const TEXTO = "Adaptação fictícia tempo real " + sufixo();
let contexto: BrowserContext;
let pagina: Page;
let outra: Page;

test.beforeAll(async ({ browser }) => {
  contexto = await browser.newContext();
  pagina = await contexto.newPage();
  await entrar(pagina, PROFESSORA);
  outra = await contexto.newPage();
});

test.afterAll(async () => {
  await contexto?.close();
});

test("E-50 adaptação registrada em outra aba aparece em tempo real", async () => {
  await pagina.goto(`/estudantes/${CECILIA}?aba=adaptacoes`);
  await outra.goto(`/estudantes/${CECILIA}?aba=adaptacoes`);

  await outra.getByRole("button", { name: "Registrar adaptação" }).click();
  await outra.getByLabel("Descrição").fill(TEXTO);
  await outra.getByLabel("Data").fill("2026-03-10");
  await outra.getByLabel("Disciplina").selectOption({ label: "Matemática" });
  await outra.getByLabel("Trimestre").selectOption({ label: "1º trimestre" });
  await outra.getByRole("button", { name: "Registrar adaptação" }).last().click();
  await expect(outra.getByText("Adaptação registrada.")).toBeVisible();

  await expect(pagina.getByText(TEXTO)).toBeVisible({ timeout: 10_000 });
});

test("E-51 adaptação excluída em outra aba some em tempo real", async () => {
  const item = outra.getByRole("listitem").filter({ hasText: TEXTO });
  await item.getByRole("button", { name: "Excluir adaptação de 10/03/2026" }).click();
  const dialogo = outra.getByRole("dialog", { name: "Excluir esta adaptação?" });
  await expect(dialogo).toBeVisible();
  await dialogo.getByRole("button", { name: /Excluir/i }).click();
  await expect(outra.getByText("Adaptação excluída.")).toBeVisible();

  await expect(pagina.getByText(TEXTO)).toHaveCount(0, { timeout: 10_000 });
});
