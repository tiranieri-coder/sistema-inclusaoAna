"use client";

import { useRef, useState, useTransition } from "react";
import { Aviso } from "@/components/ui/Aviso";
import { Botao } from "@/components/ui/Botao";
import { CampoSelecao } from "@/components/ui/CampoSelecao";
import { Cartao } from "@/components/ui/Cartao";
import { Etiqueta } from "@/components/ui/Etiqueta";
import { JanelaConfirmacao } from "@/components/ui/JanelaConfirmacao";
import { useParametroNaUrl } from "@/hooks/useParametroNaUrl";
import { formatarTamanho } from "@/lib/estudantes/avaliacoes";
import type { Avaliacao, DadosAvaliacoes } from "@/lib/estudantes/dados";
import { abrirAvaliacao, excluirAvaliacao } from "../acoes-avaliacoes";
import { FormularioAvaliacao } from "./FormularioAvaliacao";
import { comGravacao } from "@/hooks/useTempoReal";

const MSG_ABRIR = "Não foi possível abrir o arquivo agora. Tente de novo.";
const MSG_EXCLUIR = "Não foi possível excluir agora. Tente de novo.";

type FiltroAno = number | "todos";
type Formulario = { modo: "novo" } | { modo: "editar"; id: string; registro: Avaliacao } | null;

type Props = {
  alunoId: string;
  anoLetivoEstudante: number;
  dados: DadosAvaliacoes;
};

export function AbaAvaliacoes({ alunoId, anoLetivoEstudante, dados }: Props) {
  const { avaliacoes, disciplinas, hoje } = dados;

  const anos = [...new Set([anoLetivoEstudante, ...avaliacoes.map((a) => a.anoLetivo)])].sort(
    (a, b) => b - a,
  );
  // Disciplinas no filtro: as ativas e as que aparecem nas avaliações (mesmo desativadas).
  const usadas = new Set(avaliacoes.map((a) => a.disciplinaId));
  const opcoesDisciplina = disciplinas
    .filter((d) => d.ativa || usadas.has(d.id))
    .map((d) => ({ valor: d.id, rotulo: d.ativa ? d.nome : `${d.nome} (desativada)` }));

  const [ano, setAno] = useParametroNaUrl<FiltroAno>(
    "ano_letivo",
    (bruto) => {
      if (bruto === "todos") return "todos";
      const n = Number(bruto);
      return bruto && anos.includes(n) ? n : anoLetivoEstudante;
    },
    (valor) => (valor === anoLetivoEstudante ? null : String(valor)),
  );
  const [disciplina, setDisciplina] = useParametroNaUrl<string>(
    "disciplina",
    (bruto) => (bruto && opcoesDisciplina.some((o) => o.valor === bruto) ? bruto : ""),
    (valor) => valor || null,
  );

  const [formulario, setFormulario] = useState<Formulario>(null);
  const [mensagem, setMensagem] = useState<{ tipo: "sucesso" | "erro"; texto: string } | null>(
    null,
  );
  const [paraExcluir, setParaExcluir] = useState<Avaliacao | null>(null);
  const [erroExclusao, setErroExclusao] = useState<string | null>(null);
  const [excluindo, iniciarExclusao] = useTransition();
  const [abrindo, setAbrindo] = useState<string | null>(null);
  const areaMensagem = useRef<HTMLDivElement>(null);

  const doAno = ano === "todos" ? avaliacoes : avaliacoes.filter((a) => a.anoLetivo === ano);
  const filtradas = disciplina ? doAno.filter((a) => a.disciplinaId === disciplina) : doAno;
  // Tempo real: se outra pessoa excluir o registro que está sendo editado, o formulário
  // continua no mesmo lugar (com o que foi digitado); a pessoa descobre só ao salvar.
  const visiveis =
    formulario?.modo === "editar" && !filtradas.some((a) => a.id === formulario.id)
      ? [...filtradas, formulario.registro].sort(
          (x, y) =>
            y.anoLetivo - x.anoLetivo || y.trimestre - x.trimestre || y.dia.localeCompare(x.dia),
        )
      : filtradas;

  function anunciar(tipo: "sucesso" | "erro", texto: string) {
    setMensagem({ tipo, texto });
    requestAnimationFrame(() => areaMensagem.current?.focus());
  }

  function aoSalvar(texto: string, anoLetivo: number) {
    setFormulario(null);
    // O filtro passa a mostrar o ano do registro, para ele não "sumir".
    if (ano !== "todos" && ano !== anoLetivo) setAno(anoLetivo);
    anunciar("sucesso", texto);
  }

  function abrirNovo() {
    setMensagem(null);
    setFormulario({ modo: "novo" });
  }

  /**
   * Abrir: a aba nova é aberta já no clique (antes de esperar o servidor), para o
   * bloqueador de pop-up não barrar; quando a URL assinada chega, ela é levada para lá.
   */
  async function abrir(a: Avaliacao) {
    if (abrindo) return;
    setMensagem(null);
    const janela = window.open("", "_blank");
    if (janela) {
      janela.document.title = "Abrindo o arquivo…";
      janela.document.body.textContent = "Abrindo o arquivo…";
    }
    setAbrindo(a.id);
    const dadosForm = new FormData();
    dadosForm.set("alunoId", alunoId);
    dadosForm.set("id", a.id);
    try {
      const r = await comGravacao(() => abrirAvaliacao(dadosForm));
      if (r && r.ok) {
        if (janela && !janela.closed) {
          janela.opener = null;
          janela.location.replace(r.url);
        } else {
          anunciar("erro", "O navegador bloqueou a nova aba. Permita janelas deste site e tente de novo.");
        }
      } else {
        janela?.close();
        anunciar("erro", r?.mensagem ?? MSG_ABRIR);
      }
    } catch {
      janela?.close();
      anunciar("erro", MSG_ABRIR);
    } finally {
      setAbrindo(null);
    }
  }

  function confirmarExclusao() {
    if (!paraExcluir || excluindo) return;
    const dadosForm = new FormData();
    dadosForm.set("alunoId", alunoId);
    dadosForm.set("id", paraExcluir.id);
    iniciarExclusao(async () => {
      let r;
      try {
        r = await comGravacao(() => excluirAvaliacao(dadosForm));
      } catch {
        setErroExclusao(MSG_EXCLUIR);
        return;
      }
      if (!r) return;
      if (r.ok) {
        setParaExcluir(null);
        anunciar("sucesso", r.mensagem);
      } else {
        setErroExclusao(r.mensagem);
      }
    });
  }

  const contador = `${filtradas.length} ${filtradas.length === 1 ? "avaliação" : "avaliações"}`;
  const formularioNovo = formulario?.modo === "novo";

  return (
    <section aria-labelledby="titulo-avaliacoes" className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h2 id="titulo-avaliacoes" className="text-xl font-bold text-texto">
          Avaliações
        </h2>
        {avaliacoes.length > 0 && !formularioNovo && (
          <Botao onClick={abrirNovo}>Enviar avaliação</Botao>
        )}
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:w-2/3">
        <CampoSelecao
          rotulo="Ano letivo"
          opcoes={[
            ...anos.map((a) => ({ valor: String(a), rotulo: String(a) })),
            { valor: "todos", rotulo: "Todos os anos" },
          ]}
          value={String(ano)}
          onChange={(e) => {
            setMensagem(null);
            setAno(e.target.value === "todos" ? "todos" : Number(e.target.value));
          }}
        />
        <CampoSelecao
          rotulo="Disciplina"
          opcaoVazia="Todas as disciplinas"
          opcoes={opcoesDisciplina}
          value={disciplina}
          onChange={(e) => {
            setMensagem(null);
            setDisciplina(e.target.value);
          }}
        />
      </div>

      <div
        ref={areaMensagem}
        tabIndex={-1}
        role={mensagem?.tipo === "erro" ? "alert" : "status"}
        className={mensagem ? "outline-none" : "sr-only"}
      >
        {mensagem && <Aviso tipo={mensagem.tipo}>{mensagem.texto}</Aviso>}
      </div>

      {formularioNovo && (
        <FormularioAvaliacao
          alunoId={alunoId}
          anoLetivoEstudante={anoLetivoEstudante}
          disciplinas={disciplinas}
          hoje={hoje}
          aoSalvar={aoSalvar}
          aoCancelar={() => setFormulario(null)}
        />
      )}

      {visiveis.length > 0 && <p className="font-semibold text-texto">{contador}</p>}

      {visiveis.length === 0 ? (
        !formularioNovo &&
        (disciplina ? (
          <Cartao className="flex flex-col items-center gap-4 py-10 text-center">
            <p className="text-lg font-semibold text-texto">
              Nenhuma avaliação encontrada com estes filtros.
            </p>
            <Botao
              variante="secundario"
              onClick={() => {
                setDisciplina("");
                setAno(anoLetivoEstudante);
              }}
            >
              Limpar filtros
            </Botao>
          </Cartao>
        ) : (
          <Cartao className="flex flex-col items-center gap-4 py-10 text-center">
            <p className="text-lg font-semibold text-texto">
              {ano === "todos"
                ? "Nenhuma avaliação enviada."
                : "Nenhuma avaliação enviada neste ano."}
            </p>
            <Botao onClick={abrirNovo}>Enviar avaliação</Botao>
          </Cartao>
        ))
      ) : (
        <ul role="list" aria-label="Avaliações enviadas" className="flex flex-col gap-3">
          {visiveis.map((a) =>
            formulario?.modo === "editar" && formulario.id === a.id ? (
              <li key={a.id}>
                <FormularioAvaliacao
                  alunoId={alunoId}
                  avaliacao={a}
                  anoLetivoEstudante={anoLetivoEstudante}
                  disciplinas={disciplinas}
                  hoje={hoje}
                  aoSalvar={aoSalvar}
                  aoCancelar={() => setFormulario(null)}
                />
              </li>
            ) : (
              <ItemAvaliacao
                key={a.id}
                avaliacao={a}
                abrindo={abrindo === a.id}
                aoAbrir={() => abrir(a)}
                aoEditar={() => {
                  setMensagem(null);
                  setFormulario({ modo: "editar", id: a.id, registro: a });
                }}
                aoExcluir={() => {
                  setMensagem(null);
                  setErroExclusao(null);
                  setParaExcluir(a);
                }}
              />
            ),
          )}
        </ul>
      )}

      <JanelaConfirmacao
        aberta={paraExcluir !== null}
        aoFechar={() => setParaExcluir(null)}
        aoConfirmar={confirmarExclusao}
        titulo="Excluir esta avaliação?"
        descricao={
          <>
            <p>O arquivo também será apagado. Não dá para desfazer.</p>
            {paraExcluir && (
              <p className="break-words text-texto-suave">
                {paraExcluir.titulo} ({paraExcluir.diaTexto})
              </p>
            )}
          </>
        }
        rotuloConfirmar="Excluir"
        textoConfirmando="Excluindo…"
        ocupado={excluindo}
      >
        {erroExclusao && (
          <Aviso tipo="erro" anunciar>
            {erroExclusao}
          </Aviso>
        )}
      </JanelaConfirmacao>
    </section>
  );
}

function ItemAvaliacao({
  avaliacao: a,
  abrindo,
  aoAbrir,
  aoEditar,
  aoExcluir,
}: {
  avaliacao: Avaliacao;
  abrindo: boolean;
  aoAbrir: () => void;
  aoEditar: () => void;
  aoExcluir: () => void;
}) {
  return (
    <li className="flex flex-col gap-3 rounded-xl border border-linha bg-branco p-4 shadow-sm">
      <div className="flex flex-col gap-1">
        <p className="text-lg font-bold break-words text-texto">{a.titulo}</p>
        <div className="flex flex-wrap items-center gap-2">
          <Etiqueta>
            <span className="sr-only">Disciplina: </span>
            {a.disciplina}
          </Etiqueta>
          <span className="text-texto-suave">
            {a.anoLetivo} · {a.trimestre}º trimestre · {a.diaTexto}
          </span>
        </div>
        <p className="text-sm text-texto-suave">
          {a.tipo}
          {a.tamanhoBytes ? ` · ${formatarTamanho(a.tamanhoBytes)}` : ""}
        </p>
      </div>
      {a.descricao && (
        <p className="whitespace-pre-line break-words text-texto">{a.descricao}</p>
      )}
      <div className="flex flex-wrap gap-3">
        <Botao
          onClick={aoAbrir}
          ocupado={abrindo}
          textoOcupado="Abrindo…"
          aria-label={`Abrir ${a.titulo} (abre em nova aba)`}
        >
          Abrir
        </Botao>
        <Botao variante="secundario" onClick={aoEditar} aria-label={`Editar ${a.titulo}`}>
          Editar
        </Botao>
        <Botao variante="perigoSecundario" onClick={aoExcluir} aria-label={`Excluir ${a.titulo}`}>
          Excluir
        </Botao>
      </div>
    </li>
  );
}
