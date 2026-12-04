import { afterEach, describe, expect, it, vi } from "vitest";
import {
  PAGINA_ENTRAR,
  PAGINA_INICIAL,
  ROTA_RETORNO,
  destinoInterno,
  enderecoDoSite,
} from "@/lib/supabase/config";

describe("destinoInterno", () => {
  it.each([
    ["CF-01", null, "/estudantes"],
    ["CF-02", undefined, "/estudantes"],
    ["CF-03", "", "/estudantes"],
    ["CF-04", "/estudantes/abc?aba=dados", "/estudantes/abc?aba=dados"],
    ["CF-05", "/entrar", "/entrar"],
    ["CF-06", "//site.exemplo", "/estudantes"],
    ["CF-07", "/\\site.exemplo", "/estudantes"],
    ["CF-08", "https://site.exemplo/x", "/estudantes"],
    ["CF-09", "estudantes", "/estudantes"],
    ["CF-10", "/a\\b", "/estudantes"],
    ["CF-11", "/\t/site.exemplo", "/estudantes"],
    ["CF-12", "/estudantes#topo", "/estudantes"],
    ["CF-13", "/a/../estudantes?x=1", "/estudantes?x=1"],
  ])("%s destinoInterno(%j) é %j", (_caso, entrada, esperado) => {
    expect(destinoInterno(entrada)).toBe(esperado);
  });
});

describe("enderecoDoSite", () => {
  afterEach(() => vi.unstubAllEnvs());

  it.each([
    ["CF-20", "https://plataforma.exemplo.com.br/caminho?x=1", "https://plataforma.exemplo.com.br"],
    ["CF-21", "http://localhost:3000", "http://localhost:3000"],
    ["CF-22", "  https://a.exemplo  ", "https://a.exemplo"],
    ["CF-23", "", null],
    ["CF-24", "ftp://a.exemplo", null],
    ["CF-25", "isto não é endereço", null],
  ])("%s NEXT_PUBLIC_SITE_URL=%j dá %j", (_caso, valor, esperado) => {
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", valor);
    expect(enderecoDoSite()).toBe(esperado);
  });
});

describe("constantes", () => {
  it("CF-30 PAGINA_INICIAL", () => {
    expect(PAGINA_INICIAL).toBe("/estudantes");
  });
  it("CF-31 PAGINA_ENTRAR", () => {
    expect(PAGINA_ENTRAR).toBe("/entrar");
  });
  it("CF-32 ROTA_RETORNO", () => {
    expect(ROTA_RETORNO).toBe("/auth/confirmar");
  });
});
