import type { ComponentProps } from "react";
import { Carregando } from "./Carregando";

type Variante = "primario" | "secundario" | "destrutivo" | "perigoSecundario";

const estilos: Record<Variante, string> = {
  primario:
    "bg-azul text-branco border-azul hover:bg-azul-escuro hover:border-azul-escuro",
  secundario:
    "bg-branco text-azul border-azul hover:bg-azul-claro",
  destrutivo:
    "bg-vermelho text-branco border-vermelho hover:bg-vermelho-escuro hover:border-vermelho-escuro",
  /** Ação de perigo que só abre uma confirmação (ex.: "Excluir" numa lista). */
  perigoSecundario:
    "bg-branco text-vermelho-escuro border-vermelho hover:bg-vermelho-claro",
};

export const classesBotao = (variante: Variante = "primario", extra = "") =>
  [
    "inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border-2 px-5 py-2",
    "text-base font-semibold leading-tight",
    // O Tailwind 4 afunda o botão pela propriedade `scale` (não por `transform`).
    // Só afunda para quem não pediu "reduzir movimento".
    "transition-[color,background-color,border-color,scale] duration-150 motion-safe:active:scale-[0.98]",
    // Enquanto está afundado, o botão fica menor que a área onde a pessoa apertou: quem
    // aperta bem na borda soltaria o clique fora dele. Esta área invisível, só durante o
    // aperto, cobre o tamanho original.
    "relative active:after:absolute active:after:-inset-[3%] active:after:content-['']",
    "disabled:cursor-not-allowed disabled:opacity-70 disabled:active:scale-100",
    estilos[variante],
    extra,
  ].join(" ");

type Props = ComponentProps<"button"> & {
  variante?: Variante;
  /** Mostra o indicador e desativa o botão enquanto a ação acontece. */
  ocupado?: boolean;
  textoOcupado?: string;
};

export function Botao({
  variante = "primario",
  ocupado = false,
  textoOcupado,
  className = "",
  children,
  disabled,
  type = "button",
  ...resto
}: Props) {
  return (
    <button
      type={type}
      className={classesBotao(variante, className)}
      disabled={disabled || ocupado}
      aria-busy={ocupado || undefined}
      {...resto}
    >
      {ocupado ? (
        <>
          <Carregando tamanho="pequeno" decorativo />
          <span>{textoOcupado ?? children}</span>
        </>
      ) : (
        children
      )}
    </button>
  );
}
