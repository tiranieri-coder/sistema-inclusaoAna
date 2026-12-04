import { createServerClient } from "@supabase/ssr";
import { io } from "next/cache";
import { cookies } from "next/headers";
import type { Database } from "@/types/database";
import {
  NOME_COOKIE_SESSAO,
  OPCOES_COOKIE_SESSAO,
  SUPABASE_PUBLISHABLE_KEY,
  SUPABASE_URL,
} from "./config";

/**
 * Apaga deste navegador os cookies de sessão do projeto (`sb-…-auth-token`, os pedaços
 * `.0`, `.1`… e o `-code-verifier`), com as mesmas opções com que foram gravados.
 * Só funciona onde se grava cookie (Server Action ou Route Handler).
 */
export async function apagarCookiesDeSessao() {
  const loja = await cookies();
  for (const { name } of loja.getAll()) {
    if (
      name === NOME_COOKIE_SESSAO ||
      name.startsWith(`${NOME_COOKIE_SESSAO}.`) ||
      name.startsWith(`${NOME_COOKIE_SESSAO}-`)
    ) {
      loja.set(name, "", { path: "/", sameSite: "lax", ...OPCOES_COOKIE_SESSAO, maxAge: 0 });
    }
  }
}

/**
 * Cliente do Supabase para Server Components, Server Actions e Route Handlers.
 * Usa só a chave pública; o acesso aos dados depende da sessão de quem entrou (RLS).
 */
export async function criarClienteServidor() {
  const cookieStore = await cookies();
  // O cliente do Supabase lê o relógio (validade da sessão). Com Cache Components,
  // io() adia esse trecho para a hora da requisição, fora de qualquer pré-render.
  await io();

  return createServerClient<Database>(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
    cookieOptions: OPCOES_COOKIE_SESSAO,
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) =>
            cookieStore.set(name, value, options),
          );
        } catch {
          // Chamado de um Server Component, onde não se grava cookie.
          // O proxy (src/proxy.ts) já renova a sessão a cada requisição.
        }
      },
    },
  });
}
