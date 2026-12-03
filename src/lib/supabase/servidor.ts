import { createServerClient } from "@supabase/ssr";
import { io } from "next/cache";
import { cookies } from "next/headers";
import type { Database } from "@/types/database";
import { SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL } from "./config";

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
