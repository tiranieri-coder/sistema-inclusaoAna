"use client";

import { useSearchParams } from "next/navigation";
import { useState } from "react";

/**
 * Um único parâmetro da URL (ex.: ?ano_letivo=2025) guardado no estado da tela,
 * com o mesmo cuidado de useFiltrosNaUrl: a mudança vai para a URL com
 * history.replaceState (sem ida ao servidor) e os outros parâmetros ficam como estão.
 * Se a URL mudar por fora (voltar/avançar, link), a tela passa a seguir a URL.
 *
 * `ler` converte o texto da URL num valor válido (ou no padrão, se for inválido).
 * `escrever` devolve o texto para a URL, ou null para tirar o parâmetro (valor padrão).
 */
export function useParametroNaUrl<T>(
  nome: string,
  ler: (bruto: string | null) => T,
  escrever: (valor: T) => string | null,
) {
  const parametros = useSearchParams();
  const daUrl = parametros.toString();

  const [estado, setEstado] = useState(() => ({
    valor: ler(parametros.get(nome)),
    urlVista: daUrl,
    escritas: [] as string[],
  }));

  if (daUrl !== estado.urlVista) {
    const posicao = estado.escritas.indexOf(daUrl);
    setEstado(
      posicao >= 0
        ? { ...estado, urlVista: daUrl, escritas: estado.escritas.slice(posicao + 1) }
        : { valor: ler(parametros.get(nome)), urlVista: daUrl, escritas: [] },
    );
  }

  function alterar(valor: T) {
    const params = new URLSearchParams(window.location.search);
    const texto = escrever(valor);
    if (texto === null) params.delete(nome);
    else params.set(nome, texto);
    const query = params.toString();
    setEstado((anterior) => ({
      ...anterior,
      valor,
      escritas: [...anterior.escritas, query].slice(-50),
    }));
    window.history.replaceState(
      null,
      "",
      query ? `${window.location.pathname}?${query}` : window.location.pathname,
    );
  }

  return [estado.valor, alterar] as const;
}
