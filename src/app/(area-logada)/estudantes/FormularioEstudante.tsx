"use client";

import { useId, useRef, useState, useTransition } from "react";
import { Aviso } from "@/components/ui/Aviso";
import { AreaTexto } from "@/components/ui/AreaTexto";
import { Botao } from "@/components/ui/Botao";
import { CaixasDeMarcar } from "@/components/ui/CaixasDeMarcar";
import { CampoSelecao, type GrupoDeOpcoes } from "@/components/ui/CampoSelecao";
import { CampoTexto } from "@/components/ui/CampoTexto";
import { ResumoDeErros } from "@/components/ui/ResumoDeErros";
import {
  LIMITES_ESTUDANTE,
  ROTULOS_ESTUDANTE,
  validarCamposEstudante,
  type CampoEstudante,
  type CamposEstudante,
  type ErrosEstudante,
} from "@/lib/estudantes/cadastro";
import type { OpcoesCadastro } from "@/lib/estudantes/dados";
import { ETAPAS, type NecessidadeDoEstudante } from "@/lib/estudantes/tipos";
import {
  cadastrarEstudante,
  salvarEstudante,
  type RespostaEstudante,
} from "./acoes";
import { comGravacao } from "@/hooks/useTempoReal";

/** Comparação dos campos (as necessidades em qualquer ordem). */
function chaveDosCampos(c: CamposEstudante) {
  return JSON.stringify({ ...c, necessidades: [...c.necessidades].sort() });
}

const MSG_CONFIRA = "Confira os campos marcados.";
const MSG_CONEXAO = "Não foi possível salvar agora. Tente de novo.";

/** Ordem dos campos no resumo de erros (a mesma da tela). */
const ORDEM: CampoEstudante[] = [
  "nome",
  "anoSerieId",
  "turma",
  "anoLetivo",
  "necessidades",
  "observacoes",
];

type Props = {
  modo: "novo" | "edicao";
  /** Na edição: id do estudante. */
  estudanteId?: string;
  inicial: CamposEstudante;
  opcoes: OpcoesCadastro;
  /** Na edição: ano/série e necessidades atuais (podem estar desativados no catálogo). */
  atual?: { anoSerieId: string; necessidades: NecessidadeDoEstudante[] };
  /** Filtros da lista (para voltar à mesma lista depois de cadastrar). */
  filtros: string;
};

/**
 * Formulário do cadastro do estudante (usado no cadastro novo e na aba "Dados").
 * Os valores ficam no estado da tela: um erro nunca apaga o que foi digitado.
 */
export function FormularioEstudante({
  modo,
  estudanteId,
  inicial,
  opcoes,
  atual,
  filtros,
}: Props) {
  const prefixo = useId();
  const idDe = (campo: CampoEstudante) => `${prefixo}-${campo}`;
  const [campos, setCampos] = useState<CamposEstudante>(inicial);
  // Tempo real: quando os dados chegam de novo do servidor (outra pessoa mudou), o
  // formulário acompanha só se a pessoa não tiver mexido nele; o que ela digitou fica.
  const [base, setBase] = useState<CamposEstudante>(inicial);
  if (chaveDosCampos(inicial) !== chaveDosCampos(base)) {
    setBase(inicial);
    if (chaveDosCampos(campos) === chaveDosCampos(base)) setCampos(inicial);
  }
  const [erros, setErros] = useState<ErrosEstudante>({});
  const [mensagemErro, setMensagemErro] = useState<string | null>(null);
  const [sucesso, setSucesso] = useState<string | null>(null);
  const [enviando, iniciar] = useTransition();
  const resumo = useRef<HTMLDivElement>(null);

  function mudar<C extends CampoEstudante>(campo: C, valor: CamposEstudante[C]) {
    setCampos((anteriores) => ({ ...anteriores, [campo]: valor }));
    setSucesso(null);
  }

  function mostrarErros(mensagem: string, novos: ErrosEstudante = {}) {
    setErros(novos);
    setMensagemErro(mensagem);
    setSucesso(null);
    // Espera a tela desenhar o resumo antes de levar o foco até ele.
    requestAnimationFrame(() => resumo.current?.focus());
  }

  function enviar(evento: React.FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    if (enviando) return;

    const conferencia = validarCamposEstudante(campos);
    if (!conferencia.valores) {
      mostrarErros(MSG_CONFIRA, conferencia.erros);
      return;
    }

    const dados = new FormData(evento.currentTarget);
    iniciar(async () => {
      let resposta: RespostaEstudante | undefined;
      try {
        resposta =
          modo === "novo"
            ? await comGravacao(() => cadastrarEstudante(dados))
            : await comGravacao(() => salvarEstudante(dados));
      } catch {
        mostrarErros(MSG_CONEXAO);
        return;
      }
      // Cadastro com sucesso: o servidor já levou para a ficha (não há resposta).
      if (!resposta) return;
      if (resposta.ok) {
        setCampos(resposta.valores);
        setErros({});
        setMensagemErro(null);
        setSucesso(resposta.mensagem);
      } else {
        mostrarErros(resposta.mensagem, resposta.erros);
      }
    });
  }

  // Ano/série: só os ativos, mais o atual do estudante (se estiver desativado).
  const anosVisiveis = opcoes.anosSeries.filter(
    (a) => a.ativo || a.id === atual?.anoSerieId,
  );
  const grupos: GrupoDeOpcoes[] = [
    ...ETAPAS.map((etapa) => ({
      rotulo: etapa.rotulo,
      opcoes: anosVisiveis
        .filter((a) => a.etapa === etapa.valor)
        .map((a) => ({ valor: a.id, rotulo: a.ativo ? a.nome : `${a.nome} (desativado)` })),
    })),
    {
      rotulo: "Outros",
      opcoes: anosVisiveis
        .filter((a) => a.etapa === null)
        .map((a) => ({ valor: a.id, rotulo: a.nome })),
    },
  ].filter((g) => g.opcoes.length > 0);

  // Necessidades: as ativas do catálogo, mais as desativadas que o estudante já tem.
  const desativadasDoEstudante = (atual?.necessidades ?? []).filter((n) => !n.ativa);
  const itensNecessidade = [
    ...opcoes.necessidades.filter((n) => n.ativa),
    ...desativadasDoEstudante.filter(
      (n) => !opcoes.necessidades.some((c) => c.id === n.id && c.ativa),
    ),
  ]
    .sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"))
    .map((n) => ({
      valor: n.id,
      rotulo: n.nome,
      detalhe: n.ativa ? undefined : "(desativada)",
    }));

  const listaErros = ORDEM.filter((c) => erros[c]).map((c) => ({
    idCampo: idDe(c),
    rotulo: ROTULOS_ESTUDANTE[c],
    mensagem: erros[c] as string,
  }));
  const idSugestoes = `${prefixo}-turmas`;
  const idHistorico = `${prefixo}-historico`;

  return (
    <form noValidate onSubmit={enviar} className="flex flex-col gap-6">
      {estudanteId && <input type="hidden" name="id" value={estudanteId} />}
      <input type="hidden" name="filtros" value={filtros} />

      {mensagemErro && (
        <ResumoDeErros ref={resumo} mensagem={mensagemErro} erros={listaErros} />
      )}
      <div role="status" className={sucesso ? undefined : "sr-only"}>
        {sucesso && <Aviso tipo="sucesso">{sucesso}</Aviso>}
      </div>

      <CampoTexto
        id={idDe("nome")}
        name="nome"
        rotulo="Nome completo"
        autoComplete="off"
        maxLength={LIMITES_ESTUDANTE.nome}
        aria-required="true"
        value={campos.nome}
        erro={erros.nome}
        onChange={(e) => mudar("nome", e.target.value)}
      />

      <fieldset className="flex min-w-0 flex-col gap-4" aria-describedby={idHistorico}>
        <legend className="mb-1 text-lg font-bold text-texto">Ano/série e turma</legend>
        <p id={idHistorico} className="text-sm text-texto-suave">
          Ao mudar o ano letivo, a turma do ano anterior fica guardada no histórico.
        </p>
        <div className="grid gap-4 sm:grid-cols-3">
          <CampoSelecao
            id={idDe("anoSerieId")}
            name="anoSerieId"
            rotulo="Ano/série"
            opcaoVazia={campos.anoSerieId ? undefined : "Escolha o ano/série"}
            grupos={grupos}
            aria-required="true"
            value={campos.anoSerieId}
            erro={erros.anoSerieId}
            onChange={(e) => mudar("anoSerieId", e.target.value)}
          />
          <CampoTexto
            id={idDe("turma")}
            name="turma"
            rotulo="Turma"
            list={idSugestoes}
            autoComplete="off"
            maxLength={LIMITES_ESTUDANTE.turma}
            aria-required="true"
            value={campos.turma}
            erro={erros.turma}
            onChange={(e) => mudar("turma", e.target.value)}
          />
          <CampoTexto
            id={idDe("anoLetivo")}
            name="anoLetivo"
            rotulo="Ano letivo"
            inputMode="numeric"
            autoComplete="off"
            maxLength={4}
            aria-required="true"
            value={campos.anoLetivo}
            erro={erros.anoLetivo}
            onChange={(e) => mudar("anoLetivo", e.target.value)}
          />
        </div>
        <datalist id={idSugestoes}>
          {opcoes.turmas.map((t) => (
            <option key={t} value={t} />
          ))}
        </datalist>
      </fieldset>

      <CaixasDeMarcar
        id={idDe("necessidades")}
        nome="necessidades"
        legenda="Necessidades"
        ajuda="Marque todas as que se aplicam. Pode ficar sem nenhuma."
        itens={itensNecessidade}
        marcados={campos.necessidades}
        aoMudar={(marcados) => mudar("necessidades", marcados)}
        erro={erros.necessidades}
        textoVazio="Ainda não há necessidades cadastradas."
      />

      <AreaTexto
        id={idDe("observacoes")}
        name="observacoes"
        rotulo="Observações"
        ajuda={`Opcional. Até ${LIMITES_ESTUDANTE.observacoes} caracteres.`}
        maxLength={LIMITES_ESTUDANTE.observacoes}
        rows={5}
        value={campos.observacoes}
        erro={erros.observacoes}
        onChange={(e) => mudar("observacoes", e.target.value)}
      />

      <div>
        <Botao type="submit" ocupado={enviando} textoOcupado="Salvando…">
          {modo === "novo" ? "Cadastrar estudante" : "Salvar alterações"}
        </Botao>
      </div>
    </form>
  );
}
