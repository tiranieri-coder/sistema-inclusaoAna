import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Aviso } from "@/components/ui/Aviso";
import { BotaoTentarDeNovo } from "@/components/ui/BotaoTentarDeNovo";
import { Cartao } from "@/components/ui/Cartao";
import { Carregando } from "@/components/ui/Carregando";
import { Etiqueta } from "@/components/ui/Etiqueta";
import { carregarEstudante } from "@/lib/estudantes/dados";
import { enderecoDaLista, lerFiltros } from "@/lib/estudantes/filtros";
import { textoAnoTurma } from "@/lib/estudantes/tipos";

export const metadata: Metadata = { title: "Ficha do estudante" };

// O layout da área logada omite esta página para quem não está liberado.
// Toda página em (area-logada) precisa desta linha (ver o layout).
export const instant = false;

/** Ficha mínima. As abas (dados, adaptações, PAEE...) chegam na O3. */
export default function PaginaFicha({ params, searchParams }: PageProps<"/estudantes/[id]">) {
  return (
    <Suspense
      fallback={
        <div className="flex justify-center py-12">
          <Carregando texto="Carregando a ficha…" mostrarTexto />
        </div>
      }
    >
      <Ficha params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function Ficha({ params, searchParams }: PageProps<"/estudantes/[id]">) {
  const [{ id }, parametros] = await Promise.all([params, searchParams]);
  // Os filtros da lista vêm junto na URL da ficha, para voltar à mesma lista.
  const voltar = enderecoDaLista(lerFiltros(parametros));
  const resultado = await carregarEstudante(id);

  if (resultado.situacao === "sem-acesso") return null;

  if (resultado.situacao === "erro") {
    return (
      <div className="flex flex-col items-start gap-6">
        <LinkVoltar href={voltar} />
        <h1 className="text-2xl font-bold text-texto sm:text-3xl">Ficha do estudante</h1>
        <Aviso tipo="erro" anunciar>
          Não foi possível carregar este estudante. Tente de novo.
        </Aviso>
        <BotaoTentarDeNovo />
      </div>
    );
  }

  const estudante = resultado.dados;

  if (!estudante) {
    return (
      <div className="flex flex-col items-start gap-6">
        <LinkVoltar href={voltar} />
        <Cartao className="flex w-full flex-col gap-3">
          <h1 className="text-2xl font-bold text-texto">Estudante não encontrado</h1>
          <p className="text-texto">
            Confira o endereço ou procure o estudante na lista.
          </p>
        </Cartao>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-start gap-6">
      <LinkVoltar href={voltar} />

      <div className="flex flex-col gap-2">
        <h1 className="text-2xl font-bold break-words text-texto sm:text-3xl">
          {estudante.nome}
        </h1>
        {!estudante.ativo && (
          <div>
            <Etiqueta tipo="arquivado">Arquivado</Etiqueta>
          </div>
        )}
      </div>

      <Cartao className="w-full">
        <dl className="grid gap-5 sm:grid-cols-2">
          <Item rotulo="Ano/série e turma">{textoAnoTurma(estudante)}</Item>
          <Item rotulo="Ano letivo">{estudante.anoLetivo}</Item>
          <Item rotulo="Necessidades" largo>
            {estudante.necessidades.length > 0 ? (
              <ul role="list" className="flex flex-wrap gap-2">
                {estudante.necessidades.map((n) => (
                  <li key={n.id}>
                    <Etiqueta>{n.nome}</Etiqueta>
                  </li>
                ))}
              </ul>
            ) : (
              <span className="text-texto-suave">Sem necessidade cadastrada</span>
            )}
          </Item>
        </dl>
      </Cartao>

      <div className="w-full">
        <Aviso tipo="atencao">As outras informações deste estudante chegam em breve.</Aviso>
      </div>
    </div>
  );
}

function Item({
  rotulo,
  largo = false,
  children,
}: {
  rotulo: string;
  largo?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div className={`flex flex-col gap-1 ${largo ? "sm:col-span-2" : ""}`}>
      <dt className="text-sm font-semibold text-texto-suave">{rotulo}</dt>
      <dd className="text-lg text-texto">{children}</dd>
    </div>
  );
}

function LinkVoltar({ href }: { href: string }) {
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
