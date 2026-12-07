import { expect, test } from "@playwright/test";
import { ALICE, INATIVA, PROFESSORA, SEM_ACESSO, entrar } from "./_apoio";

test.describe.configure({ mode: "serial" });

test("E-01 sem entrar, /estudantes redireciona para /entrar", async ({ page }) => {
  await page.goto("/estudantes");
  await expect(page).toHaveURL(/\/entrar$/);
});

test("E-02 sem entrar, ficha de estudante redireciona para /entrar", async ({ page }) => {
  await page.goto(`/estudantes/${ALICE}`);
  await expect(page).toHaveURL(/\/entrar$/);
});

test("E-03 entrada por senha errada mostra erro e permanece em /entrar", async ({ page }) => {
  await page.goto("/entrar");
  await page.getByLabel("E-mail").fill(PROFESSORA);
  await page.getByLabel("Senha").fill("senha-ficticia-errada");
  await page.getByRole("button", { name: "Entrar" }).click();
  await expect(page.getByText("E-mail ou senha incorretos. Confira e tente de novo.")).toBeVisible();
  await expect(page).toHaveURL(/\/entrar$/);
});

test("E-04 professora entra pelo link mágico e vê a lista de estudantes", async ({ page }) => {
  await entrar(page, PROFESSORA);
  await expect(page).toHaveURL(/\/estudantes$/);
  await expect(page.getByRole("heading", { name: "Estudantes" })).toBeVisible();
  await expect(page.getByText("Alice Exemplo Fictícia")).toBeVisible();
});

test("E-05 sair encerra a sessão e impede acesso a /estudantes", async ({ page }) => {
  await entrar(page, PROFESSORA);
  await expect(page).toHaveURL(/\/estudantes$/);
  await page.getByRole("button", { name: "Sair" }).click();
  await expect(page).toHaveURL(/\/entrar$/);
  await page.goto("/estudantes");
  await expect(page).toHaveURL(/\/entrar$/);
});

test("E-06 usuário sem acesso vê aviso e não vê estudantes", async ({ page }) => {
  await entrar(page, SEM_ACESSO);
  await expect(page.getByText("Seu acesso ainda não foi liberado.")).toBeVisible();
  await expect(page.getByText("Alice Exemplo Fictícia")).toHaveCount(0);
  await page.goto(`/estudantes/${ALICE}`);
  await expect(page.getByText("Alice Exemplo Fictícia")).toHaveCount(0);
});

test("E-07 usuário inativo vê aviso e não vê estudantes", async ({ page }) => {
  await entrar(page, INATIVA);
  await expect(page.getByText("Seu acesso ainda não foi liberado.")).toBeVisible();
  await expect(page.getByText("Alice Exemplo Fictícia")).toHaveCount(0);
  await page.goto(`/estudantes/${ALICE}`);
  await expect(page.getByText("Alice Exemplo Fictícia")).toHaveCount(0);
});
