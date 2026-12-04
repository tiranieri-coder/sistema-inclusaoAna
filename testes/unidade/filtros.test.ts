import { describe, expect, it } from "vitest";
import {
  ajustarFiltros,
  ehUuid,
  enderecoDaLista,
  estudantesDaSituacao,
  filtrarEstudantes,
  lerFiltros,
  montarQuery,
  normalizar,
  opcoesDeAno,
  opcoesDeTurma,
  temFiltro,
  temFiltroNoContador,
  textoContador,
  type Filtros,
} from "@/lib/estudantes/filtros";
import { A1, A2, A3, DADOS, E1, E2, E3, E4, E5, N1, N2, N9, P, ids } from "./_dados";

describe("ehUuid", () => {
  it("U-01 aceita um uuid", () => {
    expect(ehUuid(E1)).toBe(true);
  });
  it("U-02 aceita uuid em maiúsculas", () => {
    expect(ehUuid(E1.toUpperCase())).toBe(true);
  });
  it("U-03 recusa texto vazio", () => {
    expect(ehUuid("")).toBe(false);
  });
  it("U-04 recusa uuid curto", () => {
    expect(ehUuid(E1.slice(0, 35))).toBe(false);
  });
  it("U-05 recusa caractere fora de hexadecimal", () => {
    expect(ehUuid(E1.slice(0, 35) + "g")).toBe(false);
  });
  it("U-06 recusa espaço antes", () => {
    expect(ehUuid(" " + E1)).toBe(false);
  });
});

describe("lerFiltros", () => {
  it("L-01 sem nada devolve o padrão", () => {
    expect(lerFiltros({})).toEqual(P());
  });
  it("L-02 lê todos os campos de um URLSearchParams", () => {
    const entrada = new URLSearchParams(
      `busca=ana&etapa=fundamental_1&ano=${A1.toUpperCase()}&turma=%20A%20&necessidade=${N1}&situacao=todos`,
    );
    expect(lerFiltros(entrada)).toEqual({
      busca: "ana",
      etapa: "fundamental_1",
      ano: A1,
      turma: "A",
      necessidade: N1,
      situacao: "todos",
    });
  });
  it("L-03 valores inválidos voltam ao padrão", () => {
    expect(lerFiltros({ etapa: "x", ano: "123", necessidade: "abc", situacao: "apagados" })).toEqual(P());
  });
  it("L-04 turma com 61 caracteres é descartada", () => {
    expect(lerFiltros({ turma: "T".repeat(61) })).toEqual(P());
  });
  it("L-05 turma com 60 caracteres é aceita", () => {
    expect(lerFiltros({ turma: "T".repeat(60) })).toEqual(P({ turma: "T".repeat(60) }));
  });
  it("L-06 busca é cortada em 100 caracteres", () => {
    expect(lerFiltros({ busca: "b".repeat(150) })).toEqual(P({ busca: "b".repeat(100) }));
  });
  it("L-07 busca em lista usa o primeiro valor", () => {
    expect(lerFiltros({ busca: ["a", "b"] })).toEqual(P({ busca: "a" }));
  });
  it("L-08 busca mantém os espaços", () => {
    expect(lerFiltros({ busca: "  ana  " })).toEqual(P({ busca: "  ana  " }));
  });
  it("L-09 busca indefinida e situação arquivados", () => {
    expect(lerFiltros({ busca: undefined, situacao: "arquivados" })).toEqual(P({ situacao: "arquivados" }));
  });
});

const TUDO: Filtros = {
  busca: "ana maria",
  etapa: "fundamental_1",
  ano: A1,
  turma: "A",
  necessidade: N1,
  situacao: "arquivados",
};

describe("montarQuery, enderecoDaLista, temFiltro, temFiltroNoContador", () => {
  it("M-01 filtros padrão geram texto vazio", () => {
    expect(montarQuery(P())).toBe("");
  });
  it("M-02 busca é aparada", () => {
    expect(montarQuery(P({ busca: "  ana  " }))).toBe("busca=ana");
  });
  it("M-03 situação todos entra na query", () => {
    expect(montarQuery(P({ situacao: "todos" }))).toBe("situacao=todos");
  });
  it("M-04 todos os filtros na ordem esperada", () => {
    expect(montarQuery(TUDO)).toBe(
      `busca=ana+maria&etapa=fundamental_1&ano=${A1}&turma=A&necessidade=${N1}&situacao=arquivados`,
    );
  });
  it("M-05 busca só com espaços gera texto vazio", () => {
    expect(montarQuery(P({ busca: "   " }))).toBe("");
  });
  it("M-06 ida e volta com lerFiltros", () => {
    expect(lerFiltros(new URLSearchParams(montarQuery(TUDO)))).toEqual(TUDO);
  });
  it("M-07 endereço sem filtros", () => {
    expect(enderecoDaLista(P())).toBe("/estudantes");
  });
  it("M-08 endereço com situação todos", () => {
    expect(enderecoDaLista(P({ situacao: "todos" }))).toBe("/estudantes?situacao=todos");
  });
  it("M-09 temFiltro com padrão é falso", () => {
    expect(temFiltro(P())).toBe(false);
  });
  it("M-10 temFiltro com busca só de espaços é falso", () => {
    expect(temFiltro(P({ busca: "   " }))).toBe(false);
  });
  it("M-11 temFiltro com situação arquivados é verdadeiro", () => {
    expect(temFiltro(P({ situacao: "arquivados" }))).toBe(true);
  });
  it("M-12 temFiltroNoContador ignora a situação", () => {
    expect(temFiltroNoContador(P({ situacao: "arquivados" }))).toBe(false);
  });
  it("M-13 temFiltroNoContador conta a turma", () => {
    expect(temFiltroNoContador(P({ situacao: "arquivados", turma: "A" }))).toBe(true);
  });
});

describe("normalizar", () => {
  it("N-01 tira acento e espaços das pontas", () => {
    expect(normalizar("  Érica  ")).toBe("erica");
  });
  it("N-02 minúsculas e espaços repetidos", () => {
    expect(normalizar("JOÃO   da  Silva")).toBe("joao da silva");
  });
  it("N-03 tira o cedilha e o til", () => {
    expect(normalizar("Ação")).toBe("acao");
  });
  it("N-04 texto vazio continua vazio", () => {
    expect(normalizar("")).toBe("");
  });
});

describe("textoContador", () => {
  it("N-05 sete estudantes sem filtro", () => {
    expect(textoContador(7, 7, false)).toBe("7 estudantes");
  });
  it("N-06 um estudante no singular", () => {
    expect(textoContador(1, 1, false)).toBe("1 estudante");
  });
  it("N-07 três de sete com filtro", () => {
    expect(textoContador(3, 7, true)).toBe("3 de 7 estudantes");
  });
  it("N-08 um de um com filtro", () => {
    expect(textoContador(1, 1, true)).toBe("1 de 1 estudante");
  });
  it("N-09 zero estudantes", () => {
    expect(textoContador(0, 0, false)).toBe("0 estudantes");
  });
  it("N-10 zero de sete com filtro", () => {
    expect(textoContador(0, 7, true)).toBe("0 de 7 estudantes");
  });
});

describe("estudantesDaSituacao, opcoesDeAno, opcoesDeTurma", () => {
  it("S-01 ativos", () => {
    expect(ids(estudantesDaSituacao(DADOS, "ativos"))).toEqual([E1, E2, E3, E5]);
  });
  it("S-02 arquivados", () => {
    expect(ids(estudantesDaSituacao(DADOS, "arquivados"))).toEqual([E4]);
  });
  it("S-03 todos", () => {
    expect(ids(estudantesDaSituacao(DADOS, "todos"))).toEqual([E1, E2, E3, E4, E5]);
  });
  it("S-04 anos de qualquer etapa", () => {
    expect(ids(opcoesDeAno(DADOS, ""))).toEqual([A1, A2, A3]);
  });
  it("S-05 anos do fundamental 2", () => {
    expect(ids(opcoesDeAno(DADOS, "fundamental_2"))).toEqual([A2]);
  });
  it("S-06 anos da educação infantil (nenhum)", () => {
    expect(ids(opcoesDeAno(DADOS, "educacao_infantil"))).toEqual([]);
  });
  it("S-07 turmas dos ativos", () => {
    expect(opcoesDeTurma(DADOS, P())).toEqual(["2", "A", "B"]);
  });
  it("S-08 turmas de todos", () => {
    expect(opcoesDeTurma(DADOS, P({ situacao: "todos" }))).toEqual(["2", "10", "A", "B"]);
  });
  it("S-09 turmas de todos no fundamental 2", () => {
    expect(opcoesDeTurma(DADOS, P({ situacao: "todos", etapa: "fundamental_2" }))).toEqual(["10", "A"]);
  });
  it("S-10 turmas do 3º Ano", () => {
    expect(opcoesDeTurma(DADOS, P({ ano: A1 }))).toEqual(["A", "B"]);
  });
});

describe("ajustarFiltros", () => {
  it("AJ-01 ano de outra etapa é descartado", () => {
    expect(ajustarFiltros(P({ etapa: "fundamental_1", ano: A2 }), DADOS)).toEqual(P({ etapa: "fundamental_1" }));
  });
  it("AJ-02 ano que não existe é descartado", () => {
    expect(ajustarFiltros(P({ ano: "20000000-0000-4000-a000-000000000099" }), DADOS)).toEqual(P());
  });
  it("AJ-03 necessidade que não está na lista é descartada", () => {
    expect(ajustarFiltros(P({ necessidade: N9 }), DADOS)).toEqual(P());
  });
  it("AJ-04 turma que não existe entre os ativos é descartada", () => {
    expect(ajustarFiltros(P({ turma: "10" }), DADOS)).toEqual(P());
  });
  it("AJ-05 turma existente em todos é mantida", () => {
    expect(ajustarFiltros(P({ situacao: "todos", turma: "10" }), DADOS)).toEqual(
      P({ situacao: "todos", turma: "10" }),
    );
  });
  it("AJ-06 filtros coerentes ficam como estão", () => {
    const entrada: Filtros = {
      busca: "ali",
      etapa: "fundamental_1",
      ano: A1,
      turma: "A",
      necessidade: N1,
      situacao: "ativos",
    };
    expect(ajustarFiltros(entrada, DADOS)).toEqual({
      busca: "ali",
      etapa: "fundamental_1",
      ano: A1,
      turma: "A",
      necessidade: N1,
      situacao: "ativos",
    });
  });
  it("AJ-07 descarta só o ano e mantém a turma", () => {
    expect(ajustarFiltros(P({ etapa: "fundamental_1", ano: A2, turma: "B" }), DADOS)).toEqual(
      P({ etapa: "fundamental_1", turma: "B" }),
    );
  });
  it("AJ-08 não altera o objeto recebido", () => {
    const entrada = P({ turma: "10" });
    ajustarFiltros(entrada, DADOS);
    expect(entrada).toEqual(P({ turma: "10" }));
  });
});

describe("filtrarEstudantes", () => {
  it("F-01 padrão mostra os ativos", () => {
    expect(ids(filtrarEstudantes(DADOS, P()))).toEqual([E1, E2, E3, E5]);
  });
  it("F-02 busca sem acento e em maiúsculas", () => {
    expect(ids(filtrarEstudantes(DADOS, P({ busca: "ÉRICA", situacao: "todos" })))).toEqual([E4]);
  });
  it("F-03 busca por parte do nome", () => {
    expect(ids(filtrarEstudantes(DADOS, P({ busca: "ficti", situacao: "todos" })))).toEqual([E1, E2, E3, E4, E5]);
  });
  it("F-04 por etapa", () => {
    expect(ids(filtrarEstudantes(DADOS, P({ etapa: "fundamental_1" })))).toEqual([E1, E2]);
  });
  it("F-05 por ano/série", () => {
    expect(ids(filtrarEstudantes(DADOS, P({ ano: A2, situacao: "todos" })))).toEqual([E3, E4]);
  });
  it("F-06 por turma", () => {
    expect(ids(filtrarEstudantes(DADOS, P({ turma: "A" })))).toEqual([E1, E3]);
  });
  it("F-07 por necessidade", () => {
    expect(ids(filtrarEstudantes(DADOS, P({ necessidade: N2 })))).toEqual([E2, E3]);
  });
  it("F-08 necessidade e turma juntas", () => {
    expect(ids(filtrarEstudantes(DADOS, P({ necessidade: N1, turma: "B" })))).toEqual([E2]);
  });
  it("F-09 busca sem resultado", () => {
    expect(ids(filtrarEstudantes(DADOS, P({ busca: "zzz" })))).toEqual([]);
  });
  it("F-10 só arquivados", () => {
    expect(ids(filtrarEstudantes(DADOS, P({ situacao: "arquivados" })))).toEqual([E4]);
  });
  it("F-11 busca com espaços repetidos", () => {
    expect(ids(filtrarEstudantes(DADOS, P({ busca: "  alice   exemplo " })))).toEqual([E1]);
  });
  it("F-12 necessidade desativada ainda filtra", () => {
    expect(ids(filtrarEstudantes(DADOS, P({ necessidade: N9 })))).toEqual([E5]);
  });
});
