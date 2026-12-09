/**
 * Iniciais para o círculo ao lado do nome do estudante: primeira letra do primeiro
 * nome e primeira letra do último. Um nome só dá uma letra; sem nome, "?".
 *
 * Nome colado de outro lugar pode trazer sujeira que não se vê: por isso o acento
 * decomposto é juntado à letra (NFC) e o que vem antes da primeira letra de cada
 * palavra sem ser letra (pontuação, caractere invisível, marca solta) é descartado.
 */
const SUJEIRA_NO_COMECO = /^[\p{P}\p{C}\p{M}\p{Z}]+/u;

export function iniciais(nome: string): string {
  const letras = nome
    .normalize("NFC")
    .split(/\s+/)
    // Array.from separa por ponto de código: um emoji ou letra rara sai inteiro.
    .map((palavra) => Array.from(palavra.replace(SUJEIRA_NO_COMECO, ""))[0] ?? "")
    .filter(Boolean);
  if (letras.length === 0) return "?";
  const par = letras.length === 1 ? letras[0] : letras[0] + letras[letras.length - 1];
  return par.toLocaleUpperCase("pt-BR");
}
