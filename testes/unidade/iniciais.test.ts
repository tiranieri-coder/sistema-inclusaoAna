import { describe, expect, it } from "vitest";
import { iniciais } from "@/lib/estudantes/iniciais";

describe("iniciais", () => {
  it("I-01 primeiro e último nome", () => {
    expect(iniciais("Téo Exemplo Nogueira")).toBe("TN");
  });
  it("I-02 ignora espaços sobrando e põe em maiúsculas", () => {
    expect(iniciais("  alice   exemplo  fictícia ")).toBe("AF");
  });
  it("I-03 um nome só dá uma letra", () => {
    expect(iniciais("Érica")).toBe("É");
  });
  it("I-04 vazio ou só espaços dá ?", () => {
    expect(iniciais("")).toBe("?");
    expect(iniciais("   ")).toBe("?");
  });
  it("I-05 partícula no meio não entra", () => {
    expect(iniciais("Ana Exemplo da Silva")).toBe("AS");
  });
  it("I-06 mantém o acento", () => {
    expect(iniciais("ângela maria")).toBe("ÂM");
  });
  it("I-07 pega o caractere inteiro, não meio par substituto", () => {
    expect(iniciais("😀lia Souza")).toBe("😀S");
  });
  it("I-08 caractere invisível colado no nome não vira inicial", () => {
    expect(iniciais("\u200BAna Souza")).toBe("AS");
    expect(iniciais("\u202AAna")).toBe("A");
  });
  it("I-09 acento decomposto (texto colado de PDF) continua na letra", () => {
    expect(iniciais("E\u0301rica Lima")).toBe("ÉL");
  });
  it("I-10 pontuação não vira inicial", () => {
    expect(iniciais("João Pedro (JP)")).toBe("JJ");
    expect(iniciais("Ana -")).toBe("A");
    expect(iniciais("--- ...")).toBe("?");
  });
});
