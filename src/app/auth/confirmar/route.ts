import type { EmailOtpType } from "@supabase/supabase-js";
import { NextResponse, type NextRequest } from "next/server";
import { destinoInterno, PAGINA_ENTRAR } from "@/lib/supabase/config";
import { criarClienteServidor } from "@/lib/supabase/servidor";

const TIPOS_ACEITOS: EmailOtpType[] = ["email", "magiclink"];

/**
 * Retorno do link mágico. Conclui a entrada no servidor e leva para a página inicial.
 * - Caminho principal: ?token_hash=...&type=email (verificado com o Supabase; não depende
 *   de cookie do navegador, então funciona mesmo abrindo o e-mail em outro aparelho).
 * - Alternativa: ?code=... (link padrão do Supabase, fluxo PKCE).
 * - ?next=/caminho é aceito só se for um caminho interno.
 * Link inválido ou vencido volta para /entrar com uma mensagem simples.
 */
export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const tokenHash = searchParams.get("token_hash");
  const tipo = searchParams.get("type") as EmailOtpType | null;
  const codigo = searchParams.get("code");
  const proximo = destinoInterno(searchParams.get("next"));

  const supabase = await criarClienteServidor();
  let entrou = false;

  if (tokenHash && tipo && TIPOS_ACEITOS.includes(tipo)) {
    const { error } = await supabase.auth.verifyOtp({
      token_hash: tokenHash,
      type: tipo,
    });
    entrou = !error;
  } else if (codigo) {
    const { error } = await supabase.auth.exchangeCodeForSession(codigo);
    entrou = !error;
  }

  const destino = request.nextUrl.clone();
  destino.search = "";
  if (entrou) {
    const alvo = new URL(proximo, request.nextUrl.origin);
    destino.pathname = alvo.pathname;
    destino.search = alvo.search;
  } else {
    destino.pathname = PAGINA_ENTRAR;
    destino.searchParams.set("aviso", "link");
  }

  const resposta = NextResponse.redirect(destino);
  resposta.headers.set("Cache-Control", "private, no-store");
  return resposta;
}
