import { useId, type ComponentProps } from "react";

export type Opcao = { valor: string; rotulo: string };
export type GrupoDeOpcoes = { rotulo: string; opcoes: Opcao[] };

type Props = Omit<ComponentProps<"select">, "id" | "children"> & {
  rotulo: string;
  /** Opções soltas. */
  opcoes?: Opcao[];
  /** Opções agrupadas (<optgroup>), depois das soltas. */
  grupos?: GrupoDeOpcoes[];
  /** Primeira opção, de valor vazio (ex.: "Todas"). Omita para não ter opção vazia. */
  opcaoVazia?: string;
  /** Mensagem de erro; quando presente, o campo fica marcado como inválido. */
  erro?: string;
  ajuda?: string;
  id?: string;
};

/** Campo de seleção com rótulo visível, no mesmo padrão do CampoTexto. */
export function CampoSelecao({
  rotulo,
  opcoes = [],
  grupos = [],
  opcaoVazia,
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
    <div className="flex min-w-0 flex-col gap-1.5">
      <label htmlFor={idCampo} className="font-semibold text-texto">
        {rotulo}
      </label>
      {ajuda && (
        <p id={idAjuda} className="text-sm text-texto-suave">
          {ajuda}
        </p>
      )}
      <div className="relative">
        <select
          id={idCampo}
          aria-invalid={erro ? true : undefined}
          aria-describedby={descritoPor}
          className={[
            "min-h-11 w-full min-w-0 appearance-none truncate rounded-lg border-2 bg-branco py-2 pr-10 pl-3 text-base text-texto",
            erro ? "border-vermelho" : "border-borda",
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
          {grupos.map((g) => (
            <optgroup key={g.rotulo} label={g.rotulo}>
              {g.opcoes.map((o) => (
                <option key={o.valor} value={o.valor}>
                  {o.rotulo}
                </option>
              ))}
            </optgroup>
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
      {erro && <MensagemDeErro id={idErro}>{erro}</MensagemDeErro>}
    </div>
  );
}

/** Mensagem de erro de um campo (mesmo visual do CampoTexto). */
export function MensagemDeErro({ id, children }: { id: string; children: React.ReactNode }) {
  return (
    <p id={id} className="flex items-start gap-1.5 text-sm font-semibold text-vermelho">
      <span aria-hidden="true">!</span>
      <span>{children}</span>
    </p>
  );
}
