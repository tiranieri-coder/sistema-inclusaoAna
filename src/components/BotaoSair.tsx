"use client";

import { useFormStatus } from "react-dom";
import { sair } from "@/app/entrar/acoes";
import { Botao } from "./ui/Botao";

/** "Sair": encerra a sessão no servidor e volta para /entrar. */
export function BotaoSair({ sobreAzul = false }: { sobreAzul?: boolean }) {
  return (
    <form action={sair}>
      <Interno sobreAzul={sobreAzul} />
    </form>
  );
}

function Interno({ sobreAzul }: { sobreAzul: boolean }) {
  const { pending } = useFormStatus();
  return (
    <Botao
      type="submit"
      variante="secundario"
      ocupado={pending}
      textoOcupado="Saindo…"
      className={sobreAzul ? "border-branco px-4 whitespace-nowrap" : "w-full"}
    >
      Sair
    </Botao>
  );
}
