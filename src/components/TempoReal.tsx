"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useTransition } from "react";
import { aposGravacoes, useTempoReal } from "@/hooks/useTempoReal";
import { vencimentoDoToken } from "@/lib/supabase/navegador";

type Props = {
  /** Tabelas a ouvir. */
  tabelas: string[];
  /** Na ficha: só avisos deste estudante (e de catálogos). */
  alunoId?: string;
  /**
   * Resumo dos dados que o servidor desenhou (muda quando os dados mudam).
   * Serve para anunciar só quando a busca trouxe mesmo algo novo.
   */
  assinatura: string;
  /** Anúncio para leitor de tela: "A lista foi atualizada." / "A ficha foi atualizada." */
  mensagem: string;
};

/**
 * Liga o tempo real a uma tela. Ao chegar um aviso, pede ao servidor para desenhar a tela
 * de novo (router.refresh): os dados vêm pelo caminho de sempre (acesso conferido + RLS).
 * O estado da tela (o que está sendo digitado, foco, janelas abertas, filtros) fica.
 * Não desenha nada visível: só a região de anúncio, discreta.
 */
export function TempoReal({ tabelas, alunoId, assinatura, mensagem }: Props) {
  const router = useRouter();
  const [buscando, iniciar] = useTransition();
  const antesDaBusca = useRef<string | null>(null);
  const assinaturaAtual = useRef(assinatura);
  const regiao = useRef<HTMLParagraphElement>(null);

  useEffect(() => {
    assinaturaAtual.current = assinatura;
  }, [assinatura]);

  const atualizar = useCallback(() => {
    if (antesDaBusca.current === null) antesDaBusca.current = assinaturaAtual.current;
    iniciar(() => router.refresh());
  }, [router]);

  useTempoReal({ tabelas, alunoId, aoMudar: atualizar });

  // Terminada a busca: se a tela mudou por causa de outra pessoa, um anúncio só.
  // (Mudança feita pela própria pessoa já chega na resposta da gravação; a busca que
  // vem depois traz os mesmos dados, então não há anúncio repetido.)
  useEffect(() => {
    if (buscando || antesDaBusca.current === null) return;
    const mudou = assinatura !== antesDaBusca.current;
    antesDaBusca.current = null;
    const el = regiao.current;
    if (!mudou || !el) return;
    el.textContent = "";
    const t = setTimeout(() => {
      el.textContent = mensagem;
    }, 100);
    return () => clearTimeout(t);
  }, [buscando, assinatura, mensagem]);

  // Mantém a sessão viva com a página parada: um pouco antes de o token vencer, pede a
  // tela ao servidor; o proxy.ts renova o cookie nesse pedido e o canal pega o token novo.
  // A busca espera gravação em andamento terminar (a mesma regra do tempo real).
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | null = null;
    let cancelarEspera: () => void = () => undefined;
    const agendar = () => {
      const vence = vencimentoDoToken();
      if (!vence) return;
      const daqui = Math.max(10_000, vence - Date.now() - 60_000);
      timer = setTimeout(() => {
        cancelarEspera = aposGravacoes(() => {
          atualizar();
          timer = setTimeout(agendar, 15_000);
        });
      }, daqui);
    };
    agendar();
    return () => {
      if (timer) clearTimeout(timer);
      cancelarEspera();
    };
  }, [atualizar]);

  return <p ref={regiao} aria-live="polite" className="sr-only" />;
}
