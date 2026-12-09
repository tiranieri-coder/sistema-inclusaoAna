"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Botao } from "@/components/ui/Botao";
import { CampoSelecao } from "@/components/ui/CampoSelecao";
import { CampoTexto } from "@/components/ui/CampoTexto";
import { Cartao } from "@/components/ui/Cartao";
import { Etiqueta } from "@/components/ui/Etiqueta";
import { Iniciais } from "@/components/ui/Iniciais";
import { useFiltrosNaUrl } from "@/hooks/useFiltrosNaUrl";
import {
  FILTROS_PADRAO,
  SITUACOES,
  ajustarFiltros,
  estudantesDaSituacao,
  filtrarEstudantes,
  montarQuery,
  opcoesDeAno,
  opcoesDeTurma,
  temFiltro,
  temFiltroNoContador,
  textoContador,
  type Filtros,
} from "@/lib/estudantes/filtros";
import {
  ETAPAS,
  ehEtapa,
  textoAnoTurma,
  type DadosLista,
  type Estudante,
} from "@/lib/estudantes/tipos";

const ID_BUSCA = "busca-estudantes";

export function ListaEstudantes({ dados }: { dados: DadosLista }) {
  const ajustar = useCallback((f: Filtros) => ajustarFiltros(f, dados), [dados]);
  const { filtros, alterar: alterarNaUrl } = useFiltrosNaUrl(ajustar);
  const [interagiu, setInteragiu] = useState(false);

  function alterar(mudanca: Partial<Filtros>) {
    setInteragiu(true);
    alterarNaUrl(mudanca);
  }

  function limpar() {
    alterar(FILTROS_PADRAO);
    // O botão some depois de limpar: o foco vai para a busca, e não se perde.
    document.getElementById(ID_BUSCA)?.focus();
  }

  const encontrados = filtrarEstudantes(dados, filtros);
  const total = estudantesDaSituacao(dados, filtros.situacao).length;
  const filtrado = temFiltro(filtros);
  const contador = textoContador(
    encontrados.length,
    total,
    temFiltroNoContador(filtros),
  );
  const query = montarQuery(filtros);

  return (
    <div className="flex flex-col gap-6">
      <Cartao className="p-4 sm:p-5">
        <form
          role="search"
          aria-label="Buscar e filtrar estudantes"
          onSubmit={(evento) => evento.preventDefault()}
          className="flex flex-col gap-4"
        >
          <CampoTexto
            id={ID_BUSCA}
            rotulo="Buscar por nome"
            ajuda="A lista muda enquanto você digita."
            type="search"
            autoComplete="off"
            spellCheck={false}
            value={filtros.busca}
            onChange={(evento) => alterar({ busca: evento.target.value })}
          />

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <CampoSelecao
              rotulo="Etapa"
              opcaoVazia="Todas"
              opcoes={ETAPAS.map((e) => ({ valor: e.valor, rotulo: e.rotulo }))}
              value={filtros.etapa}
              onChange={(evento) => {
                const valor = evento.target.value;
                alterar({ etapa: ehEtapa(valor) ? valor : "" });
              }}
            />
            <CampoSelecao
              rotulo="Ano/série"
              opcaoVazia="Todos"
              opcoes={opcoesDeAno(dados, filtros.etapa).map((a) => ({
                valor: a.id,
                rotulo: a.nome,
              }))}
              value={filtros.ano}
              onChange={(evento) => alterar({ ano: evento.target.value })}
            />
            <CampoSelecao
              rotulo="Turma"
              opcaoVazia="Todas"
              opcoes={opcoesDeTurma(dados, filtros).map((t) => ({
                valor: t,
                rotulo: t,
              }))}
              value={filtros.turma}
              onChange={(evento) => alterar({ turma: evento.target.value })}
            />
            <CampoSelecao
              rotulo="Necessidade"
              opcaoVazia="Todas"
              opcoes={dados.necessidades.map((n) => ({ valor: n.id, rotulo: n.nome }))}
              value={filtros.necessidade}
              onChange={(evento) => alterar({ necessidade: evento.target.value })}
            />
            <CampoSelecao
              rotulo="Situação"
              opcoes={SITUACOES.map((s) => ({ valor: s.valor, rotulo: s.rotulo }))}
              value={filtros.situacao}
              onChange={(evento) => {
                const valor = SITUACOES.find((s) => s.valor === evento.target.value);
                alterar({ situacao: valor?.valor ?? "ativos" });
              }}
            />
          </div>
        </form>
      </Cartao>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-lg font-semibold text-texto">{contador}</p>
        {filtrado && (
          <Botao variante="secundario" onClick={limpar}>
            Limpar filtros
          </Botao>
        )}
      </div>

      <AnuncioDoTotal
        texto={encontrados.length === 0 ? "Nenhum estudante encontrado" : contador}
        ativo={interagiu}
      />

      {encontrados.length === 0 ? (
        <Cartao className="flex flex-col items-center gap-4 py-10 text-center">
          <p className="text-lg font-semibold text-texto">Nenhum estudante encontrado</p>
          {filtrado ? (
            <>
              <p className="max-w-sm text-texto-suave">
                Confira a busca ou mude os filtros.
              </p>
              <Botao variante="secundario" onClick={limpar}>
                Limpar filtros
              </Botao>
            </>
          ) : (
            <p className="max-w-sm text-texto-suave">
              Nenhum estudante nesta situação.
            </p>
          )}
        </Cartao>
      ) : (
        <ul role="list" aria-label="Estudantes" className="flex flex-col gap-3">
          {encontrados.map((estudante) => (
            <ItemEstudante key={estudante.id} estudante={estudante} query={query} />
          ))}
        </ul>
      )}
    </div>
  );
}

function ItemEstudante({ estudante, query }: { estudante: Estudante; query: string }) {
  const href = `/estudantes/${estudante.id}${query ? `?${query}` : ""}`;

  return (
    <li className="relative flex flex-col gap-3 rounded-xl border border-linha bg-branco p-4 shadow-sm transition-[border-color,box-shadow,translate] duration-150 hover:border-azul hover:shadow-md focus-within:border-azul motion-safe:hover:-translate-y-px motion-safe:focus-within:-translate-y-px focus-within:shadow-md sm:flex-row sm:items-start sm:justify-between sm:gap-6">
      <div className="flex min-w-0 items-center gap-3">
        <Iniciais nome={estudante.nome} />
        <div className="flex min-w-0 flex-col gap-1">
          {/* O link cobre o cartão inteiro (área de toque grande); o nome é o texto do link. */}
          <Link
            href={href}
            className="link-cartao min-w-0 text-lg font-semibold break-words text-azul underline-offset-4 hover:underline"
          >
            {estudante.nome}
          </Link>
          <p className="text-texto-suave">{textoAnoTurma(estudante)}</p>
        </div>
      </div>

      <div className="flex flex-wrap gap-2 sm:max-w-[50%] sm:justify-end">
        {!estudante.ativo && <Etiqueta tipo="arquivado">Arquivado</Etiqueta>}
        {estudante.necessidades.length > 0 ? (
          <>
            <span className="sr-only">Necessidades:</span>
            {estudante.necessidades.map((n) => (
              <Etiqueta key={n.id}>{n.nome}</Etiqueta>
            ))}
          </>
        ) : (
          <span className="text-sm text-texto-suave">Sem necessidade cadastrada</span>
        )}
      </div>
    </li>
  );
}

/**
 * Anuncia o novo total a leitores de tela (região educada), só depois que a pessoa
 * mexe na busca ou nos filtros, e com uma pequena espera para não falar a cada tecla.
 */
function AnuncioDoTotal({ texto, ativo }: { texto: string; ativo: boolean }) {
  const [anuncio, setAnuncio] = useState("");

  useEffect(() => {
    if (!ativo) return;
    const espera = setTimeout(() => setAnuncio(texto), 600);
    return () => clearTimeout(espera);
  }, [texto, ativo]);

  return (
    <p aria-live="polite" aria-atomic="true" className="sr-only">
      {anuncio}
    </p>
  );
}
