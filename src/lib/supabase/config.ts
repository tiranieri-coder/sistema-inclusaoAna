// Só a URL e a chave pública do Supabase podem existir no front.
// Nunca coloque aqui (nem em nenhum outro arquivo) a chave secreta do Supabase.
export const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
export const SUPABASE_PUBLISHABLE_KEY =
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "";

if (!SUPABASE_URL || !SUPABASE_PUBLISHABLE_KEY) {
  throw new Error(
    "Faltam NEXT_PUBLIC_SUPABASE_URL e NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY no .env.local",
  );
}

/** Página inicial da área logada. */
export const PAGINA_INICIAL = "/estudantes";
/** Tela de entrada. */
export const PAGINA_ENTRAR = "/entrar";
/** Rota de retorno do link mágico (aberta a quem ainda não entrou). */
export const ROTA_RETORNO = "/auth/confirmar";

/**
 * Só aceita destinos internos ("/algo"), nunca um endereço externo vindo da URL.
 * Rejeita "//site", "/\site" e qualquer coisa que não comece com uma barra.
 */
export function destinoInterno(valor: string | null | undefined): string {
  if (!valor || !valor.startsWith("/") || valor.startsWith("//") || valor.includes("\\")) {
    return PAGINA_INICIAL;
  }
  try {
    const url = new URL(valor, "http://interno.invalid");
    if (url.origin !== "http://interno.invalid") return PAGINA_INICIAL;
    return `${url.pathname}${url.search}`;
  } catch {
    return PAGINA_INICIAL;
  }
}
