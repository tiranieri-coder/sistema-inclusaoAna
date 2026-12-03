import { cache } from "react";
import { obterAcesso } from "@/lib/acesso";
import { registrarFalha } from "@/lib/supabase/erros";
import { criarClienteServidor } from "@/lib/supabase/servidor";
import { ehUuid, normalizar } from "./filtros";
import {
  ehEtapa,
  type AnoSerie,
  type DadosLista,
  type Estudante,
  type Necessidade,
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
  aluno_deficiencias ( deficiencias ( id, nome ) )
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
  aluno_deficiencias: { deficiencias: { id: string; nome: string } | null }[];
};

function paraEstudante(linha: LinhaEstudante): Estudante {
  const necessidades: Necessidade[] = linha.aluno_deficiencias
    .map((v) => v.deficiencias)
    .filter((d): d is Necessidade => d !== null)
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

/** Um estudante pela id. `null` quando não existe (ou a id nem é um UUID). */
export const carregarEstudante = cache(
  async (id: string): Promise<Resultado<Estudante | null>> => {
    const acesso = await obterAcesso();
    if (!acesso.autorizado) return { situacao: "sem-acesso" };

    // Id que não é UUID: nem consulta o banco (evita erro de conversão no servidor).
    if (!ehUuid(id)) return { situacao: "ok", dados: null };

    const supabase = await criarClienteServidor();
    const { data, error, status } = await supabase
      .from("alunos")
      .select(CAMPOS_ESTUDANTE)
      .eq("id", id)
      .maybeSingle();

    if (error) {
      registrarFalha("carregar a ficha do estudante", error, status);
      return { situacao: "erro" };
    }
    if (!data) return { situacao: "ok", dados: null };

    return { situacao: "ok", dados: paraEstudante(data as LinhaEstudante) };
  },
);
