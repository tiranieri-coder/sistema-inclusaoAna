import type { Metadata } from "next";
import { Suspense } from "react";
import { Aviso } from "@/components/ui/Aviso";
import { BotaoTentarDeNovo } from "@/components/ui/BotaoTentarDeNovo";
import { Cartao } from "@/components/ui/Cartao";
import { Carregando } from "@/components/ui/Carregando";
import { hojeEmBrasilia } from "@/lib/datas";
import { carregarOpcoesCadastro } from "@/lib/estudantes/dados";
import { enderecoDaLista, lerFiltros, montarQuery } from "@/lib/estudantes/filtros";
import { FormularioEstudante } from "../FormularioEstudante";
import { LinkVoltar } from "../LinkVoltar";

export const metadata: Metadata = { title: "Cadastrar estudante" };

// O layout da área logada omite esta página para quem não está liberado.
// Toda página em (area-logada) precisa desta linha (ver o layout).
export const instant = false;

/**
 * Cadastro de estudante novo. Este segmento fixo ("novo") tem prioridade sobre
 * /estudantes/[id] no Next, então "novo" nunca é tratado como id.
 */
export default function PaginaNovoEstudante({ searchParams }: PageProps<"/estudantes/novo">) {
  return (
    <Suspense
      fallback={
        <div className="flex justify-center py-12">
          <Carregando texto="Carregando o formulário…" mostrarTexto />
        </div>
      }
    >
      <ConteudoNovo searchParams={searchParams} />
    </Suspense>
  );
}

async function ConteudoNovo({ searchParams }: Pick<PageProps<"/estudantes/novo">, "searchParams">) {
  const parametros = await searchParams;
  const filtros = lerFiltros(parametros);
  const opcoes = await carregarOpcoesCadastro();

  if (opcoes.situacao === "sem-acesso") return null;

  return (
    <div className="flex animate-entrada flex-col gap-6">
      <div>
        <LinkVoltar href={enderecoDaLista(filtros)} />
      </div>
      <h1 className="text-2xl font-bold text-texto sm:text-3xl">Cadastrar estudante</h1>

      {opcoes.situacao === "erro" ? (
        <div className="flex flex-col items-start gap-4">
          <Aviso tipo="erro" anunciar>
            Não foi possível carregar o formulário. Tente de novo.
          </Aviso>
          <BotaoTentarDeNovo />
        </div>
      ) : (
        <Cartao>
          <FormularioEstudante
            modo="novo"
            inicial={{
              nome: "",
              anoSerieId: "",
              turma: "",
              // No cadastro novo, o ano letivo vem com o ano atual (em Brasília).
              anoLetivo: hojeEmBrasilia().slice(0, 4),
              necessidades: [],
              observacoes: "",
            }}
            opcoes={opcoes.dados}
            filtros={montarQuery(filtros)}
          />
        </Cartao>
      )}
    </div>
  );
}
