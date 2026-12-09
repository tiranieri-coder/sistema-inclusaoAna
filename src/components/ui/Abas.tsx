import Link from "next/link";

/** `id`: só quando outro componente precisa levar o foco a esta aba. */
export type Aba = { rotulo: string; href: string; atual: boolean; id?: string };

/**
 * Abas que mudam o endereço (cada aba é um link). Por isso não usam o padrão
 * role="tablist": são navegação, com aria-current="page" na aba aberta.
 * A aba aberta se distingue sem depender só da cor: traço embaixo e texto em negrito.
 */
export function Abas({ rotulo, abas }: { rotulo: string; abas: Aba[] }) {
  return (
    <nav aria-label={rotulo} className="w-full border-b-2 border-linha">
      <ul role="list" className="-mb-0.5 flex flex-wrap gap-x-2">
        {abas.map((aba) => (
          <li key={aba.href}>
            <Link
              id={aba.id}
              href={aba.href}
              scroll={false}
              aria-current={aba.atual ? "page" : undefined}
              className={[
                "inline-flex min-h-11 items-center rounded-t-lg border-b-[3px] px-4 text-base",
                aba.atual
                  ? "border-azul bg-azul-claro font-bold text-texto"
                  : "border-transparente font-semibold text-azul transition-colors hover:bg-azul-claro",
              ].join(" ")}
            >
              {aba.rotulo}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
