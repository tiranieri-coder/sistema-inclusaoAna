"use client";

import { useSearchParams } from "next/navigation";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Aviso } from "@/components/ui/Aviso";

export type AvisoConhecido = { tipo: "sucesso" | "atencao"; texto: string };

/**
 * Mostra um aviso que veio no endereço (?aviso=cadastrado) depois de um redirecionamento,
 * anuncia a leitores de tela e tira o parâmetro da URL (recarregar não repete o aviso).
 * Só mostra avisos da lista `avisos`; qualquer outro valor é ignorado.
 *
 * O Next guarda a página anterior escondida e a mostra de novo com o estado antigo; por
 * isso o aviso é lido SEMPRE que `?aviso=` aparece no endereço (página nova, página
 * guardada que volta, página que já estava na tela), não só na primeira montagem.
 * Ao esconder a página, o aviso é zerado: voltar a ela depois não traz o aviso de volta.
 */
export function AvisoDaUrl({ avisos }: { avisos: Record<string, AvisoConhecido> }) {
  const parametros = useSearchParams();
  const valor = parametros.get("aviso");
  const [mostrado, setMostrado] = useState<string | null>(null);
  const esperas = useRef<ReturnType<typeof setTimeout>[]>([]);
  const aviso = mostrado && Object.hasOwn(avisos, mostrado) ? avisos[mostrado] : undefined;

  // ?aviso= no endereço: tira o parâmetro (os outros ficam) e mostra o aviso.
  useEffect(() => {
    if (!valor) return;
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
    // A região de anúncio já existe: primeiro esvazia (o mesmo aviso duas vezes seguidas
    // é lido de novo), depois o texto entra, para ser lido. As esperas não são canceladas
    // quando o parâmetro sai do endereço (isso muda `valor`); só ao esconder a página.
    esperas.current.forEach(clearTimeout);
    esperas.current = [
      setTimeout(() => setMostrado(null), 0),
      setTimeout(() => setMostrado(valor), 150),
    ];
  }, [valor]);

  // Página escondida pelo Next (navegou para outra) ou desmontada: o aviso some e não
  // volta sozinho quando a página aparecer de novo.
  useLayoutEffect(() => {
    const lista = esperas;
    return () => {
      lista.current.forEach(clearTimeout);
      lista.current = [];
      setMostrado(null);
    };
  }, []);

  return (
    <div role="status" className={aviso ? undefined : "sr-only"}>
      {aviso && <Aviso tipo={aviso.tipo}>{aviso.texto}</Aviso>}
    </div>
  );
}
