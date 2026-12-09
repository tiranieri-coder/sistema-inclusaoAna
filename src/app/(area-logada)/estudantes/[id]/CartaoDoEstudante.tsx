import Link from "next/link";
import { classesBotao } from "@/components/ui/Botao";
import { Etiqueta } from "@/components/ui/Etiqueta";
import { Iniciais } from "@/components/ui/Iniciais";
import type { Ficha } from "@/lib/estudantes/dados";
import { textoAnoTurma } from "@/lib/estudantes/tipos";

/**
 * Cartão no topo da ficha, igual em todas as abas: iniciais, nome (o h1 da página),
 * começo das observações, ano/turma e necessidades.
 * `hrefEditar` é `null` quando a aba Dados já está aberta: aí o botão não aparece.
 */
export function CartaoDoEstudante({
  ficha,
  hrefEditar,
}: {
  ficha: Ficha;
  hrefEditar: string | null;
}) {
  const { estudante } = ficha;
  const resumo = ficha.observacoes?.trim();

  return (
    <div className="flex flex-wrap gap-4 rounded-2xl border border-linha bg-branco p-5 shadow-sm sm:p-6">
      <Iniciais nome={estudante.nome} tamanho="grande" />

      <div className="flex min-w-0 flex-1 basis-56 flex-col gap-2">
        <h1 className="text-2xl font-bold break-words text-texto sm:text-3xl">
          {estudante.nome}
        </h1>
        {resumo && (
          <p data-parte="resumo" className="line-clamp-3 break-words text-texto-suave">
            {resumo}
          </p>
        )}
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <p className="text-lg text-texto-suave">{textoAnoTurma(estudante)}</p>
          {!estudante.ativo && <Etiqueta tipo="arquivado">Arquivado</Etiqueta>}
          {estudante.necessidades.length > 0 ? (
            <>
              <span className="sr-only">Necessidades:</span>
              {estudante.necessidades.map((n) => (
                <Etiqueta key={n.id}>{n.nome}</Etiqueta>
              ))}
            </>
          ) : (
            <span className="text-sm text-texto-suave">Sem necessidade cadastrada</span>
          )}
        </div>
      </div>

      {hrefEditar && (
        <div className="w-full sm:w-auto">
          <Link
            href={hrefEditar}
            scroll={false}
            className={classesBotao("secundario", "w-full sm:w-auto")}
          >
            Editar dados
          </Link>
        </div>
      )}
    </div>
  );
}
