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

/**
 * Nome do cookie de sessão DESTE projeto: o mesmo que o @supabase/ssr usa por padrão
 * (`sb-<primeira parte do host da URL>-auth-token`), às vezes em pedaços (`.0`, `.1`…).
 */
export const NOME_COOKIE_SESSAO = `sb-${new URL(SUPABASE_URL).hostname.split(".")[0]}-auth-token`;

/**
 * Opções dos cookies de sessão gravados pelo servidor (proxy.ts e servidor.ts usam esta
 * mesma constante). Em produção, `Secure`: o cookie só viaja em HTTPS (e em
 * http://localhost, que o navegador trata como seguro). Em `next dev`, sem `Secure`.
 * O resto (path "/", SameSite=Lax, validade) fica no padrão do @supabase/ssr.
 * Não é HttpOnly de propósito: o cliente de tempo real lê o token no navegador.
 */
export const OPCOES_COOKIE_SESSAO = { secure: process.env.NODE_ENV === "production" };

/**
 * Endereço público do site (ex.: https://plataforma.exemplo.com.br), usado no link
 * mágico. Vem de NEXT_PUBLIC_SITE_URL, nunca do cabeçalho Host da requisição.
 * Se faltar ou for inválido, devolve null: quem chama deixa o Supabase usar o
 * "Site URL" configurado no painel dele, e a página continua funcionando.
 */
export function enderecoDoSite(): string | null {
  const valor = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (!valor) return null;
  try {
    const url = new URL(valor);
    if (url.protocol !== "https:" && url.protocol !== "http:") return null;
    return url.origin;
  } catch {
    return null;
  }
}

/** Página inicial da área logada. */
export const PAGINA_INICIAL = "/estudantes";
/** Tela de entrada. */
export const PAGINA_ENTRAR = "/entrar";
/** Saída da conta (POST de formulário comum, que troca o documento inteiro). */
export const ROTA_SAIR = "/entrar/sair";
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
