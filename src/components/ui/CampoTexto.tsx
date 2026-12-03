import { useId, type InputHTMLAttributes } from "react";

type Props = Omit<InputHTMLAttributes<HTMLInputElement>, "id"> & {
  rotulo: string;
  /** Mensagem de erro do campo; quando presente, o campo fica marcado como inválido. */
  erro?: string;
  /** Texto de ajuda abaixo do rótulo. */
  ajuda?: string;
  id?: string;
};

export function CampoTexto({
  rotulo,
  erro,
  ajuda,
  id,
  className = "",
  ...resto
}: Props) {
  const idGerado = useId();
  const idCampo = id ?? idGerado;
  const idAjuda = `${idCampo}-ajuda`;
  const idErro = `${idCampo}-erro`;
  const descritoPor =
    [ajuda ? idAjuda : null, erro ? idErro : null].filter(Boolean).join(" ") ||
    undefined;

  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={idCampo} className="font-semibold text-texto">
        {rotulo}
      </label>
      {ajuda && (
        <p id={idAjuda} className="text-sm text-texto-suave">
          {ajuda}
        </p>
      )}
      <input
        id={idCampo}
        aria-invalid={erro ? true : undefined}
        aria-describedby={descritoPor}
        className={[
          "min-h-11 w-full rounded-lg border-2 bg-branco px-3 py-2 text-base text-texto",
          erro ? "border-vermelho" : "border-borda",
          className,
        ].join(" ")}
        {...resto}
      />
      {erro && (
        <p id={idErro} className="flex items-start gap-1.5 text-sm font-semibold text-vermelho">
          <span aria-hidden="true">!</span>
          <span>{erro}</span>
        </p>
      )}
    </div>
  );
}
