"use client";

import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { Aviso } from "@/components/ui/Aviso";

export type AvisoConhecido = { tipo: "sucesso" | "atencao"; texto: string };

/**
 * Mostra um aviso que veio no endereço (?aviso=cadastrado) depois de um redirecionamento,
 * anuncia a leitores de tela e tira o parâmetro da URL (recarregar não repete o aviso).
 * Só mostra avisos da lista `avisos`; qualquer outro valor é ignorado.
 */
export function AvisoDaUrl({ avisos }: { avisos: Record<string, AvisoConhecido> }) {
  const parametros = useSearchParams();
  const [chave] = useState(() => parametros.get("aviso"));
  const [visivel, setVisivel] = useState(false);
  const aviso = chave && Object.hasOwn(avisos, chave) ? avisos[chave] : undefined;

  useEffect(() => {
    if (!chave) return;
    const params = new URLSearchParams(window.location.search);
    if (params.has("aviso")) {
      params.delete("aviso");
      const query = params.toString();
      window.history.replaceState(
        null,
        "",
        query ? `${window.location.pathname}?${query}` : window.location.pathname,
      );
    }
    // A região de anúncio já existe; o texto entra logo depois, para ser lido.
    const espera = setTimeout(() => setVisivel(true), 150);
    return () => clearTimeout(espera);
  }, [chave]);

  return (
    <div role="status" className={visivel && aviso ? undefined : "sr-only"}>
      {visivel && aviso && <Aviso tipo={aviso.tipo}>{aviso.texto}</Aviso>}
    </div>
  );
}
