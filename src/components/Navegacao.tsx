"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const ITENS = [{ href: "/estudantes", rotulo: "Estudantes" }] as const;

export function Navegacao() {
  const caminho = usePathname();

  return (
    <nav aria-label="Principal" className="-mx-1 overflow-x-auto">
      <ul className="flex gap-1 px-1">
        {ITENS.map((item) => {
          const ativo =
            caminho === item.href || caminho.startsWith(`${item.href}/`);
          return (
            <li key={item.href}>
              <Link
                href={item.href}
                // "page" só na própria página; dentro dela (ex.: ficha), "true".
                aria-current={caminho === item.href ? "page" : ativo ? "true" : undefined}
                className={[
                  "inline-flex min-h-11 items-center border-b-4 px-3 font-semibold text-azul transition-colors",
                  ativo
                    ? "border-azul"
                    : "border-transparente hover:border-linha",
                ].join(" ")}
              >
                {item.rotulo}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
