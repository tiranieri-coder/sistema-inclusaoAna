/** Nome da plataforma no cabeçalho. */
export function Marca() {
  return (
    <div className="flex min-w-0 items-center gap-3">
      <svg
        aria-hidden="true"
        viewBox="0 0 32 32"
        className="size-9 shrink-0"
      >
        <rect width="32" height="32" rx="8" className="fill-azul" />
        <circle cx="16" cy="10" r="3.5" className="fill-branco" />
        <path
          d="M8 15.5h16M16 15.5v9M11.5 25l4.5-5 4.5 5"
          className="stroke-branco"
          strokeWidth="2.6"
          strokeLinecap="round"
          strokeLinejoin="round"
          fill="none"
        />
        <rect x="6" y="27" width="20" height="2" rx="1" className="fill-amarelo" />
      </svg>
      <div className="min-w-0 leading-tight">
        <p className="text-lg font-bold text-texto">Plataforma de Inclusão</p>
        <p className="text-sm text-texto-suave">AEE · Colégio Ranieri</p>
      </div>
    </div>
  );
}
