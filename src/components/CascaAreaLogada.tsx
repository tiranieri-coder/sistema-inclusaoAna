import type { ReactNode } from "react";
import { BotaoSair } from "./BotaoSair";
import { Cabecalho } from "./Cabecalho";
import { Navegacao } from "./Navegacao";

/** Cabeçalho (marca, menu, quem entrou, "Sair") + conteúdo da área logada. */
export function CascaAreaLogada({
  nome,
  children,
}: {
  nome: string;
  children: ReactNode;
}) {
  return (
    <div className="flex flex-1 flex-col">
      <a
        href="#conteudo"
        className="sr-only z-50 rounded-lg bg-amarelo px-4 py-3 font-semibold text-texto focus:not-sr-only focus:absolute focus:left-4 focus:top-4"
      >
        Ir para o conteúdo
      </a>
      <Cabecalho>
        {/* Em tela estreita ocupa a linha de baixo inteira; a partir de 640 px, fica ao lado da marca. */}
        <div className="flex w-full min-w-0 flex-wrap items-center justify-between gap-x-4 gap-y-2 sm:w-auto sm:flex-1 sm:justify-end">
          <Navegacao />
          <div className="flex min-w-0 items-center gap-3">
            <p className="min-w-0 text-sm break-words text-texto-suave">
              <span className="sr-only">Você entrou como </span>
              <span className="font-semibold">{nome}</span>
            </p>
            <BotaoSair compacto />
          </div>
        </div>
      </Cabecalho>

      <main
        id="conteudo"
        tabIndex={-1}
        className="mx-auto w-full max-w-5xl flex-1 px-4 py-6 outline-none sm:px-6 sm:py-8"
      >
        {children}
      </main>
    </div>
  );
}
