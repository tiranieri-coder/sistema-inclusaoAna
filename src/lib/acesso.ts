import { cache } from "react";
import { redirect } from "next/navigation";
import { PAGINA_ENTRAR } from "./supabase/config";
import { falhaDeConexao, registrarFalha } from "./supabase/erros";
import { criarClienteServidor } from "./supabase/servidor";

export type Acesso =
  | { autorizado: true; usuarioId: string; nome: string }
  | { autorizado: false; motivo: "nao-liberado"; usuarioId: string }
  | { autorizado: false; motivo: "sem-conexao" };

/**
 * Camada de acesso: confere no servidor quem entrou e se essa pessoa está liberada.
 * - Sem sessão válida (validada com o Supabase via getUser): manda para /entrar.
 * - Liberada = existe linha em usuarios_autorizados com usuario_id = quem entrou e ativo = true.
 * - Supabase fora do ar (rede, tempo esgotado ou erro 5xx): "sem-conexao". Nada é mostrado.
 * Qualquer outro erro, ou dúvida, é tratado como falta de acesso (falha fechada).
 * Devolve só o mínimo que a interface precisa. Uma chamada por requisição (cache do React).
 *
 * Toda página da área logada que busca dados chama esta função antes da consulta.
 */
export const obterAcesso = cache(async (): Promise<Acesso> => {
  const supabase = await criarClienteServidor();

  const {
    data: { user },
    error: erroSessao,
  } = await supabase.auth.getUser();

  if (!user) {
    if (falhaDeConexao(erroSessao)) {
      registrarFalha("conferir a sessão", erroSessao);
      return { autorizado: false, motivo: "sem-conexao" };
    }
    redirect(PAGINA_ENTRAR);
  }

  const { data, error, status } = await supabase
    .from("usuarios_autorizados")
    .select("nome_exibicao")
    .eq("usuario_id", user.id)
    .eq("ativo", true)
    .maybeSingle();

  if (error && falhaDeConexao(error, status)) {
    registrarFalha("conferir a liberação", error, status);
    return { autorizado: false, motivo: "sem-conexao" };
  }

  // Outro erro ou nenhuma linha: "não liberado" (falha fechada).
  if (error || !data) {
    return { autorizado: false, motivo: "nao-liberado", usuarioId: user.id };
  }

  return {
    autorizado: true,
    usuarioId: user.id,
    nome: data.nome_exibicao,
  };
});
