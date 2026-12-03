/**
 * Campos de uma adaptação: nomes no formulário, limites e validação.
 * Código puro, usado pela tela e pelo servidor (que valida de novo e confere
 * no banco a disciplina e o estudante).
 */
import { ehDiaValido } from "@/lib/datas";
import { lerAnoLetivo, LIMITES_ESTUDANTE } from "./cadastro";
import { ehUuid } from "./filtros";

export const LIMITE_DESCRICAO = 4000;

export const TRIMESTRES = [
  { valor: "1", rotulo: "1º trimestre" },
  { valor: "2", rotulo: "2º trimestre" },
  { valor: "3", rotulo: "3º trimestre" },
] as const;

export type CamposAdaptacao = {
  descricao: string;
  data: string;
  anoLetivo: string;
  trimestre: string;
  disciplinaId: string;
};

export type CampoAdaptacao = keyof CamposAdaptacao;

export const ROTULOS_ADAPTACAO: Record<CampoAdaptacao, string> = {
  descricao: "Descrição",
  data: "Data",
  anoLetivo: "Ano letivo",
  trimestre: "Trimestre",
  disciplinaId: "Disciplina",
};

export type ErrosAdaptacao = Partial<Record<CampoAdaptacao, string>>;

export type AdaptacaoValida = {
  descricao: string;
  /** "AAAA-MM-DD" */
  data: string;
  anoLetivo: number;
  trimestre: 1 | 2 | 3 | null;
  disciplinaId: string | null;
};

const texto = (valor: FormDataEntryValue | null) =>
  typeof valor === "string" ? valor : "";

export function lerCamposAdaptacao(form: FormData): CamposAdaptacao {
  return {
    descricao: texto(form.get("descricao")),
    data: texto(form.get("data")),
    anoLetivo: texto(form.get("anoLetivo")),
    trimestre: texto(form.get("trimestre")),
    disciplinaId: texto(form.get("disciplinaId")),
  };
}

/**
 * Validação de formato. `hoje` ("AAAA-MM-DD" em Brasília) vem de fora para a
 * tela e o servidor usarem a mesma regra: data futura é recusada.
 */
export function validarCamposAdaptacao(
  campos: CamposAdaptacao,
  hoje: string,
): { erros: ErrosAdaptacao; valores: AdaptacaoValida | null } {
  const erros: ErrosAdaptacao = {};

  const descricao = campos.descricao.trim();
  if (!descricao) erros.descricao = "Descreva a adaptação.";
  else if (descricao.length > LIMITE_DESCRICAO)
    erros.descricao = `Use no máximo ${LIMITE_DESCRICAO} caracteres.`;

  const data = campos.data.trim();
  if (!data) erros.data = "Escolha a data.";
  else if (!ehDiaValido(data)) erros.data = "Escolha uma data válida.";
  else if (data > hoje) erros.data = "A data não pode ser depois de hoje.";

  const anoLetivo = lerAnoLetivo(campos.anoLetivo);
  if (!campos.anoLetivo.trim()) erros.anoLetivo = "Escreva o ano letivo.";
  else if (anoLetivo === null)
    erros.anoLetivo = `Use um ano entre ${LIMITES_ESTUDANTE.anoLetivoMinimo} e ${LIMITES_ESTUDANTE.anoLetivoMaximo}, com 4 números.`;

  const trimestreTexto = campos.trimestre.trim();
  let trimestre: AdaptacaoValida["trimestre"] = null;
  if (trimestreTexto === "1" || trimestreTexto === "2" || trimestreTexto === "3") {
    trimestre = Number(trimestreTexto) as 1 | 2 | 3;
  } else if (trimestreTexto !== "") {
    erros.trimestre = "Escolha um trimestre da lista.";
  }

  const disciplinaId = campos.disciplinaId.trim().toLowerCase();
  if (disciplinaId && !ehUuid(disciplinaId))
    erros.disciplinaId = "Escolha uma disciplina da lista.";

  if (Object.keys(erros).length > 0 || anoLetivo === null) {
    return { erros, valores: null };
  }

  return {
    erros,
    valores: {
      descricao,
      data,
      anoLetivo,
      trimestre,
      disciplinaId: disciplinaId || null,
    },
  };
}
