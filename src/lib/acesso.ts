import { cache } from "react";
import { redirect } from "next/navigation";
import { PAGINA_ENTRAR } from "./supabase/config";
import { criarClienteServidor } from "./supabase/servidor";

export type Acesso =
  | { autorizado: true; usuarioId: string; nome: string }
  | { autorizado: false; usuarioId: string };

/**
 * Camada de acesso: confere no servidor quem entrou e se essa pessoa está liberada.
 * - Sem sessão válida (validada com o Supabase via getUser): manda para /entrar.
 * - Liberada = existe linha em usuarios_autorizados com usuario_id = quem entrou e ativo = true.
 * Devolve só o mínimo que a interface precisa. Uma chamada por requisição (cache do React).
 */
export const obterAcesso = cache(async (): Promise<Acesso> => {
  const supabase = await criarClienteServidor();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect(PAGINA_ENTRAR);

  const { data, error } = await supabase
    .from("usuarios_autorizados")
    .select("nome_exibicao")
    .eq("usuario_id", user.id)
    .eq("ativo", true)
    .maybeSingle<{ nome_exibicao: string }>();

  // Erro ou nenhuma linha: tratamos como "não liberado" (falha fechada).
  if (error || !data) {
    return { autorizado: false, usuarioId: user.id };
  }

  return {
    autorizado: true,
    usuarioId: user.id,
    nome: data.nome_exibicao,
  };
});
