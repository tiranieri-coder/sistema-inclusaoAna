import { useId } from "react";
import { MensagemDeErro } from "./CampoSelecao";

export type ItemDeMarcar = { valor: string; rotulo: string; detalhe?: string };

type Props = {
  legenda: string;
  ajuda?: string;
  erro?: string;
  /** Nome enviado no formulário (um valor por caixa marcada). */
  nome: string;
  itens: ItemDeMarcar[];
  marcados: string[];
  aoMudar: (marcados: string[]) => void;
  /** Texto quando não há nenhum item para marcar. */
  textoVazio?: string;
  id?: string;
};

/** Grupo de caixas de marcar (fieldset + legenda), cada linha com 44 px de altura. */
export function CaixasDeMarcar({
  legenda,
  ajuda,
  erro,
  nome,
  itens,
  marcados,
  aoMudar,
  textoVazio = "Nenhuma opção disponível.",
  id,
}: Props) {
  const idGerado = useId();
  const idGrupo = id ?? idGerado;
  const idAjuda = `${idGrupo}-ajuda`;
  const idErro = `${idGrupo}-erro`;
  const descritoPor =
    [ajuda ? idAjuda : null, erro ? idErro : null].filter(Boolean).join(" ") ||
    undefined;

  function alternar(valor: string, marcar: boolean) {
    aoMudar(marcar ? [...marcados, valor] : marcados.filter((v) => v !== valor));
  }

  return (
    <fieldset
      id={idGrupo}
      tabIndex={-1}
      aria-describedby={descritoPor}
      aria-invalid={erro ? true : undefined}
      className="flex min-w-0 flex-col gap-1.5 outline-none"
    >
      <legend className="mb-1.5 font-semibold text-texto">{legenda}</legend>
      {ajuda && (
        <p id={idAjuda} className="text-sm text-texto-suave">
          {ajuda}
        </p>
      )}
      {itens.length === 0 ? (
        <p className="text-texto-suave">{textoVazio}</p>
      ) : (
        <ul role="list" className="grid gap-x-6 sm:grid-cols-2">
          {itens.map((item) => {
            const idCaixa = `${idGrupo}-${item.valor}`;
            return (
              <li key={item.valor}>
                <label
                  htmlFor={idCaixa}
                  className="flex min-h-11 cursor-pointer items-center gap-3 py-1 text-texto"
                >
                  <input
                    id={idCaixa}
                    type="checkbox"
                    name={nome}
                    value={item.valor}
                    checked={marcados.includes(item.valor)}
                    onChange={(e) => alternar(item.valor, e.target.checked)}
                    className="size-5 shrink-0 accent-azul"
                  />
                  <span className="min-w-0 break-words">
                    {item.rotulo}
                    {item.detalhe && (
                      <span className="text-texto-suave"> {item.detalhe}</span>
                    )}
                  </span>
                </label>
              </li>
            );
          })}
        </ul>
      )}
      {erro && <MensagemDeErro id={idErro}>{erro}</MensagemDeErro>}
    </fieldset>
  );
}
