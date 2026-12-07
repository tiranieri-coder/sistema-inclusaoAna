import { expect, test, type Page } from "@playwright/test";
import { ALICE, PROFESSORA, entrar } from "./_apoio";

test.describe.configure({ mode: "serial" });

let page: Page;

test.beforeAll(async ({ browser }) => {
  page = await browser.newPage();
  await entrar(page, PROFESSORA);
});

test.afterAll(async () => {
  await page?.close();
});

test("E-10 lista padrão mostra ativos e oculta arquivados", async () => {
  await page.goto("/estudantes");
  await expect(page.getByText("Alice Exemplo Fictícia")).toBeVisible();
  await expect(page.getByText("Bento Teste Fictício")).toBeVisible();
  await expect(page.getByText("Cecília Amostra Fictícia")).toBeVisible();
  await expect(page.getByText("Zeca Arquivado Fictício")).toHaveCount(0);
});

test("E-11 busca sem acento encontra Cecília", async () => {
  await page.getByLabel("Buscar por nome").fill("cecilia");
  await expect(page.getByText("Cecília Amostra Fictícia")).toBeVisible();
  await expect(page.getByText("Alice Exemplo Fictícia")).toHaveCount(0);
});

test("E-12 busca por erica encontra Érica", async () => {
  await page.getByLabel("Buscar por nome").fill("erica");
  await expect(page.getByText("Érica Modelo Fictícia")).toBeVisible();
});

test("E-13 busca sem resultado mostra mensagem vazia", async () => {
  await page.getByLabel("Buscar por nome").fill("zzzz-nao-existe");
  await expect(page.getByText("Nenhum estudante encontrado")).toBeVisible();
});

test("E-14 filtro de situação arquivados mostra Zeca", async () => {
  await page.getByLabel("Buscar por nome").fill("");
  await page.getByLabel("Situação").selectOption("arquivados");
  await expect(page.getByText("Zeca Arquivado Fictício")).toBeVisible();
  await expect(page.getByText("Alice Exemplo Fictícia")).toHaveCount(0);
});

test("E-15 busca persiste após recarregar a página", async () => {
  await page.getByLabel("Situação").selectOption("ativos");
  await page.getByLabel("Buscar por nome").fill("cecilia");
  await expect(page.getByText("Cecília Amostra Fictícia")).toBeVisible();
  await expect(page.getByText("Alice Exemplo Fictícia")).toHaveCount(0);
  await page.reload();
  await expect(page.getByLabel("Buscar por nome")).toHaveValue("cecilia");
  await expect(page.getByText("Cecília Amostra Fictícia")).toBeVisible();
  await expect(page.getByText("Alice Exemplo Fictícia")).toHaveCount(0);
});

test("E-16 clicar no nome abre a ficha do estudante", async () => {
  await page.getByLabel("Buscar por nome").fill("");
  await page.getByRole("link", { name: "Alice Exemplo Fictícia" }).click();
  await expect(page).toHaveURL(new RegExp(`/estudantes/${ALICE}`));
});
