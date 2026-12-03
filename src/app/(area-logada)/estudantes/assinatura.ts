/**
 * Resumo curto dos dados que o servidor desenhou (FNV-1a de 32 bits sobre o JSON).
 * O componente TempoReal compara o resumo antes e depois de uma busca para anunciar
 * "foi atualizada" só quando algo mudou de verdade. Não é segurança, só comparação.
 */
export function assinatura(valor: unknown): string {
  const texto = JSON.stringify(valor) ?? "";
  let h = 0x811c9dc5;
  for (let i = 0; i < texto.length; i++) {
    h ^= texto.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return `${texto.length.toString(36)}-${h.toString(36)}`;
}
