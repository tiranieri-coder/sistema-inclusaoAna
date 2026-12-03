/**
 * Datas sem surpresa de fuso. Toda data da plataforma é mostrada no horário de
 * Brasília (America/Sao_Paulo), em qualquer computador.
 */

export const FUSO = "America/Sao_Paulo";

const formatoIso = new Intl.DateTimeFormat("en-CA", {
  timeZone: FUSO,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

const formatoBr = new Intl.DateTimeFormat("pt-BR", {
  timeZone: FUSO,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

/** "AAAA-MM-DD" de hoje em Brasília. */
export function hojeEmBrasilia(agora: Date = new Date()): string {
  return formatoIso.format(agora);
}

/** "AAAA-MM-DD" (em Brasília) de um timestamp vindo do banco. */
export function diaEmBrasilia(timestamp: string): string {
  return formatoIso.format(new Date(timestamp));
}

/** "dd/mm/aaaa" (em Brasília) de um timestamp vindo do banco. */
export function formatarData(timestamp: string): string {
  return formatoBr.format(new Date(timestamp));
}

/** "AAAA-MM-DD" existe no calendário? (recusa 2026-02-30, por exemplo) */
export function ehDiaValido(dia: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dia)) return false;
  const [ano, mes, d] = dia.split("-").map(Number);
  const data = new Date(Date.UTC(ano, mes - 1, d));
  return (
    data.getUTCFullYear() === ano &&
    data.getUTCMonth() === mes - 1 &&
    data.getUTCDate() === d
  );
}

/** Valor gravado no banco: o dia escolhido ao meio-dia de Brasília. */
export function diaParaGravar(dia: string): string {
  return `${dia}T12:00:00-03:00`;
}
