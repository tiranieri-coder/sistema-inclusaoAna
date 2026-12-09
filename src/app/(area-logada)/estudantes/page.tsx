import type { Metadata } from "next";
import { Suspense } from "react";
import { Aviso } from "@/components/ui/Aviso";
import { BotaoTentarDeNovo } from "@/components/ui/BotaoTentarDeNovo";
import { Cartao } from "@/components/ui/Cartao";
import { Carregando } from "@/components/ui/Carregando";
import { AvisoDaUrl } from "@/components/AvisoDaUrl";
import { TempoReal } from "@/components/TempoReal";
import { carregarListaDeEstudantes } from "@/lib/estudantes/dados";
import { LinkCadastrar, LinkCadastrarSemFiltros } from "./LinkCadastrar";
import { assinatura } from "./assinatura";
import { ListaEstudantes } from "./ListaEstudantes";

const TABELAS_DA_LISTA = [
  "alunos",
  "aluno_matriculas",
  "aluno_deficiencias",
  "anos_series",
  "deficiencias",
];

export const metadata: Metadata = { title: "Estudantes" };

// O layout da área logada omite esta página para quem não está liberado.
// Toda página em (area-logada) precisa desta linha (ver o layout).
export const instant = false;

export default function PaginaEstudantes() {
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-2xl font-bold text-texto sm:text-3xl">Estudantes</h1>
        <Suspense fallback={<LinkCadastrarSemFiltros />}>
          <LinkCadastrar />
        </Suspense>
      </div>
      <Suspense fallback={null}>
        <AvisoDaUrl avisos={{ excluido: { tipo: "sucesso", texto: "Estudante excluído." } }} />
      </Suspense>

      <Suspense
        fallback={
          <div className="flex justify-center py-12">
            <Carregando texto="Carregando os estudantes…" mostrarTexto />
          </div>
        }
      >
        <ConteudoDaLista />
      </Suspense>
    </div>
  );
}

async function ConteudoDaLista() {
  const resultado = await carregarListaDeEstudantes();

  // Não liberado ou sem conexão: o layout já mostra a tela certa; aqui, nada.
  if (resultado.situacao === "sem-acesso") return null;

  if (resultado.situacao === "erro") {
    return (
      <div className="flex animate-entrada flex-col items-start gap-4">
        <Aviso tipo="erro" anunciar>
          Não foi possível carregar os estudantes. Tente de novo.
        </Aviso>
        <BotaoTentarDeNovo />
      </div>
    );
  }

  // Tempo real: o TempoReal fica sempre na mesma posição (primeiro filho), para não ser
  // recriado quando a lista passa de vazia para cheia.
  const tempoReal = (
    <TempoReal
      tabelas={TABELAS_DA_LISTA}
      assinatura={assinatura(resultado.dados)}
      mensagem="A lista foi atualizada."
    />
  );

  // O contêiner animado é o mesmo nos dois casos (lista vazia ou não) e fica sempre na
  // mesma posição: a entrada toca uma vez, e não de novo quando a lista muda.
  return (
    <>
      {tempoReal}
      <div className="animate-entrada">
        {resultado.dados.estudantes.length === 0 ? (
          <Cartao className="flex flex-col items-center gap-3 py-12 text-center">
            <IconeEstudantes />
            <p className="text-lg font-semibold text-texto">
              Ainda não há estudantes cadastrados.
            </p>
            <p className="max-w-sm text-texto-suave">
              Quando um estudante for cadastrado, ele aparece aqui.
            </p>
            <LinkCadastrarSemFiltros />
          </Cartao>
        ) : (
          <ListaEstudantes dados={resultado.dados} />
        )}
      </div>
    </>
  );
}

function IconeEstudantes() {
  return (
    <svg aria-hidden="true" viewBox="0 0 48 48" fill="none" className="size-14 text-azul">
      <circle cx="18" cy="16" r="6" stroke="currentColor" strokeWidth="3" />
      <circle cx="33" cy="19" r="4.5" stroke="currentColor" strokeWidth="3" />
      <path
        d="M7 38c0-6.6 4.9-11 11-11s11 4.4 11 11M28 30.5c1.5-1.5 3.4-2.5 5.5-2.5 4.4 0 7.5 3.5 7.5 8"
        stroke="currentColor"
        strokeWidth="3"
        strokeLinecap="round"
      />
    </svg>
  );
}
