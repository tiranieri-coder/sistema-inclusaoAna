"use client";

import { useId, useState, useTransition } from "react";
import { Aviso } from "@/components/ui/Aviso";
import { Botao } from "@/components/ui/Botao";
import { Cartao } from "@/components/ui/Cartao";
import { CampoTexto } from "@/components/ui/CampoTexto";
import { JanelaConfirmacao } from "@/components/ui/JanelaConfirmacao";
import { alterarArquivamento, excluirEstudante, type Resposta } from "../acoes";
import { comGravacao } from "@/hooks/useTempoReal";

const MSG_CONEXAO = "Não foi possível salvar agora. Tente de novo.";
type Props = {
  estudanteId: string;
  nome: string;
  ativo: boolean;
  numeroAvaliacoes: number;
  filtros: string;
};

/** Arquivar/desarquivar e excluir (aba "Dados"; não aparece no cadastro novo). */
export function AcoesDoCadastro({ estudanteId, nome, ativo, numeroAvaliacoes, filtros }: Props) {
  return (
    <div className="flex flex-col gap-6">
      <Arquivamento estudanteId={estudanteId} ativo={ativo} />
      <Exclusao
        estudanteId={estudanteId}
        nome={nome}
        numeroAvaliacoes={numeroAvaliacoes}
        filtros={filtros}
      />
    </div>
  );
}

async function chamar(acao: (f: FormData) => Promise<Resposta>, dados: FormData) {
  try {
    return (await comGravacao(() => acao(dados))) ?? null;
  } catch {
    return { ok: false as const, mensagem: MSG_CONEXAO };
  }
}

function Arquivamento({ estudanteId, ativo }: { estudanteId: string; ativo: boolean }) {
  const [aberta, setAberta] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [sucesso, setSucesso] = useState<string | null>(null);
  const [enviando, iniciar] = useTransition();
  const acao = ativo ? "arquivar" : "desarquivar";

  function confirmar() {
    const dados = new FormData();
    dados.set("id", estudanteId);
    dados.set("acao", acao);
    iniciar(async () => {
      const r = await chamar(alterarArquivamento, dados);
      if (!r) return;
      if (r.ok) {
        setAberta(false);
        setErro(null);
        setSucesso(r.mensagem);
      } else {
        setErro(r.mensagem);
      }
    });
  }

  return (
    <Cartao className="flex flex-col items-start gap-3">
      <h2 className="text-lg font-bold text-texto">
        {ativo ? "Arquivar estudante" : "Estudante arquivado"}
      </h2>
      <p className="text-texto">
        {ativo
          ? "Arquivar tira o estudante da lista de ativos e guarda todo o histórico. Dá para desarquivar depois."
          : "Este estudante está arquivado. Desarquivar faz ele voltar para a lista de ativos."}
      </p>
      <div role="status" className={sucesso ? "w-full" : "sr-only"}>
        {sucesso && <Aviso tipo="sucesso">{sucesso}</Aviso>}
      </div>
      <Botao
        variante="secundario"
        onClick={() => {
          setErro(null);
          setSucesso(null);
          setAberta(true);
        }}
      >
        {ativo ? "Arquivar estudante" : "Desarquivar estudante"}
      </Botao>

      <JanelaConfirmacao
        aberta={aberta}
        aoFechar={() => setAberta(false)}
        aoConfirmar={confirmar}
        titulo={ativo ? "Arquivar este estudante?" : "Desarquivar este estudante?"}
        descricao={
          <p>
            {ativo
              ? "Arquivar tira o estudante da lista de ativos e guarda todo o histórico. Dá para desarquivar depois."
              : "O estudante volta para a lista de ativos, com todo o histórico."}
          </p>
        }
        rotuloConfirmar={ativo ? "Arquivar" : "Desarquivar"}
        textoConfirmando={ativo ? "Arquivando…" : "Desarquivando…"}
        variante="primario"
        ocupado={enviando}
      >
        {erro && (
          <Aviso tipo="erro" anunciar>
            {erro}
          </Aviso>
        )}
      </JanelaConfirmacao>
    </Cartao>
  );
}

function Exclusao({
  estudanteId,
  nome,
  numeroAvaliacoes,
  filtros,
}: {
  estudanteId: string;
  nome: string;
  numeroAvaliacoes: number;
  filtros: string;
}) {
  const [aberta, setAberta] = useState(false);
  const [palavra, setPalavra] = useState("");
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, iniciar] = useTransition();
  const idCampo = useId();
  const liberado = palavra.trim() === "EXCLUIR";

  function confirmar() {
    if (!liberado || enviando) return;
    const dados = new FormData();
    dados.set("id", estudanteId);
    dados.set("confirmacao", palavra.trim());
    dados.set("filtros", filtros);
    iniciar(async () => {
      // Sucesso: o servidor leva para a lista ("Estudante excluído.").
      const r = await chamar(excluirEstudante, dados);
      if (r && !r.ok) setErro(r.mensagem);
    });
  }

  return (
    <Cartao className="flex flex-col items-start gap-3 border-2 border-vermelho">
      <h2 className="text-lg font-bold text-vermelho-escuro">Excluir estudante</h2>
      <p className="text-texto">
        Apaga para sempre o estudante e tudo o que está ligado a ele. Não dá para desfazer.
        Se ele saiu do colégio, prefira arquivar.
      </p>
      <Botao
        variante="destrutivo"
        onClick={() => {
          setPalavra("");
          setErro(null);
          setAberta(true);
        }}
      >
        Excluir estudante
      </Botao>

      <JanelaConfirmacao
        aberta={aberta}
        aoFechar={() => setAberta(false)}
        aoConfirmar={confirmar}
        titulo={`Excluir ${nome} para sempre?`}
        descricao={
          <>
            <p>
              Isto apaga <strong>para sempre</strong> os dados do estudante, as
              necessidades, as adaptações, as avaliações enviadas e os arquivos delas, o
              PAEE, o PEI, os estudos de caso, as avaliações de competências, os
              relatórios e o histórico de turmas. Não dá para desfazer.
            </p>
            {numeroAvaliacoes > 0 && (
              <p className="font-semibold">
                {numeroAvaliacoes === 1
                  ? "Este estudante tem 1 avaliação enviada."
                  : `Este estudante tem ${numeroAvaliacoes} avaliações enviadas.`}
              </p>
            )}
            <p>
              Se o estudante saiu do colégio, prefira <strong>arquivar</strong>: o
              histórico fica guardado e dá para desarquivar depois.
            </p>
          </>
        }
        rotuloConfirmar="Excluir para sempre"
        textoConfirmando="Excluindo…"
        variante="destrutivo"
        confirmarDesativado={!liberado}
        ocupado={enviando}
      >
        <CampoTexto
          id={idCampo}
          rotulo="Para confirmar, digite EXCLUIR"
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          value={palavra}
          onChange={(e) => setPalavra(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              confirmar();
            }
          }}
        />
        {erro && (
          <Aviso tipo="erro" anunciar>
            {erro}
          </Aviso>
        )}
      </JanelaConfirmacao>
    </Cartao>
  );
}
