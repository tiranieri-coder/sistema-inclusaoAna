import { describe, expect, it } from "vitest";
import { lerCamposAdaptacao, validarCamposAdaptacao } from "@/lib/estudantes/adaptacoes";
import { D1, HOJE } from "./_dados";

describe("validarCamposAdaptacao", () => {
  const BASE = {
    descricao: "Prova com letra ampliada (fictício)",
    data: "2026-03-10",
    anoLetivo: "2026",
    trimestre: "",
    disciplinaId: "",
  };

  it("AD-01 aparas, maiúsculas e valores preenchidos", () => {
    const r = validarCamposAdaptacao(
      {
        descricao: "  Prova com letra ampliada (fictício)  ",
        data: "2026-03-10",
        anoLetivo: "2026",
        trimestre: "1",
        disciplinaId: D1.toUpperCase(),
      },
      HOJE,
    );
    expect(r.erros).toEqual({});
    expect(r.valores).toEqual({
      descricao: "Prova com letra ampliada (fictício)",
      data: "2026-03-10",
      anoLetivo: 2026,
      trimestre: 1,
      disciplinaId: D1,
    });
  });
  it("AD-02 trimestre e disciplina em branco viram nulos", () => {
    const r = validarCamposAdaptacao(BASE, HOJE);
    expect(r.erros).toEqual({});
    expect(r.valores).toEqual({
      descricao: "Prova com letra ampliada (fictício)",
      data: "2026-03-10",
      anoLetivo: 2026,
      trimestre: null,
      disciplinaId: null,
    });
  });
  it("AD-03 tudo vazio", () => {
    const r = validarCamposAdaptacao({ descricao: "", data: "", anoLetivo: "", trimestre: "", disciplinaId: "" }, HOJE);
    expect(r.valores).toBeNull();
    expect(r.erros).toEqual({
      descricao: "Descreva a adaptação.",
      data: "Escolha a data.",
      anoLetivo: "Escreva o ano letivo.",
    });
  });
  it("AD-04 data que não existe", () => {
    const r = validarCamposAdaptacao({ ...BASE, data: "2026-02-30" }, HOJE);
    expect(r.valores).toBeNull();
    expect(r.erros).toEqual({ data: "Escolha uma data válida." });
  });
  it("AD-05 data depois de hoje", () => {
    const r = validarCamposAdaptacao({ ...BASE, data: "2026-03-11" }, HOJE);
    expect(r.valores).toBeNull();
    expect(r.erros).toEqual({ data: "A data não pode ser depois de hoje." });
  });
  it("AD-06 trimestre 4", () => {
    const r = validarCamposAdaptacao({ ...BASE, trimestre: "4" }, HOJE);
    expect(r.valores).toBeNull();
    expect(r.erros).toEqual({ trimestre: "Escolha um trimestre da lista." });
  });
  it("AD-07 disciplina que não é uuid", () => {
    const r = validarCamposAdaptacao({ ...BASE, disciplinaId: "abc" }, HOJE);
    expect(r.valores).toBeNull();
    expect(r.erros).toEqual({ disciplinaId: "Escolha uma disciplina da lista." });
  });
  it("AD-08 descrição com 4000 caracteres é aceita", () => {
    const r = validarCamposAdaptacao({ ...BASE, descricao: "d".repeat(4000) }, HOJE);
    expect(r.erros).toEqual({});
    expect(r.valores).not.toBeNull();
  });
  it("AD-09 descrição com 4001 caracteres é recusada", () => {
    const r = validarCamposAdaptacao({ ...BASE, descricao: "d".repeat(4001) }, HOJE);
    expect(r.valores).toBeNull();
    expect(r.erros).toEqual({ descricao: "Use no máximo 4000 caracteres." });
  });
  it("AD-10 ano letivo com 2 números", () => {
    const r = validarCamposAdaptacao({ ...BASE, anoLetivo: "99" }, HOJE);
    expect(r.valores).toBeNull();
    expect(r.erros).toEqual({ anoLetivo: "Use um ano entre 2000 e 2100, com 4 números." });
  });
  it("AD-11 trimestre 3 é aceito", () => {
    const r = validarCamposAdaptacao({ ...BASE, trimestre: "3" }, HOJE);
    expect(r.valores?.trimestre).toBe(3);
  });
  it("AD-12 lê o formulário", () => {
    const form = new FormData();
    form.append("descricao", "d");
    form.append("data", "2026-03-10");
    form.append("anoLetivo", "2026");
    form.append("trimestre", "2");
    form.append("disciplinaId", D1);
    expect(lerCamposAdaptacao(form)).toEqual({
      descricao: "d",
      data: "2026-03-10",
      anoLetivo: "2026",
      trimestre: "2",
      disciplinaId: D1,
    });
  });
});
