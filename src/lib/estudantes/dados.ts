import { cache } from "react";
import { obterAcesso } from "@/lib/acesso";
import { diaEmBrasilia, formatarData, hojeEmBrasilia } from "@/lib/datas";
import { TIPOS_ACEITOS } from "./avaliacoes";
import { registrarFalha } from "@/lib/supabase/erros";
import { criarClienteServidor } from "@/lib/supabase/servidor";
import { ehUuid, normalizar } from "./filtros";
import {
  ehEtapa,
  type AnoSerie,
  type DadosLista,
  type Estudante,
  type NecessidadeDoEstudante,
} from "./tipos";

/**
 * Leituras de estudantes, sempre no servidor e com o cliente da sessão de quem
 * entrou (o RLS do banco é quem protege). Antes de consultar, confere o acesso:
 * quem não está liberado não dispara consulta nenhuma.
 */

export type Resultado<T> =
  | { situacao: "ok"; dados: T }
  | { situacao: "sem-acesso" }
  | { situacao: "erro" };

const CAMPOS_ESTUDANTE = `
  id, nome_completo, turma, ano_letivo, ativo, ano_serie_id,
  anos_series ( nome, etapa ),
  aluno_deficiencias ( deficiencias ( id, nome, ativo ) )
` as const;

const comparar = (a: string, b: string) =>
  a.localeCompare(b, "pt-BR", { numeric: true, sensitivity: "base" });

type LinhaEstudante = {
  id: string;
  nome_completo: string;
  turma: string;
  ano_letivo: number;
  ativo: boolean;
  ano_serie_id: string;
  anos_series: { nome: string; etapa: string } | null;
  aluno_deficiencias: {
    deficiencias: { id: string; nome: string; ativo: boolean } | null;
  }[];
};

function paraEstudante(linha: LinhaEstudante): Estudante {
  const necessidades: NecessidadeDoEstudante[] = linha.aluno_deficiencias
    .map((v) => v.deficiencias)
    .filter((d) => d !== null)
    .map((d) => ({ id: d.id, nome: d.nome, ativa: d.ativo }))
    .sort((a, b) => comparar(a.nome, b.nome));
  const etapa = linha.anos_series?.etapa ?? "";

  return {
    id: linha.id,
    nome: linha.nome_completo,
    nomeNormalizado: normalizar(linha.nome_completo),
    anoSerieId: linha.ano_serie_id,
    anoSerie: linha.anos_series?.nome ?? "Ano/série não informado",
    etapa: ehEtapa(etapa) ? etapa : null,
    turma: linha.turma,
    anoLetivo: linha.ano_letivo,
    ativo: linha.ativo,
    necessidades,
  };
}

/** Lista inteira (até ~500 estudantes, sem paginação) + catálogos dos filtros. */
export const carregarListaDeEstudantes = cache(
  async (): Promise<Resultado<DadosLista>> => {
    const acesso = await obterAcesso();
    if (!acesso.autorizado) return { situacao: "sem-acesso" };

    const supabase = await criarClienteServidor();
    const [alunos, anos, necessidades] = await Promise.all([
      supabase.from("alunos").select(CAMPOS_ESTUDANTE),
      supabase
        .from("anos_series")
        .select("id, nome, etapa, ordem, ativo")
        .order("ordem"),
      supabase
        .from("deficiencias")
        .select("id, nome")
        .eq("ativo", true)
        .order("nome"),
    ]);

    const falha = alunos.error ?? anos.error ?? necessidades.error;
    if (falha) {
      const status = alunos.error ? alunos.status : anos.error ? anos.status : necessidades.status;
      registrarFalha("carregar a lista de estudantes", falha, status);
      return { situacao: "erro" };
    }

    const listaAnos = anos.data ?? [];
    const listaNecessidades = necessidades.data ?? [];

    // Ordem: ano/série (ordem pedagógica), turma, nome.
    const ordemDoAno = new Map(listaAnos.map((a) => [a.id, a.ordem]));
    const posicao = (e: Estudante) =>
      ordemDoAno.get(e.anoSerieId) ?? Number.MAX_SAFE_INTEGER;
    const estudantes = ((alunos.data ?? []) as LinhaEstudante[])
      .map(paraEstudante)
      .sort(
        (a, b) =>
          posicao(a) - posicao(b) ||
          comparar(a.anoSerie, b.anoSerie) ||
          comparar(a.turma, b.turma) ||
          comparar(a.nome, b.nome),
      );

    // No filtro: anos/séries ativos e também os inativos que ainda têm estudante.
    const anosEmUso = new Set(estudantes.map((e) => e.anoSerieId));
    const anosSeries: AnoSerie[] = listaAnos
      .filter((a) => a.ativo || anosEmUso.has(a.id))
      .map((a) => ({
        id: a.id,
        nome: a.nome,
        etapa: ehEtapa(a.etapa) ? a.etapa : null,
        ordem: a.ordem,
      }));

    return {
      situacao: "ok",
      dados: {
        estudantes,
        anosSeries,
        necessidades: [...listaNecessidades].sort((a, b) => comparar(a.nome, b.nome)),
      },
    };
  },
);

export type Ficha = {
  estudante: Estudante;
  observacoes: string | null;
  /** Quantas avaliações enviadas (a janela de exclusão diz quantas serão apagadas). */
  numeroAvaliacoes: number;
};

/** Um estudante pela id. `null` quando não existe (ou a id nem é um UUID). */
export const carregarFicha = cache(
  async (id: string): Promise<Resultado<Ficha | null>> => {
    const acesso = await obterAcesso();
    if (!acesso.autorizado) return { situacao: "sem-acesso" };

    // Id que não é UUID: nem consulta o banco (evita erro de conversão no servidor).
    if (!ehUuid(id)) return { situacao: "ok", dados: null };

    const supabase = await criarClienteServidor();
    const [aluno, avaliacoes] = await Promise.all([
      supabase
        .from("alunos")
        .select(`${CAMPOS_ESTUDANTE}, observacoes`)
        .eq("id", id)
        .maybeSingle(),
      supabase
        .from("avaliacoes")
        .select("id", { count: "exact", head: true })
        .eq("aluno_id", id),
    ]);

    const falha = aluno.error ?? avaliacoes.error;
    if (falha) {
      registrarFalha(
        "carregar a ficha do estudante",
        falha,
        aluno.error ? aluno.status : avaliacoes.status,
      );
      return { situacao: "erro" };
    }
    if (!aluno.data) return { situacao: "ok", dados: null };

    const linha = aluno.data as LinhaEstudante & { observacoes: string | null };
    return {
      situacao: "ok",
      dados: {
        estudante: paraEstudante(linha),
        observacoes: linha.observacoes,
        numeroAvaliacoes: avaliacoes.count ?? 0,
      },
    };
  },
);

export type OpcaoAnoSerie = AnoSerie & { ativo: boolean };

export type OpcoesCadastro = {
  /** Todos os anos/séries, na ordem pedagógica (o formulário escolhe quais mostrar). */
  anosSeries: OpcaoAnoSerie[];
  /** Todas as necessidades do catálogo, por nome (`ativa` diz se está ativa). */
  necessidades: NecessidadeDoEstudante[];
  /** Turmas que já existem entre os estudantes (sugestões). */
  turmas: string[];
};

/** Catálogos do formulário do estudante. */
export const carregarOpcoesCadastro = cache(
  async (): Promise<Resultado<OpcoesCadastro>> => {
    const acesso = await obterAcesso();
    if (!acesso.autorizado) return { situacao: "sem-acesso" };

    const supabase = await criarClienteServidor();
    const [anos, necessidades, turmas] = await Promise.all([
      supabase.from("anos_series").select("id, nome, etapa, ordem, ativo").order("ordem"),
      supabase.from("deficiencias").select("id, nome, ativo").order("nome"),
      supabase.from("alunos").select("turma"),
    ]);

    const falha = anos.error ?? necessidades.error ?? turmas.error;
    if (falha) {
      const status = anos.error
        ? anos.status
        : necessidades.error
          ? necessidades.status
          : turmas.status;
      registrarFalha("carregar as opções do cadastro", falha, status);
      return { situacao: "erro" };
    }

    return {
      situacao: "ok",
      dados: {
        anosSeries: (anos.data ?? []).map((a) => ({
          id: a.id,
          nome: a.nome,
          etapa: ehEtapa(a.etapa) ? a.etapa : null,
          ordem: a.ordem,
          ativo: a.ativo,
        })),
        necessidades: (necessidades.data ?? [])
          .map((n) => ({ id: n.id, nome: n.nome, ativa: n.ativo }))
          .sort((a, b) => comparar(a.nome, b.nome)),
        turmas: [...new Set((turmas.data ?? []).map((t) => t.turma))].sort(comparar),
      },
    };
  },
);

export type Adaptacao = {
  id: string;
  descricao: string;
  /** "AAAA-MM-DD" em Brasília (para o formulário). */
  dia: string;
  /** "dd/mm/aaaa" em Brasília (para mostrar). */
  diaTexto: string;
  anoLetivo: number;
  trimestre: number | null;
  disciplinaId: string | null;
  disciplina: string | null;
};

export type Disciplina = { id: string; nome: string; ativa: boolean };

export type DadosAdaptacoes = {
  adaptacoes: Adaptacao[];
  disciplinas: Disciplina[];
  /** "AAAA-MM-DD" de hoje em Brasília (padrão da data e limite de data futura). */
  hoje: string;
};

/** Adaptações de um estudante (da mais recente para a mais antiga) + disciplinas. */
export const carregarAdaptacoes = cache(
  async (alunoId: string): Promise<Resultado<DadosAdaptacoes>> => {
    const acesso = await obterAcesso();
    if (!acesso.autorizado) return { situacao: "sem-acesso" };
    if (!ehUuid(alunoId)) return { situacao: "erro" };

    const supabase = await criarClienteServidor();
    const [adaptacoes, disciplinas] = await Promise.all([
      supabase
        .from("adaptacoes")
        .select("id, descricao, data_aplicacao, ano_letivo, trimestre, disciplina_id")
        .eq("aluno_id", alunoId)
        .order("data_aplicacao", { ascending: false })
        .order("criado_em", { ascending: false }),
      supabase.from("disciplinas").select("id, nome, ativo, ordem").order("ordem").order("nome"),
    ]);

    const falha = adaptacoes.error ?? disciplinas.error;
    if (falha) {
      registrarFalha(
        "carregar as adaptações",
        falha,
        adaptacoes.error ? adaptacoes.status : disciplinas.status,
      );
      return { situacao: "erro" };
    }

    const nomes = new Map((disciplinas.data ?? []).map((d) => [d.id, d.nome]));
    return {
      situacao: "ok",
      dados: {
        adaptacoes: (adaptacoes.data ?? []).map((a) => ({
          id: a.id,
          descricao: a.descricao,
          dia: diaEmBrasilia(a.data_aplicacao),
          diaTexto: formatarData(a.data_aplicacao),
          anoLetivo: a.ano_letivo,
          trimestre: a.trimestre,
          disciplinaId: a.disciplina_id,
          disciplina: a.disciplina_id ? (nomes.get(a.disciplina_id) ?? null) : null,
        })),
        disciplinas: (disciplinas.data ?? []).map((d) => ({
          id: d.id,
          nome: d.nome,
          ativa: d.ativo,
        })),
        hoje: hojeEmBrasilia(),
      },
    };
  },
);

export type Avaliacao = {
  id: string;
  titulo: string;
  descricao: string | null;
  disciplinaId: string;
  /** Nome da disciplina, com "(desativada)" quando ela saiu do catálogo. */
  disciplina: string;
  anoLetivo: number;
  trimestre: number;
  /** "AAAA-MM-DD" em Brasília (para o formulário). */
  dia: string;
  /** "dd/mm/aaaa" em Brasília (para mostrar). */
  diaTexto: string;
  /** "PDF" ou "Imagem". */
  tipo: string;
  tamanhoBytes: number | null;
};

export type DadosAvaliacoes = {
  avaliacoes: Avaliacao[];
  disciplinas: Disciplina[];
  hoje: string;
};

/**
 * Avaliações de um estudante: ano letivo, trimestre e data, da mais recente para a
 * mais antiga. O caminho do arquivo NÃO vai para o navegador: "Abrir" pede ao
 * servidor uma URL assinada só no clique.
 */
export const carregarAvaliacoes = cache(
  async (alunoId: string): Promise<Resultado<DadosAvaliacoes>> => {
    const acesso = await obterAcesso();
    if (!acesso.autorizado) return { situacao: "sem-acesso" };
    if (!ehUuid(alunoId)) return { situacao: "erro" };

    const supabase = await criarClienteServidor();
    const [avaliacoes, disciplinas] = await Promise.all([
      supabase
        .from("avaliacoes")
        .select("id, titulo, descricao, disciplina_id, ano_letivo, trimestre, aplicada_em, tipo_mime, tamanho_bytes")
        .eq("aluno_id", alunoId)
        .order("ano_letivo", { ascending: false })
        .order("trimestre", { ascending: false })
        .order("aplicada_em", { ascending: false })
        .order("criado_em", { ascending: false }),
      supabase.from("disciplinas").select("id, nome, ativo, ordem").order("ordem").order("nome"),
    ]);

    const falha = avaliacoes.error ?? disciplinas.error;
    if (falha) {
      registrarFalha(
        "carregar as avaliações",
        falha,
        avaliacoes.error ? avaliacoes.status : disciplinas.status,
      );
      return { situacao: "erro" };
    }

    const catalogo = new Map((disciplinas.data ?? []).map((d) => [d.id, d]));
    return {
      situacao: "ok",
      dados: {
        avaliacoes: (avaliacoes.data ?? []).map((a) => {
          const d = catalogo.get(a.disciplina_id);
          return {
            id: a.id,
            titulo: a.titulo,
            descricao: a.descricao,
            disciplinaId: a.disciplina_id,
            disciplina: d ? (d.ativo ? d.nome : `${d.nome} (desativada)`) : "Disciplina não encontrada",
            anoLetivo: a.ano_letivo,
            trimestre: a.trimestre,
            dia: diaEmBrasilia(a.aplicada_em),
            diaTexto: formatarData(a.aplicada_em),
            tipo: TIPOS_ACEITOS[a.tipo_mime]?.palavra ?? "Arquivo",
            tamanhoBytes: a.tamanho_bytes,
          };
        }),
        disciplinas: (disciplinas.data ?? []).map((d) => ({
          id: d.id,
          nome: d.nome,
          ativa: d.ativo,
        })),
        hoje: hojeEmBrasilia(),
      },
    };
  },
);
