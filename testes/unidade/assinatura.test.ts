import { describe, expect, it } from "vitest";
import { assinatura } from "@/app/(area-logada)/estudantes/assinatura";

describe("assinatura", () => {
  it("AS-01 undefined", () => {
    expect(assinatura(undefined)).toBe("0-ztntfp");
  });
  it("AS-02 texto vazio", () => {
    expect(assinatura("")).toBe("2-1yz14zp");
  });
  it("AS-03 texto a", () => {
    expect(assinatura("a")).toBe("3-r37wmi");
  });
  it("AS-04 objeto { a: 1 }", () => {
    expect(assinatura({ a: 1 })).toBe("7-12qlvkh");
  });
  it("AS-05 objeto { a: 2 }", () => {
    expect(assinatura({ a: 2 })).toBe("7-12qiq2i");
  });
  it("AS-06 lista vazia", () => {
    expect(assinatura([])).toBe("2-w7k42t");
  });
  it("AS-07 null", () => {
    expect(assinatura(null)).toBe("4-x0xxgk");
  });
  it("AS-08 mesmo conteúdo, mesma assinatura", () => {
    expect(assinatura({ a: 1, b: [1, 2] }) === assinatura({ a: 1, b: [1, 2] })).toBe(true);
  });
  it("AS-09 ordem diferente, assinatura diferente", () => {
    expect(assinatura({ a: 1, b: [1, 2] }) === assinatura({ a: 1, b: [2, 1] })).toBe(false);
  });
});
