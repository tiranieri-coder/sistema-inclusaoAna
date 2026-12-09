"use client";

import { useEffect, useId, useRef, type ReactNode } from "react";
import { Botao } from "./Botao";

type Props = {
  aberta: boolean;
  /** Chamado ao cancelar (botão "Cancelar", tecla Esc). Não é chamado durante o envio. */
  aoFechar: () => void;
  aoConfirmar: () => void;
  titulo: string;
  /** Texto principal; fica ligado à janela como descrição (aria-describedby). */
  descricao: ReactNode;
  /** Conteúdo extra (ex.: campo para digitar EXCLUIR, mensagem de erro). */
  children?: ReactNode;
  rotuloConfirmar: string;
  textoConfirmando?: string;
  variante?: "primario" | "destrutivo";
  confirmarDesativado?: boolean;
  ocupado?: boolean;
};

/**
 * Janela de confirmação acessível, feita com o <dialog> nativo em modo modal:
 * - o resto da página fica inerte e o Tab circula só dentro da janela;
 * - Esc fecha (como "Cancelar"); o foco volta para o botão que abriu a janela;
 * - ao abrir, o foco vai para "Cancelar" (a ação segura);
 * - título e descrição ficam ligados à janela (aria-labelledby / aria-describedby).
 */
export function JanelaConfirmacao({
  aberta,
  aoFechar,
  aoConfirmar,
  titulo,
  descricao,
  children,
  rotuloConfirmar,
  textoConfirmando,
  variante = "destrutivo",
  confirmarDesativado = false,
  ocupado = false,
}: Props) {
  const janela = useRef<HTMLDialogElement>(null);
  const cancelar = useRef<HTMLButtonElement>(null);
  const quemAbriu = useRef<HTMLElement | null>(null);
  const idTitulo = useId();
  const idDescricao = useId();

  useEffect(() => {
    const el = janela.current;
    if (!el) return;
    if (aberta && !el.open) {
      quemAbriu.current = document.activeElement as HTMLElement | null;
      el.showModal();
      cancelar.current?.focus();
    } else if (!aberta && el.open) {
      el.close();
    }
    // Quando o Next esconde a página (a anterior fica guardada no documento) ou a janela
    // sai da tela, os efeitos são desfeitos: a janela modal fecha junto. Um <dialog> modal
    // aberto deixa o RESTO do documento inerte mesmo escondido, e a página visível pararia
    // de responder. Fechar dispara o "close" (aoFecharJanela), que avisa quem abriu.
    return () => {
      if (el.open) el.close();
    };
  }, [aberta]);

  // Ao fechar (por qualquer motivo), devolve o foco a quem abriu, se ele ainda existir.
  function aoFecharJanela() {
    const alvo = quemAbriu.current;
    quemAbriu.current = null;
    if (alvo && alvo.isConnected) alvo.focus();
    if (aberta) aoFechar();
  }

  function prenderTab(evento: React.KeyboardEvent<HTMLDialogElement>) {
    if (evento.key !== "Tab" || !janela.current) return;
    const focaveis = [
      ...janela.current.querySelectorAll<HTMLElement>(
        'button:not([disabled]), input:not([disabled]), textarea:not([disabled]), select:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])',
      ),
    ];
    if (focaveis.length === 0) return;
    const primeiro = focaveis[0];
    const ultimo = focaveis[focaveis.length - 1];
    if (evento.shiftKey && document.activeElement === primeiro) {
      evento.preventDefault();
      ultimo.focus();
    } else if (!evento.shiftKey && document.activeElement === ultimo) {
      evento.preventDefault();
      primeiro.focus();
    }
  }

  return (
    <dialog
      ref={janela}
      aria-labelledby={idTitulo}
      aria-describedby={idDescricao}
      onClose={aoFecharJanela}
      onCancel={(evento) => {
        // Esc durante o envio não fecha (evita dúvida sobre o que foi feito).
        if (ocupado) evento.preventDefault();
      }}
      onKeyDown={prenderTab}
      className="m-auto w-[calc(100%-2rem)] max-w-lg rounded-xl border border-linha bg-branco p-0 text-texto shadow-xl backdrop:bg-texto/60 open:animate-janela backdrop:animate-fundo-janela"
    >
      <div className="flex flex-col gap-4 p-5 sm:p-6">
        <h2 id={idTitulo} className="text-xl font-bold break-words text-texto">
          {titulo}
        </h2>
        <div id={idDescricao} className="flex flex-col gap-3 text-texto">
          {descricao}
        </div>
        {children}
        <div className="flex flex-col-reverse gap-3 pt-2 sm:flex-row sm:justify-end">
          <Botao
            ref={cancelar}
            variante="secundario"
            onClick={() => janela.current?.close()}
            disabled={ocupado}
          >
            Cancelar
          </Botao>
          <Botao
            variante={variante}
            onClick={aoConfirmar}
            disabled={confirmarDesativado}
            ocupado={ocupado}
            textoOcupado={textoConfirmando}
          >
            {rotuloConfirmar}
          </Botao>
        </div>
      </div>
    </dialog>
  );
}
