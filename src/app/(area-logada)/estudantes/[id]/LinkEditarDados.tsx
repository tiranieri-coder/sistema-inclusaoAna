"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import { classesBotao } from "@/components/ui/Botao";

/**
 * "Editar dados": leva à aba Dados. Como este link some quando a aba Dados abre, o foco
 * do teclado ficaria perdido (e o leitor de tela, sem aviso). Por isso, ao sair da tela
 * depois de acionado, ele entrega o foco à aba "Dados", que nessa hora já está marcada
 * como a aba aberta.
 */
export function LinkEditarDados({ href, idDoFoco }: { href: string; idDoFoco: string }) {
  const acionado = useRef(false);

  useEffect(
    () => () => {
      if (acionado.current) document.getElementById(idDoFoco)?.focus();
    },
    [idDoFoco],
  );

  return (
    <Link
      href={href}
      scroll={false}
      onClick={(evento) => {
        // Abrir em outra aba ou janela do navegador não troca a aba desta ficha.
        acionado.current = !(
          evento.metaKey ||
          evento.ctrlKey ||
          evento.shiftKey ||
          evento.altKey
        );
      }}
      className={classesBotao("secundario", "w-full sm:w-auto")}
    >
      Editar dados
    </Link>
  );
}
