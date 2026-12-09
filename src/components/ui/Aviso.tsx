import type { ReactNode } from "react";

type Tipo = "informacao" | "atencao" | "erro" | "sucesso";

const estilos: Record<Tipo, string> = {
  informacao: "bg-azul-claro border-azul text-texto",
  sucesso: "bg-azul-claro border-azul text-texto",
  atencao: "bg-amarelo border-texto text-texto",
  erro: "bg-vermelho-claro border-vermelho text-texto",
};

const rotulo: Record<Tipo, string> = {
  informacao: "Informação",
  sucesso: "Pronto",
  atencao: "Atenção",
  erro: "Erro",
};

const icone: Record<Tipo, ReactNode> = {
  informacao: <path d="M12 8h.01M11 12h1v5h1" />,
  sucesso: <path d="m8 12.5 3 3 5-6" />,
  atencao: <path d="M12 8v5m0 3h.01" />,
  erro: <path d="m9 9 6 6m0-6-6 6" />,
};

type Props = {
  tipo?: Tipo;
  titulo?: string;
  children: ReactNode;
  /**
   * Avisos que surgem depois de uma ação (erro de formulário, confirmação)
   * devem ser anunciados por leitores de tela.
   */
  anunciar?: boolean;
  id?: string;
};

export function Aviso({
  tipo = "informacao",
  titulo,
  children,
  anunciar = false,
  id,
}: Props) {
  const papel = anunciar ? (tipo === "erro" ? "alert" : "status") : undefined;
  const corIcone = tipo === "erro" ? "text-vermelho" : tipo === "atencao" ? "text-texto" : "text-azul";

  return (
    <div
      id={id}
      role={papel}
      className={`flex animate-aviso gap-3 rounded-lg border-l-4 px-4 py-3 ${estilos[tipo]}`}
    >
      <svg
        aria-hidden="true"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        className={`mt-0.5 size-5 shrink-0 ${corIcone}`}
      >
        <circle cx="12" cy="12" r="9" />
        {icone[tipo]}
      </svg>
      <div className="min-w-0 break-words">
        <span className="sr-only">{rotulo[tipo]}: </span>
        {titulo && <p className="font-semibold">{titulo}</p>}
        <div>{children}</div>
      </div>
    </div>
  );
}
