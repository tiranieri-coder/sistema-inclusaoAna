/**
 * Limpeza dos arquivos sem registro (O9, contrato 6.3.1). Só servidor.
 *
 * Um envio de avaliação tem três passos (O5). Se a página fechar ou a conexão cair entre
 * o envio do arquivo e a gravação da linha, o arquivo fica no bucket sem linha em
 * `avaliacoes`. O banco só LISTA esses arquivos (função `arquivos_sem_registro`: mais de
 * 24 horas e sem linha); quem remove é o site, pela Storage API, com a sessão da pessoa.
 * Cada remoção ganha sozinha uma linha no `audit_log` (gatilho do banco).
 *
 * Roda depois de um envio bem-sucedido, com `after()` (a resposta não espera).
 */
import { createClient } from "@supabase/supabase-js";
import { removerArquivos, type Cliente } from "@/lib/estudantes/gravacao";
import { registrarFalha } from "@/lib/supabase/erros";
import { SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL } from "@/lib/supabase/config";
import type { Database } from "@/types/database";

/** Quantos arquivos, no máximo, cada limpeza remove. */
const LIMITE_POR_VEZ = 100;
/** Caminhos por consulta na conferência (cada caminho tem ~85 caracteres). */
const LOTE_CONFERENCIA = 25;

/**
 * Cliente para usar DEPOIS de a resposta sair (dentro do `after()`), com a sessão da
 * mesma pessoa. Ou null, se não houver token.
 *
 * Por que não o cliente da ação: ele lê a sessão do cookie e, se o token estiver perto de
 * vencer, renova a sessão e grava o cookie novo. Depois de a resposta sair, esse cookie
 * não chega mais ao navegador: o refresh token antigo, que o navegador ainda tem, já foi
 * trocado no Supabase, e a pessoa poderia ser desconectada no pedido seguinte.
 *
 * Este cliente usa só o token de acesso que a ação já tem (lido do cookie, no pedido, e
 * conferido por obterAcesso): com a opção `accessToken`, o módulo de autenticação fica
 * desligado, então ele nunca renova a sessão nem grava cookie. O token tem pelo menos
 * ~90 s de validade quando é lido (o supabase-js renova antes disso), e a limpeza leva
 * poucos segundos. O RLS continua valendo: é a sessão da própria pessoa.
 */
export async function clienteParaDepois(supabase: Cliente): Promise<Cliente | null> {
  try {
    const { data, error } = await supabase.auth.getSession();
    const token = data.session?.access_token;
    if (error || !token) {
      if (error) registrarFalha("preparar a limpeza de arquivos", error);
      return null;
    }
    return createClient<Database>(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
      accessToken: async () => token,
    });
  } catch (e) {
    registrarFalha("preparar a limpeza de arquivos", e);
    return null;
  }
}

/**
 * Remove até 100 arquivos do bucket que estão lá há mais de 24 horas sem linha em
 * `avaliacoes`. Nunca lança erro: qualquer falha vira uma linha no log e a função termina.
 * O log leva só a quantidade (nunca caminho, nome de arquivo, estudante, e-mail ou token).
 */
export async function limparArquivosSemRegistro(supabase: Cliente): Promise<void> {
  try {
    // 1. O banco lista (do mais antigo para o mais novo).
    const lista = await supabase.rpc("arquivos_sem_registro", { p_limite: LIMITE_POR_VEZ });
    if (lista.error) {
      registrarFalha("listar arquivos sem registro", lista.error, lista.status);
      return;
    }
    const candidatos = [...new Set((lista.data ?? []).map((item) => item.caminho).filter(Boolean))];
    // 2. Nada a limpar: fim, sem log.
    if (candidatos.length === 0) return;

    // 3. Confere de novo: um envio pode ter gravado a linha depois da listagem.
    //    Em lotes, para o endereço do pedido não ficar longo demais (os caminhos vão nele).
    const usados = new Set<string>();
    for (let i = 0; i < candidatos.length; i += LOTE_CONFERENCIA) {
      const comLinha = await supabase
        .from("avaliacoes")
        .select("caminho_arquivo")
        .in("caminho_arquivo", candidatos.slice(i, i + LOTE_CONFERENCIA));
      if (comLinha.error) {
        // Sem a conferência, nada é removido.
        registrarFalha("conferir arquivos sem registro", comLinha.error, comLinha.status);
        return;
      }
      for (const linha of comLinha.data ?? []) usados.add(linha.caminho_arquivo);
    }
    const caminhos = candidatos.filter((c) => !usados.has(c));
    if (caminhos.length === 0) return;

    // 4. O site remove, pela Storage API (registra sozinho a falha, sem caminhos).
    const removido = await removerArquivos(supabase, caminhos, "limpar arquivos sem registro");
    // 5. Uma linha só, com a quantidade.
    if (removido) {
      console.info(`[plataforma] Limpeza: ${caminhos.length} arquivo(s) sem registro removido(s)`);
    }
  } catch (e) {
    registrarFalha("limpar arquivos sem registro", e);
  }
}
