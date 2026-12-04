import { describe, expect, it } from "vitest";
import {
  lerAnoLetivo,
  lerCamposEstudante,
  paraColunas,
  validarCamposEstudante,
} from "@/lib/estudantes/cadastro";
import { A1, N1, N2 } from "./_dados";

describe("lerAnoLetivo", () => {
  it.each([
    ["C-01", "2026", 2026],
    ["C-02", " 2026 ", 2026],
    ["C-03", "2000", 2000],
    ["C-04", "2100", 2100],
    ["C-05", "1999", null],
    ["C-06", "2101", null],
    ["C-07", "26", null],
    ["C-08", "20260", null],
    ["C-09", "2026.0", null],
    ["C-10", "abcd", null],
    ["C-11", "", null],
  ])("%s lerAnoLetivo(%j) é %s", (_caso, entrada, esperado) => {
    expect(lerAnoLetivo(entrada)).toBe(esperado);
  });
});

describe("validarCamposEstudante", () => {
  const BASE = { nome: "Alice Exemplo Fictícia", anoSerieId: A1, turma: "A", anoLetivo: "2026", necessidades: [] as string[], observacoes: "" };

  it("C-20 aparas, maiúsculas e duplicados", () => {
    const r = validarCamposEstudante({
      nome: "  Alice Exemplo Fictícia  ",
      anoSerieId: A1.toUpperCase(),
      turma: " A ",
      anoLetivo: "2026",
      necessidades: [N1, N1.toUpperCase(), N2],
      observacoes: "   ",
    });
    expect(r.erros).toEqual({});
    expect(r.valores).toEqual({
      nome: "Alice Exemplo Fictícia",
      anoSerieId: A1,
      turma: "A",
      anoLetivo: 2026,
      necessidades: [N1, N2],
      observacoes: null,
    });
  });
  it("C-21 tudo vazio", () => {
    const r = validarCamposEstudante({ nome: "", anoSerieId: "", turma: "", anoLetivo: "", necessidades: [], observacoes: "" });
    expect(r.valores).toBeNull();
    expect(r.erros).toEqual({
      nome: "Escreva o nome completo.",
      anoSerieId: "Escolha o ano/série.",
      turma: "Escreva a turma.",
      anoLetivo: "Escreva o ano letivo.",
    });
  });
  it("C-22 nome com 200 caracteres é aceito", () => {
    const r = validarCamposEstudante({ ...BASE, nome: "n".repeat(200) });
    expect(r.erros).toEqual({});
    expect(r.valores).not.toBeNull();
  });
  it("C-23 nome com 201 caracteres é recusado", () => {
    const r = validarCamposEstudante({ ...BASE, nome: "n".repeat(201) });
    expect(r.valores).toBeNull();
    expect(r.erros).toEqual({ nome: "Use no máximo 200 caracteres." });
  });
  it("C-24 turma com 60 caracteres é aceita", () => {
    const r = validarCamposEstudante({ ...BASE, turma: "t".repeat(60) });
    expect(r.erros).toEqual({});
    expect(r.valores).not.toBeNull();
  });
  it("C-25 turma com 61 caracteres é recusada", () => {
    const r = validarCamposEstudante({ ...BASE, turma: "t".repeat(61) });
    expect(r.valores).toBeNull();
    expect(r.erros).toEqual({ turma: "Use no máximo 60 caracteres." });
  });
  it("C-26 observações com 4000 caracteres são aceitas", () => {
    const r = validarCamposEstudante({ ...BASE, observacoes: "o".repeat(4000) });
    expect(r.erros).toEqual({});
    expect(r.valores?.observacoes).toHaveLength(4000);
  });
  it("C-27 observações com 4001 caracteres são recusadas", () => {
    const r = validarCamposEstudante({ ...BASE, observacoes: "o".repeat(4001) });
    expect(r.valores).toBeNull();
    expect(r.erros).toEqual({ observacoes: "Use no máximo 4000 caracteres." });
  });
  it("C-28 ano/série que não é uuid", () => {
    const r = validarCamposEstudante({ ...BASE, anoSerieId: "abc" });
    expect(r.valores).toBeNull();
    expect(r.erros).toEqual({ anoSerieId: "Escolha um ano/série da lista." });
  });
  it("C-29 ano letivo fora do intervalo", () => {
    const r = validarCamposEstudante({ ...BASE, anoLetivo: "1999" });
    expect(r.valores).toBeNull();
    expect(r.erros).toEqual({ anoLetivo: "Use um ano entre 2000 e 2100, com 4 números." });
  });
  it("C-30 necessidade que não é uuid", () => {
    const r = validarCamposEstudante({ ...BASE, necessidades: ["abc"] });
    expect(r.valores).toBeNull();
    expect(r.erros).toEqual({ necessidades: "Marque só necessidades da lista." });
  });
  it("C-31 nome só com espaços", () => {
    const r = validarCamposEstudante({ ...BASE, nome: "   " });
    expect(r.valores).toBeNull();
    expect(r.erros).toEqual({ nome: "Escreva o nome completo." });
  });
  it("C-32 ano letivo só com espaços", () => {
    const r = validarCamposEstudante({ ...BASE, anoLetivo: "   " });
    expect(r.valores).toBeNull();
    expect(r.erros).toEqual({ anoLetivo: "Escreva o ano letivo." });
  });
});

describe("paraColunas e lerCamposEstudante", () => {
  it("C-40 converte para as colunas do banco", () => {
    expect(
      paraColunas({ nome: "Alice Exemplo Fictícia", anoSerieId: A1, turma: "A", anoLetivo: 2026, necessidades: [N1], observacoes: null }),
    ).toEqual({ nome_completo: "Alice Exemplo Fictícia", ano_serie_id: A1, turma: "A", ano_letivo: 2026, observacoes: null });
  });
  it("C-41 lê o formulário com duas necessidades", () => {
    const form = new FormData();
    form.append("nome", "Alice");
    form.append("anoSerieId", A1);
    form.append("turma", "A");
    form.append("anoLetivo", "2026");
    form.append("necessidades", N1);
    form.append("necessidades", N2);
    form.append("observacoes", "obs");
    expect(lerCamposEstudante(form)).toEqual({
      nome: "Alice",
      anoSerieId: A1,
      turma: "A",
      anoLetivo: "2026",
      necessidades: [N1, N2],
      observacoes: "obs",
    });
  });
  it("C-42 formulário vazio", () => {
    expect(lerCamposEstudante(new FormData())).toEqual({
      nome: "",
      anoSerieId: "",
      turma: "",
      anoLetivo: "",
      necessidades: [],
      observacoes: "",
    });
  });
});
