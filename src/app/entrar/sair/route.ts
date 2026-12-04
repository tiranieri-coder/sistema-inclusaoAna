import { NextResponse, type NextRequest } from "next/server";
import { PAGINA_ENTRAR } from "@/lib/supabase/config";
import { registrarFalha } from "@/lib/supabase/erros";
import { apagarCookiesDeSessao, criarClienteServidor } from "@/lib/supabase/servidor";

/**
 * "Sair" (botão da área logada). É um POST de formulário comum, não uma Server Action:
 * o navegador troca o documento inteiro, então nada da área logada (nem a página
 * anterior que o Next guarda escondida) continua na página de /entrar.
 *
 * 1. Só aceita pedido vindo do próprio site (outro site não consegue tirar a pessoa da conta).
 * 2. Encerra a sessão no Supabase.
 * 3. Dê certo ou não, apaga os cookies de sessão deste navegador. Se o Supabase não
 *    responder, o signOut() devolve erro e NÃO apaga a sessão local: sem a remoção, a
 *    pessoa voltaria a entrar sem senha quando a conexão voltasse.
 * 4. Vai para /entrar (303: o navegador abre /entrar com GET).
 */
export async function POST(request: NextRequest) {
  if (!mesmoSite(request)) {
    return new NextResponse(null, { status: 403, headers: { "Cache-Control": "no-store" } });
  }

  const supabase = await criarClienteServidor();
  try {
    const { error } = await supabase.auth.signOut();
    if (error) registrarFalha("encerrar a sessão no Supabase", error);
  } catch (e) {
    registrarFalha("encerrar a sessão no Supabase", e);
  }
  await apagarCookiesDeSessao();

  const resposta = NextResponse.redirect(new URL(PAGINA_ENTRAR, request.url), 303);
  resposta.headers.set("Cache-Control", "no-store");
  return resposta;
}

/**
 * O pedido veio de uma página deste site? Mesma regra do Next para Server Actions:
 * o host do cabeçalho Origin igual ao host do pedido. Sem Origin, vale o
 * Sec-Fetch-Site do navegador.
 */
function mesmoSite(request: NextRequest): boolean {
  const host = (request.headers.get("x-forwarded-host") ?? request.headers.get("host"))
    ?.split(",")[0]
    .trim();
  const origem = request.headers.get("origin");
  if (origem) {
    try {
      return !!host && new URL(origem).host === host;
    } catch {
      return false;
    }
  }
  return request.headers.get("sec-fetch-site") === "same-origin";
}
