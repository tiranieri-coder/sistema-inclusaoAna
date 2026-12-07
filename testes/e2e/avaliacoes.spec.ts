import { expect, test, type Page } from "@playwright/test";
import { CECILIA, PROFESSORA, entrar, pdfFicticio, sufixo } from "./_apoio";

test.describe.configure({ mode: "serial" });

const TITULO = "Avaliação fictícia E2E " + sufixo();
const TITULO_EDITADO = `${TITULO} (editada)`;
let page: Page;

test.beforeAll(async ({ browser }) => {
  page = await browser.newPage();
  await entrar(page, PROFESSORA);
});

test.afterAll(async () => {
  await page?.close();
});

test("E-40 recusa arquivo GIF não aceito", async () => {
  await page.goto(`/estudantes/${CECILIA}?aba=avaliacoes`);
  await page.getByRole("button", { name: "Enviar avaliação" }).click();
  await page.locator('input[type="file"]').setInputFiles({
    name: "nao-aceito.gif",
    mimeType: "image/gif",
    buffer: Buffer.from("GIF89a ficticio"),
  });
  await page.getByRole("button", { name: "Enviar avaliação" }).last().click();
  await expect(
    page.getByText("Este tipo de arquivo não é aceito. Envie PDF, JPG, PNG ou WebP.").first(),
  ).toBeVisible();
});

test("E-41 envia avaliação em PDF e exibe na lista", async () => {
  const form = page.getByRole("form", { name: "Enviar avaliação" });
  await form.locator('input[type="file"]').setInputFiles(pdfFicticio("e2e"));
  await form.getByLabel("Título").fill(TITULO);
  await form.getByLabel("Disciplina").selectOption({ label: "Matemática" });
  await form.getByLabel("Data da avaliação").fill("2026-03-10");
  await form.getByLabel("Ano letivo").fill("2026");
  await form.getByLabel("Trimestre").selectOption({ label: "1º trimestre" });
  await form.getByRole("button", { name: "Enviar avaliação" }).click();

  await expect(page.getByText("Avaliação enviada.")).toBeVisible();
  await expect(page.getByText(TITULO)).toBeVisible();
});

test("E-42 abre avaliação em nova aba com URL assinada válida", async () => {
  const [novaAba, req] = await Promise.all([
    page.context().waitForEvent("page"),
    page
      .context()
      .waitForEvent("request", (r) =>
        r.url().includes("/storage/v1/object/sign/avaliacoes-adaptadas/"),
      ),
    page.getByRole("button", { name: `Abrir ${TITULO} (abre em nova aba)` }).click(),
  ]);
  const urlAssinada = req.url();
  expect(urlAssinada).toContain("/storage/v1/object/sign/avaliacoes-adaptadas/");
  expect(urlAssinada).toContain("token=");

  const resp = await page.request.get(urlAssinada);
  expect(resp.status()).toBe(200);
  expect(resp.headers()["content-type"]).toContain("application/pdf");
  await novaAba.close();
});

test("E-43 edita título da avaliação", async () => {
  await page.getByRole("button", { name: `Editar ${TITULO}` }).click();
  const form = page.getByRole("form", { name: "Editar avaliação" });
  await form.getByLabel("Título").fill(TITULO_EDITADO);
  await form.getByRole("button", { name: "Salvar alterações" }).click();

  await expect(page.getByText("Avaliação salva.")).toBeVisible();
  await expect(page.getByText(TITULO_EDITADO)).toBeVisible();
});

test("E-44 exclui avaliação enviada", async () => {
  await page.getByRole("button", { name: `Excluir ${TITULO_EDITADO}` }).click();
  const dialogo = page.getByRole("dialog", { name: "Excluir esta avaliação?" });
  await expect(dialogo).toBeVisible();
  await dialogo.getByRole("button", { name: /Excluir/i }).click();

  await expect(page.getByText("Avaliação excluída.")).toBeVisible();
  await expect(page.getByText(TITULO_EDITADO)).toHaveCount(0);
});
