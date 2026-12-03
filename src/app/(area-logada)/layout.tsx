import { Suspense } from "react";
import { BotaoSair } from "@/components/BotaoSair";
import { CascaAreaLogada } from "@/components/CascaAreaLogada";
import { Marca } from "@/components/Marca";
import { Cartao } from "@/components/ui/Cartao";
import { Carregando } from "@/components/ui/Carregando";
import { obterAcesso } from "@/lib/acesso";

/**
 * Área logada. A sessão é lida por requisição (no servidor), então tudo o que
 * depende de quem entrou fica atrás de um <Suspense>.
 * - Sem sessão válida: obterAcesso() manda para /entrar.
 * - Entrou mas não está liberado: só a tela de "acesso não liberado", sem nenhum dado.
 *
 * A guarda fica aqui, num só lugar, de propósito: nenhuma página nova consegue
 * "esquecer" a checagem. Como a página filha deixa de ser renderizada para quem não
 * está liberado, TODA página dentro de (area-logada) precisa exportar
 * `export const instant = false` (exigência do Next 16.5 para segmentos omitidos).
 */

export default function LayoutAreaLogada({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <Suspense fallback={<TelaCarregando />}>
      <AreaLogada>{children}</AreaLogada>
    </Suspense>
  );
}

async function AreaLogada({ children }: { children: React.ReactNode }) {
  const acesso = await obterAcesso();

  if (!acesso.autorizado) return <AcessoNaoLiberado />;

  return <CascaAreaLogada nome={acesso.nome}>{children}</CascaAreaLogada>;
}

function TelaCarregando() {
  return (
    <div className="flex flex-1 flex-col">
      <header className="sobre-azul bg-azul text-branco">
        <div className="mx-auto w-full max-w-5xl px-4 py-3 sm:px-6">
          <Marca />
        </div>
      </header>
      <main className="flex flex-1 items-center justify-center p-8">
        <Carregando texto="Carregando a plataforma…" mostrarTexto />
      </main>
    </div>
  );
}

function AcessoNaoLiberado() {
  return (
    <div className="flex flex-1 flex-col">
      <header className="sobre-azul bg-azul text-branco">
        <div className="mx-auto w-full max-w-5xl px-4 py-3 sm:px-6">
          <Marca />
        </div>
      </header>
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
    </div>
  );
}
