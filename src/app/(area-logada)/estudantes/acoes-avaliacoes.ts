"use server";

/**
 * Ações da aba "Avaliações" (O5). O arquivo NÃO passa por aqui (limite de tamanho das
 * funções da Vercel e das Server Actions):
 *   1. prepararEnvio: confere acesso e dados, monta o caminho (só no servidor) e devolve
 *      uma URL assinada de envio (createSignedUploadUrl);
 *   2. o navegador envia o arquivo direto para o Storage, por essa URL;
 *   3. confirmarEnvio: confere o caminho, o objeto real (existe? tamanho? tipo? primeiros
 *      bytes?) e só então grava a linha em `avaliacoes`, com tamanho e tipo reais.
 *      Se algo falhar depois de o arquivo subir, o arquivo é removido (sem lixo).
 * Todas começam por obterAcesso() e usam o cliente da sessão (nunca a chave secreta).
 * O log não leva nome de estudante, título, nome de arquivo, caminho, URL, e-mail nem token.
 */

import { randomUUID } from "node:crypto";
import { after } from "next/server";
import { diaParaGravar, hojeEmBrasilia } from "@/lib/datas";
import {
  BUCKET_AVALIACOES,
  BYTES_DA_ASSINATURA,
  caminhoDoEstudante,
  conferirCaminho,
  LIMITE_BYTES,
  lerCamposAvaliacao,
  limparNomeArquivo,
  montarCaminho,
  MSG_ARQUIVO,
  tipoPelaAssinatura,
  validarArquivo,
  validarCamposAvaliacao,
  type AvaliacaoValida,
  type ErrosAvaliacao,
} from "@/lib/estudantes/avaliacoes";
import { ehUuid } from "@/lib/estudantes/filtros";
import {
  atualizarTelas,
  falhou,
  MSG,
  prepararGravacao,
  removerArquivos,
  soDaPastaDoEstudante,
  texto,
  type Cliente,
  type Recusa,
} from "@/lib/estudantes/gravacao";
import { clienteParaDepois, limparArquivosSemRegistro } from "@/lib/estudantes/limpeza";
import { registrarFalha } from "@/lib/supabase/erros";

export type RespostaPreparo =
  | { ok: true; caminho: string; urlEnvio: string }
  | { ok: false; mensagem: string; erros?: ErrosAvaliacao };

export type RespostaAvaliacao =
  | { ok: true; mensagem: string; anoLetivo: number }
  | { ok: false; mensagem: string; erros?: ErrosAvaliacao };

export type RespostaAbrir = { ok: true; url: string } | { ok: false; mensagem: string };

export type RespostaSimples = { ok: true; mensagem: string } | { ok: false; mensagem: string };

const MSG_ENVIO = { conexao: MSG.enviarAgora, geral: MSG.enviarAgora };
const MSG_CHEGOU = "O arquivo não chegou ao armazenamento. Envie de novo.";

/** Lê e confere os campos comuns ao preparo e à confirmação do envio. */
function lerEnvio(form: FormData) {
  const alunoId = texto(form.get("alunoId")).toLowerCase();
  const arquivo = {
    nome: texto(form.get("arquivoNome")),
    tipo: texto(form.get("arquivoTipo")),
    tamanho: Number(texto(form.get("arquivoTamanho")) || "0"),
  };
  if (!Number.isFinite(arquivo.tamanho)) arquivo.tamanho = 0;
  const { erros, valores } = validarCamposAvaliacao(lerCamposAvaliacao(form), hojeEmBrasilia());
  const erroArquivo = validarArquivo(arquivo);
  if (erroArquivo) erros.arquivo = erroArquivo;
  return { alunoId, arquivo, erros, valores: erroArquivo ? null : valores };
}

/** O estudante existe e a disciplina está ativa (ou é a atual do registro, na edição)? */
async function conferirEstudanteEDisciplina(
  supabase: Cliente,
  alunoId: string,
  disciplinaId: string,
  disciplinaAtual: string | null = null,
): Promise<Recusa | { erros: ErrosAvaliacao } | null> {
  const [aluno, disciplina] = await Promise.all([
    supabase.from("alunos").select("id").eq("id", alunoId).maybeSingle(),
    supabase.from("disciplinas").select("id, ativo").eq("id", disciplinaId).maybeSingle(),
  ]);
  if (aluno.error) return falhou("conferir o estudante da avaliação", aluno.error, aluno.status);
  if (!aluno.data) return { ok: false, mensagem: MSG.estudanteSumiu };
  if (disciplina.error) return falhou("conferir a disciplina", disciplina.error, disciplina.status);
  if (!disciplina.data || (!disciplina.data.ativo && disciplina.data.id !== disciplinaAtual)) {
    return { erros: { disciplinaId: "Escolha uma disciplina da lista." } };
  }
  return null;
}

/* ------------------------------------------------------------------------ */
/* Envio                                                                    */
/* ------------------------------------------------------------------------ */

/** Passo 1: confere tudo, monta o caminho e devolve a URL assinada de envio. */
export async function prepararEnvio(form: FormData): Promise<RespostaPreparo> {
  const preparo = await prepararGravacao(MSG.enviarAgora);
  if (preparo.recusa) return preparo.recusa;
  const { supabase } = preparo;

  const { alunoId, arquivo, erros, valores } = lerEnvio(form);
  if (!ehUuid(alunoId)) return { ok: false, mensagem: MSG.estudanteSumiu };
  if (!valores) return { ok: false, mensagem: MSG.confira, erros };

  const conferencia = await conferirEstudanteEDisciplina(supabase, alunoId, valores.disciplinaId);
  if (conferencia && "ok" in conferencia) return conferencia;
  if (conferencia) return { ok: false, mensagem: MSG.confira, erros: conferencia.erros };

  // Caminho decidido só aqui: uuid novo e extensão pelo tipo aceito (nunca pelo nome).
  const caminho = montarCaminho(alunoId, valores.anoLetivo, valores.trimestre, randomUUID(), arquivo.tipo);
  const { data, error } = await supabase.storage
    .from(BUCKET_AVALIACOES)
    .createSignedUploadUrl(caminho);
  if (error || !data) {
    return falhou("criar a URL de envio", error, (error as { status?: number } | null)?.status, MSG_ENVIO);
  }
  return { ok: true, caminho, urlEnvio: data.signedUrl };
}

/** Lê os primeiros bytes do objeto (por uma URL assinada curta, só no servidor). */
async function primeirosBytes(supabase: Cliente, caminho: string): Promise<Uint8Array | null> {
  const { data, error } = await supabase.storage
    .from(BUCKET_AVALIACOES)
    .createSignedUrl(caminho, 30);
  if (error || !data) {
    registrarFalha("ler o início do arquivo (URL)", error);
    return null;
  }
  try {
    // Pede só os primeiros bytes (o Storage responde 206 com eles). Prazo de 10 s.
    const resposta = await fetch(data.signedUrl, {
      headers: { Range: `bytes=0-${BYTES_DA_ASSINATURA - 1}` },
      cache: "no-store",
      signal: AbortSignal.timeout(10_000),
    });
    if (!resposta.ok) {
      registrarFalha("ler o início do arquivo", new Error("resposta recusada"), resposta.status);
      return null;
    }
    const tudo = new Uint8Array(await resposta.arrayBuffer());
    return tudo.slice(0, BYTES_DA_ASSINATURA);
  } catch (e) {
    registrarFalha("ler o início do arquivo", e);
    return null;
  }
}

/**
 * Passo 3: confere o caminho e o objeto real e grava a linha. Qualquer falha depois de
 * o arquivo estar no Storage remove o arquivo (só se o caminho for mesmo deste envio:
 * padrão certo para este estudante, ano e trimestre, e sem linha que já o use).
 */
export async function confirmarEnvio(form: FormData): Promise<RespostaAvaliacao> {
  const preparo = await prepararGravacao(MSG.enviarAgora);
  if (preparo.recusa) return preparo.recusa;
  const { supabase } = preparo;
  const bucket = supabase.storage.from(BUCKET_AVALIACOES);

  const { alunoId, arquivo, erros, valores } = lerEnvio(form);
  const caminho = texto(form.get("caminho"));
  if (!ehUuid(alunoId)) return { ok: false, mensagem: MSG.estudanteSumiu };

  // O caminho segue o padrão e é deste estudante, ano e trimestre?
  const anoInformado = Number(texto(form.get("anoLetivo")));
  const triInformado = Number(texto(form.get("trimestre")));
  const tipoDoCaminho = conferirCaminho(caminho, alunoId, anoInformado, triInformado);
  if (!tipoDoCaminho) {
    registrarFalha("confirmar envio", new Error("caminho fora do padrão"));
    return { ok: false, mensagem: MSG.enviarAgora };
  }

  // Já existe linha com este caminho? (pedido repetido): não grava e não remove nada.
  const repetido = await supabase
    .from("avaliacoes")
    .select("id")
    .eq("caminho_arquivo", caminho)
    .maybeSingle();
  if (repetido.error) return falhou("conferir caminho repetido", repetido.error, repetido.status, MSG_ENVIO);
  if (repetido.data) return { ok: false, mensagem: MSG.enviarAgora };

  // A partir daqui, o caminho é deste envio: em qualquer recusa, o arquivo sai, MAS só
  // se não houver linha com ele. Outro pedido de confirmação do mesmo envio (repetido ou
  // ao mesmo tempo) pode ter gravado a linha enquanto este conferia: arquivo que tem
  // linha nunca é removido aqui. Se não der para conferir, também não remove (o arquivo
  // sem linha sai depois, pela limpeza da O9).
  const descartar = async <T extends RespostaAvaliacao>(resposta: T): Promise<T> => {
    const linha = await supabase
      .from("avaliacoes")
      .select("id")
      .eq("caminho_arquivo", caminho)
      .limit(1);
    if (linha.error) {
      registrarFalha("conferir a linha antes de descartar o arquivo", linha.error, linha.status);
      return resposta;
    }
    if ((linha.data ?? []).length > 0) return resposta;
    await removerArquivos(supabase, [caminho], "remover arquivo de envio não confirmado");
    return resposta;
  };

  if (!valores) return descartar({ ok: false, mensagem: MSG.confira, erros });
  if (tipoDoCaminho !== arquivo.tipo) {
    return descartar({ ok: false, mensagem: MSG.confira, erros: { arquivo: MSG_ARQUIVO.tipo } });
  }

  const conferencia = await conferirEstudanteEDisciplina(supabase, alunoId, valores.disciplinaId);
  if (conferencia && "ok" in conferencia) return descartar(conferencia);
  if (conferencia) return descartar({ ok: false, mensagem: MSG.confira, erros: conferencia.erros });

  // O objeto existe? Tamanho e tipo reais aceitos?
  const info = await bucket.info(caminho);
  if (info.error || !info.data) {
    const naoExiste =
      (info.error as { status?: number; statusCode?: string } | null)?.status === 404 ||
      /not.?found|NoSuchKey/i.test(String(info.error?.message ?? ""));
    if (naoExiste) return { ok: false, mensagem: MSG_CHEGOU };
    return falhou("conferir o arquivo enviado", info.error, (info.error as { status?: number } | null)?.status, MSG_ENVIO);
  }
  const dadosObjeto = info.data as { size?: number; contentType?: string; content_type?: string };
  const tamanhoReal = Number(dadosObjeto.size ?? 0);
  const tipoReal = String(dadosObjeto.contentType ?? dadosObjeto.content_type ?? "");
  if (tamanhoReal <= 0) {
    return descartar({ ok: false, mensagem: MSG.confira, erros: { arquivo: MSG_ARQUIVO.vazio } });
  }
  if (tamanhoReal > LIMITE_BYTES) {
    return descartar({ ok: false, mensagem: MSG.confira, erros: { arquivo: MSG_ARQUIVO.grande(tamanhoReal) } });
  }
  if (tipoReal !== tipoDoCaminho) {
    return descartar({ ok: false, mensagem: MSG.confira, erros: { arquivo: MSG_ARQUIVO.tipo } });
  }
  const bytes = await primeirosBytes(supabase, caminho);
  if (!bytes) return descartar({ ok: false, mensagem: MSG.enviarAgora });
  if (tipoPelaAssinatura(bytes) !== tipoReal) {
    return descartar({ ok: false, mensagem: MSG.confira, erros: { arquivo: MSG_ARQUIVO.tipo } });
  }

  const gravado = await supabase.from("avaliacoes").insert({
    aluno_id: alunoId,
    disciplina_id: valores.disciplinaId,
    ano_letivo: valores.anoLetivo,
    trimestre: valores.trimestre,
    titulo: valores.titulo,
    descricao: valores.descricao,
    aplicada_em: diaParaGravar(valores.data),
    caminho_arquivo: caminho,
    nome_arquivo_original: limparNomeArquivo(arquivo.nome),
    tipo_mime: tipoReal,
    tamanho_bytes: tamanhoReal,
  });
  if (gravado.error) {
    const resposta = falhou("gravar a avaliação", gravado.error, gravado.status, MSG_ENVIO);
    // 23505 (caminho repetido): outro pedido já gravou a linha deste arquivo. Não remove.
    if (gravado.error.code === "23505") return resposta;
    return descartar(resposta);
  }

  atualizarTelas();
  // Depois de a resposta sair (ela não espera): remove arquivos antigos sem linha (O9).
  // Cliente com o token fixo desta sessão: não renova a sessão nem grava cookie depois
  // da resposta (ver clienteParaDepois).
  const depois = await clienteParaDepois(supabase);
  if (depois) after(() => limparArquivosSemRegistro(depois));
  return { ok: true, mensagem: "Avaliação enviada.", anoLetivo: valores.anoLetivo };
}

/* ------------------------------------------------------------------------ */
/* Abrir, editar e excluir                                                  */
/* ------------------------------------------------------------------------ */

/** Caminho do arquivo de uma avaliação, conferindo que ela é deste estudante. */
async function caminhoDaAvaliacao(
  supabase: Cliente,
  alunoId: string,
  id: string,
  mensagens: { conexao: string; geral: string },
): Promise<{ caminho: string; disciplinaId: string } | Recusa> {
  if (!ehUuid(alunoId) || !ehUuid(id)) return { ok: false, mensagem: MSG.avaliacaoSumiu };
  const r = await supabase
    .from("avaliacoes")
    .select("caminho_arquivo, disciplina_id")
    .eq("id", id)
    .eq("aluno_id", alunoId)
    .maybeSingle();
  if (r.error) return falhou("ler a avaliação", r.error, r.status, mensagens);
  if (!r.data) return { ok: false, mensagem: MSG.avaliacaoSumiu };
  return { caminho: r.data.caminho_arquivo, disciplinaId: r.data.disciplina_id };
}

/** URL assinada de 60 segundos, gerada só no clique em "Abrir". */
export async function abrirAvaliacao(form: FormData): Promise<RespostaAbrir> {
  const preparo = await prepararGravacao(MSG.abrirAgora);
  if (preparo.recusa) return preparo.recusa;
  const { supabase } = preparo;
  const abrir = { conexao: MSG.abrirAgora, geral: MSG.abrirAgora };

  const alunoIdAbrir = texto(form.get("alunoId")).toLowerCase();
  const achada = await caminhoDaAvaliacao(
    supabase,
    alunoIdAbrir,
    texto(form.get("id")).toLowerCase(),
    abrir,
  );
  if ("ok" in achada) return achada;

  // Só assina arquivo da pasta deste estudante (linha gravada fora do site não abre
  // arquivo de outro estudante).
  if (!caminhoDoEstudante(achada.caminho, alunoIdAbrir)) {
    registrarFalha("abrir a avaliação", new Error("caminho fora da pasta do estudante"));
    return { ok: false, mensagem: MSG.abrirAgora };
  }

  const { data, error } = await supabase.storage
    .from(BUCKET_AVALIACOES)
    .createSignedUrl(achada.caminho, 60);
  if (error || !data) {
    return falhou("criar a URL para abrir", error, (error as { status?: number } | null)?.status, abrir);
  }
  return { ok: true, url: data.signedUrl };
}

/** Editar: só título, disciplina, data e observações (ano, trimestre e arquivo não mudam). */
export async function salvarAvaliacao(form: FormData): Promise<RespostaAvaliacao> {
  const preparo = await prepararGravacao();
  if (preparo.recusa) return preparo.recusa;
  const { supabase } = preparo;

  const alunoId = texto(form.get("alunoId")).toLowerCase();
  const id = texto(form.get("id")).toLowerCase();
  const { erros, valores } = validarCamposAvaliacao(lerCamposAvaliacao(form), hojeEmBrasilia(), true);
  const achada = await caminhoDaAvaliacao(supabase, alunoId, id, { conexao: MSG.conexao, geral: MSG.geral });
  if ("ok" in achada) return achada;
  if (!valores) return { ok: false, mensagem: MSG.confira, erros };

  const conferencia = await conferirEstudanteEDisciplina(
    supabase,
    alunoId,
    valores.disciplinaId,
    achada.disciplinaId,
  );
  if (conferencia && "ok" in conferencia) return conferencia;
  if (conferencia) return { ok: false, mensagem: MSG.confira, erros: conferencia.erros };

  const r = await supabase
    .from("avaliacoes")
    .update(colunasEditaveis(valores))
    .eq("id", id)
    .eq("aluno_id", alunoId)
    .select("ano_letivo");
  if (r.error) return falhou("salvar a avaliação", r.error, r.status);
  if (!r.data?.length) return { ok: false, mensagem: MSG.avaliacaoSumiu };

  atualizarTelas();
  return { ok: true, mensagem: "Avaliação salva.", anoLetivo: r.data[0].ano_letivo };
}

function colunasEditaveis(v: AvaliacaoValida) {
  return {
    titulo: v.titulo,
    disciplina_id: v.disciplinaId,
    aplicada_em: diaParaGravar(v.data),
    descricao: v.descricao,
  };
}

/** Excluir (contrato 5.2): primeiro o arquivo; só depois de confirmada a remoção, a linha. */
export async function excluirAvaliacao(form: FormData): Promise<RespostaSimples> {
  const preparo = await prepararGravacao(MSG.excluirAgora);
  if (preparo.recusa) return preparo.recusa;
  const { supabase } = preparo;
  const excluir = { conexao: MSG.excluirAgora, geral: MSG.excluirAgora };

  const alunoId = texto(form.get("alunoId")).toLowerCase();
  const id = texto(form.get("id")).toLowerCase();
  const achada = await caminhoDaAvaliacao(supabase, alunoId, id, excluir);
  if ("ok" in achada) return achada;

  // Só remove arquivo da pasta deste estudante. Caminho de outra pasta (linha gravada fora
  // do site): o arquivo fica, a falha vai para o log e a linha desta avaliação sai.
  const caminhos = soDaPastaDoEstudante(alunoId, [achada.caminho], "remover o arquivo da avaliação");
  const removido = await removerArquivos(supabase, caminhos, "remover o arquivo da avaliação");
  if (!removido) return { ok: false, mensagem: MSG.excluirAgora };

  const r = await supabase.from("avaliacoes").delete().eq("id", id).eq("aluno_id", alunoId).select("id");
  if (r.error) return falhou("apagar a avaliação", r.error, r.status, excluir);
  if (!r.data?.length) return { ok: false, mensagem: MSG.avaliacaoSumiu };

  atualizarTelas();
  return { ok: true, mensagem: "Avaliação excluída." };
}
