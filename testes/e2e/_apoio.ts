import { expect, type APIRequestContext, type Page } from "@playwright/test";

export const PROFESSORA = "professora.ficticia@exemplo.test";
export const TECNICO = "tecnico.ficticio@exemplo.test";
export const INATIVA = "inativa.ficticia@exemplo.test";
export const SEM_ACESSO = "sem.acesso@exemplo.test";

export const ALICE = "10000000-0000-4000-a000-000000000001";
export const CECILIA = "10000000-0000-4000-a000-000000000003";

export const CORREIO = "http://127.0.0.1:54324/api/v1";

type MensagemResumo = { ID: string };
type BuscaCorreio = { messages?: MensagemResumo[] };
type MensagemDetalhe = { HTML?: string; Text?: string };

export async function limparCorreio(request: APIRequestContext, email: string): Promise<void> {
  const res = await request.get(`${CORREIO}/search?query=to:${encodeURIComponent(email)}`);
  if (!res.ok()) return;
  const dados = (await res.json()) as BuscaCorreio;
  const ids = (dados.messages ?? []).map((m) => m.ID).filter(Boolean);
  if (ids.length === 0) return;
  await request.delete(`${CORREIO}/messages`, { data: { IDs: ids } });
}

export async function linkDeEntrada(request: APIRequestContext, email: string): Promise<string> {
  let id: string | undefined;

  for (let tentativa = 0; tentativa < 15; tentativa++) {
    const res = await request.get(`${CORREIO}/search?query=to:${encodeURIComponent(email)}`);
    if (res.ok()) {
      const dados = (await res.json()) as BuscaCorreio;
      if (dados.messages && dados.messages.length > 0) {
        id = dados.messages[0].ID;
        break;
      }
    }
    await new Promise((r) => setTimeout(r, 1000));
  }

  if (!id) {
    throw new Error(`Nenhum e-mail de entrada chegou no Mailpit para ${email}`);
  }

  const msgRes = await request.get(`${CORREIO}/message/${encodeURIComponent(id)}`);
  if (!msgRes.ok()) {
    throw new Error(`Falha ao ler mensagem ${id} no Mailpit: ${msgRes.status()}`);
  }
  const msg = (await msgRes.json()) as MensagemDetalhe;
  const conteudo = `${msg.HTML ?? ""}\n${msg.Text ?? ""}`.replaceAll("&amp;", "&");
  const match = conteudo.match(/token_hash=([A-Za-z0-9_-]+)/);

  await request.delete(`${CORREIO}/messages`, { data: { IDs: [id] } });

  if (!match) {
    throw new Error(`token_hash não encontrado no e-mail para ${email}`);
  }

  return `/auth/confirmar?token_hash=${match[1]}&type=email`;
}

export async function entrar(page: Page, email: string): Promise<void> {
  await limparCorreio(page.request, email);
  await page.goto("/entrar");
  await page
    .getByRole("group", { name: "Como você quer entrar" })
    .getByRole("button", { name: "Link por e-mail" })
    .click();
  await page.getByLabel("E-mail").fill(email);
  await page.getByRole("button", { name: "Enviar link de entrada" }).click();
  await expect(page.getByText(/enviamos um link de entrada/i)).toBeVisible();
  const caminho = await linkDeEntrada(page.request, email);
  await page.goto(caminho);
}

export function pdfFicticio(texto: string) {
  return {
    name: "prova-ficticia.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.from(`%PDF-1.4\n% ${texto}\n`),
  };
}

export function sufixo(): string {
  return Date.now().toString(36);
}
