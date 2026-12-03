import { useId, type ComponentProps } from "react";
import { MensagemDeErro } from "./CampoSelecao";

type Props = Omit<ComponentProps<"textarea">, "id"> & {
  rotulo: string;
  erro?: string;
  ajuda?: string;
  id?: string;
};

/** Área de texto com rótulo visível, ajuda e erro (mesmo padrão do CampoTexto). */
export function AreaTexto({ rotulo, erro, ajuda, id, className = "", ...resto }: Props) {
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
      <textarea
        id={idCampo}
        aria-invalid={erro ? true : undefined}
        aria-describedby={descritoPor}
        className={[
          "min-h-28 w-full rounded-lg border-2 bg-branco px-3 py-2 text-base text-texto",
          erro ? "border-vermelho" : "border-borda",
          className,
        ].join(" ")}
        {...resto}
      />
      {erro && <MensagemDeErro id={idErro}>{erro}</MensagemDeErro>}
    </div>
  );
}
