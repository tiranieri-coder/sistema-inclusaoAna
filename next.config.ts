import type { NextConfig } from "next";

const producao = process.env.NODE_ENV === "production";

/**
 * Origem do Supabase para o connect-src da CSP (só em produção), tirada de
 * NEXT_PUBLIC_SUPABASE_URL: a origem em si (Storage: envio por URL assinada) e a mesma
 * origem em WebSocket (tempo real). No projeto real a URL é https, então fica
 * https:// + wss://. Com o Supabase local (http://127.0.0.1:54321, usado nos testes de
 * `next start`), fica http:// + ws://, senão o envio e o tempo real seriam bloqueados.
 * Sem a variável, só 'self'.
 */
function origensDoSupabase(): string[] {
  const valor = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!valor) return [];
  try {
    const { protocol, host } = new URL(valor);
    if (protocol === "https:") return [`https://${host}`, `wss://${host}`];
    if (protocol === "http:") return [`http://${host}`, `ws://${host}`];
    return [];
  } catch {
    return [];
  }
}

/**
 * CSP sem script-src nem style-src (decisão do Orquestrador na O10): uma CSP com nonce
 * obrigaria a desenhar tudo por requisição e acabaria com a casca estática.
 */
const csp = [
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "object-src 'none'",
  ...(producao ? [["connect-src", "'self'", ...origensDoSupabase()].join(" ")] : []),
].join("; ");

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  // Sem o cabeçalho "X-Powered-By: Next.js".
  poweredByHeader: false,
  // Em `next dev`, o terminal não mostra os argumentos das Server Functions (que podem
  // trazer dados de estudantes) nem cada pedido recebido (a URL pode trazer a busca).
  logging: {
    serverFunctions: false,
    incomingRequests: false,
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "same-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
          { key: "Content-Security-Policy", value: csp },
        ],
      },
    ];
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
