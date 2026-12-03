"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { Aviso } from "@/components/ui/Aviso";
import { Botao } from "@/components/ui/Botao";
import { CampoTexto } from "@/components/ui/CampoTexto";
import {
  entrarComSenha,
  pedirLinkDeEntrada,
  type EstadoFormulario,
} from "./acoes";

type Modo = "senha" | "link";

export function FormularioEntrada() {
  const [modo, setModo] = useState<Modo>("senha");

  return (
    <div className="flex flex-col gap-6">
      <div
        role="group"
        aria-label="Como você quer entrar"
        className="grid grid-cols-2 gap-1 rounded-lg border-2 border-azul p-1"
      >
        <BotaoModo ativo={modo === "senha"} onClick={() => setModo("senha")}>
          Com senha
        </BotaoModo>
        <BotaoModo ativo={modo === "link"} onClick={() => setModo("link")}>
          Link por e-mail
        </BotaoModo>
      </div>

      {modo === "senha" ? <FormSenha /> : <FormLink />}
    </div>
  );
}

function BotaoModo({
  ativo,
  onClick,
  children,
}: {
  ativo: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={ativo}
      onClick={onClick}
      className={[
        "min-h-11 rounded-md px-2 py-2 text-base font-semibold transition-colors",
        ativo ? "bg-azul text-branco" : "bg-branco text-azul hover:bg-azul-claro",
      ].join(" ")}
    >
      {children}
    </button>
  );
}

/** Leva o foco para a mensagem geral sempre que ela muda (anúncio + orientação). */
function useFocoNaMensagem(estado: EstadoFormulario) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (estado.mensagem) ref.current?.focus();
  }, [estado]);
  return ref;
}

function FormSenha() {
  const [estado, acao, pendente] = useActionState(entrarComSenha, {});
  const refMensagem = useFocoNaMensagem(estado);

  return (
    <form action={acao} noValidate className="flex flex-col gap-5">
      <div ref={refMensagem} tabIndex={-1} className="outline-none">
        {estado.mensagem && (
          <Aviso tipo={estado.tipo === "sucesso" ? "sucesso" : "erro"} anunciar>
            {estado.mensagem}
          </Aviso>
        )}
      </div>

      <CampoTexto
        rotulo="E-mail"
        name="email"
        type="email"
        autoComplete="username"
        inputMode="email"
        required
        defaultValue={estado.email}
        key={`email-${estado.email ?? ""}`}
        erro={estado.erros?.email}
      />
      <CampoTexto
        rotulo="Senha"
        name="senha"
        type="password"
        autoComplete="current-password"
        required
        erro={estado.erros?.senha}
      />

      <Botao type="submit" ocupado={pendente} textoOcupado="Entrando…" className="w-full">
        Entrar
      </Botao>

      <p className="text-sm text-texto-suave">
        Esqueceu a senha? Entre pelo link por e-mail ou fale com a equipe de TI.
      </p>
    </form>
  );
}

function FormLink() {
  const [estado, acao, pendente] = useActionState(pedirLinkDeEntrada, {});
  const refMensagem = useFocoNaMensagem(estado);

  return (
    <form action={acao} noValidate className="flex flex-col gap-5">
      <p className="text-texto-suave">
        Enviamos um link para o seu e-mail. Ao abrir o link, você entra sem
        digitar senha.
      </p>

      <div ref={refMensagem} tabIndex={-1} className="outline-none">
        {estado.mensagem && (
          <Aviso tipo={estado.tipo === "sucesso" ? "sucesso" : "erro"} anunciar>
            {estado.mensagem}
          </Aviso>
        )}
      </div>

      <CampoTexto
        rotulo="E-mail"
        name="email"
        type="email"
        autoComplete="email"
        inputMode="email"
        required
        defaultValue={estado.email}
        key={`email-${estado.email ?? ""}`}
        erro={estado.erros?.email}
      />

      <Botao type="submit" ocupado={pendente} textoOcupado="Enviando…" className="w-full">
        Enviar link de entrada
      </Botao>
    </form>
  );
}
