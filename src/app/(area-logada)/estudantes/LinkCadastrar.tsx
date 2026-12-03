"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { classesBotao } from "@/components/ui/Botao";
import { lerFiltros, montarQuery } from "@/lib/estudantes/filtros";

/** "Cadastrar estudante", levando os filtros atuais da lista (para voltar a ela). */
export function LinkCadastrar() {
  const query = montarQuery(lerFiltros(useSearchParams()));
  return <LinkCadastrarSemFiltros href={query ? `/estudantes/novo?${query}` : undefined} />;
}

export function LinkCadastrarSemFiltros({ href = "/estudantes/novo" }: { href?: string }) {
  return (
    <Link href={href} className={classesBotao("primario")}>
      <svg
        aria-hidden="true"
        viewBox="0 0 20 20"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.5"
        strokeLinecap="round"
        className="size-5"
      >
        <path d="M10 4v12M4 10h12" />
      </svg>
      Cadastrar estudante
    </Link>
  );
}
