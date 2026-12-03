"use client";

import { useId, useRef, useState, useTransition } from "react";
import { AreaTexto } from "@/components/ui/AreaTexto";
import { Botao } from "@/components/ui/Botao";
import { CampoSelecao } from "@/components/ui/CampoSelecao";
import { CampoTexto } from "@/components/ui/CampoTexto";
import { ResumoDeErros } from "@/components/ui/ResumoDeErros";
import {
  LIMITE_DESCRICAO,
  ROTULOS_ADAPTACAO,
  TRIMESTRES,
  validarCamposAdaptacao,
  type CampoAdaptacao,
  type CamposAdaptacao,
  type ErrosAdaptacao,
} from "@/lib/estudantes/adaptacoes";
import type { Adaptacao, Disciplina } from "@/lib/estudantes/dados";
import { salvarAdaptacao, type RespostaAdaptacao } from "../acoes";
import { comGravacao } from "@/hooks/useTempoReal";

const MSG_CONFIRA = "Confira os campos marcados.";
const MSG_CONEXAO = "Não foi possível salvar agora. Tente de novo.";
const ORDEM: CampoAdaptacao[] = ["descricao", "data", "anoLetivo", "trimestre", "disciplinaId"];

type Props = {
  alunoId: string;
  /** Na edição: a adaptação que está sendo editada. */
  adaptacao?: Adaptacao;
  disciplinas: Disciplina[];
  /** "AAAA-MM-DD" de hoje em Brasília. */
  hoje: string;
  aoSalvar: (mensagem: string, anoLetivo: number) => void;
  aoCancelar: () => void;
};

/** Registrar ou editar uma adaptação (aparece dentro da própria aba). */
export function FormularioAdaptacao({
  alunoId,
  adaptacao,
  disciplinas,
  hoje,
  aoSalvar,
  aoCancelar,
}: Props) {
  const prefixo = useId();
  const idDe = (campo: CampoAdaptacao) => `${prefixo}-${campo}`;
  const [campos, setCampos] = useState<CamposAdaptacao>(() =>
    adaptacao
      ? {
          descricao: adaptacao.descricao,
          data: adaptacao.dia,
          anoLetivo: String(adaptacao.anoLetivo),
          trimestre: adaptacao.trimestre ? String(adaptacao.trimestre) : "",
          disciplinaId: adaptacao.disciplinaId ?? "",
        }
      : {
          descricao: "",
          data: hoje,
          anoLetivo: hoje.slice(0, 4),
          trimestre: "",
          disciplinaId: "",
        },
  );
  // O ano letivo acompanha a data enquanto a pessoa não mexer nele.
  // Na edição, só acompanha se ainda for o ano da data.
  const [anoTocado, setAnoTocado] = useState(
    () => !!adaptacao && String(adaptacao.anoLetivo) !== adaptacao.dia.slice(0, 4),
  );
  const [erros, setErros] = useState<ErrosAdaptacao>({});
  const [mensagemErro, setMensagemErro] = useState<string | null>(null);
  const [enviando, iniciar] = useTransition();
  const resumo = useRef<HTMLDivElement>(null);

  function mudar(campo: CampoAdaptacao, valor: string) {
    setCampos((anteriores) => {
      const novos = { ...anteriores, [campo]: valor };
      if (campo === "data" && !anoTocado && /^\d{4}-/.test(valor)) {
        novos.anoLetivo = valor.slice(0, 4);
      }
      return novos;
    });
    if (campo === "anoLetivo") setAnoTocado(true);
  }

  function mostrarErros(mensagem: string, novos: ErrosAdaptacao = {}) {
    setErros(novos);
    setMensagemErro(mensagem);
    requestAnimationFrame(() => resumo.current?.focus());
  }

  function enviar(evento: React.FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    if (enviando) return;
    const conferencia = validarCamposAdaptacao(campos, hoje);
    if (!conferencia.valores) {
      mostrarErros(MSG_CONFIRA, conferencia.erros);
      return;
    }
    const dados = new FormData(evento.currentTarget);
    iniciar(async () => {
      let r: RespostaAdaptacao | undefined;
      try {
        r = await comGravacao(() => salvarAdaptacao(dados));
      } catch {
        mostrarErros(MSG_CONEXAO);
        return;
      }
      if (!r) return;
      if (r.ok) aoSalvar(r.mensagem, r.anoLetivo);
      else mostrarErros(r.mensagem, r.erros);
    });
  }

  // Disciplinas ativas, mais a atual do registro se estiver desativada.
  const opcoesDisciplina = disciplinas
    .filter((d) => d.ativa || d.id === adaptacao?.disciplinaId)
    .map((d) => ({ valor: d.id, rotulo: d.ativa ? d.nome : `${d.nome} (desativada)` }));

  const listaErros = ORDEM.filter((c) => erros[c]).map((c) => ({
    idCampo: idDe(c),
    rotulo: ROTULOS_ADAPTACAO[c],
    mensagem: erros[c] as string,
  }));
  const titulo = adaptacao ? "Editar adaptação" : "Registrar adaptação";

  return (
    <form
      noValidate
      onSubmit={enviar}
      aria-label={titulo}
      className="flex flex-col gap-5 rounded-xl border-2 border-azul bg-branco p-4 sm:p-5"
    >
      <h3 className="text-lg font-bold text-texto">{titulo}</h3>
      <input type="hidden" name="alunoId" value={alunoId} />
      {adaptacao && <input type="hidden" name="id" value={adaptacao.id} />}

      {mensagemErro && (
        <ResumoDeErros ref={resumo} mensagem={mensagemErro} erros={listaErros} />
      )}

      <AreaTexto
        id={idDe("descricao")}
        name="descricao"
        rotulo="Descrição"
        ajuda={`O que foi adaptado e como. Até ${LIMITE_DESCRICAO} caracteres.`}
        maxLength={LIMITE_DESCRICAO}
        rows={4}
        aria-required="true"
        autoFocus
        value={campos.descricao}
        erro={erros.descricao}
        onChange={(e) => mudar("descricao", e.target.value)}
      />

      <div className="grid gap-4 sm:grid-cols-2">
        <CampoTexto
          id={idDe("data")}
          name="data"
          type="date"
          rotulo="Data"
          max={hoje}
          aria-required="true"
          value={campos.data}
          erro={erros.data}
          onChange={(e) => mudar("data", e.target.value)}
        />
        <CampoTexto
          id={idDe("anoLetivo")}
          name="anoLetivo"
          rotulo="Ano letivo"
          ajuda="Vem com o ano da data. Mude se precisar."
          inputMode="numeric"
          autoComplete="off"
          maxLength={4}
          aria-required="true"
          value={campos.anoLetivo}
          erro={erros.anoLetivo}
          onChange={(e) => mudar("anoLetivo", e.target.value)}
        />
        <CampoSelecao
          id={idDe("trimestre")}
          name="trimestre"
          rotulo="Trimestre"
          opcaoVazia="Sem trimestre"
          opcoes={TRIMESTRES.map((t) => ({ valor: t.valor, rotulo: t.rotulo }))}
          value={campos.trimestre}
          erro={erros.trimestre}
          onChange={(e) => mudar("trimestre", e.target.value)}
        />
        <CampoSelecao
          id={idDe("disciplinaId")}
          name="disciplinaId"
          rotulo="Disciplina"
          opcaoVazia="Sem disciplina"
          opcoes={opcoesDisciplina}
          value={campos.disciplinaId}
          erro={erros.disciplinaId}
          onChange={(e) => mudar("disciplinaId", e.target.value)}
        />
      </div>

      <div className="flex flex-col gap-3 sm:flex-row">
        <Botao type="submit" ocupado={enviando} textoOcupado="Salvando…">
          {adaptacao ? "Salvar alterações" : "Registrar adaptação"}
        </Botao>
        <Botao variante="secundario" onClick={aoCancelar} disabled={enviando}>
          Cancelar
        </Botao>
      </div>
    </form>
  );
}
