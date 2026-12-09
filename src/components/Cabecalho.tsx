import type { ReactNode } from "react";
import { Marca } from "./Marca";

/**
 * Cabeçalho branco com a marca à esquerda. O que vier em `children` (menu, nome de
 * quem entrou, "Sair") fica à direita e desce para a linha de baixo em telas estreitas.
 */
export function Cabecalho({ children }: { children?: ReactNode }) {
  return (
    <header className="border-b border-linha bg-branco text-texto">
      <div className="mx-auto flex w-full max-w-5xl flex-wrap items-center justify-between gap-x-6 gap-y-2 px-4 py-3 sm:px-6">
        <Marca />
        {children}
      </div>
    </header>
  );
}
