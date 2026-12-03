type Props = {
  /** Texto lido por leitores de tela (e mostrado, se `mostrarTexto`). */
  texto?: string;
  mostrarTexto?: boolean;
  tamanho?: "pequeno" | "normal";
  /** Dentro de um botão que já diz o que está acontecendo: só o desenho. */
  decorativo?: boolean;
};

export function Carregando({
  texto = "Carregando…",
  mostrarTexto = false,
  tamanho = "normal",
  decorativo = false,
}: Props) {
  const medida = tamanho === "pequeno" ? "size-4 border-2" : "size-8 border-4";
  const roda = (
    <span
      aria-hidden="true"
      className={`${medida} inline-block shrink-0 animate-spin rounded-full border-atual border-r-transparente`}
    />
  );

  if (decorativo) return roda;

  return (
    <div role="status" className="flex items-center gap-3 text-texto-suave">
      <span className="text-azul">{roda}</span>
      <span className={mostrarTexto ? "" : "sr-only"}>{texto}</span>
    </div>
  );
}
