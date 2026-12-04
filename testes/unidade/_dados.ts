import type { DadosLista, Estudante } from "@/lib/estudantes/tipos";
import { FILTROS_PADRAO, type Filtros } from "@/lib/estudantes/filtros";

export const E1 = "10000000-0000-4000-a000-000000000001";
export const E2 = "10000000-0000-4000-a000-000000000002";
export const E3 = "10000000-0000-4000-a000-000000000003";
export const E4 = "10000000-0000-4000-a000-000000000004";
export const E5 = "10000000-0000-4000-a000-000000000005";
export const A1 = "20000000-0000-4000-a000-000000000001";
export const A2 = "20000000-0000-4000-a000-000000000002";
export const A3 = "20000000-0000-4000-a000-000000000003";
export const N1 = "30000000-0000-4000-a000-000000000001";
export const N2 = "30000000-0000-4000-a000-000000000002";
export const N9 = "30000000-0000-4000-a000-000000000009";
export const U1 = "40000000-0000-4000-a000-000000000001";
export const D1 = "50000000-0000-4000-a000-000000000001";
/** "Hoje" fixo usado nas validações de data. */
export const HOJE = "2026-03-10";

/** Filtros padrão com as mudanças pedidas. */
export const P = (mudancas: Partial<Filtros> = {}): Filtros => ({ ...FILTROS_PADRAO, ...mudancas });

const nA = { id: N1, nome: "Necessidade Fictícia A", ativa: true };
const nB = { id: N2, nome: "Necessidade Fictícia B", ativa: true };
const nDesativada = { id: N9, nome: "Necessidade Desativada Fictícia", ativa: false };

const estudantes: Estudante[] = [
  { id: E1, nome: "Alice Exemplo Fictícia", nomeNormalizado: "alice exemplo ficticia", anoSerieId: A1, anoSerie: "3º Ano", etapa: "fundamental_1", turma: "A", anoLetivo: 2026, ativo: true, necessidades: [nA] },
  { id: E2, nome: "Bento Teste Fictício", nomeNormalizado: "bento teste ficticio", anoSerieId: A1, anoSerie: "3º Ano", etapa: "fundamental_1", turma: "B", anoLetivo: 2026, ativo: true, necessidades: [nA, nB] },
  { id: E3, nome: "Cecília Amostra Fictícia", nomeNormalizado: "cecilia amostra ficticia", anoSerieId: A2, anoSerie: "6º Ano", etapa: "fundamental_2", turma: "A", anoLetivo: 2026, ativo: true, necessidades: [nB] },
  { id: E4, nome: "Érica Modelo Fictícia", nomeNormalizado: "erica modelo ficticia", anoSerieId: A2, anoSerie: "6º Ano", etapa: "fundamental_2", turma: "10", anoLetivo: 2026, ativo: false, necessidades: [] },
  { id: E5, nome: "Dante Ensaio Fictício", nomeNormalizado: "dante ensaio ficticio", anoSerieId: A3, anoSerie: "1ª Série", etapa: "ensino_medio", turma: "2", anoLetivo: 2026, ativo: true, necessidades: [nDesativada] },
];

export const DADOS: DadosLista = {
  estudantes,
  anosSeries: [
    { id: A1, nome: "3º Ano", etapa: "fundamental_1", ordem: 5 },
    { id: A2, nome: "6º Ano", etapa: "fundamental_2", ordem: 8 },
    { id: A3, nome: "1ª Série", etapa: "ensino_medio", ordem: 12 },
  ],
  necessidades: [
    { id: N1, nome: "Necessidade Fictícia A" },
    { id: N2, nome: "Necessidade Fictícia B" },
  ],
};

/** Só os ids, para comparar listas de estudantes. */
export const ids = (lista: { id: string }[]) => lista.map((e) => e.id);
