/**
 * Busca e filtros da lista de estudantes. Código puro (sem servidor nem navegador),
 * usado pela lista e pela ficha (para o link "Voltar para a lista").
 *
 * Os filtros ficam na URL:
 *   busca, etapa, ano (id do ano/série), turma, necessidade (id), situacao.
 * Valor inválido é ignorado em silêncio.
 */
import type { DadosLista, Estudante } from "./tipos";
import { ETAPAS, type Etapa } from "./tipos";

export type Situacao = "ativos" | "arquivados" | "todos";

export const SITUACOES: { valor: Situacao; rotulo: string }[] = [
  { valor: "ativos", rotulo: "Ativos" },
  { valor: "arquivados", rotulo: "Arquivados" },
  { valor: "todos", rotulo: "Todos" },
];

export type Filtros = {
  busca: string;
  etapa: Etapa | "";
  ano: string;
  turma: string;
  necessidade: string;
  situacao: Situacao;
};

export const FILTROS_PADRAO: Filtros = {
  busca: "",
  etapa: "",
  ano: "",
  turma: "",
  necessidade: "",
  situacao: "ativos",
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const LIMITE_BUSCA = 100;
const LIMITE_TURMA = 60;

export function ehUuid(valor: string): boolean {
  return UUID.test(valor);
}

type ParametrosUrl =
  | URLSearchParams
  | Record<string, string | string[] | undefined>;

function ler(params: ParametrosUrl, chave: string): string {
  const valor =
    params instanceof URLSearchParams ? params.get(chave) : params[chave];
  const texto = Array.isArray(valor) ? valor[0] : valor;
  return typeof texto === "string" ? texto : "";
}

/**
 * Lê os filtros da URL conferindo só o formato de cada valor.
 * A conferência com os dados (o ano existe? a turma existe?) é feita por `ajustarFiltros`.
 */
export function lerFiltros(params: ParametrosUrl): Filtros {
  const busca = ler(params, "busca").slice(0, LIMITE_BUSCA);
  const etapa = ler(params, "etapa");
  const ano = ler(params, "ano");
  const turma = ler(params, "turma").trim();
  const necessidade = ler(params, "necessidade");
  const situacao = ler(params, "situacao");

  return {
    busca,
    etapa: ETAPAS.some((e) => e.valor === etapa) ? (etapa as Etapa) : "",
    ano: ehUuid(ano) ? ano.toLowerCase() : "",
    turma: turma.length <= LIMITE_TURMA ? turma : "",
    necessidade: ehUuid(necessidade) ? necessidade.toLowerCase() : "",
    situacao: SITUACOES.some((s) => s.valor === situacao)
      ? (situacao as Situacao)
      : "ativos",
  };
}

/** Monta a parte "?..." da URL só com o que foge do padrão (sem o "?"). */
export function montarQuery(filtros: Filtros): string {
  const params = new URLSearchParams();
  const busca = filtros.busca.trim();
  if (busca) params.set("busca", busca);
  if (filtros.etapa) params.set("etapa", filtros.etapa);
  if (filtros.ano) params.set("ano", filtros.ano);
  if (filtros.turma) params.set("turma", filtros.turma);
  if (filtros.necessidade) params.set("necessidade", filtros.necessidade);
  if (filtros.situacao !== "ativos") params.set("situacao", filtros.situacao);
  return params.toString();
}

/** Endereço da lista com os mesmos filtros (para "Voltar para a lista"). */
export function enderecoDaLista(filtros: Filtros): string {
  const query = montarQuery(filtros);
  return query ? `/estudantes?${query}` : "/estudantes";
}

/** Há busca ou algum filtro diferente do padrão? ("Ativos" é o padrão, não conta.) */
export function temFiltro(filtros: Filtros): boolean {
  return montarQuery(filtros) !== "";
}

/** Minúsculas, sem acentos e com espaços simples: "  Érica " vira "erica". */
export function normalizar(texto: string): string {
  return texto
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLocaleLowerCase("pt-BR")
    .replace(/\s+/g, " ")
    .trim();
}

function passaSituacao(e: Estudante, situacao: Situacao) {
  if (situacao === "ativos") return e.ativo;
  if (situacao === "arquivados") return !e.ativo;
  return true;
}

/** Estudantes da situação escolhida: é sobre eles que o total do contador é contado. */
export function estudantesDaSituacao(dados: DadosLista, situacao: Situacao) {
  return dados.estudantes.filter((e) => passaSituacao(e, situacao));
}

/** Anos/séries que aparecem no filtro (só os da etapa escolhida, quando houver). */
export function opcoesDeAno(dados: DadosLista, etapa: Etapa | "") {
  return dados.anosSeries.filter((a) => !etapa || a.etapa === etapa);
}

/**
 * Turmas que existem entre os estudantes da situação, etapa e ano/série escolhidos.
 * (A busca por nome e a necessidade não mudam a lista de turmas.)
 */
export function opcoesDeTurma(dados: DadosLista, filtros: Filtros): string[] {
  const turmas = new Set<string>();
  for (const e of dados.estudantes) {
    if (!passaSituacao(e, filtros.situacao)) continue;
    if (filtros.etapa && e.etapa !== filtros.etapa) continue;
    if (filtros.ano && e.anoSerieId !== filtros.ano) continue;
    turmas.add(e.turma);
  }
  return [...turmas].sort((a, b) =>
    a.localeCompare(b, "pt-BR", { numeric: true, sensitivity: "base" }),
  );
}

/**
 * Tira o que não combina com os dados: ano/série inexistente ou de outra etapa,
 * turma que não existe entre os estudantes, necessidade fora do catálogo ativo.
 */
export function ajustarFiltros(filtros: Filtros, dados: DadosLista): Filtros {
  const ajustado = { ...filtros };
  if (!opcoesDeAno(dados, ajustado.etapa).some((a) => a.id === ajustado.ano)) {
    ajustado.ano = "";
  }
  if (!dados.necessidades.some((n) => n.id === ajustado.necessidade)) {
    ajustado.necessidade = "";
  }
  if (ajustado.turma && !opcoesDeTurma(dados, ajustado).includes(ajustado.turma)) {
    ajustado.turma = "";
  }
  return ajustado;
}

/** Aplica busca e filtros. A lista já vem na ordem certa do servidor. */
export function filtrarEstudantes(dados: DadosLista, filtros: Filtros): Estudante[] {
  const busca = normalizar(filtros.busca);
  return dados.estudantes.filter(
    (e) =>
      passaSituacao(e, filtros.situacao) &&
      (!filtros.etapa || e.etapa === filtros.etapa) &&
      (!filtros.ano || e.anoSerieId === filtros.ano) &&
      (!filtros.turma || e.turma === filtros.turma) &&
      (!filtros.necessidade ||
        e.necessidades.some((n) => n.id === filtros.necessidade)) &&
      (!busca || e.nomeNormalizado.includes(busca)),
  );
}

/**
 * Há busca ou filtro que reduz a lista dentro da situação escolhida?
 * (A situação muda o total, então não conta aqui: "Arquivados" sozinho é "1 estudante".)
 */
export function temFiltroNoContador(filtros: Filtros): boolean {
  return temFiltro({ ...filtros, situacao: "ativos" });
}

/** "7 estudantes", "1 estudante", "3 de 7 estudantes", "1 de 1 estudante". */
export function textoContador(encontrados: number, total: number, filtrado: boolean) {
  const palavra = total === 1 ? "estudante" : "estudantes";
  return filtrado ? `${encontrados} de ${total} ${palavra}` : `${total} ${palavra}`;
}
