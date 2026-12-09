import { Etiqueta } from "@/components/ui/Etiqueta";
import { Iniciais } from "@/components/ui/Iniciais";
import type { Ficha } from "@/lib/estudantes/dados";
import { textoAnoTurma } from "@/lib/estudantes/tipos";
import { LinkEditarDados } from "./LinkEditarDados";

/**
 * Cartão no topo da ficha, igual em todas as abas: iniciais, nome (o h1 da página),
 * começo das observações, ano/turma e necessidades.
 * `hrefEditar` é `null` quando a aba Dados já está aberta: aí o botão não aparece.
 * `idDaAbaDados` é o id do link da aba "Dados", que recebe o foco depois do botão.
 */
export function CartaoDoEstudante({
  ficha,
  hrefEditar,
  idDaAbaDados,
}: {
  ficha: Ficha;
  hrefEditar: string | null;
  idDaAbaDados: string;
}) {
  const { estudante } = ficha;
  const resumo = ficha.observacoes?.trim();

  return (
    <div
      data-parte="cartao-do-estudante"
      className="flex flex-wrap gap-4 rounded-2xl border border-linha bg-branco p-5 shadow-sm sm:p-6"
    >
      <Iniciais nome={estudante.nome} tamanho="grande" />

      {/* Sem largura mínima: no celular o nome fica ao lado das iniciais e quebra em linhas. */}
      <div className="flex min-w-0 flex-1 flex-col gap-2">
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
          <LinkEditarDados href={hrefEditar} idDoFoco={idDaAbaDados} />
        </div>
      )}
    </div>
  );
}
