/**
 * Iniciais para o círculo ao lado do nome do estudante: primeira letra do primeiro
 * nome e primeira letra do último. Um nome só dá uma letra; sem nome, "?".
 */
export function iniciais(nome: string): string {
  const palavras = nome.trim().split(/\s+/).filter(Boolean);
  if (palavras.length === 0) return "?";

  // Array.from separa por ponto de código: um emoji ou letra rara sai inteiro.
  const primeira = (palavra: string) => Array.from(palavra)[0] ?? "";
  const letras =
    palavras.length === 1
      ? primeira(palavras[0])
      : primeira(palavras[0]) + primeira(palavras[palavras.length - 1]);

  return letras.toLocaleUpperCase("pt-BR");
}
