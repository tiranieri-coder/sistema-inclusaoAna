import type { ReactNode } from "react";

type Tipo = "necessidade" | "arquivado";

// Contrastes (texto sobre fundo): azul-escuro sobre azul-claro 9,76:1;
// texto sobre amarelo 10,89:1. Conferidos em docs/tarefas/O2-relatorio.md.
const estilos: Record<Tipo, string> = {
  necessidade: "border-azul bg-azul-claro text-azul-escuro",
  arquivado: "border-texto bg-amarelo text-texto",
};

/** Etiqueta curta (necessidade, "Arquivado"). Só texto: não é clicável. */
export function Etiqueta({
  tipo = "necessidade",
  children,
}: {
  tipo?: Tipo;
  children: ReactNode;
}) {
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-sm font-semibold leading-snug break-words ${estilos[tipo]}`}
    >
      {children}
    </span>
  );
}
