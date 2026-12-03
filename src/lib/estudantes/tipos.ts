/**
 * Formato dos dados de estudantes que a interface usa.
 * Montado no servidor a partir das tabelas `alunos`, `anos_series`,
 * `aluno_deficiencias` e `deficiencias` (na tela: "necessidades").
 */

export type Etapa =
  | "educacao_infantil"
  | "fundamental_1"
  | "fundamental_2"
  | "ensino_medio";

export const ETAPAS: { valor: Etapa; rotulo: string }[] = [
  { valor: "educacao_infantil", rotulo: "Educação Infantil" },
  { valor: "fundamental_1", rotulo: "Fundamental I" },
  { valor: "fundamental_2", rotulo: "Fundamental II" },
  { valor: "ensino_medio", rotulo: "Ensino Médio" },
];

export type Necessidade = { id: string; nome: string };

/** Necessidade ligada a um estudante; `ativa = false` se foi desativada no catálogo. */
export type NecessidadeDoEstudante = Necessidade & { ativa: boolean };

export type AnoSerie = { id: string; nome: string; etapa: Etapa | null; ordem: number };

export type Estudante = {
  id: string;
  nome: string;
  /** Nome sem acentos e em minúsculas, para a busca. */
  nomeNormalizado: string;
  anoSerieId: string;
  anoSerie: string;
  etapa: Etapa | null;
  turma: string;
  anoLetivo: number;
  ativo: boolean;
  necessidades: NecessidadeDoEstudante[];
};

export type DadosLista = {
  /** Na ordem: ano/série (ordem pedagógica), turma, nome. */
  estudantes: Estudante[];
  /** Anos/séries que podem aparecer no filtro, na ordem pedagógica. */
  anosSeries: AnoSerie[];
  /** Só as necessidades ativas do catálogo, por nome. */
  necessidades: Necessidade[];
};

export function ehEtapa(valor: string): valor is Etapa {
  return ETAPAS.some((e) => e.valor === valor);
}

/** "3º Ano · Turma A" */
export function textoAnoTurma(e: Pick<Estudante, "anoSerie" | "turma">) {
  return `${e.anoSerie} · Turma ${e.turma}`;
}
