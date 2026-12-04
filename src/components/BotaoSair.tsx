"use client";

import { useState } from "react";
import { encerrarTempoReal } from "@/hooks/useTempoReal";
import { ROTA_SAIR } from "@/lib/supabase/config";
import { prepararDescarte } from "./SaidaDaAreaLogada";
import { Botao } from "./ui/Botao";

/**
 * "Sair": fecha os canais de tempo real e envia um formulário comum (POST) para
 * /entrar/sair, que encerra a sessão, apaga os cookies e leva a /entrar. Por ser um
 * formulário comum, o navegador troca o documento inteiro: nada da área logada fica
 * na página nova (ver SaidaDaAreaLogada.tsx).
 */
export function BotaoSair({ sobreAzul = false }: { sobreAzul?: boolean }) {
  const [saindo, setSaindo] = useState(false);
  return (
    <form
      method="post"
      action={ROTA_SAIR}
      onSubmit={(evento) => {
        if (saindo) {
          evento.preventDefault();
          return;
        }
        setSaindo(true);
        encerrarTempoReal();
        prepararDescarte();
      }}
    >
      <Botao
        type="submit"
        variante="secundario"
        ocupado={saindo}
        textoOcupado="Saindo…"
        className={sobreAzul ? "border-branco px-4 whitespace-nowrap" : "w-full"}
      >
        Sair
      </Botao>
    </form>
  );
}
