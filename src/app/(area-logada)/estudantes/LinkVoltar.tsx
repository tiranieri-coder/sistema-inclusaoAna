import Link from "next/link";

/** "Voltar para a lista", levando os filtros da lista no endereço. */
export function LinkVoltar({ href }: { href: string }) {
  return (
    <Link
      href={href}
      className="inline-flex min-h-11 items-center gap-2 font-semibold text-azul underline underline-offset-4 hover:text-azul-escuro"
    >
      <svg
        aria-hidden="true"
        viewBox="0 0 20 20"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="size-5"
      >
        <path d="M12 5 7 10l5 5" />
      </svg>
      Voltar para a lista
    </Link>
  );
}
