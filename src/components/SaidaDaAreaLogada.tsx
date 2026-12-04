"use client";

/**
 * Nada da área logada fica na página depois de sair da conta.
 *
 * Com Cache Components, o Next não desmonta a página anterior numa navegação: ele a
 * esconde no documento (React Activity), com os dados dentro. Se a pessoa cai em /entrar
 * SEM recarregar (entrada vencida, redirecionamento do servidor, Server Action), os nomes
 * dos estudantes continuariam no documento, escondidos. O guia do Next para sair da
 * conta é trocar o documento inteiro (window.location), não navegar dentro do site.
 *
 * - <MarcaAreaLogada />: no layout da área logada; anota que ESTE documento mostrou a área.
 * - <DescartarAreaLogada />: em /entrar (e na tela de acesso não liberado); se este
 *   documento mostrou a área, esconde tudo e abre a mesma URL de novo, com recarga.
 *   É ESTE o mecanismo para a entrada vencida e para os redirecionamentos durante uma
 *   navegação dentro do site (proxy.ts ou acesso.ts): o Next segue o redirecionamento
 *   e mostra /entrar no mesmo documento; este componente troca o documento.
 *   Abrir /entrar direto não recarrega (o documento novo não tem a marca): sem laço.
 * - prepararDescarte(): chamado pelo "Sair" antes de o navegador trocar de documento.
 * - "Voltar" depois de sair: se o navegador devolver o documento antigo guardado na
 *   memória (bfcache), ele já foi escondido ao sair e é recarregado antes de aparecer
 *   (o servidor manda para /entrar, porque não há mais sessão).
 *
 * Só estado na memória da aba: nada em localStorage/sessionStorage.
 */
import { useLayoutEffect } from "react";

let esteveNaAreaLogada = false;
let descartar = false;
let ouvindo = false;

function esconderDocumento() {
  document.documentElement.style.display = "none";
}

function ouvirHistorico() {
  if (ouvindo) return;
  ouvindo = true;
  // Saindo do documento (para o bfcache ou não): se for para descartar, esconde já.
  window.addEventListener("pagehide", () => {
    if (descartar) esconderDocumento();
  });
  // Documento antigo devolvido pelo bfcache ("Voltar"): recarrega antes de mostrar.
  window.addEventListener("pageshow", (evento) => {
    if (evento.persisted && descartar) {
      esconderDocumento();
      window.location.reload();
    }
  });
}

/** O documento atual vai ser trocado por causa da saída da conta. */
export function prepararDescarte() {
  descartar = true;
  ouvirHistorico();
}

/** No layout da área logada: este documento mostrou dados da área logada. */
export function MarcaAreaLogada() {
  useLayoutEffect(() => {
    esteveNaAreaLogada = true;
    ouvirHistorico();
  }, []);
  return null;
}

/**
 * Em /entrar e na tela de acesso não liberado: se este documento mostrou a área logada,
 * troca o documento inteiro (mesma URL, então os avisos de ?aviso=… continuam).
 * Roda antes de a tela ser pintada (useLayoutEffect).
 */
export function DescartarAreaLogada() {
  useLayoutEffect(() => {
    if (!esteveNaAreaLogada) return;
    prepararDescarte();
    esconderDocumento();
    window.location.replace(window.location.href);
  }, []);
  return null;
}
