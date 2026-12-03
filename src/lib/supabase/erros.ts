import { isAuthRetryableFetchError } from "@supabase/supabase-js";

/**
 * Diz se um erro do Supabase é claramente de conexão: rede fora, tempo esgotado ou
 * servidor com erro 5xx. Só nesses casos a tela mostra "Não foi possível conectar".
 * Qualquer outro erro (sessão inválida, sem permissão, dúvida) devolve false,
 * e quem chama segue o caminho seguro (pedir para entrar de novo / não mostrar nada).
 *
 * - Auth: o próprio supabase-js marca esses casos como AuthRetryableFetchError
 *   (falha do fetch ou resposta 5xx).
 * - Banco (PostgREST): a resposta vem com status 0 quando o fetch falhou
 *   e 5xx quando o servidor respondeu com erro.
 */
export function falhaDeConexao(erro: unknown, status?: number): boolean {
  if (!erro) return false;
  if (isAuthRetryableFetchError(erro)) return true;
  return status !== undefined && (status === 0 || status >= 500);
}

/**
 * Registra a falha só no log do servidor, com o mínimo para diagnóstico.
 * Nunca registra e-mail, token, cookie nem dados de estudante.
 */
export function registrarFalha(etapa: string, erro: unknown, status?: number) {
  const nome = erro instanceof Error ? erro.name : "Erro";
  const codigo =
    erro && typeof erro === "object" && "code" in erro ? String(erro.code ?? "") : "";
  const mensagem =
    erro && typeof erro === "object" && "message" in erro
      ? String(erro.message).slice(0, 200)
      : "";
  console.error(
    `[plataforma] Falha ao ${etapa}: ${nome}${codigo ? ` (${codigo})` : ""}` +
      `${status !== undefined ? ` status=${status}` : ""} ${mensagem}`.trimEnd(),
  );
}
