import { describe, expect, it } from "vitest";
import { diaEmBrasilia, diaParaGravar, ehDiaValido, formatarData, hojeEmBrasilia } from "@/lib/datas";

describe("hojeEmBrasilia", () => {
  it("D-01 antes das 03:00 UTC ainda é o dia anterior", () => {
    expect(hojeEmBrasilia(new Date("2026-03-10T02:30:00Z"))).toBe("2026-03-09");
  });
  it("D-02 às 03:00 UTC já é o dia seguinte", () => {
    expect(hojeEmBrasilia(new Date("2026-03-10T03:00:00Z"))).toBe("2026-03-10");
  });
});

describe("diaEmBrasilia", () => {
  it("D-03 virada de ano em UTC ainda é 31/12 em Brasília", () => {
    expect(diaEmBrasilia("2027-01-01T02:59:59Z")).toBe("2026-12-31");
  });
  it("D-04 respeita o deslocamento -03:00", () => {
    expect(diaEmBrasilia("2026-12-31T23:30:00-03:00")).toBe("2026-12-31");
  });
  it("D-07 ida e volta com diaParaGravar", () => {
    expect(diaEmBrasilia(diaParaGravar("2026-03-05"))).toBe("2026-03-05");
  });
});

describe("formatarData", () => {
  it("D-05 formata como dd/mm/aaaa", () => {
    expect(formatarData("2026-03-05T12:00:00-03:00")).toBe("05/03/2026");
  });
});

describe("diaParaGravar", () => {
  it("D-06 grava ao meio-dia em Brasília", () => {
    expect(diaParaGravar("2026-03-05")).toBe("2026-03-05T12:00:00-03:00");
  });
});

describe("ehDiaValido", () => {
  it.each([
    ["D-08", "2026-02-28", true],
    ["D-09", "2024-02-29", true],
    ["D-10", "2026-02-29", false],
    ["D-11", "2026-02-30", false],
    ["D-12", "2026-04-31", false],
    ["D-13", "2026-13-01", false],
    ["D-14", "2026-00-10", false],
    ["D-15", "2026-1-5", false],
    ["D-16", "05/03/2026", false],
    ["D-17", "", false],
  ])("%s ehDiaValido(%j) é %s", (_caso, entrada, esperado) => {
    expect(ehDiaValido(entrada)).toBe(esperado);
  });
});
