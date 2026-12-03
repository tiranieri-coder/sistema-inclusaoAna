"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { Botao } from "./Botao";

/**
 * "Tentar de novo": pede ao servidor para montar a página outra vez
 * (busca os dados de novo), sem recarregar o navegador.
 */
export function BotaoTentarDeNovo({ className = "" }: { className?: string }) {
  const router = useRouter();
  const [tentando, iniciar] = useTransition();

  return (
    <Botao
      variante="secundario"
      ocupado={tentando}
      textoOcupado="Tentando…"
      className={className}
      onClick={() => iniciar(() => router.refresh())}
    >
      Tentar de novo
    </Botao>
  );
}
