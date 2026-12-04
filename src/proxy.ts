import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import {
  OPCOES_COOKIE_SESSAO,
  PAGINA_ENTRAR,
  PAGINA_INICIAL,
  ROTA_RETORNO,
  ROTA_SAIR,
  SUPABASE_PUBLISHABLE_KEY,
  SUPABASE_URL,
} from "@/lib/supabase/config";
import { falhaDeConexao } from "@/lib/supabase/erros";
import type { Database } from "@/types/database";

/**
 * Roda no servidor antes de cada página:
 * 1. renova a sessão do Supabase (grava os cookies novos na resposta);
 * 2. valida a sessão com o próprio Supabase (getUser), sem confiar só na presença do cookie;
 * 3. quem não entrou vai para /entrar; quem já entrou e abre /entrar vai para a página inicial;
 * 4. se o Supabase estiver fora do ar, deixa passar: o layout mostra a tela de falha de conexão.
 * A autorização (usuarios_autorizados) é conferida de novo no layout da área logada.
 */
export async function proxy(request: NextRequest) {
  // "Sair" (src/app/entrar/sair/route.ts) cuida da sessão sozinho: aqui ela não é
  // renovada (cookie novo gravado aqui poderia chegar depois dos que a saída apaga).
  if (request.nextUrl.pathname === ROTA_SAIR) return NextResponse.next({ request });

  let resposta = NextResponse.next({ request });

  const supabase = createServerClient<Database>(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
    cookieOptions: OPCOES_COOKIE_SESSAO,
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet, headers) {
        cookiesToSet.forEach(({ name, value }) =>
          request.cookies.set(name, value),
        );
        resposta = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) =>
          resposta.cookies.set(name, value, options),
        );
        Object.entries(headers ?? {}).forEach(([chave, valor]) =>
          resposta.headers.set(chave, valor),
        );
      },
    },
  });

  // Não coloque nada entre a criação do cliente e o getUser().
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  // Supabase fora do ar (rede, tempo esgotado, 5xx): não dá para saber se a sessão
  // vale. Não manda para /entrar; o layout da área logada confere de novo e mostra
  // "Não foi possível conectar", sem nenhum dado. Qualquer outro erro segue abaixo.
  if (!user && falhaDeConexao(error)) {
    return resposta;
  }

  const { pathname } = request.nextUrl;
  const rotaDeEntrada =
    pathname === PAGINA_ENTRAR || pathname.startsWith(ROTA_RETORNO);

  if (!user && !rotaDeEntrada) {
    // Numa navegação dentro do site, o Next segue este redirecionamento e mostra /entrar
    // no mesmo documento; quem troca o documento inteiro (sem as páginas guardadas) é o
    // <DescartarAreaLogada /> de /entrar (src/components/SaidaDaAreaLogada.tsx).
    const destino = request.nextUrl.clone();
    destino.pathname = PAGINA_ENTRAR;
    destino.search = "";
    // Tinha cookie de sessão, mas ela não vale mais: avisa com linguagem simples.
    const tinhaSessao = request.cookies
      .getAll()
      .some((c) => c.name.startsWith("sb-") && c.name.includes("auth-token"));
    if (tinhaSessao) destino.searchParams.set("aviso", "venceu");
    return redirecionarMantendoCookies(destino, resposta);
  }

  if (user && pathname === PAGINA_ENTRAR) {
    const destino = request.nextUrl.clone();
    destino.pathname = PAGINA_INICIAL;
    destino.search = "";
    return redirecionarMantendoCookies(destino, resposta);
  }

  return resposta;
}

function redirecionarMantendoCookies(destino: URL, origem: NextResponse) {
  const redirecionamento = NextResponse.redirect(destino);
  origem.cookies
    .getAll()
    .forEach((cookie) => redirecionamento.cookies.set(cookie));
  redirecionamento.headers.set("Cache-Control", "private, no-store");
  return redirecionamento;
}

export const config = {
  matcher: [
    // Tudo, menos arquivos estáticos e imagens.
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|txt)$).*)",
  ],
};
