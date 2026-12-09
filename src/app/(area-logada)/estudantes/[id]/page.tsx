import type { Metadata } from "next";
import { Suspense } from "react";
import { AvisoDaUrl } from "@/components/AvisoDaUrl";
import { TempoReal } from "@/components/TempoReal";
import { Abas } from "@/components/ui/Abas";
import { Aviso } from "@/components/ui/Aviso";
import { BotaoTentarDeNovo } from "@/components/ui/BotaoTentarDeNovo";
import { Cartao } from "@/components/ui/Cartao";
import { Carregando } from "@/components/ui/Carregando";
import {
  carregarAdaptacoes,
  carregarAvaliacoes,
  carregarFicha,
  carregarOpcoesCadastro,
  type Ficha,
} from "@/lib/estudantes/dados";
import { enderecoDaLista, lerFiltros, montarQuery } from "@/lib/estudantes/filtros";
import { FormularioEstudante } from "../FormularioEstudante";
import { assinatura } from "../assinatura";
import { LinkVoltar } from "../LinkVoltar";
import { AbaAdaptacoes } from "./AbaAdaptacoes";
import { AbaAvaliacoes } from "./AbaAvaliacoes";
import { AcoesDoCadastro } from "./AcoesDoCadastro";
import { CartaoDoEstudante } from "./CartaoDoEstudante";

export const metadata: Metadata = { title: "Ficha do estudante" };

// O layout da área logada omite esta página para quem não está liberado.
// Toda página em (area-logada) precisa desta linha (ver o layout).
export const instant = false;

/**
 * Tempo real: cada aba ouve as tabelas dela mais as do cartão do estudante, sempre
 * filtrando pelo estudante desta ficha. Um só ouvinte por tela (o da aba aberta): no
 * máximo um anúncio por atualização.
 * O cartão aparece em todas as abas e mostra nome, ano/turma, necessidades e
 * observações; por isso as tabelas dele são alunos, aluno_matriculas,
 * aluno_deficiencias e deficiencias.
 */
const CABECALHO = ["alunos", "aluno_matriculas", "aluno_deficiencias", "deficiencias"];
const TABELAS_DADOS = [...CABECALHO, "anos_series"];
const TABELAS_ADAPTACOES = [...CABECALHO, "adaptacoes", "disciplinas"];
const TABELAS_AVALIACOES = [...CABECALHO, "avaliacoes", "disciplinas"];

type NomeAba = "dados" | "adaptacoes" | "avaliacoes";
const ABAS: NomeAba[] = ["dados", "adaptacoes", "avaliacoes"];

const AVISOS = {
  cadastrado: { tipo: "sucesso", texto: "Estudante cadastrado." },
  "cadastrado-sem-necessidades": {
    tipo: "atencao",
    texto:
      "Estudante cadastrado, mas as necessidades não foram salvas. Marque-as de novo e salve.",
  },
} as const;

/** Ficha do estudante: cartão no topo e abas (a aba aberta fica no endereço). */
export default function PaginaFicha({ params, searchParams }: PageProps<"/estudantes/[id]">) {
  return (
    <Suspense
      fallback={
        <div className="flex justify-center py-12">
          <Carregando texto="Carregando a ficha…" mostrarTexto />
        </div>
      }
    >
      <ConteudoFicha params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function ConteudoFicha({ params, searchParams }: PageProps<"/estudantes/[id]">) {
  const [{ id }, parametros] = await Promise.all([params, searchParams]);
  // Os filtros da lista viajam na URL da ficha, para voltar à mesma lista.
  const filtrosDaLista = montarQuery(lerFiltros(parametros));
  const voltar = enderecoDaLista(lerFiltros(parametros));
  const aba: NomeAba = ABAS.find((a) => a === parametros.aba) ?? "dados";
  const resultado = await carregarFicha(id);

  if (resultado.situacao === "sem-acesso") return null;

  if (resultado.situacao === "erro") {
    return (
      <div className="flex animate-entrada flex-col items-start gap-6">
        <LinkVoltar href={voltar} />
        <h1 className="text-2xl font-bold text-texto sm:text-3xl">Ficha do estudante</h1>
        <Aviso tipo="erro" anunciar>
          Não foi possível carregar este estudante. Tente de novo.
        </Aviso>
        <BotaoTentarDeNovo />
      </div>
    );
  }

  const ficha = resultado.dados;

  if (!ficha) {
    return (
      <div className="flex animate-entrada flex-col items-start gap-6">
        <LinkVoltar href={voltar} />
        <Cartao className="flex w-full flex-col gap-3">
          <h1 className="text-2xl font-bold text-texto">Estudante não encontrado</h1>
          <p className="text-texto">Confira o endereço ou procure o estudante na lista.</p>
        </Cartao>
      </div>
    );
  }

  const { estudante } = ficha;
  // Único por estudante: o Next pode manter outra ficha escondida no mesmo documento.
  const idDaAbaDados = `aba-dados-${estudante.id}`;
  const enderecoDaAba = (nome: NomeAba) => {
    const p = new URLSearchParams(filtrosDaLista);
    if (nome !== "dados") p.set("aba", nome);
    const q = p.toString();
    return q ? `/estudantes/${estudante.id}?${q}` : `/estudantes/${estudante.id}`;
  };

  return (
    <div className="flex flex-col gap-6">
      {/*
        Movimento: o topo (voltar, aviso, cartão, abas) entra uma vez, quando a ficha abre.
        O conteúdo da aba é um irmão, com `key`: só ele é remontado (e anima) ao trocar de
        aba. Irmãos, e não um dentro do outro, para os dois deslizes não se somarem.
      */}
      <div className="flex animate-entrada flex-col gap-6">
        <div>
          <LinkVoltar href={voltar} />
        </div>
        <AvisoDaUrl avisos={AVISOS} />

        <CartaoDoEstudante
          ficha={ficha}
          hrefEditar={aba === "dados" ? null : enderecoDaAba("dados")}
          idDaAbaDados={idDaAbaDados}
        />

        <Abas
          rotulo="Partes da ficha"
          abas={[
            {
              rotulo: "Dados",
              href: enderecoDaAba("dados"),
              atual: aba === "dados",
              id: idDaAbaDados,
            },
            {
              rotulo: "Adaptações",
              href: enderecoDaAba("adaptacoes"),
              atual: aba === "adaptacoes",
            },
            {
              rotulo: "Avaliações",
              href: enderecoDaAba("avaliacoes"),
              atual: aba === "avaliacoes",
            },
          ]}
        />
      </div>

      <div key={aba} className="animate-entrada-aba">
        {aba === "dados" && <AbaDados ficha={ficha} filtros={filtrosDaLista} />}
        {aba === "adaptacoes" && <ConteudoAdaptacoes ficha={ficha} />}
        {aba === "avaliacoes" && <ConteudoAvaliacoes ficha={ficha} />}
      </div>
    </div>
  );
}

async function AbaDados({ ficha, filtros }: { ficha: Ficha; filtros: string }) {
  const opcoes = await carregarOpcoesCadastro();
  if (opcoes.situacao === "sem-acesso") return null;
  if (opcoes.situacao === "erro") return <ErroAoCarregar />;

  const { estudante } = ficha;
  return (
    <section aria-labelledby="titulo-dados" className="flex flex-col gap-6">
      <TempoReal
        tabelas={TABELAS_DADOS}
        alunoId={estudante.id}
        assinatura={assinatura({ ficha, opcoes: opcoes.dados })}
        mensagem="A ficha foi atualizada."
      />
      <h2 id="titulo-dados" className="text-xl font-bold text-texto">
        Dados
      </h2>
      <Cartao>
        <FormularioEstudante
          key={estudante.id}
          modo="edicao"
          estudanteId={estudante.id}
          inicial={{
            nome: estudante.nome,
            anoSerieId: estudante.anoSerieId,
            turma: estudante.turma,
            anoLetivo: String(estudante.anoLetivo),
            necessidades: estudante.necessidades.map((n) => n.id),
            observacoes: ficha.observacoes ?? "",
          }}
          opcoes={opcoes.dados}
          atual={{ anoSerieId: estudante.anoSerieId, necessidades: estudante.necessidades }}
          filtros={filtros}
        />
      </Cartao>
      <AcoesDoCadastro
        estudanteId={estudante.id}
        nome={estudante.nome}
        ativo={estudante.ativo}
        numeroAvaliacoes={ficha.numeroAvaliacoes}
        filtros={filtros}
      />
    </section>
  );
}

async function ConteudoAdaptacoes({ ficha }: { ficha: Ficha }) {
  const { id: alunoId, anoLetivo } = ficha.estudante;
  const resultado = await carregarAdaptacoes(alunoId);
  if (resultado.situacao === "sem-acesso") return null;
  if (resultado.situacao === "erro") return <ErroAoCarregar />;
  return (
    <>
      <TempoReal
        tabelas={TABELAS_ADAPTACOES}
        alunoId={alunoId}
        assinatura={assinatura({
          cabecalho: ficha.estudante,
          observacoes: ficha.observacoes,
          dados: resultado.dados,
        })}
        mensagem="A ficha foi atualizada."
      />
      <AbaAdaptacoes
        key={alunoId}
        alunoId={alunoId}
        anoLetivoEstudante={anoLetivo}
        dados={resultado.dados}
      />
    </>
  );
}

async function ConteudoAvaliacoes({ ficha }: { ficha: Ficha }) {
  const { id: alunoId, anoLetivo } = ficha.estudante;
  const resultado = await carregarAvaliacoes(alunoId);
  if (resultado.situacao === "sem-acesso") return null;
  if (resultado.situacao === "erro") return <ErroAoCarregar />;
  return (
    <>
      <TempoReal
        tabelas={TABELAS_AVALIACOES}
        alunoId={alunoId}
        assinatura={assinatura({
          cabecalho: ficha.estudante,
          observacoes: ficha.observacoes,
          numero: ficha.numeroAvaliacoes,
          dados: resultado.dados,
        })}
        mensagem="A ficha foi atualizada."
      />
      <AbaAvaliacoes
        key={alunoId}
        alunoId={alunoId}
        anoLetivoEstudante={anoLetivo}
        dados={resultado.dados}
      />
    </>
  );
}

function ErroAoCarregar() {
  return (
    <div className="flex flex-col items-start gap-4">
      <Aviso tipo="erro" anunciar>
        Não foi possível carregar esta parte da ficha. Tente de novo.
      </Aviso>
      <BotaoTentarDeNovo />
    </div>
  );
}
