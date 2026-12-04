/**
 * Peças comuns das ações que gravam (só servidor): conferir o acesso antes de tudo,
 * registrar falhas sem dados pessoais e atualizar as telas depois de gravar.
 */
import { revalidatePath } from "next/cache";
import { obterAcesso } from "@/lib/acesso";
import { BUCKET_AVALIACOES, caminhoDoEstudante } from "@/lib/estudantes/avaliacoes";
import { falhaDeConexao, registrarFalha } from "@/lib/supabase/erros";
import { criarClienteServidor } from "@/lib/supabase/servidor";

export const MSG = {
  conexao: "Não foi possível salvar agora. Tente de novo.",
  geral: "Não foi possível salvar. Tente de novo.",
  semPermissao: "Seu acesso não permite fazer isso. Fale com a equipe de TI.",
  confira: "Confira os campos marcados.",
  estudanteSumiu:
    "Este estudante não foi encontrado. Ele pode ter sido excluído. Volte para a lista.",
  adaptacaoSumiu: "Esta adaptação não foi encontrada. Ela pode ter sido excluída.",
  avaliacaoSumiu: "Esta avaliação não foi encontrada. Ela pode ter sido excluída.",
  excluirAgora: "Não foi possível excluir agora. Tente de novo.",
  enviarAgora: "Não foi possível enviar agora. Tente de novo.",
  abrirAgora: "Não foi possível abrir o arquivo agora. Tente de novo.",
} as const;

export type Cliente = Awaited<ReturnType<typeof criarClienteServidor>>;
export type Recusa = { ok: false; mensagem: string };

/** Confere o acesso e devolve o cliente da sessão; ou a resposta de recusa. */
export async function prepararGravacao(
  mensagemConexao: string = MSG.conexao,
): Promise<{ supabase: Cliente; recusa?: undefined } | { recusa: Recusa }> {
  const acesso = await obterAcesso();
  if (!acesso.autorizado) {
    return {
      recusa: {
        ok: false,
        mensagem: acesso.motivo === "sem-conexao" ? mensagemConexao : MSG.semPermissao,
      },
    };
  }
  return { supabase: await criarClienteServidor() };
}

/** Registra o erro no log (sem dados pessoais) e escolhe a mensagem para a tela. */
export function falhou(
  etapa: string,
  erro: unknown,
  status?: number,
  mensagens: { conexao: string; geral: string } = { conexao: MSG.conexao, geral: MSG.geral },
): Recusa {
  registrarFalha(etapa, erro, status);
  return {
    ok: false,
    mensagem: falhaDeConexao(erro, status) ? mensagens.conexao : mensagens.geral,
  };
}

export const texto = (valor: FormDataEntryValue | null) =>
  typeof valor === "string" ? valor.trim() : "";

/** Lista e fichas mostram o dado novo sem recarregar à mão. */
export function atualizarTelas() {
  revalidatePath("/estudantes", "layout");
}

/**
 * Só os caminhos que estão na pasta do estudante (`<aluno_id>/…`). Os de fora ficam de
 * fora (nem removidos nem assinados) e a falha vai para o log, só com a quantidade.
 */
export function soDaPastaDoEstudante(alunoId: string, caminhos: string[], etapa: string): string[] {
  const dentro = caminhos.filter((c) => caminhoDoEstudante(c, alunoId));
  const fora = caminhos.length - dentro.length;
  if (fora > 0) {
    registrarFalha(etapa, new Error(`${fora} caminho(s) fora da pasta do estudante ignorado(s)`));
  }
  return dentro;
}

/**
 * Remove arquivos do bucket de avaliações e confirma a remoção.
 * Arquivo que já não existe conta como removido (não impede apagar a linha).
 * Devolve false se algum arquivo continuar lá ou se o Storage falhar (registra no log,
 * sem caminhos nem nomes).
 */
export async function removerArquivos(
  supabase: Cliente,
  caminhos: string[],
  etapa: string,
): Promise<boolean> {
  if (caminhos.length === 0) return true;
  const bucket = supabase.storage.from(BUCKET_AVALIACOES);
  const removidos = new Set<string>();
  // Em lotes de até 1000 caminhos por pedido.
  for (let i = 0; i < caminhos.length; i += 1000) {
    const { data, error } = await bucket.remove(caminhos.slice(i, i + 1000));
    if (error) {
      registrarFalha(etapa, error, (error as { status?: number }).status);
      return false;
    }
    for (const o of data ?? []) removidos.add(o.name);
  }
  for (const caminho of caminhos.filter((c) => !removidos.has(c))) {
    // Não veio na lista de removidos: ou já não existia (ok) ou continua lá (falha).
    const ainda = await bucket.exists(caminho).catch((e: unknown) => {
      registrarFalha(`${etapa} (conferência)`, e);
      return { data: true };
    });
    if (ainda.data) {
      registrarFalha(etapa, new Error("arquivo continua no Storage depois da remoção"));
      return false;
    }
  }
  return true;
}

/**
 * Todos os arquivos de uma pasta do bucket de avaliações, em qualquer nível
 * (ex.: "<aluno_id>" → "<aluno_id>/2026/t1/<uuid>.pdf"), com ou sem linha em `avaliacoes`.
 * Devolve null se a listagem falhar (registra no log, sem caminhos).
 */
export async function listarPasta(supabase: Cliente, pasta: string): Promise<string[] | null> {
  const bucket = supabase.storage.from(BUCKET_AVALIACOES);
  const arquivos: string[] = [];
  const aVisitar = [pasta];
  const PAGINA = 1000;
  while (aVisitar.length > 0) {
    const atual = aVisitar.pop() as string;
    for (let deslocamento = 0; ; deslocamento += PAGINA) {
      const { data, error } = await bucket.list(atual, { limit: PAGINA, offset: deslocamento });
      if (error) {
        registrarFalha("listar a pasta do estudante no Storage", error, (error as { status?: number }).status);
        return null;
      }
      for (const item of data ?? []) {
        const caminho = `${atual}/${item.name}`;
        // Pastas vêm sem id; arquivos, com id.
        if (item.id === null) aVisitar.push(caminho);
        else arquivos.push(caminho);
      }
      if (!data || data.length < PAGINA) break;
    }
  }
  return arquivos;
}
