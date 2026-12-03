"use client";

import { useId, useRef } from "react";
import { Botao } from "./Botao";
import { MensagemDeErro } from "./CampoSelecao";

type Props = {
  rotulo: string;
  /** Tipos aceitos e limite, em palavras (fica ligado ao campo). */
  ajuda: string;
  /** Valor do atributo accept (só ajuda o seletor do sistema; a conferência é feita à parte). */
  aceitar: string;
  arquivo: File | null;
  aoEscolher: (arquivo: File | null) => void;
  /** Texto do tamanho já formatado (ex.: "1,2 MB"). */
  tamanhoTexto?: string;
  erro?: string;
  desativado?: boolean;
  id?: string;
};

/**
 * Escolha de um arquivo, acessível por teclado e leitor de tela:
 * - o campo nativo fica escondido visualmente, mas é ele que recebe o foco e o rótulo;
 * - o botão "Escolher arquivo" / "Trocar arquivo" abre o seletor do sistema;
 * - depois da escolha, mostra nome e tamanho e deixa remover antes de enviar.
 */
export function CampoArquivo({
  rotulo,
  ajuda,
  aceitar,
  arquivo,
  aoEscolher,
  tamanhoTexto,
  erro,
  desativado = false,
  id,
}: Props) {
  const idGerado = useId();
  const idCampo = id ?? idGerado;
  const idAjuda = `${idCampo}-ajuda`;
  const idErro = `${idCampo}-erro`;
  const idEscolhido = `${idCampo}-escolhido`;
  const campo = useRef<HTMLInputElement>(null);
  const descritoPor =
    [idAjuda, arquivo ? idEscolhido : null, erro ? idErro : null].filter(Boolean).join(" ");

  function remover() {
    if (campo.current) campo.current.value = "";
    aoEscolher(null);
    campo.current?.focus();
  }

  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <label htmlFor={idCampo} className="font-semibold text-texto">
        {rotulo}
      </label>
      <p id={idAjuda} className="text-sm text-texto-suave">
        {ajuda}
      </p>

      <div
        className={[
          "flex min-w-0 flex-col gap-3 rounded-lg border-2 border-dashed bg-branco p-3 sm:flex-row sm:items-center",
          erro ? "border-vermelho" : "border-borda",
        ].join(" ")}
      >
        {/* O campo nativo: invisível, mas focável e com rótulo; o botão abaixo o aciona. */}
        <input
          ref={campo}
          id={idCampo}
          type="file"
          accept={aceitar}
          disabled={desativado}
          aria-invalid={erro ? true : undefined}
          aria-describedby={descritoPor}
          className="peer sr-only"
          onChange={(e) => aoEscolher(e.target.files?.[0] ?? null)}
        />
        <Botao
          variante="secundario"
          aria-hidden="true"
          tabIndex={-1}
          disabled={desativado}
          onClick={() => campo.current?.click()}
          className="shrink-0 peer-focus-visible:outline-3 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-azul"
        >
          {arquivo ? "Trocar arquivo" : "Escolher arquivo"}
        </Botao>

        {arquivo ? (
          <div className="flex min-w-0 flex-1 flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <p id={idEscolhido} className="min-w-0 break-words text-texto">
              <span className="sr-only">Arquivo escolhido: </span>
              <span className="font-semibold">{arquivo.name}</span>
              {tamanhoTexto && <span className="text-texto-suave"> · {tamanhoTexto}</span>}
            </p>
            <Botao
              variante="perigoSecundario"
              disabled={desativado}
              onClick={remover}
              className="shrink-0"
            >
              Remover arquivo
            </Botao>
          </div>
        ) : (
          <p className="text-texto-suave">Nenhum arquivo escolhido.</p>
        )}
      </div>

      {erro && <MensagemDeErro id={idErro}>{erro}</MensagemDeErro>}
    </div>
  );
}
