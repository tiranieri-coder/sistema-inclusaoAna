import { Suspense, type ReactNode } from "react";
import { BotaoSair } from "@/components/BotaoSair";
import { CascaAreaLogada } from "@/components/CascaAreaLogada";
import { Marca } from "@/components/Marca";
import { DescartarAreaLogada, MarcaAreaLogada } from "@/components/SaidaDaAreaLogada";
import { BotaoTentarDeNovo } from "@/components/ui/BotaoTentarDeNovo";
import { Cartao } from "@/components/ui/Cartao";
import { Carregando } from "@/components/ui/Carregando";
import { obterAcesso } from "@/lib/acesso";

/**
 * Área logada. A sessão é lida por requisição (no servidor), então tudo o que
 * depende de quem entrou fica atrás de um <Suspense>.
 * - Sem sessão válida: obterAcesso() manda para /entrar.
 * - Entrou mas não está liberado: só a tela de "acesso não liberado", sem nenhum dado.
 * - Supabase fora do ar: só a tela "Não foi possível conectar", sem nenhum dado,
 *   menu ou nome de quem entrou.
 *
 * A guarda fica aqui, num só lugar, de propósito: nenhuma página nova consegue
 * "esquecer" a checagem. Mesmo assim, toda página que busca dados chama
 * obterAcesso() antes da consulta (o Next pode montar a página separada do layout).
 * Como a página filha deixa de ser renderizada nesses casos, TODA página dentro de
 * (area-logada) precisa exportar `export const instant = false`
 * (exigência do Next 16.5 para segmentos omitidos).
 */

export default function LayoutAreaLogada({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={<TelaCarregando />}>
      <AreaLogada>{children}</AreaLogada>
    </Suspense>
  );
}

async function AreaLogada({ children }: { children: ReactNode }) {
  const acesso = await obterAcesso();

  if (!acesso.autorizado) {
    return acesso.motivo === "sem-conexao" ? <SemConexao /> : <AcessoNaoLiberado />;
  }

  return (
    <>
      {/* Anota que este documento mostrou a área logada (ver SaidaDaAreaLogada.tsx). */}
      <MarcaAreaLogada />
      <CascaAreaLogada nome={acesso.nome}>{children}</CascaAreaLogada>
    </>
  );
}

/** Cabeçalho só com a marca: para as telas em que nada da área logada aparece. */
function TelaSimples({ children }: { children: ReactNode }) {
  return (
    <div className="flex flex-1 flex-col">
      <header className="sobre-azul bg-azul text-branco">
        <div className="mx-auto w-full max-w-5xl px-4 py-3 sm:px-6">
          <Marca />
        </div>
      </header>
      {children}
    </div>
  );
}

function TelaCarregando() {
  return (
    <TelaSimples>
      <main className="flex flex-1 items-center justify-center p-8">
        <Carregando texto="Carregando a plataforma…" mostrarTexto />
      </main>
    </TelaSimples>
  );
}

function AcessoNaoLiberado() {
  return (
    <TelaSimples>
      {/* Acesso retirado no meio do uso: troca o documento, sem as páginas guardadas. */}
      <DescartarAreaLogada />
      <main
        id="conteudo"
        className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-4 py-8"
      >
        <Cartao className="flex flex-col gap-5">
          <h1 className="text-2xl font-bold text-texto">
            Seu acesso ainda não foi liberado.
          </h1>
          <p className="text-texto">Fale com a equipe de TI.</p>
          <BotaoSair />
        </Cartao>
      </main>
    </TelaSimples>
  );
}

function SemConexao() {
  return (
    <TelaSimples>
      <main
        id="conteudo"
        className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-4 py-8"
      >
        <Cartao className="flex flex-col gap-5 border-l-4 border-l-vermelho">
          <div role="alert" className="flex flex-col gap-2">
            <h1 className="text-2xl font-bold text-texto">
              Não foi possível conectar à plataforma agora.
            </h1>
            <p className="text-texto">Tente de novo.</p>
          </div>
          <BotaoTentarDeNovo className="w-full" />
        </Cartao>
      </main>
    </TelaSimples>
  );
}
