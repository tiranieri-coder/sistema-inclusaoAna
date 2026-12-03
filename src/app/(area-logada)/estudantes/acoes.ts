"use server";

/**
 * Gravações da ficha do estudante (O3). Regras que valem para todas:
 * - rodam só no servidor, com o cliente da sessão de quem entrou (nunca a chave secreta);
 * - chamam obterAcesso() antes de qualquer coisa e não fazem nada para quem não está liberado;
 * - validam tudo de novo (o navegador pode ser burlado) e conferem no banco o que depende
 *   de dados (ano/série, necessidades, disciplina, estudante e adaptação existentes);
 * - erros técnicos vão só para o log do servidor, sem nomes, textos digitados, e-mail ou token.
 * O RLS do banco continua sendo a última barreira.
 */

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { obterAcesso } from "@/lib/acesso";
import { diaParaGravar, hojeEmBrasilia } from "@/lib/datas";
import {
  lerCamposAdaptacao,
  validarCamposAdaptacao,
  type ErrosAdaptacao,
} from "@/lib/estudantes/adaptacoes";
import {
  lerCamposEstudante,
  paraColunas,
  validarCamposEstudante,
  type CamposEstudante,
  type ErrosEstudante,
  type EstudanteValido,
} from "@/lib/estudantes/cadastro";
import { ehUuid, lerFiltros, montarQuery } from "@/lib/estudantes/filtros";
import { falhaDeConexao, registrarFalha } from "@/lib/supabase/erros";
import { criarClienteServidor } from "@/lib/supabase/servidor";

export type Resposta<Erros = Record<string, string>> =
  | { ok: true; mensagem: string }
  | { ok: false; mensagem: string; erros?: Erros };

export type RespostaEstudante =
  | { ok: true; mensagem: string; valores: CamposEstudante }
  | { ok: false; mensagem: string; erros?: ErrosEstudante };

export type RespostaAdaptacao =
  | { ok: true; mensagem: string; anoLetivo: number }
  | { ok: false; mensagem: string; erros?: ErrosAdaptacao };

const MSG = {
  conexao: "Não foi possível salvar agora. Tente de novo.",
  geral: "Não foi possível salvar. Tente de novo.",
  semPermissao: "Seu acesso não permite fazer isso. Fale com a equipe de TI.",
  confira: "Confira os campos marcados.",
  estudanteSumiu:
    "Este estudante não foi encontrado. Ele pode ter sido excluído. Volte para a lista.",
  adaptacaoSumiu: "Esta adaptação não foi encontrada. Ela pode ter sido excluída.",
  comAvaliacoes:
    "Este estudante tem avaliações enviadas. Por enquanto ele não pode ser excluído; você pode arquivar.",
} as const;

type Cliente = Awaited<ReturnType<typeof criarClienteServidor>>;

const texto = (valor: FormDataEntryValue | null) =>
  typeof valor === "string" ? valor.trim() : "";

/** Confere o acesso e devolve o cliente; ou a resposta de recusa. */
async function prepararGravacao(): Promise<
  { supabase: Cliente; recusa?: undefined } | { recusa: { ok: false; mensagem: string } }
> {
  const acesso = await obterAcesso();
  if (!acesso.autorizado) {
    return {
      recusa: {
        ok: false,
        mensagem: acesso.motivo === "sem-conexao" ? MSG.conexao : MSG.semPermissao,
      },
    };
  }
  return { supabase: await criarClienteServidor() };
}

/** Registra o erro no log (sem dados pessoais) e escolhe a mensagem para a tela. */
function falhou(etapa: string, erro: unknown, status?: number) {
  registrarFalha(etapa, erro, status);
  return {
    ok: false as const,
    mensagem: falhaDeConexao(erro, status) ? MSG.conexao : MSG.geral,
  };
}

/** Filtros da lista que vieram junto (para voltar à mesma lista), já limpos. */
function queryDaLista(form: FormData): string {
  return montarQuery(lerFiltros(new URLSearchParams(texto(form.get("filtros")))));
}

function comAviso(caminho: string, query: string, aviso: string) {
  const params = new URLSearchParams(query);
  params.set("aviso", aviso);
  return `${caminho}?${params.toString()}`;
}

function atualizarTelas() {
  // Lista e fichas mostram o dado novo sem recarregar à mão.
  revalidatePath("/estudantes", "layout");
}

/* ------------------------------------------------------------------------ */
/* Estudante                                                                */
/* ------------------------------------------------------------------------ */

type SituacaoAtual = { anoSerieId: string; necessidades: string[] };

/**
 * Confere no banco o ano/série e as necessidades escolhidos. Aceita item desativado
 * no catálogo só se ele já for o atual do estudante (não pode ser escolhido de novo).
 */
async function conferirCatalogos(
  supabase: Cliente,
  valores: EstudanteValido,
  atual: SituacaoAtual | null,
): Promise<{ erros: ErrosEstudante } | { falha: { ok: false; mensagem: string } }> {
  const [ano, necessidades] = await Promise.all([
    supabase.from("anos_series").select("id, ativo").eq("id", valores.anoSerieId).maybeSingle(),
    valores.necessidades.length
      ? supabase.from("deficiencias").select("id, ativo").in("id", valores.necessidades)
      : Promise.resolve({ data: [], error: null, status: 200 }),
  ]);
  if (ano.error) return { falha: falhou("conferir o ano/série", ano.error, ano.status) };
  if (necessidades.error) {
    return { falha: falhou("conferir as necessidades", necessidades.error, necessidades.status) };
  }

  const erros: ErrosEstudante = {};
  if (!ano.data || (!ano.data.ativo && ano.data.id !== atual?.anoSerieId)) {
    erros.anoSerieId = "Escolha um ano/série da lista.";
  }
  const encontradas = new Map((necessidades.data ?? []).map((n) => [n.id, n.ativo]));
  const invalida = valores.necessidades.some((id) => {
    const ativa = encontradas.get(id);
    if (ativa === undefined) return true;
    return !ativa && !atual?.necessidades.includes(id);
  });
  if (invalida) erros.necessidades = "Marque só necessidades da lista.";
  return { erros };
}

function camposDe(v: EstudanteValido): CamposEstudante {
  return {
    nome: v.nome,
    anoSerieId: v.anoSerieId,
    turma: v.turma,
    anoLetivo: String(v.anoLetivo),
    necessidades: v.necessidades,
    observacoes: v.observacoes ?? "",
  };
}

/** Cadastro novo. Em caso de sucesso, vai para a ficha criada ("Estudante cadastrado."). */
export async function cadastrarEstudante(form: FormData): Promise<RespostaEstudante> {
  const preparo = await prepararGravacao();
  if (preparo.recusa) return preparo.recusa;
  const { supabase } = preparo;

  const { erros, valores } = validarCamposEstudante(lerCamposEstudante(form));
  if (!valores) return { ok: false, mensagem: MSG.confira, erros };

  const conferencia = await conferirCatalogos(supabase, valores, null);
  if ("falha" in conferencia) return conferencia.falha;
  if (Object.keys(conferencia.erros).length) {
    return { ok: false, mensagem: MSG.confira, erros: conferencia.erros };
  }

  const criado = await supabase
    .from("alunos")
    .insert(paraColunas(valores))
    .select("id")
    .single();
  if (criado.error || !criado.data) {
    return falhou("cadastrar o estudante", criado.error, criado.status);
  }
  const id = criado.data.id;

  let aviso = "cadastrado";
  if (valores.necessidades.length) {
    const ligacoes = await supabase
      .from("aluno_deficiencias")
      .insert(valores.necessidades.map((deficiencia_id) => ({ aluno_id: id, deficiencia_id })));
    if (ligacoes.error) {
      // O estudante já existe: não devolvemos o formulário (evita cadastro duplicado).
      registrarFalha("gravar as necessidades do cadastro", ligacoes.error, ligacoes.status);
      aviso = "cadastrado-sem-necessidades";
    }
  }

  atualizarTelas();
  redirect(comAviso(`/estudantes/${id}`, queryDaLista(form), aviso));
}

/** Edição da aba "Dados": grava os campos e só o que mudou nas necessidades. */
export async function salvarEstudante(form: FormData): Promise<RespostaEstudante> {
  const preparo = await prepararGravacao();
  if (preparo.recusa) return preparo.recusa;
  const { supabase } = preparo;

  const id = texto(form.get("id")).toLowerCase();
  if (!ehUuid(id)) return { ok: false, mensagem: MSG.estudanteSumiu };

  const { erros, valores } = validarCamposEstudante(lerCamposEstudante(form));
  if (!valores) return { ok: false, mensagem: MSG.confira, erros };

  const atual = await supabase
    .from("alunos")
    .select("ano_serie_id, aluno_deficiencias ( deficiencia_id )")
    .eq("id", id)
    .maybeSingle();
  if (atual.error) return falhou("ler o estudante para salvar", atual.error, atual.status);
  if (!atual.data) return { ok: false, mensagem: MSG.estudanteSumiu };

  const necessidadesAtuais = atual.data.aluno_deficiencias.map((v) => v.deficiencia_id);
  const conferencia = await conferirCatalogos(supabase, valores, {
    anoSerieId: atual.data.ano_serie_id,
    necessidades: necessidadesAtuais,
  });
  if ("falha" in conferencia) return conferencia.falha;
  if (Object.keys(conferencia.erros).length) {
    return { ok: false, mensagem: MSG.confira, erros: conferencia.erros };
  }

  const atualizado = await supabase
    .from("alunos")
    .update(paraColunas(valores))
    .eq("id", id)
    .select("id");
  if (atualizado.error) return falhou("salvar o estudante", atualizado.error, atualizado.status);
  if (!atualizado.data?.length) return { ok: false, mensagem: MSG.estudanteSumiu };

  const incluir = valores.necessidades.filter((n) => !necessidadesAtuais.includes(n));
  const remover = necessidadesAtuais.filter((n) => !valores.necessidades.includes(n));

  if (incluir.length) {
    const r = await supabase
      .from("aluno_deficiencias")
      .insert(incluir.map((deficiencia_id) => ({ aluno_id: id, deficiencia_id })));
    if (r.error) {
      atualizarTelas();
      return falhou("incluir necessidades", r.error, r.status);
    }
  }
  if (remover.length) {
    const r = await supabase
      .from("aluno_deficiencias")
      .delete()
      .eq("aluno_id", id)
      .in("deficiencia_id", remover);
    if (r.error) {
      atualizarTelas();
      return falhou("remover necessidades", r.error, r.status);
    }
  }

  atualizarTelas();
  return { ok: true, mensagem: "Estudante salvo.", valores: camposDe(valores) };
}

/** Arquivar (ativo = false) ou desarquivar (ativo = true). */
export async function alterarArquivamento(form: FormData): Promise<Resposta> {
  const preparo = await prepararGravacao();
  if (preparo.recusa) return preparo.recusa;
  const { supabase } = preparo;

  const id = texto(form.get("id")).toLowerCase();
  const acao = texto(form.get("acao"));
  if (!ehUuid(id)) return { ok: false, mensagem: MSG.estudanteSumiu };
  if (acao !== "arquivar" && acao !== "desarquivar") {
    return { ok: false, mensagem: MSG.geral };
  }

  const r = await supabase
    .from("alunos")
    .update({ ativo: acao === "desarquivar" })
    .eq("id", id)
    .select("id");
  if (r.error) return falhou("arquivar ou desarquivar", r.error, r.status);
  if (!r.data?.length) return { ok: false, mensagem: MSG.estudanteSumiu };

  atualizarTelas();
  return {
    ok: true,
    mensagem: acao === "arquivar" ? "Estudante arquivado." : "Estudante desarquivado.",
  };
}

/**
 * Exclusão definitiva. Exige a palavra EXCLUIR. Enquanto houver avaliações enviadas,
 * fica bloqueada (o apagamento dos arquivos chega na O5). Em caso de sucesso,
 * volta para a lista com os filtros ("Estudante excluído.").
 */
export async function excluirEstudante(form: FormData): Promise<Resposta> {
  const preparo = await prepararGravacao();
  if (preparo.recusa) return preparo.recusa;
  const { supabase } = preparo;

  const id = texto(form.get("id")).toLowerCase();
  if (!ehUuid(id)) return { ok: false, mensagem: MSG.estudanteSumiu };
  if (texto(form.get("confirmacao")) !== "EXCLUIR") {
    return { ok: false, mensagem: "Para excluir, digite a palavra EXCLUIR." };
  }

  const avaliacoes = await supabase
    .from("avaliacoes")
    .select("id", { count: "exact", head: true })
    .eq("aluno_id", id);
  if (avaliacoes.error) {
    return falhou("conferir avaliações antes de excluir", avaliacoes.error, avaliacoes.status);
  }
  if ((avaliacoes.count ?? 0) > 0) return { ok: false, mensagem: MSG.comAvaliacoes };

  const r = await supabase.from("alunos").delete().eq("id", id).select("id");
  if (r.error) {
    // 23503: o banco recusou por causa de avaliações (chave estrangeira RESTRICT).
    if (r.error.code === "23503") {
      registrarFalha("excluir o estudante (bloqueado por avaliações)", r.error, r.status);
      return { ok: false, mensagem: MSG.comAvaliacoes };
    }
    return falhou("excluir o estudante", r.error, r.status);
  }
  if (!r.data?.length) return { ok: false, mensagem: MSG.estudanteSumiu };

  atualizarTelas();
  redirect(comAviso("/estudantes", queryDaLista(form), "excluido"));
}

/* ------------------------------------------------------------------------ */
/* Adaptações                                                               */
/* ------------------------------------------------------------------------ */

/** Registrar (sem `id`) ou editar (com `id`) uma adaptação do estudante. */
export async function salvarAdaptacao(form: FormData): Promise<RespostaAdaptacao> {
  const preparo = await prepararGravacao();
  if (preparo.recusa) return preparo.recusa;
  const { supabase } = preparo;

  const alunoId = texto(form.get("alunoId")).toLowerCase();
  const id = texto(form.get("id")).toLowerCase();
  if (!ehUuid(alunoId)) return { ok: false, mensagem: MSG.estudanteSumiu };
  if (id && !ehUuid(id)) return { ok: false, mensagem: MSG.adaptacaoSumiu };

  const { erros, valores } = validarCamposAdaptacao(
    lerCamposAdaptacao(form),
    hojeEmBrasilia(),
  );
  if (!valores) return { ok: false, mensagem: MSG.confira, erros };

  // O estudante existe? (e, na edição, a adaptação é mesmo dele?)
  const [aluno, existente] = await Promise.all([
    supabase.from("alunos").select("id").eq("id", alunoId).maybeSingle(),
    id
      ? supabase
          .from("adaptacoes")
          .select("disciplina_id")
          .eq("id", id)
          .eq("aluno_id", alunoId)
          .maybeSingle()
      : Promise.resolve({ data: null, error: null, status: 200 }),
  ]);
  if (aluno.error) return falhou("conferir o estudante da adaptação", aluno.error, aluno.status);
  if (!aluno.data) return { ok: false, mensagem: MSG.estudanteSumiu };
  if (existente.error) {
    return falhou("conferir a adaptação", existente.error, existente.status);
  }
  if (id && !existente.data) return { ok: false, mensagem: MSG.adaptacaoSumiu };

  if (valores.disciplinaId) {
    const d = await supabase
      .from("disciplinas")
      .select("id, ativo")
      .eq("id", valores.disciplinaId)
      .maybeSingle();
    if (d.error) return falhou("conferir a disciplina", d.error, d.status);
    const atual = existente.data?.disciplina_id ?? null;
    if (!d.data || (!d.data.ativo && d.data.id !== atual)) {
      return {
        ok: false,
        mensagem: MSG.confira,
        erros: { disciplinaId: "Escolha uma disciplina da lista." },
      };
    }
  }

  const colunas = {
    descricao: valores.descricao,
    data_aplicacao: diaParaGravar(valores.data),
    ano_letivo: valores.anoLetivo,
    trimestre: valores.trimestre,
    disciplina_id: valores.disciplinaId,
  };

  if (id) {
    const r = await supabase
      .from("adaptacoes")
      .update(colunas)
      .eq("id", id)
      .eq("aluno_id", alunoId)
      .select("id");
    if (r.error) return falhou("salvar a adaptação", r.error, r.status);
    if (!r.data?.length) return { ok: false, mensagem: MSG.adaptacaoSumiu };
  } else {
    const r = await supabase
      .from("adaptacoes")
      .insert({ ...colunas, aluno_id: alunoId })
      .select("id");
    if (r.error) return falhou("registrar a adaptação", r.error, r.status);
  }

  atualizarTelas();
  return {
    ok: true,
    mensagem: id ? "Adaptação salva." : "Adaptação registrada.",
    anoLetivo: valores.anoLetivo,
  };
}

export async function excluirAdaptacao(form: FormData): Promise<Resposta> {
  const preparo = await prepararGravacao();
  if (preparo.recusa) return preparo.recusa;
  const { supabase } = preparo;

  const alunoId = texto(form.get("alunoId")).toLowerCase();
  const id = texto(form.get("id")).toLowerCase();
  if (!ehUuid(alunoId) || !ehUuid(id)) return { ok: false, mensagem: MSG.adaptacaoSumiu };

  const r = await supabase
    .from("adaptacoes")
    .delete()
    .eq("id", id)
    .eq("aluno_id", alunoId)
    .select("id");
  if (r.error) return falhou("excluir a adaptação", r.error, r.status);
  if (!r.data?.length) return { ok: false, mensagem: MSG.adaptacaoSumiu };

  atualizarTelas();
  return { ok: true, mensagem: "Adaptação excluída." };
}
