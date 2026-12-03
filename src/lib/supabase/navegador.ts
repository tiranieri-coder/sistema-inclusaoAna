"use client";

/**
 * Cliente do Supabase no navegador, usado SÓ para o tempo real (Broadcast em canal
 * privado). Nenhuma consulta a tabela e nenhuma chamada ao Storage sai daqui: os dados
 * continuam vindo do servidor.
 *
 * Sessão e renovação do token:
 * - a sessão fica só no cookie que o servidor grava (@supabase/ssr); nada em
 *   localStorage/sessionStorage;
 * - este cliente NÃO renova a sessão: com a opção `accessToken`, o módulo de autenticação
 *   do supabase-js fica desligado no navegador, e o token é só LIDO do cookie. Quem renova
 *   é o `proxy.ts`, a cada pedido ao servidor. Assim as duas renovações nunca se atropelam
 *   (o mesmo refresh token usado duas vezes poderia desconectar a pessoa);
 * - o realtime-js chama `accessToken` antes de entrar no canal e a cada batimento
 *   (cerca de 25 s): quando o proxy grava um token novo no cookie, o canal recebe esse
 *   token novo sozinho e continua autorizado.
 */
import { createBrowserClient } from "@supabase/ssr";
import type { Database } from "@/types/database";
import { SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL } from "./config";

type ClienteNavegador = ReturnType<typeof createBrowserClient<Database>>;

let cliente: ClienteNavegador | null = null;

/** Texto de "base64url" (sem preenchimento) para texto comum (UTF-8). */
function deBase64Url(valor: string): string {
  const base64 = valor.replace(/-/g, "+").replace(/_/g, "/");
  const completo = base64 + "=".repeat((4 - (base64.length % 4)) % 4);
  const binario = atob(completo);
  const bytes = Uint8Array.from(binario, (c) => c.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}

/**
 * Nome do cookie de sessão DESTE projeto: o mesmo que o @supabase/ssr usa por padrão
 * (`sb-<primeira parte do host da URL>-auth-token`, como no supabase-js). Cookie de outro
 * projeto Supabase no mesmo endereço é ignorado.
 */
const NOME_COOKIE = `sb-${new URL(SUPABASE_URL).hostname.split(".")[0]}-auth-token`;

/** Sessão gravada pelo servidor no cookie deste projeto (pode vir em pedaços .0, .1…). */
function sessaoDoCookie(): { access_token?: string } | null {
  if (typeof document === "undefined") return null;
  const pedacos: { indice: number; valor: string }[] = [];
  for (const par of document.cookie.split(/;\s*/)) {
    const igual = par.indexOf("=");
    if (igual < 0) continue;
    const nome = par.slice(0, igual);
    if (nome === NOME_COOKIE) {
      pedacos.push({ indice: -1, valor: par.slice(igual + 1) });
    } else if (nome.startsWith(`${NOME_COOKIE}.`)) {
      const indice = nome.slice(NOME_COOKIE.length + 1);
      if (/^\d+$/.test(indice)) pedacos.push({ indice: Number(indice), valor: par.slice(igual + 1) });
    }
  }
  if (pedacos.length === 0) return null;
  const juntado = pedacos
    .sort((a, b) => a.indice - b.indice)
    .map((p) => p.valor)
    .join("");
  try {
    let texto = decodeURIComponent(juntado);
    if (texto.startsWith("base64-")) texto = deBase64Url(texto.slice("base64-".length));
    const sessao = JSON.parse(texto) as unknown;
    return sessao && typeof sessao === "object" ? (sessao as { access_token?: string }) : null;
  } catch {
    return null;
  }
}

/** Token de acesso atual (ou null, se não houver sessão no cookie). */
export function tokenDoCookie(): string | null {
  const token = sessaoDoCookie()?.access_token;
  return typeof token === "string" && token ? token : null;
}

/** Momento (em ms) em que o token atual vence, ou null. */
export function vencimentoDoToken(): number | null {
  const token = tokenDoCookie();
  if (!token) return null;
  try {
    const carga = JSON.parse(deBase64Url(token.split(".")[1] ?? "")) as { exp?: unknown };
    return typeof carga.exp === "number" ? carga.exp * 1000 : null;
  } catch {
    return null;
  }
}

/** Um único cliente por aba, criado na primeira vez que for pedido. */
export function clienteTempoReal(): ClienteNavegador {
  if (!cliente) {
    cliente = createBrowserClient<Database>(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
      isSingleton: true,
      // Lê o token do cookie; nunca renova nem grava sessão no navegador.
      accessToken: async () => tokenDoCookie(),
      realtime: {
        // Sem conexão: tenta de novo com espera crescente, para não encher o console
        // (cada tentativa de WebSocket que falha é registrada pelo próprio navegador).
        reconnectAfterMs: (tentativas: number) =>
          [2_000, 5_000, 15_000, 30_000][tentativas - 1] ?? 60_000,
      },
    });
  }
  return cliente;
}

/** Fecha todos os canais e a conexão (ao sair). */
export function fecharTempoReal() {
  if (!cliente) return;
  const atual = cliente;
  void atual.removeAllChannels().finally(() => atual.realtime.disconnect());
}
