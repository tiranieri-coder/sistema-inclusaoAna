import { AuthRetryableFetchError } from "@supabase/supabase-js";
import { afterEach, describe, expect, it, vi } from "vitest";
import { falhaDeConexao, registrarFalha } from "@/lib/supabase/erros";

describe("falhaDeConexao", () => {
  const erro = new Error("falha fictícia");

  it("ER-01 sem erro", () => {
    expect(falhaDeConexao(null, 500)).toBe(false);
  });
  it("ER-02 status 0", () => {
    expect(falhaDeConexao(erro, 0)).toBe(true);
  });
  it("ER-03 status 500", () => {
    expect(falhaDeConexao(erro, 500)).toBe(true);
  });
  it("ER-04 status 503", () => {
    expect(falhaDeConexao(erro, 503)).toBe(true);
  });
  it("ER-05 status 499", () => {
    expect(falhaDeConexao(erro, 499)).toBe(false);
  });
  it("ER-06 status 404", () => {
    expect(falhaDeConexao(erro, 404)).toBe(false);
  });
  it("ER-07 sem status", () => {
    expect(falhaDeConexao(erro)).toBe(false);
  });
  it("ER-08 AuthRetryableFetchError", () => {
    expect(falhaDeConexao(new AuthRetryableFetchError("falha fictícia", 0), 400)).toBe(true);
  });
});

describe("registrarFalha", () => {
  afterEach(() => vi.restoreAllMocks());

  it("ER-10 erro com código e status", () => {
    const espia = vi.spyOn(console, "error").mockImplementation(() => undefined);
    registrarFalha("gravar", Object.assign(new Error("mensagem fictícia"), { code: "23505" }), 409);
    expect(espia).toHaveBeenCalledWith("[plataforma] Falha ao gravar: Error (23505) status=409 mensagem fictícia");
  });
  it("ER-11 erro que não é Error", () => {
    const espia = vi.spyOn(console, "error").mockImplementation(() => undefined);
    registrarFalha("ler", "texto solto");
    expect(espia).toHaveBeenCalledWith("[plataforma] Falha ao ler: Erro");
  });
  it("ER-12 mensagem longa é cortada em 200", () => {
    const espia = vi.spyOn(console, "error").mockImplementation(() => undefined);
    registrarFalha("ler", new Error("a".repeat(250)));
    expect(espia).toHaveBeenCalledWith("[plataforma] Falha ao ler: Error " + "a".repeat(200));
  });
});
