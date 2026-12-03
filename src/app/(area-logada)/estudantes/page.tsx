import type { Metadata } from "next";
import { Cartao } from "@/components/ui/Cartao";

export const metadata: Metadata = { title: "Estudantes" };

// O layout da área logada omite esta página para quem não está liberado.
// Toda página em (area-logada) precisa desta linha (ver o layout).
export const instant = false;

// Página inicial provisória. A lista real chega na tarefa O2.
export default function PaginaEstudantes() {
  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-2xl font-bold text-texto sm:text-3xl">Estudantes</h1>

      <Cartao className="flex flex-col items-center gap-3 py-12 text-center">
        <svg
          aria-hidden="true"
          viewBox="0 0 48 48"
          fill="none"
          className="size-14 text-azul"
        >
          <circle cx="18" cy="16" r="6" stroke="currentColor" strokeWidth="3" />
          <circle cx="33" cy="19" r="4.5" stroke="currentColor" strokeWidth="3" />
          <path
            d="M7 38c0-6.6 4.9-11 11-11s11 4.4 11 11M28 30.5c1.5-1.5 3.4-2.5 5.5-2.5 4.4 0 7.5 3.5 7.5 8"
            stroke="currentColor"
            strokeWidth="3"
            strokeLinecap="round"
          />
        </svg>
        <p className="text-lg font-semibold text-texto">
          A lista de estudantes aparece aqui
        </p>
        <p className="max-w-sm text-texto-suave">
          Em breve você poderá ver e cadastrar os estudantes atendidos no AEE.
        </p>
      </Cartao>
    </div>
  );
}
