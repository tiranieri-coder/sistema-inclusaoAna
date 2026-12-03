import type { ButtonHTMLAttributes } from "react";
import { Carregando } from "./Carregando";

type Variante = "primario" | "secundario" | "destrutivo";

const estilos: Record<Variante, string> = {
  primario:
    "bg-azul text-branco border-azul hover:bg-azul-escuro hover:border-azul-escuro",
  secundario:
    "bg-branco text-azul border-azul hover:bg-azul-claro",
  destrutivo:
    "bg-vermelho text-branco border-vermelho hover:bg-vermelho-escuro hover:border-vermelho-escuro",
};

export const classesBotao = (variante: Variante = "primario", extra = "") =>
  [
    "inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border-2 px-5 py-2",
    "text-base font-semibold leading-tight transition-colors",
    "disabled:cursor-not-allowed disabled:opacity-70",
    estilos[variante],
    extra,
  ].join(" ");

type Props = ButtonHTMLAttributes<HTMLButtonElement> & {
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
