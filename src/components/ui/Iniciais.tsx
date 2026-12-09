import { iniciais } from "@/lib/estudantes/iniciais";

const medidas = {
  pequeno: "size-11 text-base",
  grande: "size-16 text-2xl",
} as const;

/**
 * Círculo com as iniciais do estudante. É enfeite: o nome aparece ao lado, então
 * leitores de tela pulam o círculo. Azul sobre azul-claro: 6,96:1.
 */
export function Iniciais({
  nome,
  tamanho = "pequeno",
}: {
  nome: string;
  tamanho?: keyof typeof medidas;
}) {
  return (
    <span
      aria-hidden="true"
      data-parte="iniciais"
      className={`inline-flex shrink-0 items-center justify-center rounded-full bg-azul-claro font-bold text-azul ${medidas[tamanho]}`}
    >
      {iniciais(nome)}
    </span>
  );
}
