import { useId, type SelectHTMLAttributes } from "react";

export type Opcao = { valor: string; rotulo: string };

type Props = Omit<SelectHTMLAttributes<HTMLSelectElement>, "id" | "children"> & {
  rotulo: string;
  opcoes: Opcao[];
  /** Primeira opção, de valor vazio (ex.: "Todas"). Omita para não ter opção vazia. */
  opcaoVazia?: string;
  id?: string;
};

/** Campo de seleção com rótulo visível, no mesmo padrão do CampoTexto. */
export function CampoSelecao({
  rotulo,
  opcoes,
  opcaoVazia,
  id,
  className = "",
  ...resto
}: Props) {
  const idGerado = useId();
  const idCampo = id ?? idGerado;

  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <label htmlFor={idCampo} className="font-semibold text-texto">
        {rotulo}
      </label>
      <div className="relative">
        <select
          id={idCampo}
          className={[
            "min-h-11 w-full min-w-0 appearance-none truncate rounded-lg border-2 border-borda bg-branco py-2 pr-10 pl-3 text-base text-texto",
            "disabled:cursor-not-allowed disabled:border-linha disabled:text-texto-suave",
            className,
          ].join(" ")}
          {...resto}
        >
          {opcaoVazia !== undefined && <option value="">{opcaoVazia}</option>}
          {opcoes.map((o) => (
            <option key={o.valor} value={o.valor}>
              {o.rotulo}
            </option>
          ))}
        </select>
        <svg
          aria-hidden="true"
          viewBox="0 0 20 20"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="pointer-events-none absolute top-1/2 right-3 size-5 -translate-y-1/2 text-texto"
        >
          <path d="m5 8 5 5 5-5" />
        </svg>
      </div>
    </div>
  );
}
