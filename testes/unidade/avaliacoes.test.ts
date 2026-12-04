import { describe, expect, it } from "vitest";
import {
  ACEITAR_ARQUIVO,
  LIMITE_BYTES,
  MSG_ARQUIVO,
  conferirCaminho,
  formatarTamanho,
  lerCamposAvaliacao,
  limparNomeArquivo,
  montarCaminho,
  tipoDeclarado,
  tipoPelaAssinatura,
  validarArquivo,
  validarCamposAvaliacao,
} from "@/lib/estudantes/avaliacoes";
import { D1, E1, E2, HOJE, U1 } from "./_dados";

const bytes = (texto: string) => Uint8Array.from([...texto].map((c) => c.charCodeAt(0)));

describe("constantes", () => {
  it("AV-01 LIMITE_BYTES", () => {
    expect(LIMITE_BYTES).toBe(10485760);
  });
  it("AV-02 ACEITAR_ARQUIVO", () => {
    expect(ACEITAR_ARQUIVO).toBe("application/pdf,image/jpeg,image/png,image/webp,.pdf,.jpg,.png,.webp,.jpeg");
  });
});

describe("tipoPelaAssinatura", () => {
  it("AV-10 PDF", () => {
    expect(tipoPelaAssinatura(bytes("%PDF-1.7"))).toBe("application/pdf");
  });
  it("AV-11 JPEG", () => {
    expect(tipoPelaAssinatura(Uint8Array.from([0xff, 0xd8, 0xff, 0xe0]))).toBe("image/jpeg");
  });
  it("AV-12 PNG", () => {
    expect(tipoPelaAssinatura(Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))).toBe("image/png");
  });
  it("AV-13 WebP", () => {
    expect(tipoPelaAssinatura(bytes("RIFF0000WEBP"))).toBe("image/webp");
  });
  it("AV-14 RIFF que não é WebP", () => {
    expect(tipoPelaAssinatura(bytes("RIFF0000WAVE"))).toBeNull();
  });
  it("AV-15 GIF", () => {
    expect(tipoPelaAssinatura(bytes("GIF89a"))).toBeNull();
  });
  it("AV-16 HTML", () => {
    expect(tipoPelaAssinatura(bytes("<html>"))).toBeNull();
  });
  it("AV-17 vazio", () => {
    expect(tipoPelaAssinatura(new Uint8Array(0))).toBeNull();
  });
});

describe("formatarTamanho", () => {
  it.each([
    ["AV-20", 0, "0 bytes"],
    ["AV-21", 820, "820 bytes"],
    ["AV-22", 1023, "1023 bytes"],
    ["AV-23", 1024, "1 KB"],
    ["AV-24", 358400, "350 KB"],
    ["AV-25", 1048576, "1,0 MB"],
    ["AV-26", 1258291, "1,2 MB"],
    ["AV-27", 5242880, "5,0 MB"],
    ["AV-28", 10485760, "10 MB"],
    ["AV-29", 13002342, "12,4 MB"],
  ])("%s formatarTamanho(%i) é %j", (_caso, entrada, esperado) => {
    expect(formatarTamanho(entrada)).toBe(esperado);
  });
});

describe("MSG_ARQUIVO.grande", () => {
  it.each([
    ["AV-30", 10485761, "O arquivo tem mais de 10 MB. O limite é 10 MB."],
    ["AV-31", 10527703, "O arquivo tem mais de 10 MB. O limite é 10 MB."],
    ["AV-32", 10548675, "O arquivo tem 10,1 MB. O limite é 10 MB."],
    ["AV-33", 13002342, "O arquivo tem 12,4 MB. O limite é 10 MB."],
    ["AV-34", 20971520, "O arquivo tem 20,0 MB. O limite é 10 MB."],
  ])("%s MSG_ARQUIVO.grande(%i)", (_caso, entrada, esperado) => {
    expect(MSG_ARQUIVO.grande(entrada)).toBe(esperado);
  });
});

describe("validarArquivo", () => {
  it("AV-40 sem arquivo", () => {
    expect(validarArquivo(null)).toBe(MSG_ARQUIVO.falta);
  });
  it("AV-41 .heic sem tipo", () => {
    expect(validarArquivo({ nome: "prova.heic", tipo: "", tamanho: 1000 })).toBe(MSG_ARQUIVO.heic);
  });
  it("AV-42 tipo image/heif", () => {
    expect(validarArquivo({ nome: "foto.jpg", tipo: "image/heif", tamanho: 1000 })).toBe(MSG_ARQUIVO.heic);
  });
  it("AV-43 extensão .HEIC em maiúsculas", () => {
    expect(validarArquivo({ nome: "PROVA.HEIC", tipo: "image/jpeg", tamanho: 1000 })).toBe(MSG_ARQUIVO.heic);
  });
  it("AV-44 GIF", () => {
    expect(validarArquivo({ nome: "a.gif", tipo: "image/gif", tamanho: 1000 })).toBe(MSG_ARQUIVO.tipo);
  });
  it("AV-45 PDF sem tipo informado", () => {
    expect(validarArquivo({ nome: "a.pdf", tipo: "", tamanho: 1000 })).toBe(MSG_ARQUIVO.tipo);
  });
  it("AV-46 arquivo vazio", () => {
    expect(validarArquivo({ nome: "a.pdf", tipo: "application/pdf", tamanho: 0 })).toBe(MSG_ARQUIVO.vazio);
  });
  it("AV-47 exatamente no limite", () => {
    expect(validarArquivo({ nome: "a.pdf", tipo: "application/pdf", tamanho: 10485760 })).toBeNull();
  });
  it("AV-48 um byte acima do limite", () => {
    expect(validarArquivo({ nome: "a.pdf", tipo: "application/pdf", tamanho: 10485761 })).toBe(
      "O arquivo tem mais de 10 MB. O limite é 10 MB.",
    );
  });
  it("AV-49 PDF válido", () => {
    expect(validarArquivo({ nome: "a.pdf", tipo: "application/pdf", tamanho: 1000 })).toBeNull();
  });
  it("AV-50 JPEG válido", () => {
    expect(validarArquivo({ nome: "a.jpg", tipo: "image/jpeg", tamanho: 1000 })).toBeNull();
  });
  it("AV-51 PNG válido", () => {
    expect(validarArquivo({ nome: "a.png", tipo: "image/png", tamanho: 1000 })).toBeNull();
  });
  it("AV-52 WebP válido", () => {
    expect(validarArquivo({ nome: "a.webp", tipo: "image/webp", tamanho: 1000 })).toBeNull();
  });
  it("AV-53 texto de falta", () => {
    expect(MSG_ARQUIVO.falta).toBe("Escolha o arquivo da avaliação.");
  });
  it("AV-54 texto de tipo", () => {
    expect(MSG_ARQUIVO.tipo).toBe("Este tipo de arquivo não é aceito. Envie PDF, JPG, PNG ou WebP.");
  });
  it("AV-55 texto de vazio", () => {
    expect(MSG_ARQUIVO.vazio).toBe("O arquivo está vazio. Escolha outro arquivo.");
  });
  it("AV-56 texto de HEIC", () => {
    expect(MSG_ARQUIVO.heic).toBe("Fotos em HEIC (iPhone) ainda não são aceitas. Envie em JPG, PNG, WebP ou PDF.");
  });
});

describe("tipoDeclarado", () => {
  it.each([
    ["AV-60", "a.pdf", "application/pdf", "application/pdf"],
    ["AV-61", "a.jpg", "image/jpg", "image/jpeg"],
    ["AV-62", "FOTO.JPEG", "", "image/jpeg"],
    ["AV-63", "a.jpg", "", "image/jpeg"],
    ["AV-64", "a.png", "", "image/png"],
    ["AV-65", "a.webp", "", "image/webp"],
    ["AV-66", "a.pdf", "", "application/pdf"],
    ["AV-67", "a.gif", "", ""],
    ["AV-68", "semextensao", "", ""],
    ["AV-69", "a.gif", "image/gif", "image/gif"],
  ])("%s tipoDeclarado(%j, %j) é %j", (_caso, nome, tipo, esperado) => {
    expect(tipoDeclarado(nome, tipo)).toBe(esperado);
  });
});

describe("limparNomeArquivo", () => {
  it("AV-70 nome simples", () => {
    expect(limparNomeArquivo("prova.pdf")).toBe("prova.pdf");
  });
  it("AV-71 caminho do Windows", () => {
    expect(limparNomeArquivo("C:\\Users\\Fulano\\prova.pdf")).toBe("prova.pdf");
  });
  it("AV-72 caminho Unix", () => {
    expect(limparNomeArquivo("/tmp/x/prova.pdf")).toBe("prova.pdf");
  });
  it("AV-73 caracteres de controle", () => {
    expect(limparNomeArquivo("pro\u0000va\u001f.pdf")).toBe("prova.pdf");
  });
  it("AV-74 só espaços", () => {
    expect(limparNomeArquivo("   ")).toBe("arquivo");
  });
  it("AV-75 vazio", () => {
    expect(limparNomeArquivo("")).toBe("arquivo");
  });
  it("AV-76 termina em barra", () => {
    expect(limparNomeArquivo("pasta/")).toBe("arquivo");
  });
  it("AV-77 nome com 250 letras é cortado em 200", () => {
    expect(limparNomeArquivo("a".repeat(250))).toBe("a".repeat(200));
  });
  it("AV-78 aparas", () => {
    expect(limparNomeArquivo("  prova final.pdf  ")).toBe("prova final.pdf");
  });
});

describe("montarCaminho e conferirCaminho", () => {
  it("AV-80 JPEG no trimestre 2", () => {
    expect(montarCaminho(E1, 2026, 2, U1, "image/jpeg")).toBe(`${E1}/2026/t2/${U1}.jpg`);
  });
  it("AV-81 PDF no trimestre 1", () => {
    expect(montarCaminho(E1, 2026, 1, U1, "application/pdf")).toBe(`${E1}/2026/t1/${U1}.pdf`);
  });
  it("AV-82 WebP no trimestre 3", () => {
    expect(montarCaminho(E1, 2026, 3, U1, "image/webp")).toBe(`${E1}/2026/t3/${U1}.webp`);
  });
  it("AV-83 PNG no trimestre 3", () => {
    expect(montarCaminho(E1, 2026, 3, U1, "image/png")).toBe(`${E1}/2026/t3/${U1}.png`);
  });
  it("AV-84 confere PDF", () => {
    expect(conferirCaminho(`${E1}/2026/t2/${U1}.pdf`, E1, 2026, 2)).toBe("application/pdf");
  });
  it("AV-85 confere JPG", () => {
    expect(conferirCaminho(`${E1}/2026/t2/${U1}.jpg`, E1, 2026, 2)).toBe("image/jpeg");
  });
  it("AV-86 estudante diferente", () => {
    expect(conferirCaminho(`${E1}/2026/t2/${U1}.pdf`, E2, 2026, 2)).toBeNull();
  });
  it("AV-87 ano diferente", () => {
    expect(conferirCaminho(`${E1}/2026/t2/${U1}.pdf`, E1, 2025, 2)).toBeNull();
  });
  it("AV-88 trimestre diferente", () => {
    expect(conferirCaminho(`${E1}/2026/t2/${U1}.pdf`, E1, 2026, 3)).toBeNull();
  });
  it("AV-89 trimestre 4", () => {
    expect(conferirCaminho(`${E1}/2026/t4/${U1}.pdf`, E1, 2026, 4)).toBeNull();
  });
  it("AV-90 extensão gif", () => {
    expect(conferirCaminho(`${E1}/2026/t2/${U1}.gif`, E1, 2026, 2)).toBeNull();
  });
  it("AV-91 extensão jpeg", () => {
    expect(conferirCaminho(`${E1}/2026/t2/${U1}.jpeg`, E1, 2026, 2)).toBeNull();
  });
  it("AV-92 caminho com ../", () => {
    expect(conferirCaminho(`../${E1}/2026/t2/${U1}.pdf`, E1, 2026, 2)).toBeNull();
  });
  it("AV-93 pasta extra", () => {
    expect(conferirCaminho(`${E1}/2026/t2/outra/${U1}.pdf`, E1, 2026, 2)).toBeNull();
  });
  it("AV-94 uuid do arquivo em maiúsculas", () => {
    expect(conferirCaminho(`${E1}/2026/t2/${U1.toUpperCase()}.pdf`, E1, 2026, 2)).toBeNull();
  });
  it("AV-95 nome do arquivo só com hífens", () => {
    expect(conferirCaminho(`${E1}/2026/t1/${"-".repeat(36)}.pdf`, E1, 2026, 1)).toBeNull();
  });
  it("AV-96 estudante só com hífens", () => {
    expect(
      conferirCaminho(`${"-".repeat(36)}/2026/t1/${U1}.pdf`, "-".repeat(36), 2026, 1),
    ).toBeNull();
  });
  it("AV-97 ida e volta com montarCaminho", () => {
    const conferido = montarCaminho(E1, 2026, 2, U1, "image/webp");
    expect(conferirCaminho(conferido, E1, 2026, 2)).toBe("image/webp");
  });
});

describe("validarCamposAvaliacao", () => {
  const BASE = {
    titulo: "Prova adaptada de Matemática (fictícia)",
    disciplinaId: D1,
    anoLetivo: "2026",
    trimestre: "2",
    data: "2026-03-09",
    descricao: "",
  };

  it("AV-100 aparas, maiúsculas e descrição nula", () => {
    const r = validarCamposAvaliacao(
      {
        titulo: "  Prova adaptada de Matemática (fictícia)  ",
        disciplinaId: D1.toUpperCase(),
        anoLetivo: "2026",
        trimestre: "2",
        data: "2026-03-09",
        descricao: "  ",
      },
      HOJE,
    );
    expect(r.erros).toEqual({});
    expect(r.valores).toEqual({
      titulo: "Prova adaptada de Matemática (fictícia)",
      disciplinaId: D1,
      anoLetivo: 2026,
      trimestre: 2,
      data: "2026-03-09",
      descricao: null,
    });
  });
  it("AV-101 tudo vazio", () => {
    const r = validarCamposAvaliacao(
      { titulo: "", disciplinaId: "", anoLetivo: "", trimestre: "", data: "", descricao: "" },
      HOJE,
    );
    expect(r.valores).toBeNull();
    expect(r.erros).toEqual({
      titulo: "Escreva o título da avaliação.",
      disciplinaId: "Escolha a disciplina.",
      anoLetivo: "Escreva o ano letivo.",
      trimestre: "Escolha o trimestre.",
      data: "Escolha a data da avaliação.",
    });
  });
  it("AV-102 título com 201 caracteres", () => {
    const r = validarCamposAvaliacao({ ...BASE, titulo: "t".repeat(201) }, HOJE);
    expect(r.valores).toBeNull();
    expect(r.erros).toEqual({ titulo: "Use no máximo 200 caracteres." });
  });
  it("AV-103 título com 200 caracteres", () => {
    const r = validarCamposAvaliacao({ ...BASE, titulo: "t".repeat(200) }, HOJE);
    expect(r.erros).toEqual({});
    expect(r.valores).not.toBeNull();
  });
  it("AV-104 disciplina que não é uuid", () => {
    const r = validarCamposAvaliacao({ ...BASE, disciplinaId: "abc" }, HOJE);
    expect(r.valores).toBeNull();
    expect(r.erros).toEqual({ disciplinaId: "Escolha uma disciplina da lista." });
  });
  it("AV-105 ano letivo 1999", () => {
    const r = validarCamposAvaliacao({ ...BASE, anoLetivo: "1999" }, HOJE);
    expect(r.valores).toBeNull();
    expect(r.erros).toEqual({ anoLetivo: "Use um ano entre 2000 e 2100, com 4 números." });
  });
  it("AV-106 trimestre 4", () => {
    const r = validarCamposAvaliacao({ ...BASE, trimestre: "4" }, HOJE);
    expect(r.valores).toBeNull();
    expect(r.erros).toEqual({ trimestre: "Escolha um trimestre da lista." });
  });
  it("AV-107 data que não existe", () => {
    const r = validarCamposAvaliacao({ ...BASE, data: "2026-02-30" }, HOJE);
    expect(r.valores).toBeNull();
    expect(r.erros).toEqual({ data: "Escolha uma data válida." });
  });
  it("AV-108 data depois de hoje", () => {
    const r = validarCamposAvaliacao({ ...BASE, data: "2026-03-11" }, HOJE);
    expect(r.valores).toBeNull();
    expect(r.erros).toEqual({ data: "A data não pode ser depois de hoje." });
  });
  it("AV-109 data de hoje", () => {
    const r = validarCamposAvaliacao({ ...BASE, data: "2026-03-10" }, HOJE);
    expect(r.erros).toEqual({});
    expect(r.valores).not.toBeNull();
  });
  it("AV-110 descrição com 4001 caracteres", () => {
    const r = validarCamposAvaliacao({ ...BASE, descricao: "o".repeat(4001) }, HOJE);
    expect(r.valores).toBeNull();
    expect(r.erros).toEqual({ descricao: "Use no máximo 4000 caracteres." });
  });
  it("AV-111 modo de edição ignora ano e trimestre em branco", () => {
    const r = validarCamposAvaliacao({ ...BASE, anoLetivo: "", trimestre: "", descricao: "obs" }, HOJE, true);
    expect(r.erros).toEqual({});
    expect(r.valores).toEqual({
      titulo: "Prova adaptada de Matemática (fictícia)",
      disciplinaId: D1,
      anoLetivo: 0,
      trimestre: 1,
      data: "2026-03-09",
      descricao: "obs",
    });
  });
  it("AV-112 modo de edição ignora ano e trimestre inválidos", () => {
    const r = validarCamposAvaliacao({ ...BASE, anoLetivo: "abc", trimestre: "9" }, HOJE, true);
    expect(r.erros).toEqual({});
    expect(r.valores).not.toBeNull();
  });
  it("AV-113 lê o formulário", () => {
    const form = new FormData();
    form.append("titulo", "t");
    form.append("disciplinaId", D1);
    form.append("anoLetivo", "2026");
    form.append("trimestre", "2");
    form.append("data", "2026-03-09");
    form.append("descricao", "obs");
    expect(lerCamposAvaliacao(form)).toEqual({
      titulo: "t",
      disciplinaId: D1,
      anoLetivo: "2026",
      trimestre: "2",
      data: "2026-03-09",
      descricao: "obs",
    });
  });
});
