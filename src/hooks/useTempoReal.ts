"use client";

/**
 * Tempo real da plataforma (contrato 6.4): só Broadcast em canal PRIVADO, um tópico por
 * tabela (`tabela:<nome>`), evento `mudanca`, mensagem mínima { tabela, operacao, id, aluno_id? }.
 * O aviso não traz conteúdo: ele só faz a tela buscar os dados de novo pelo servidor.
 *
 * - O cliente nunca envia broadcast e não usa Presence.
 * - Um canal por tópico na aba inteira (contagem de quem usa); sai quando ninguém mais usa.
 * - Aviso conferido antes de valer; o que não passar é ignorado em silêncio.
 * - Vários avisos seguidos viram UMA chamada (espera curta, com teto).
 * - Enquanto houver gravação em andamento na tela (comGravacao), a chamada espera
 *   ela terminar: um router.refresh() não corre junto com uma Server Action.
 */

import { useEffect, useRef } from "react";
import { clienteTempoReal, fecharTempoReal } from "@/lib/supabase/navegador";

export type Operacao = "INSERT" | "UPDATE" | "DELETE";
export type Aviso = { tabela: string; operacao: Operacao; id: string; aluno_id?: string };

/** Tabelas cuja mensagem traz `aluno_id` (contrato 6.4). */
const COM_ALUNO_ID = new Set([
  "aluno_matriculas",
  "aluno_deficiencias",
  "adaptacoes",
  "paee",
  "pei",
  "estudos_caso",
  "avaliacoes",
  "avaliacao_competencias",
  "relatorios",
]);

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const OPERACOES = new Set(["INSERT", "UPDATE", "DELETE"]);

/** Confere o formato do aviso. Devolve null se não valer. */
export function conferirAviso(payload: unknown, tabela: string): Aviso | null {
  if (!payload || typeof payload !== "object") return null;
  const p = payload as Record<string, unknown>;
  if (p.tabela !== tabela) return null;
  if (typeof p.operacao !== "string" || !OPERACOES.has(p.operacao)) return null;
  if (typeof p.id !== "string" || !UUID.test(p.id)) return null;
  if (p.aluno_id !== undefined && p.aluno_id !== null) {
    if (typeof p.aluno_id !== "string" || !UUID.test(p.aluno_id)) return null;
  }
  return {
    tabela,
    operacao: p.operacao as Operacao,
    id: p.id.toLowerCase(),
    aluno_id: typeof p.aluno_id === "string" ? p.aluno_id.toLowerCase() : undefined,
  };
}

/** Na ficha: o aviso é deste estudante (ou de um catálogo, que vale para todos)? */
export function avisoDoEstudante(aviso: Aviso, alunoId: string): boolean {
  const id = alunoId.toLowerCase();
  if (aviso.tabela === "alunos") return aviso.id === id;
  if (COM_ALUNO_ID.has(aviso.tabela)) return aviso.aluno_id === id;
  return true;
}

/* ------------------------------------------------------------------------ */
/* Gravações em andamento                                                   */
/* ------------------------------------------------------------------------ */

let gravacoes = 0;
const aoLiberar = new Set<() => void>();

/** Envolva cada gravação da tela: atualizações do tempo real esperam ela terminar. */
export async function comGravacao<T>(gravar: () => Promise<T>): Promise<T> {
  gravacoes += 1;
  try {
    return await gravar();
  } finally {
    gravacoes -= 1;
    if (gravacoes === 0) {
      const pendentes = [...aoLiberar];
      aoLiberar.clear();
      pendentes.forEach((f) => f());
    }
  }
}

/** Executa agora se não houver gravação em andamento; senão, quando ela terminar. */
export function aposGravacoes(fazer: () => void): () => void {
  if (gravacoes === 0) {
    fazer();
    return () => undefined;
  }
  aoLiberar.add(fazer);
  return () => aoLiberar.delete(fazer);
}

/* ------------------------------------------------------------------------ */
/* Canais (um por tópico na aba)                                            */
/* ------------------------------------------------------------------------ */

type Ouvinte = { aoAviso: (a: Aviso) => void; aoReconectar: () => void };
type Topico = {
  canal: ReturnType<ReturnType<typeof clienteTempoReal>["channel"]>;
  ouvintes: Set<Ouvinte>;
  conectouAntes: boolean;
  /** Quando o canal foi criado (ms). */
  criadoEm: number;
  /** Houve falha (recusa, tempo esgotado, queda) desde a última entrada? */
  falhou: boolean;
};

/**
 * Entrada no canal que demorou mais que isto depois de o canal ser criado conta como
 * recuperação: a página pode ter vindo do servidor antes de coisas mudarem.
 */
const ENTRADA_ATRASADA_MS = 3_000;

const topicos = new Map<string, Topico>();

function assinar(tabela: string, ouvinte: Ouvinte): () => void {
  let topico = topicos.get(tabela);
  if (!topico) {
    const supabase = clienteTempoReal();
    const canal = supabase.channel(`tabela:${tabela}`, { config: { private: true } });
    const novo: Topico = {
      canal,
      ouvintes: new Set(),
      conectouAntes: false,
      criadoEm: Date.now(),
      falhou: false,
    };
    topico = novo;
    topicos.set(tabela, novo);
    canal.on("broadcast", { event: "mudanca" }, ({ payload }) => {
      const aviso = conferirAviso(payload, tabela);
      if (aviso) novo.ouvintes.forEach((o) => o.aoAviso(aviso));
    });
    // Padrão do contrato: setAuth() antes de assinar o canal privado.
    void supabase.realtime
      .setAuth()
      .catch(() => undefined)
      .then(() => {
        if (topicos.get(tabela) !== novo) return; // já saiu antes de entrar
        canal.subscribe((status) => {
          // Recusa, queda ou tempo esgotado: silêncio (a tela segue como sempre),
          // mas fica anotado para buscar os dados quando o canal entrar.
          if (status !== "SUBSCRIBED") {
            novo.falhou = true;
            return;
          }
          // Busca os dados uma vez (agrupada) se: entrou de novo depois de cair; houve
          // falha antes de entrar; ou a primeira entrada demorou (Realtime fora do ar
          // quando a tela abriu). A entrada normal, logo depois de abrir, não busca.
          const atrasada = Date.now() - novo.criadoEm > ENTRADA_ATRASADA_MS;
          if (novo.conectouAntes || novo.falhou || atrasada) {
            novo.ouvintes.forEach((o) => o.aoReconectar());
          }
          novo.conectouAntes = true;
          novo.falhou = false;
        });
      });
  }
  topico.ouvintes.add(ouvinte);

  const atual = topico;
  return () => {
    atual.ouvintes.delete(ouvinte);
    if (atual.ouvintes.size === 0 && topicos.get(tabela) === atual) {
      topicos.delete(tabela);
      void clienteTempoReal().removeChannel(atual.canal);
    }
  };
}

/** Fecha todos os canais e a conexão (botão "Sair"). */
export function encerrarTempoReal() {
  topicos.clear();
  fecharTempoReal();
}

/* ------------------------------------------------------------------------ */
/* Hook                                                                     */
/* ------------------------------------------------------------------------ */

type Opcoes = {
  /** Tabelas a ouvir (ex.: ["adaptacoes", "disciplinas"]). */
  tabelas: string[];
  /** Na ficha: só avisos deste estudante (e de catálogos). */
  alunoId?: string;
  /** Chamada (agrupada) quando chega aviso que interessa, quando a conexão volta,
   * quando a aba do navegador volta a ficar visível e quando a tela volta a aparecer. */
  aoMudar: () => void;
  /** Espera depois do último aviso antes de chamar (ms). */
  espera?: number;
  /** Teto: numa rajada contínua, chama no máximo depois deste tempo (ms). */
  teto?: number;
};

export function useTempoReal({ tabelas, alunoId, aoMudar, espera = 300, teto = 1000 }: Opcoes) {
  const chamar = useRef(aoMudar);
  const montadoAntes = useRef(false);

  useEffect(() => {
    chamar.current = aoMudar;
  }, [aoMudar]);

  const chave = tabelas.join(",");

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | null = null;
    let primeiro = 0;
    let vivo = true;

    const executar = () => {
      timer = null;
      primeiro = 0;
      if (!vivo) return;
      if (gravacoes > 0) {
        // Gravação em andamento: atualiza uma vez quando ela terminar.
        aoLiberar.add(executar);
        return;
      }
      chamar.current();
    };

    const agendar = () => {
      const agora = Date.now();
      if (!primeiro) primeiro = agora;
      if (timer) clearTimeout(timer);
      const restante = Math.max(0, Math.min(espera, primeiro + teto - agora));
      timer = setTimeout(executar, restante);
    };

    const ouvinte: Ouvinte = {
      aoAviso: (aviso) => {
        if (alunoId && !avisoDoEstudante(aviso, alunoId)) return;
        agendar();
      },
      aoReconectar: agendar,
    };
    const sair = chave.split(",").filter(Boolean).map((t) => assinar(t, ouvinte));

    // A aba do navegador voltou a ficar visível: busca uma vez para não ficar atrasada.
    const aoVoltarVisivel = () => {
      if (document.visibilityState === "visible") agendar();
    };
    document.addEventListener("visibilitychange", aoVoltarVisivel);

    // A tela foi escondida pelo Next (página anterior guardada) e voltou: busca uma vez.
    if (montadoAntes.current) agendar();
    montadoAntes.current = true;

    return () => {
      vivo = false;
      if (timer) clearTimeout(timer);
      aoLiberar.delete(executar);
      document.removeEventListener("visibilitychange", aoVoltarVisivel);
      sair.forEach((f) => f());
    };
  }, [chave, alunoId, espera, teto]);
}
