import type { ReactNode } from "react";
import { BotaoSair } from "./BotaoSair";
import { Marca } from "./Marca";
import { Navegacao } from "./Navegacao";

/** Cabeçalho azul + navegação + conteúdo da área logada. */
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
      <header className="sobre-azul bg-azul text-branco">
        <div className="mx-auto flex w-full max-w-5xl flex-wrap items-center justify-between gap-x-6 gap-y-3 px-4 py-3 sm:px-6">
          <Marca />
          <div className="flex min-w-0 items-center gap-3">
            <p className="min-w-0 text-sm break-words">
              <span className="sr-only">Você entrou como </span>
              <span className="font-semibold">{nome}</span>
            </p>
            <BotaoSair sobreAzul />
          </div>
        </div>
        <div className="bg-azul-escuro">
          <div className="mx-auto w-full max-w-5xl px-4 sm:px-6">
            <Navegacao />
          </div>
        </div>
      </header>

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
