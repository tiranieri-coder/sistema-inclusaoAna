"use client";

import { useId, useRef, useState } from "react";
import { AreaTexto } from "@/components/ui/AreaTexto";
import { Botao } from "@/components/ui/Botao";
import { CampoArquivo } from "@/components/ui/CampoArquivo";
import { CampoSelecao } from "@/components/ui/CampoSelecao";
import { CampoTexto } from "@/components/ui/CampoTexto";
import { ResumoDeErros } from "@/components/ui/ResumoDeErros";
import {
  ACEITAR_ARQUIVO,
  BYTES_DA_ASSINATURA,
  formatarTamanho,
  LIMITE_OBSERVACOES,
  LIMITE_TITULO,
  MSG_ARQUIVO,
  ROTULOS_AVALIACAO,
  tipoDeclarado,
  tipoPelaAssinatura,
  validarArquivo,
  validarCamposAvaliacao,
  type CampoAvaliacao,
  type CamposAvaliacao,
  type ErrosAvaliacao,
} from "@/lib/estudantes/avaliacoes";
import { TRIMESTRES } from "@/lib/estudantes/adaptacoes";
import type { Avaliacao, Disciplina } from "@/lib/estudantes/dados";
import { SUPABASE_PUBLISHABLE_KEY } from "@/lib/supabase/config";
import {
  confirmarEnvio,
  prepararEnvio,
  salvarAvaliacao,
  type RespostaAvaliacao,
} from "../acoes-avaliacoes";
import { comGravacao } from "@/hooks/useTempoReal";

const MSG_CONFIRA = "Confira os campos marcados.";
const MSG_ENVIAR = "Não foi possível enviar agora. Tente de novo.";
const MSG_SALVAR = "Não foi possível salvar agora. Tente de novo.";
const MSG_RECUSADO =
  "O armazenamento recusou o arquivo. Confira o tipo e o tamanho e tente de novo.";
const ORDEM: CampoAvaliacao[] = [
  "arquivo",
  "titulo",
  "disciplinaId",
  "anoLetivo",
  "trimestre",
  "data",
  "descricao",
];

type Props = {
  alunoId: string;
  /** Na edição: a avaliação que está sendo editada. */
  avaliacao?: Avaliacao;
  /** Ano letivo atual do estudante (padrão do envio). */
  anoLetivoEstudante: number;
  disciplinas: Disciplina[];
  hoje: string;
  aoSalvar: (mensagem: string, anoLetivo: number) => void;
  aoCancelar: () => void;
};

/**
 * Envia o arquivo direto do navegador para o Storage, pela URL assinada que o servidor
 * devolve (o arquivo não passa pelo servidor do site). Usa XMLHttpRequest só para ter
 * o progresso em porcentagem, sem biblioteca nova.
 */
function subirArquivo(
  url: string,
  arquivo: File,
  tipo: string,
  aoProgresso: (porcento: number) => void,
): Promise<"ok" | "rede" | "recusado"> {
  return new Promise((resolver) => {
    const xhr = new XMLHttpRequest();
    xhr.open("PUT", url);
    xhr.setRequestHeader("content-type", tipo);
    // Arquivo de estudante: nenhum cache (navegador, CDN) guarda cópia.
    xhr.setRequestHeader("cache-control", "no-store");
    xhr.setRequestHeader("x-upsert", "false");
    xhr.setRequestHeader("apikey", SUPABASE_PUBLISHABLE_KEY);
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable) aoProgresso(Math.round((e.loaded / e.total) * 100));
    };
    xhr.onload = () => resolver(xhr.status >= 200 && xhr.status < 300 ? "ok" : "recusado");
    xhr.onerror = () => resolver("rede");
    xhr.ontimeout = () => resolver("rede");
    xhr.send(arquivo);
  });
}

export function FormularioAvaliacao({
  alunoId,
  avaliacao,
  anoLetivoEstudante,
  disciplinas,
  hoje,
  aoSalvar,
  aoCancelar,
}: Props) {
  const edicao = !!avaliacao;
  const prefixo = useId();
  const idDe = (campo: CampoAvaliacao) => `${prefixo}-${campo}`;
  const [campos, setCampos] = useState<CamposAvaliacao>(() =>
    avaliacao
      ? {
          titulo: avaliacao.titulo,
          disciplinaId: avaliacao.disciplinaId,
          anoLetivo: String(avaliacao.anoLetivo),
          trimestre: String(avaliacao.trimestre),
          data: avaliacao.dia,
          descricao: avaliacao.descricao ?? "",
        }
      : {
          titulo: "",
          disciplinaId: "",
          anoLetivo: String(anoLetivoEstudante),
          trimestre: "",
          data: hoje,
          descricao: "",
        },
  );
  const [arquivo, setArquivo] = useState<File | null>(null);
  const [erros, setErros] = useState<ErrosAvaliacao>({});
  const [mensagemErro, setMensagemErro] = useState<string | null>(null);
  const [progresso, setProgresso] = useState<number | null>(null);
  const [anuncio, setAnuncio] = useState("");
  const [enviando, setEnviando] = useState(false);
  const ocupado = useRef(false);
  const resumo = useRef<HTMLDivElement>(null);

  function mudar(campo: keyof CamposAvaliacao, valor: string) {
    setCampos((anteriores) => ({ ...anteriores, [campo]: valor }));
  }

  function mostrarErros(mensagem: string, novos: ErrosAvaliacao = {}) {
    setErros(novos);
    setMensagemErro(mensagem);
    setAnuncio("");
    requestAnimationFrame(() => resumo.current?.focus());
  }

  /** Confere o arquivo escolhido: nome, tipo, tamanho e os primeiros bytes. */
  async function conferirArquivo(): Promise<{ erro: string | null; tipo: string }> {
    if (!arquivo) return { erro: MSG_ARQUIVO.falta, tipo: "" };
    const tipo = tipoDeclarado(arquivo.name, arquivo.type);
    const erro = validarArquivo({ nome: arquivo.name, tipo, tamanho: arquivo.size });
    if (erro) return { erro, tipo };
    const bytes = new Uint8Array(await arquivo.slice(0, BYTES_DA_ASSINATURA).arrayBuffer());
    if (tipoPelaAssinatura(bytes) !== tipo) return { erro: MSG_ARQUIVO.tipo, tipo };
    return { erro: null, tipo };
  }

  function dadosDoFormulario(tipo: string) {
    const dados = new FormData();
    dados.set("alunoId", alunoId);
    for (const [chave, valor] of Object.entries(campos)) dados.set(chave, valor);
    if (avaliacao) dados.set("id", avaliacao.id);
    if (arquivo) {
      dados.set("arquivoNome", arquivo.name);
      dados.set("arquivoTipo", tipo);
      dados.set("arquivoTamanho", String(arquivo.size));
    }
    return dados;
  }

  async function enviar(evento: React.FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    if (ocupado.current) return;
    ocupado.current = true;

    const conferencia = validarCamposAvaliacao(campos, hoje, edicao);
    const novosErros: ErrosAvaliacao = { ...conferencia.erros };
    let tipo = "";
    if (!edicao) {
      const arq = await conferirArquivo();
      tipo = arq.tipo;
      if (arq.erro) novosErros.arquivo = arq.erro;
    }
    if (Object.keys(novosErros).length > 0) {
      ocupado.current = false;
      mostrarErros(MSG_CONFIRA, novosErros);
      return;
    }

    const dados = dadosDoFormulario(tipo);
    setMensagemErro(null);
    setErros({});
    setEnviando(true);

    // Sem startTransition em volta: são várias ações do servidor em sequência, e o
    // Next só despacha a próxima depois que a anterior termina de ser aplicada.
    try {
      if (edicao) {
        const r = await comGravacao(() => salvarAvaliacao(dados));
        if (!r) return;
        if (r.ok) aoSalvar(r.mensagem, r.anoLetivo);
        else mostrarErros(r.mensagem, r.erros);
        return;
      }

      setAnuncio("Enviando o arquivo…");
      setProgresso(0);
      // As três etapas (preparo, envio do arquivo, confirmação) numa gravação só: a busca
      // do tempo real espera o envio inteiro terminar, e não dispara entre uma etapa e outra.
      const r = await comGravacao(async (): Promise<RespostaAvaliacao> => {
        const preparo = await prepararEnvio(dados);
        if (!preparo.ok) return preparo;
        const envio = await subirArquivo(preparo.urlEnvio, arquivo as File, tipo, setProgresso);
        if (envio !== "ok") {
          return { ok: false, mensagem: envio === "rede" ? MSG_ENVIAR : MSG_RECUSADO };
        }
        dados.set("caminho", preparo.caminho);
        return confirmarEnvio(dados);
      });
      if (!r) return;
      if (r.ok) aoSalvar(r.mensagem, r.anoLetivo);
      else mostrarErros(r.mensagem, r.erros);
    } catch {
      mostrarErros(edicao ? MSG_SALVAR : MSG_ENVIAR);
    } finally {
      ocupado.current = false;
      setEnviando(false);
      setProgresso(null);
    }
  }

  // Disciplinas ativas, mais a atual do registro (na edição) se estiver desativada.
  const opcoesDisciplina = disciplinas
    .filter((d) => d.ativa || d.id === avaliacao?.disciplinaId)
    .map((d) => ({ valor: d.id, rotulo: d.ativa ? d.nome : `${d.nome} (desativada)` }));

  const listaErros = ORDEM.filter((c) => erros[c]).map((c) => ({
    idCampo: idDe(c),
    rotulo: ROTULOS_AVALIACAO[c],
    mensagem: erros[c] as string,
  }));
  const titulo = edicao ? "Editar avaliação" : "Enviar avaliação";

  return (
    <form
      noValidate
      onSubmit={enviar}
      aria-label={titulo}
      className="flex flex-col gap-5 rounded-xl border-2 border-azul bg-branco p-4 sm:p-5"
    >
      <h3 className="text-lg font-bold text-texto">{titulo}</h3>

      {mensagemErro && (
        <ResumoDeErros ref={resumo} mensagem={mensagemErro} erros={listaErros} />
      )}
      {/* Anúncio do envio para leitores de tela (início; o resultado aparece fora). */}
      <p role="status" className="sr-only">
        {anuncio}
      </p>

      {!edicao && (
        <CampoArquivo
          id={idDe("arquivo")}
          rotulo="Arquivo"
          ajuda="PDF, JPG, PNG ou WebP, até 10 MB."
          aceitar={ACEITAR_ARQUIVO}
          arquivo={arquivo}
          tamanhoTexto={arquivo ? formatarTamanho(arquivo.size) : undefined}
          aoEscolher={(novo) => {
            setArquivo(novo);
            setErros((e) => ({ ...e, arquivo: undefined }));
          }}
          erro={erros.arquivo}
          desativado={enviando}
        />
      )}

      <CampoTexto
        id={idDe("titulo")}
        rotulo="Título"
        maxLength={LIMITE_TITULO}
        autoComplete="off"
        aria-required="true"
        value={campos.titulo}
        erro={erros.titulo}
        onChange={(e) => mudar("titulo", e.target.value)}
      />

      <div className="grid gap-4 sm:grid-cols-2">
        <CampoSelecao
          id={idDe("disciplinaId")}
          rotulo="Disciplina"
          opcaoVazia={campos.disciplinaId ? undefined : "Escolha a disciplina"}
          opcoes={opcoesDisciplina}
          aria-required="true"
          value={campos.disciplinaId}
          erro={erros.disciplinaId}
          onChange={(e) => mudar("disciplinaId", e.target.value)}
        />
        <CampoTexto
          id={idDe("data")}
          type="date"
          rotulo="Data da avaliação"
          max={hoje}
          aria-required="true"
          value={campos.data}
          erro={erros.data}
          onChange={(e) => mudar("data", e.target.value)}
        />
        {edicao ? (
          <div className="flex flex-col gap-1.5 sm:col-span-2">
            <p className="font-semibold text-texto">Ano letivo e trimestre</p>
            <p className="text-texto">
              {campos.anoLetivo} · {campos.trimestre}º trimestre
            </p>
            <p className="text-sm text-texto-suave">
              Para mudar o ano ou o trimestre, exclua e envie de novo.
            </p>
          </div>
        ) : (
          <>
            <CampoTexto
              id={idDe("anoLetivo")}
              rotulo="Ano letivo"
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
              rotulo="Trimestre"
              opcaoVazia="Escolha o trimestre"
              opcoes={TRIMESTRES.map((t) => ({ valor: t.valor, rotulo: t.rotulo }))}
              aria-required="true"
              value={campos.trimestre}
              erro={erros.trimestre}
              onChange={(e) => mudar("trimestre", e.target.value)}
            />
          </>
        )}
      </div>

      <AreaTexto
        id={idDe("descricao")}
        rotulo="Observações"
        ajuda={`Opcional. Até ${LIMITE_OBSERVACOES} caracteres.`}
        maxLength={LIMITE_OBSERVACOES}
        rows={3}
        value={campos.descricao}
        erro={erros.descricao}
        onChange={(e) => mudar("descricao", e.target.value)}
      />

      {progresso !== null && (
        <div className="flex flex-col gap-1.5">
          <p className="text-sm font-semibold text-texto" aria-hidden="true">
            Enviando o arquivo… {progresso}%
          </p>
          <progress
            max={100}
            value={progresso}
            aria-label="Progresso do envio"
            className="h-3 w-full overflow-hidden rounded-full [&::-moz-progress-bar]:bg-azul [&::-webkit-progress-bar]:bg-linha [&::-webkit-progress-value]:bg-azul"
          />
        </div>
      )}

      <div className="flex flex-col gap-3 sm:flex-row">
        <Botao
          type="submit"
          ocupado={enviando}
          textoOcupado={edicao ? "Salvando…" : "Enviando…"}
        >
          {edicao ? "Salvar alterações" : "Enviar avaliação"}
        </Botao>
        <Botao variante="secundario" onClick={aoCancelar} disabled={enviando}>
          Cancelar
        </Botao>
      </div>
    </form>
  );
}
