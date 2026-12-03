"use client";

import type { Ref } from "react";

export type ErroDoResumo = { idCampo: string; rotulo: string; mensagem: string };

/**
 * Resumo dos erros no topo do formulário. Cada item leva o foco ao campo.
 * Recebe o foco quando aparece (quem chama passa a ref e chama focus()).
 */
export function ResumoDeErros({
  mensagem,
  erros,
  ref,
}: {
  mensagem: string;
  erros: ErroDoResumo[];
  ref?: Ref<HTMLDivElement>;
}) {
  return (
    <div
      ref={ref}
      tabIndex={-1}
      role="alert"
      className="flex flex-col gap-2 rounded-lg border-l-4 border-vermelho bg-vermelho-claro px-4 py-3 text-texto outline-none"
    >
      <p className="font-semibold">
        <span className="sr-only">Erro: </span>
        {mensagem}
      </p>
      {erros.length > 0 && (
        <ul role="list" className="flex flex-col">
          {erros.map((e) => (
            <li key={e.idCampo}>
              <a
                href={`#${e.idCampo}`}
                onClick={(evento) => {
                  evento.preventDefault();
                  document.getElementById(e.idCampo)?.focus();
                }}
                // Ocupa a linha inteira, com pelo menos 44 px de altura (alvo de toque).
                className="flex min-h-11 w-full items-center py-1 font-semibold break-words text-vermelho-escuro underline underline-offset-2"
              >
                {e.rotulo}: {e.mensagem}
              </a>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
