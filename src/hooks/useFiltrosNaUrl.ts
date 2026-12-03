"use client";

import { useSearchParams } from "next/navigation";
import { useState } from "react";
import {
  lerFiltros,
  montarQuery,
  type Filtros,
} from "@/lib/estudantes/filtros";

/**
 * Filtros da lista guardados na URL (?busca=...&etapa=...).
 *
 * - A tela usa o estado local, para a lista responder na hora a cada tecla.
 * - Cada mudança é copiada para a URL com history.replaceState (sem ir ao servidor
 *   e sem criar uma entrada nova no "voltar" a cada letra).
 * - Se a URL mudar por fora (link "Estudantes" do menu, voltar/avançar), o estado
 *   passa a seguir a URL. As mudanças feitas por nós (guardadas em `escritas`)
 *   são reconhecidas e ignoradas.
 *
 * `ajustar` tira valores que não combinam com os dados (ex.: ano de outra etapa).
 */
export function useFiltrosNaUrl(ajustar: (filtros: Filtros) => Filtros) {
  const parametros = useSearchParams();
  const daUrl = parametros.toString();

  const [estado, setEstado] = useState(() => ({
    filtros: ajustar(lerFiltros(parametros)),
    urlVista: daUrl,
    /** URLs que nós mesmos escrevemos e que o hook ainda pode devolver. */
    escritas: [] as string[],
  }));

  // A URL mudou desde a última renderização (ajuste de estado durante a renderização,
  // padrão recomendado pelo React em vez de um efeito).
  if (daUrl !== estado.urlVista) {
    // O Next atualiza useSearchParams numa transição; enquanto alguém digita, ele pode
    // devolver uma URL intermediária. Se a URL é uma das que nós escrevemos, nada muda.
    // Se não é (link do menu, voltar/avançar), a tela passa a seguir a URL.
    const posicao = estado.escritas.indexOf(daUrl);
    setEstado(
      posicao >= 0
        ? { ...estado, urlVista: daUrl, escritas: estado.escritas.slice(posicao + 1) }
        : { filtros: ajustar(lerFiltros(parametros)), urlVista: daUrl, escritas: [] },
    );
  }

  function alterar(mudanca: Partial<Filtros>) {
    const filtros = ajustar({ ...estado.filtros, ...mudanca });
    const query = montarQuery(filtros);
    setEstado((anterior) => ({
      ...anterior,
      filtros,
      escritas: [...anterior.escritas, query].slice(-50),
    }));
    window.history.replaceState(
      null,
      "",
      query ? `${window.location.pathname}?${query}` : window.location.pathname,
    );
  }

  return { filtros: estado.filtros, alterar };
}
