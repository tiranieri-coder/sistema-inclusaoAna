import { expect, test, type Page } from "@playwright/test";
import { PROFESSORA, entrar, sufixo } from "./_apoio";

test.describe.configure({ mode: "serial" });

const NOME = "Estudante Fictício E2E " + sufixo();
let page: Page;
let urlFicha = "";

test.beforeAll(async ({ browser }) => {
  page = await browser.newPage();
  await entrar(page, PROFESSORA);
});

test.afterAll(async () => {
  await page?.close();
});

test("E-20 cadastro vazio mostra erro e permanece em /estudantes/novo", async () => {
  await page.goto("/estudantes/novo");
  await page.getByRole("button", { name: "Cadastrar estudante" }).click();
  await expect(page.getByText("Confira os campos marcados.")).toBeVisible();
  await expect(page).toHaveURL(/\/estudantes\/novo$/);
});

test("E-21 cadastra estudante e abre a ficha", async () => {
  await page.getByLabel("Nome completo").fill(NOME);
  const selectAno = page.getByLabel("Ano/série");
  const primeiraOpcao = await selectAno.locator("option").evaluateAll((opts) => {
    const valida = opts.find((o) => (o as HTMLOptionElement).value !== "");
    return valida ? (valida as HTMLOptionElement).value : "";
  });
  await selectAno.selectOption(primeiraOpcao);
  await page.getByLabel("Turma").fill("A");
  await page.getByLabel("Ano letivo").fill("2026");
  await page.getByRole("button", { name: "Cadastrar estudante" }).click();

  await expect(page.getByText("Estudante cadastrado.")).toBeVisible();
  await expect(page).toHaveURL(/\/estudantes\/[0-9a-f-]{36}/);
  await expect(page.getByRole("heading", { name: NOME, exact: true })).toBeVisible();
  urlFicha = page.url();
});

test("E-22 edita turma na ficha e persiste após reload", async () => {
  await page.getByRole("combobox", { name: "Turma" }).fill("B");
  await page.getByRole("button", { name: "Salvar alterações" }).click();
  await expect(page.getByText("Estudante salvo.")).toBeVisible();
  await page.reload();
  await expect(page.getByRole("combobox", { name: "Turma" })).toHaveValue("B");
});

test("E-23 arquiva estudante", async () => {
  await page.getByRole("button", { name: "Arquivar estudante" }).click();
  await page.getByRole("button", { name: "Arquivar", exact: true }).click();
  await expect(page.getByText("Estudante arquivado.")).toBeVisible();
});

test("E-24 estudante arquivado não aparece na situação padrão", async () => {
  await page.goto("/estudantes");
  await expect(page.getByText("Alice Exemplo Fictícia")).toBeVisible();
  await expect(page.getByText(NOME)).toHaveCount(0);
});

test("E-25 desarquiva estudante na ficha", async () => {
  await page.goto(urlFicha);
  await page.getByRole("button", { name: /Desarquivar/i }).click();
  await page.getByRole("button", { name: "Desarquivar", exact: true }).click();
  await expect(page.getByText("Estudante desarquivado.")).toBeVisible();
});

test("E-26 sem digitar EXCLUIR o botão fica desativado e o estudante continua", async () => {
  await page.getByRole("button", { name: "Excluir estudante" }).click();
  await expect(page.getByRole("button", { name: "Excluir para sempre" })).toBeDisabled();
  await expect(page.getByRole("heading", { level: 1, name: NOME, exact: true })).toBeVisible();
});

test("E-27 digita EXCLUIR e exclui estudante para sempre", async () => {
  await page.getByLabel("Para confirmar, digite EXCLUIR").fill("EXCLUIR");
  await page.getByRole("button", { name: "Excluir para sempre" }).click();
  await expect(page).toHaveURL(/\/estudantes$/);
  await expect(page.getByText("Estudante excluído.")).toBeVisible();
  await expect(page.getByText(NOME).filter({ visible: true })).toHaveCount(0);
});
