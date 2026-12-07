import { expect, test, type Page } from "@playwright/test";
import { CECILIA, PROFESSORA, entrar, sufixo } from "./_apoio";

test.describe.configure({ mode: "serial" });

const TEXTO = "Adaptação fictícia E2E " + sufixo();
const TEXTO_EDITADO = `${TEXTO} (editada)`;
let page: Page;

test.beforeAll(async ({ browser }) => {
  page = await browser.newPage();
  await entrar(page, PROFESSORA);
});

test.afterAll(async () => {
  await page?.close();
});

test("E-30 abre a ficha de Cecília e vai para a aba Adaptações", async () => {
  await page.goto(`/estudantes/${CECILIA}`);
  await page.getByRole("link", { name: "Adaptações" }).click();
  await expect(page).toHaveURL(/aba=adaptacoes/);
});

test("E-31 abre formulário e envia vazio mostrando erro", async () => {
  await page.getByRole("button", { name: "Registrar adaptação" }).click();
  await page.getByRole("button", { name: "Registrar adaptação" }).last().click();
  await expect(page.getByText("Confira os campos marcados.")).toBeVisible();
});

test("E-32 registra adaptação e exibe na lista", async () => {
  await page.getByLabel("Descrição").fill(TEXTO);
  await page.getByLabel("Data").fill("2026-03-10");
  await page.getByLabel("Disciplina").selectOption({ label: "Matemática" });
  await page.getByLabel("Trimestre").selectOption({ label: "1º trimestre" });
  await page.getByRole("button", { name: "Registrar adaptação" }).last().click();

  await expect(page.getByText("Adaptação registrada.")).toBeVisible();
  await expect(page.getByText(TEXTO)).toBeVisible();
});

test("E-33 edita adaptação registrada", async () => {
  const item = page.getByRole("listitem").filter({ hasText: TEXTO });
  await item.getByRole("button", { name: "Editar adaptação de 10/03/2026" }).click();
  await page.getByLabel("Descrição").fill(TEXTO_EDITADO);
  await page.getByRole("button", { name: "Salvar alterações" }).click();

  await expect(page.getByText("Adaptação salva.")).toBeVisible();
  await expect(page.getByText(TEXTO_EDITADO)).toBeVisible();
});

test("E-34 exclui adaptação registrada", async () => {
  const item = page.getByRole("listitem").filter({ hasText: TEXTO_EDITADO });
  await item.getByRole("button", { name: "Excluir adaptação de 10/03/2026" }).click();
  const dialogo = page.getByRole("dialog", { name: "Excluir esta adaptação?" });
  await expect(dialogo).toBeVisible();
  await dialogo.getByRole("button", { name: /Excluir/i }).click();

  await expect(page.getByText("Adaptação excluída.")).toBeVisible();
  await expect(page.getByText(TEXTO_EDITADO)).toHaveCount(0);
});
