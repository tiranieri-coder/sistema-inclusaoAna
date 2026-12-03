"use client";

import { useRef, useState, useTransition } from "react";
import { Aviso } from "@/components/ui/Aviso";
import { Botao } from "@/components/ui/Botao";
import { CampoSelecao } from "@/components/ui/CampoSelecao";
import { Cartao } from "@/components/ui/Cartao";
import { Etiqueta } from "@/components/ui/Etiqueta";
import { JanelaConfirmacao } from "@/components/ui/JanelaConfirmacao";
import { useParametroNaUrl } from "@/hooks/useParametroNaUrl";
import type { Adaptacao, DadosAdaptacoes } from "@/lib/estudantes/dados";
import { excluirAdaptacao } from "../acoes";
import { FormularioAdaptacao } from "./FormularioAdaptacao";
import { comGravacao } from "@/hooks/useTempoReal";

const MSG_CONEXAO = "Não foi possível salvar agora. Tente de novo.";
const PARAMETRO_ANO = "ano_letivo";

type Filtro = number | "todos";
type Formulario = { modo: "novo" } | { modo: "editar"; id: string; registro: Adaptacao } | null;

type Props = {
  alunoId: string;
  /** Ano letivo atual do estudante: é o filtro padrão. */
  anoLetivoEstudante: number;
  dados: DadosAdaptacoes;
};

export function AbaAdaptacoes({ alunoId, anoLetivoEstudante, dados }: Props) {
  const { adaptacoes, disciplinas, hoje } = dados;

  // Anos que aparecem no filtro: os das adaptações + o ano letivo atual do estudante.
  const anos = [...new Set([anoLetivoEstudante, ...adaptacoes.map((a) => a.anoLetivo)])].sort(
    (a, b) => b - a,
  );

  const [filtro, setFiltro] = useParametroNaUrl<Filtro>(
    PARAMETRO_ANO,
    (bruto) => {
      if (bruto === "todos") return "todos";
      const ano = Number(bruto);
      return bruto && anos.includes(ano) ? ano : anoLetivoEstudante;
    },
    (valor) => (valor === anoLetivoEstudante ? null : String(valor)),
  );

  const [formulario, setFormulario] = useState<Formulario>(null);
  const [mensagem, setMensagem] = useState<string | null>(null);
  const [paraExcluir, setParaExcluir] = useState<Adaptacao | null>(null);
  const [erroExclusao, setErroExclusao] = useState<string | null>(null);
  const [excluindo, iniciarExclusao] = useTransition();
  const areaMensagem = useRef<HTMLDivElement>(null);

  const filtradas =
    filtro === "todos" ? adaptacoes : adaptacoes.filter((a) => a.anoLetivo === filtro);
  // Tempo real: se outra pessoa excluir o registro que está sendo editado, o formulário
  // continua no mesmo lugar (com o que foi digitado); a pessoa descobre só ao salvar.
  const visiveis =
    formulario?.modo === "editar" && !filtradas.some((a) => a.id === formulario.id)
      ? [...filtradas, formulario.registro].sort((x, y) => y.dia.localeCompare(x.dia))
      : filtradas;

  function anunciar(texto: string) {
    setMensagem(texto);
    // Leva o foco para a mensagem (o formulário ou o item podem ter sumido).
    requestAnimationFrame(() => areaMensagem.current?.focus());
  }

  function aoSalvar(texto: string, anoLetivo: number) {
    setFormulario(null);
    // Se o registro for de outro ano, mostra esse ano para ele não "sumir".
    if (filtro !== "todos" && filtro !== anoLetivo) setFiltro(anoLetivo);
    anunciar(texto);
  }

  function abrirNovo() {
    setMensagem(null);
    setFormulario({ modo: "novo" });
  }

  function confirmarExclusao() {
    if (!paraExcluir || excluindo) return;
    const dadosForm = new FormData();
    dadosForm.set("alunoId", alunoId);
    dadosForm.set("id", paraExcluir.id);
    iniciarExclusao(async () => {
      let r;
      try {
        r = await comGravacao(() => excluirAdaptacao(dadosForm));
      } catch {
        setErroExclusao(MSG_CONEXAO);
        return;
      }
      if (!r) return;
      if (r.ok) {
        setParaExcluir(null);
        anunciar(r.mensagem);
      } else {
        setErroExclusao(r.mensagem);
      }
    });
  }

  const textoVazio =
    filtro === "todos"
      ? "Nenhuma adaptação registrada."
      : "Nenhuma adaptação registrada neste ano.";

  return (
    <section aria-labelledby="titulo-adaptacoes" className="flex flex-col gap-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h2 id="titulo-adaptacoes" className="text-xl font-bold text-texto">
          Adaptações
        </h2>
        <div className="flex w-full flex-col gap-4 sm:w-auto sm:flex-row sm:items-end">
          <div className="sm:w-52">
            <CampoSelecao
              rotulo="Ano letivo"
              opcoes={[
                ...anos.map((a) => ({ valor: String(a), rotulo: String(a) })),
                { valor: "todos", rotulo: "Todos os anos" },
              ]}
              value={String(filtro)}
              onChange={(e) => {
                setMensagem(null);
                setFiltro(e.target.value === "todos" ? "todos" : Number(e.target.value));
              }}
            />
          </div>
          {visiveis.length > 0 && formulario?.modo !== "novo" && (
            <Botao onClick={abrirNovo}>
              Registrar adaptação
            </Botao>
          )}
        </div>
      </div>

      <div
        ref={areaMensagem}
        tabIndex={-1}
        role="status"
        className={mensagem ? "outline-none" : "sr-only"}
      >
        {mensagem && <Aviso tipo="sucesso">{mensagem}</Aviso>}
      </div>

      {formulario?.modo === "novo" && (
        <FormularioAdaptacao
          alunoId={alunoId}
          disciplinas={disciplinas}
          hoje={hoje}
          aoSalvar={aoSalvar}
          aoCancelar={() => setFormulario(null)}
        />
      )}

      {visiveis.length === 0 ? (
        formulario?.modo !== "novo" && (
          <Cartao className="flex flex-col items-center gap-4 py-10 text-center">
            <p className="text-lg font-semibold text-texto">{textoVazio}</p>
            <Botao onClick={abrirNovo}>Registrar adaptação</Botao>
          </Cartao>
        )
      ) : (
        <ul role="list" aria-label="Adaptações registradas" className="flex flex-col gap-3">
          {visiveis.map((a) =>
            formulario?.modo === "editar" && formulario.id === a.id ? (
              <li key={a.id}>
                <FormularioAdaptacao
                  alunoId={alunoId}
                  adaptacao={a}
                  disciplinas={disciplinas}
                  hoje={hoje}
                  aoSalvar={aoSalvar}
                  aoCancelar={() => setFormulario(null)}
                />
              </li>
            ) : (
              <ItemAdaptacao
                key={a.id}
                adaptacao={a}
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
        titulo="Excluir esta adaptação?"
        descricao={
          <>
            <p>Não dá para desfazer.</p>
            {paraExcluir && (
              <p className="text-texto-suave">
                Adaptação de {paraExcluir.diaTexto}: {resumir(paraExcluir.descricao)}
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

function resumir(texto: string) {
  return texto.length > 120 ? `${texto.slice(0, 117)}…` : texto;
}

function ItemAdaptacao({
  adaptacao,
  aoEditar,
  aoExcluir,
}: {
  adaptacao: Adaptacao;
  aoEditar: () => void;
  aoExcluir: () => void;
}) {
  const a = adaptacao;
  return (
    <li className="flex flex-col gap-3 rounded-xl border border-linha bg-branco p-4 shadow-sm">
      <div className="flex flex-wrap items-center gap-2">
        <p className="font-bold text-texto">
          <span className="sr-only">Data: </span>
          {a.diaTexto}
        </p>
        {a.trimestre && <Etiqueta>{a.trimestre}º trimestre</Etiqueta>}
        {a.disciplina && (
          <Etiqueta>
            <span className="sr-only">Disciplina: </span>
            {a.disciplina}
          </Etiqueta>
        )}
      </div>
      <p className="whitespace-pre-line break-words text-texto">{a.descricao}</p>
      <div className="flex flex-wrap gap-3">
        <Botao
          variante="secundario"
          onClick={aoEditar}
          aria-label={`Editar adaptação de ${a.diaTexto}`}
        >
          Editar
        </Botao>
        <Botao
          variante="perigoSecundario"
          onClick={aoExcluir}
          aria-label={`Excluir adaptação de ${a.diaTexto}`}
        >
          Excluir
        </Botao>
      </div>
    </li>
  );
}
