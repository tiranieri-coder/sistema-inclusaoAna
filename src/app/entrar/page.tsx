import type { Metadata } from "next";
import { Suspense } from "react";
import { Aviso } from "@/components/ui/Aviso";
import { Cartao } from "@/components/ui/Cartao";
import { Marca } from "@/components/Marca";
import { DescartarAreaLogada } from "@/components/SaidaDaAreaLogada";
import { FormularioEntrada } from "./FormularioEntrada";

export const metadata: Metadata = { title: "Entrar" };

const AVISOS: Record<string, { tipo: "atencao" | "erro"; texto: string }> = {
  venceu: { tipo: "atencao", texto: "Sua entrada venceu, entre de novo." },
  link: { tipo: "erro", texto: "Esse link não vale mais. Peça um novo." },
};

export default function PaginaEntrar({ searchParams }: PageProps<"/entrar">) {
  return (
    <div className="flex flex-1 flex-col">
      {/* Chegou aqui sem recarregar, vindo da área logada: troca o documento inteiro. */}
      <DescartarAreaLogada />
      <header className="sobre-azul bg-azul text-branco">
        <div className="mx-auto w-full max-w-5xl px-4 py-4 sm:px-6">
          <Marca />
        </div>
      </header>

      <main
        id="conteudo"
        className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-4 py-8 sm:py-12"
      >
        <Cartao className="flex flex-col gap-6">
          <div className="flex flex-col gap-2">
            <h1 className="text-2xl font-bold text-texto">Entrar</h1>
            <p className="text-texto-suave">
              Use o e-mail cadastrado pela equipe de TI.
            </p>
          </div>

          <Suspense fallback={null}>
            <AvisoDaUrl searchParams={searchParams} />
          </Suspense>

          <FormularioEntrada />
        </Cartao>

        <p className="mt-6 text-center text-sm text-texto-suave">
          Ainda não tem acesso? Fale com a equipe de TI do colégio.
        </p>
      </main>
    </div>
  );
}

async function AvisoDaUrl({
  searchParams,
}: {
  searchParams: PageProps<"/entrar">["searchParams"];
}) {
  const { aviso } = await searchParams;
  const chave = typeof aviso === "string" ? aviso : undefined;
  // Só chaves próprias do objeto (nada herdado, como "constructor").
  const conteudo = chave && Object.hasOwn(AVISOS, chave) ? AVISOS[chave] : undefined;
  if (!conteudo) return null;
  return (
    <Aviso tipo={conteudo.tipo} anunciar>
      {conteudo.texto}
    </Aviso>
  );
}
