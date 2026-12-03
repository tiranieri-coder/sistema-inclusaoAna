/**
 * Campos do cadastro do estudante: nomes no formulário, limites e validação.
 * Código puro, usado pela tela (para avisar antes de enviar) e pelo servidor
 * (que valida tudo de novo e confere no banco o que depende de dados).
 *
 * Para acrescentar um campo no futuro (ex.: data de nascimento, quando existir no
 * banco): acrescente-o em `CamposEstudante`, `ROTULOS_ESTUDANTE`, `lerCamposEstudante`,
 * `validarCamposEstudante` e `paraColunas`, e desenhe o campo no FormularioEstudante.
 */
import { ehUuid } from "./filtros";

export const LIMITES_ESTUDANTE = {
  nome: 200,
  turma: 60,
  observacoes: 4000,
  anoLetivoMinimo: 2000,
  anoLetivoMaximo: 2100,
} as const;

/** O que a pessoa preencheu, como texto (é o que o formulário guarda). */
export type CamposEstudante = {
  nome: string;
  anoSerieId: string;
  turma: string;
  anoLetivo: string;
  necessidades: string[];
  observacoes: string;
};

export type CampoEstudante = keyof CamposEstudante;

/** Nome de cada campo na tela (usado no resumo de erros). */
export const ROTULOS_ESTUDANTE: Record<CampoEstudante, string> = {
  nome: "Nome completo",
  anoSerieId: "Ano/série",
  turma: "Turma",
  anoLetivo: "Ano letivo",
  necessidades: "Necessidades",
  observacoes: "Observações",
};

export type ErrosEstudante = Partial<Record<CampoEstudante, string>>;

/** Valores já limpos e conferidos, prontos para gravar. */
export type EstudanteValido = {
  nome: string;
  anoSerieId: string;
  turma: string;
  anoLetivo: number;
  necessidades: string[];
  observacoes: string | null;
};

const texto = (valor: FormDataEntryValue | null) =>
  typeof valor === "string" ? valor : "";

/** Lê os campos de um FormData sem confiar em nada (tudo vira texto). */
export function lerCamposEstudante(form: FormData): CamposEstudante {
  return {
    nome: texto(form.get("nome")),
    anoSerieId: texto(form.get("anoSerieId")),
    turma: texto(form.get("turma")),
    anoLetivo: texto(form.get("anoLetivo")),
    necessidades: form
      .getAll("necessidades")
      .filter((v): v is string => typeof v === "string"),
    observacoes: texto(form.get("observacoes")),
  };
}

/** Ano letivo: só aceita um número inteiro de 4 dígitos entre 2000 e 2100. */
export function lerAnoLetivo(valor: string): number | null {
  const limpo = valor.trim();
  if (!/^\d{4}$/.test(limpo)) return null;
  const ano = Number(limpo);
  return ano >= LIMITES_ESTUDANTE.anoLetivoMinimo &&
    ano <= LIMITES_ESTUDANTE.anoLetivoMaximo
    ? ano
    : null;
}

/** Validação de formato (a existência no banco é conferida pelo servidor). */
export function validarCamposEstudante(campos: CamposEstudante): {
  erros: ErrosEstudante;
  valores: EstudanteValido | null;
} {
  const erros: ErrosEstudante = {};

  const nome = campos.nome.trim();
  if (!nome) erros.nome = "Escreva o nome completo.";
  else if (nome.length > LIMITES_ESTUDANTE.nome)
    erros.nome = `Use no máximo ${LIMITES_ESTUDANTE.nome} caracteres.`;

  const anoSerieId = campos.anoSerieId.trim().toLowerCase();
  if (!anoSerieId) erros.anoSerieId = "Escolha o ano/série.";
  else if (!ehUuid(anoSerieId)) erros.anoSerieId = "Escolha um ano/série da lista.";

  const turma = campos.turma.trim();
  if (!turma) erros.turma = "Escreva a turma.";
  else if (turma.length > LIMITES_ESTUDANTE.turma)
    erros.turma = `Use no máximo ${LIMITES_ESTUDANTE.turma} caracteres.`;

  const anoLetivo = lerAnoLetivo(campos.anoLetivo);
  if (!campos.anoLetivo.trim()) erros.anoLetivo = "Escreva o ano letivo.";
  else if (anoLetivo === null)
    erros.anoLetivo = `Use um ano entre ${LIMITES_ESTUDANTE.anoLetivoMinimo} e ${LIMITES_ESTUDANTE.anoLetivoMaximo}, com 4 números.`;

  const necessidades = [
    ...new Set(campos.necessidades.map((n) => n.trim().toLowerCase())),
  ];
  if (necessidades.some((n) => !ehUuid(n)))
    erros.necessidades = "Marque só necessidades da lista.";

  const observacoes = campos.observacoes.trim();
  if (observacoes.length > LIMITES_ESTUDANTE.observacoes)
    erros.observacoes = `Use no máximo ${LIMITES_ESTUDANTE.observacoes} caracteres.`;

  if (Object.keys(erros).length > 0 || anoLetivo === null) {
    return { erros, valores: null };
  }

  return {
    erros,
    valores: {
      nome,
      anoSerieId,
      turma,
      anoLetivo,
      necessidades,
      observacoes: observacoes || null,
    },
  };
}

/** Colunas de `alunos` (as necessidades vão para `aluno_deficiencias`). */
export function paraColunas(v: EstudanteValido) {
  return {
    nome_completo: v.nome,
    ano_serie_id: v.anoSerieId,
    turma: v.turma,
    ano_letivo: v.anoLetivo,
    observacoes: v.observacoes,
  };
}
