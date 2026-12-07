/**
 * Prova automatizada de seguranca pela API local do Supabase (Tarefa B5 - Secao 3).
 *
 * Regras:
 * - Le apenas NEXT_PUBLIC_SUPABASE_URL e NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY de .env.local;
 * - Nao recebe, nao le, nao grava e nunca imprime chave secreta (service_role / sb_secret_) nem tokens;
 * - Autentica as 3 contas do seed sem senha via link magico local capturado no Mailpit (porta 54324);
 * - Testa os 4 perfis (anonimo, sem.acesso, inativa, professora) nas 17 tabelas, na RPC
 *   arquivos_sem_registro, no Storage (avaliacoes-adaptadas), no Realtime privado (tabela:alunos),
 *   nas regras de Auth e na trilha audit_log;
 * - Imprime uma linha PASSOU ou FALHOU por verificacao, desfaz tudo o que criou e sai com codigo != 0 se algo falhar.
 */

import { randomUUID } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";
import { createClient } from "@supabase/supabase-js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const RAIZ = path.resolve(__dirname, "..", "..");
const BUCKET = "avaliacoes-adaptadas";

const CONTAS = {
  semAcesso: "sem.acesso@exemplo.test",
  inativa: "inativa.ficticia@exemplo.test",
  professora: "professora.ficticia@exemplo.test",
};

let totalPassou = 0;
let totalFalhou = 0;

/** Remove qualquer eventual token/query sensivel antes de escrever mensagens de diagnostico. */
function sanitizarMensagem(texto) {
  if (!texto) return "";
  return String(texto)
    .replace(/eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+/g, "[TOKEN_OMITIDO]")
    .replace(/sb_secret_[A-Za-z0-9_-]+/g, "[SEGREDO_OMITIDO]")
    .replace(/token_hash=[^&\s]+/gi, "token_hash=[OMITIDO]")
    .replace(/token=[^&\s]+/gi, "token=[OMITIDO]")
    .slice(0, 180);
}

function registrar(condicao, descricao, detalhe = "") {
  const extra = detalhe ? ` (${sanitizarMensagem(detalhe)})` : "";
  if (condicao) {
    totalPassou += 1;
    console.log(`PASSOU | ${descricao}${extra}`);
  } else {
    totalFalhou += 1;
    console.error(`FALHOU | ${descricao}${extra}`);
  }
  return Boolean(condicao);
}

function esperar(ms) {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/** Carrega somente URL e chave publica de .env.local, recusando uso de chave secreta. */
function lerConfigLocal() {
  const caminhoEnv = path.join(RAIZ, ".env.local");
  const mapa = new Map();

  if (fs.existsSync(caminhoEnv)) {
    const bruto = fs.readFileSync(caminhoEnv, "utf8");
    for (const linhaOriginal of bruto.split(/\r?\n/)) {
      const linha = linhaOriginal.trim();
      if (!linha || linha.startsWith("#")) continue;
      const idx = linha.indexOf("=");
      if (idx <= 0) continue;
      const chave = linha.slice(0, idx).trim();
      let valor = linha.slice(idx + 1).trim();
      if (
        (valor.startsWith('"') && valor.endsWith('"')) ||
        (valor.startsWith("'") && valor.endsWith("'"))
      ) {
        valor = valor.slice(1, -1).trim();
      }
      mapa.set(chave, valor);
    }
  }

  const url = mapa.get("NEXT_PUBLIC_SUPABASE_URL") || process.env.NEXT_PUBLIC_SUPABASE_URL || "";
  const chavePublica =
    mapa.get("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY") ||
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    "";

  if (!url || !chavePublica) {
    throw new Error(
      "NEXT_PUBLIC_SUPABASE_URL e NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY precisam estar definidos em .env.local.",
    );
  }
  if (/^sb_secret_/i.test(chavePublica) || /service_role/i.test(chavePublica)) {
    throw new Error("Chave secreta detectada no lugar da chave publica. Execucao abortada.");
  }

  const parsed = new URL(url);
  if (parsed.hostname !== "127.0.0.1" && parsed.hostname !== "localhost") {
    throw new Error(`Este script so pode rodar contra o Supabase local (host atual: ${parsed.hostname}).`);
  }

  const mailpitBase = `http://${parsed.hostname}:54324/api/v1`;
  return { url: url.replace(/\/+$/, ""), chavePublica, mailpitBase };
}

function novoCliente(url, chavePublica) {
  return createClient(url, chavePublica, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });
}

async function listarMensagensMailpit(mailpitBase) {
  const resp = await fetch(`${mailpitBase}/messages?limit=50`, {
    headers: { Accept: "application/json" },
  });
  if (!resp.ok) {
    throw new Error(`Mailpit indisponivel em ${mailpitBase} (HTTP ${resp.status}).`);
  }
  const json = await resp.json();
  return Array.isArray(json.messages) ? json.messages : [];
}

async function apagarMensagensMailpit(mailpitBase, ids) {
  if (!ids.length) return;
  try {
    await fetch(`${mailpitBase}/messages`, {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ IDs: ids }),
    });
  } catch {
    // Segue a limpeza caso o Mailpit nao responda na remocao.
  }
}

/**
 * Autentica uma conta do seed via signInWithOtp + leitura do token_hash no Mailpit local + verifyOtp.
 * Nunca usa service_role e nunca imprime o token.
 */
async function autenticarPorLinkMagico(url, chavePublica, mailpitBase, email) {
  const cliente = novoCliente(url, chavePublica);
  const antes = await listarMensagensMailpit(mailpitBase);
  const idsAnteriores = new Set(antes.map((m) => m.ID));

  // Respeita auth.email.max_frequency = "1s" entre envios consecutivos.
  await esperar(1250);

  const pedido = await cliente.auth.signInWithOtp({
    email,
    options: { shouldCreateUser: false },
  });
  if (pedido.error) {
    throw new Error(`Falha ao pedir link magico para ${email}: ${sanitizarMensagem(pedido.error.message)}`);
  }

  let msgEncontrada = null;
  for (let tentativa = 0; tentativa < 25; tentativa += 1) {
    await esperar(250);
    const atuais = await listarMensagensMailpit(mailpitBase);
    msgEncontrada = atuais.find(
      (m) =>
        !idsAnteriores.has(m.ID) &&
        Array.isArray(m.To) &&
        m.To.some((dest) => String(dest.Address || "").toLowerCase() === email.toLowerCase()),
    );
    if (msgEncontrada) break;
  }

  if (!msgEncontrada) {
    throw new Error(`E-mail de link magico nao chegou ao Mailpit para ${email}.`);
  }

  let corpoTexto = "";
  try {
    const detalheResp = await fetch(`${mailpitBase}/message/${encodeURIComponent(msgEncontrada.ID)}`, {
      headers: { Accept: "application/json" },
    });
    if (!detalheResp.ok) {
      throw new Error(`HTTP ${detalheResp.status} ao ler mensagem do Mailpit.`);
    }
    const detalhe = await detalheResp.json();
    corpoTexto = `${detalhe.HTML || ""}\n${detalhe.Text || ""}`;
  } finally {
    await apagarMensagensMailpit(mailpitBase, [msgEncontrada.ID]);
  }

  const match = corpoTexto.match(/token_hash=([A-Za-z0-9._-]+)/);
  if (!match || !match[1]) {
    throw new Error(`Link magico de ${email} nao contem token_hash.`);
  }

  const verificado = await cliente.auth.verifyOtp({
    token_hash: match[1],
    type: "email",
  });
  if (verificado.error || !verificado.data?.session?.access_token || !verificado.data?.user?.id) {
    throw new Error(
      `Falha em verifyOtp para ${email}: ${sanitizarMensagem(verificado.error?.message || "sem sessao")}`,
    );
  }

  cliente.realtime.setAuth(verificado.data.session.access_token);

  return {
    cliente,
    usuarioId: verificado.data.user.id,
    tokenInterno: verificado.data.session.access_token,
  };
}

/** Inscreve-se em um canal privado de Realtime e devolve o primeiro estado terminal. */
async function testarEntradaCanalPrivado(cliente, topico) {
  const canal = cliente.channel(topico, { config: { private: true } });
  try {
    const status = await new Promise((resolve) => {
      let encerrado = false;
      const timer = setTimeout(() => {
        if (!encerrado) {
          encerrado = true;
          resolve("TIMED_OUT");
        }
      }, 6000);

      canal.subscribe((estado, err) => {
        if (encerrado) return;
        if (estado === "SUBSCRIBED" || estado === "CHANNEL_ERROR" || estado === "TIMED_OUT" || estado === "CLOSED") {
          encerrado = true;
          clearTimeout(timer);
          resolve(err ? `${estado}:${sanitizarMensagem(err.message)}` : estado);
        }
      });
    });
    return status;
  } finally {
    try {
      await cliente.removeChannel(canal);
    } catch {
      // Segue o encerramento do canal.
    }
    try {
      cliente.realtime.disconnect();
    } catch {
      // Segue a desconexao do WebSocket.
    }
  }
}

/**
 * Ordem topologica estrita de limpeza (tabelas filhas antes das tabelas maes),
 * respeitando todas as chaves estrangeiras ON DELETE RESTRICT e CASCADE do esquema public.
 */
const ORDEM_LIMPEZA_FK = [
  "avaliacao_competencias",
  "avaliacoes",
  "adaptacoes",
  "relatorios",
  "estudos_caso",
  "paee",
  "pei",
  "aluno_deficiencias",
  "aluno_matriculas",
  "competencias",
  "alunos",
  "niveis_competencia",
  "deficiencias",
  "disciplinas",
  "anos_series",
];

const TABELAS_TODAS = [
  "anos_series",
  "disciplinas",
  "deficiencias",
  "niveis_competencia",
  "alunos",
  "aluno_matriculas",
  "aluno_deficiencias",
  "paee",
  "pei",
  "estudos_caso",
  "adaptacoes",
  "avaliacoes",
  "competencias",
  "avaliacao_competencias",
  "relatorios",
  "usuarios_autorizados",
  "audit_log",
];

async function contarTabelasNaoAudit(clienteProfessora) {
  const contagens = new Map();
  for (const tabela of TABELAS_TODAS) {
    if (tabela === "audit_log") continue;
    const { count, error } = await clienteProfessora
      .from(tabela)
      .select("id", { count: "exact", head: true });
    if (error) {
      throw new Error(`Falha ao contar ${tabela}: ${sanitizarMensagem(error.message)}`);
    }
    contagens.set(tabela, count ?? 0);
  }
  return contagens;
}

async function main() {
  const { url, chavePublica, mailpitBase } = lerConfigLocal();

  const clienteAnon = novoCliente(url, chavePublica);
  const sessaoSemAcesso = await autenticarPorLinkMagico(url, chavePublica, mailpitBase, CONTAS.semAcesso);
  const sessaoInativa = await autenticarPorLinkMagico(url, chavePublica, mailpitBase, CONTAS.inativa);
  const sessaoProfessora = await autenticarPorLinkMagico(url, chavePublica, mailpitBase, CONTAS.professora);

  const perfisBloqueados = [
    { nome: "anon", cliente: clienteAnon, ehAnon: true, tokenInterno: null },
    {
      nome: "sem.acesso",
      cliente: sessaoSemAcesso.cliente,
      ehAnon: false,
      tokenInterno: sessaoSemAcesso.tokenInterno,
    },
    {
      nome: "inativa",
      cliente: sessaoInativa.cliente,
      ehAnon: false,
      tokenInterno: sessaoInativa.tokenInterno,
    },
  ];

  const limpezasBanco = [];
  const limpezasStorage = [];

  async function desfazerResiduos() {
    while (limpezasStorage.length > 0) {
      const caminho = limpezasStorage.pop();
      try {
        await sessaoProfessora.cliente.storage.from(BUCKET).remove([caminho]);
      } catch {
        // Um erro em um arquivo nao impede a limpeza dos demais.
      }
    }

    if (limpezasBanco.length > 0) {
      const pendentes = limpezasBanco
        .splice(0, limpezasBanco.length)
        .map((item, indiceOriginal) => ({ ...item, indiceOriginal }))
        .sort((a, b) => {
          const ordA = ORDEM_LIMPEZA_FK.indexOf(a.tabela);
          const ordB = ORDEM_LIMPEZA_FK.indexOf(b.tabela);
          const pesoA = ordA >= 0 ? ordA : Number.MAX_SAFE_INTEGER;
          const pesoB = ordB >= 0 ? ordB : Number.MAX_SAFE_INTEGER;
          if (pesoA !== pesoB) return pesoA - pesoB;
          return b.indiceOriginal - a.indiceOriginal;
        });

      for (const { tabela, id } of pendentes) {
        try {
          await sessaoProfessora.cliente.from(tabela).delete().eq("id", id);
        } catch {
          // Um erro numa linha nao impede a limpeza das outras nem o encerramento das sessoes.
        }
      }
    }
  }

  try {
    registrar(
      Boolean(sessaoSemAcesso.usuarioId && sessaoInativa.usuarioId && sessaoProfessora.usuarioId),
      "auth: sessoes locais por link magico obtidas para sem.acesso, inativa e professora sem service_role",
    );

    const contagensIniciais = await contarTabelasNaoAudit(sessaoProfessora.cliente);

    // =========================================================================
    // 1. Autenticacao (cadastro publico, link magico p/ inexistente, senha vazia, anonimo)
    // =========================================================================
    const clienteAuthTeste = novoCliente(url, chavePublica);

    const cad = await clienteAuthTeste.auth.signUp({
      email: `cadastro.bloqueado.${randomUUID().slice(0, 8)}@exemplo.test`,
      password: "SenhaForte123",
    });
    registrar(
      Boolean(cad.error),
      "auth: cadastro publico por e-mail e senha (signUp) e recusado",
      cad.error?.message || "signUp nao retornou erro",
    );

    await esperar(1250);
    const emailInexistente = `nao.existe.${randomUUID().slice(0, 8)}@exemplo.test`;
    const antesOtpInex = await listarMensagensMailpit(mailpitBase);
    const idsAntesInex = new Set(antesOtpInex.map((m) => m.ID));

    const otpSemCriar = await clienteAuthTeste.auth.signInWithOtp({
      email: emailInexistente,
      options: { shouldCreateUser: false },
    });
    registrar(
      Boolean(otpSemCriar.error),
      "auth: link magico para e-mail inexistente (shouldCreateUser=false) e recusado",
      otpSemCriar.error?.message || "signInWithOtp aceitou e-mail inexistente",
    );

    await esperar(1250);
    const otpTentandoCriar = await clienteAuthTeste.auth.signInWithOtp({
      email: emailInexistente,
      options: { shouldCreateUser: true },
    });
    const depoisOtpInex = await listarMensagensMailpit(mailpitBase);
    const enviadosParaInex = depoisOtpInex.filter(
      (m) =>
        !idsAntesInex.has(m.ID) &&
        Array.isArray(m.To) &&
        m.To.some((d) => String(d.Address || "").toLowerCase() === emailInexistente.toLowerCase()),
    );
    await apagarMensagensMailpit(
      mailpitBase,
      enviadosParaInex.map((m) => m.ID),
    );
    registrar(
      Boolean(otpTentandoCriar.error) && enviadosParaInex.length === 0,
      "auth: link magico para e-mail inexistente mesmo com shouldCreateUser=true e recusado pelo servidor e nao envia e-mail",
      otpTentandoCriar.error?.message || `mensagens=${enviadosParaInex.length}`,
    );

    const senhaVazia = await clienteAuthTeste.auth.signInWithPassword({
      email: CONTAS.professora,
      password: "",
    });
    registrar(
      Boolean(senhaVazia.error),
      "auth: entrada com senha vazia e recusada",
      senhaVazia.error?.message || "aceitou senha vazia",
    );

    const loginAnon = await clienteAuthTeste.auth.signInAnonymously();
    registrar(
      Boolean(loginAnon.error),
      "auth: entrada anonima (signInAnonymously) e recusada",
      loginAnon.error?.message || "aceitou login anonimo",
    );

    // =========================================================================
    // 2. Referencias existentes do seed para construir linhas validas nas 17 tabelas
    // =========================================================================
    const prof = sessaoProfessora.cliente;
    const [refSerie, refDisc, refDefs, refNivel, refComp, refAluno] = await Promise.all([
      prof.from("anos_series").select("id").eq("ordem", 13).single(),
      prof.from("disciplinas").select("id").eq("nome", "Matemática").single(),
      prof.from("deficiencias").select("id").order("nome", { ascending: true }).limit(4),
      prof.from("niveis_competencia").select("id").eq("ordem", 1).single(),
      prof.from("competencias").select("id").limit(1).single(),
      prof.from("alunos").select("id").eq("id", "10000000-0000-4000-a000-000000000007").single(),
    ]);

    if (
      refSerie.error ||
      refDisc.error ||
      refDefs.error ||
      !Array.isArray(refDefs.data) ||
      refDefs.data.length < 4 ||
      refNivel.error ||
      refComp.error ||
      refAluno.error
    ) {
      throw new Error("Referencias do seed nao encontradas para montar os testes das 17 tabelas.");
    }

    const serieId = refSerie.data.id;
    const discId = refDisc.data.id;
    const defId = refDefs.data[0].id;
    const defsBloqIds = [refDefs.data[1].id, refDefs.data[2].id, refDefs.data[3].id];
    const nivelId = refNivel.data.id;
    const compId = refComp.data.id;
    // Estudante 0007 do seed nao possui linhas em aluno_deficiencias, paee, pei, avaliacao_competencias nem relatorios.
    const alunoId = refAluno.data.id;
    const sufixo = randomUUID().slice(0, 8);

    const tabelasGravaveis = [
      {
        tabela: "anos_series",
        inserirProf: () => ({ etapa: "educacao_infantil", nome: `Grupo B5 ${sufixo}`, ordem: 9 }),
        inserirBloq: (k) => ({ etapa: "educacao_infantil", nome: `Bloq B5 ${k} ${sufixo}`, ordem: 5 + k }),
        alterar: { nome: `Grupo B5 Alt ${sufixo}` },
        validarAlteracao: (linha) => linha?.nome === `Grupo B5 Alt ${sufixo}`,
      },
      {
        tabela: "disciplinas",
        inserirProf: () => ({ nome: `Disciplina B5 ${sufixo}`, codigo: `B5${sufixo.slice(0, 4)}`, ordem: 90 }),
        inserirBloq: (k) => ({
          nome: `Disc Bloq ${k} ${sufixo}`,
          codigo: `B${k}${sufixo.slice(0, 4)}`,
          ordem: 91 + k,
        }),
        alterar: { nome: `Disciplina B5 Alt ${sufixo}` },
        validarAlteracao: (linha) => linha?.nome === `Disciplina B5 Alt ${sufixo}`,
      },
      {
        tabela: "deficiencias",
        inserirProf: () => ({ nome: `Necessidade B5 ${sufixo}`, descricao: "Ficticia B5" }),
        inserirBloq: (k) => ({ nome: `Nec Bloq ${k} ${sufixo}`, descricao: "Bloqueada" }),
        alterar: { descricao: "Ficticia B5 Alterada" },
        validarAlteracao: (linha) => linha?.descricao === "Ficticia B5 Alterada",
      },
      {
        tabela: "niveis_competencia",
        inserirProf: () => ({ nome: `Nivel B5 ${sufixo}`, ordem: 90, descricao: "Ficticio" }),
        inserirBloq: (k) => ({ nome: `Nivel Bloq ${k} ${sufixo}`, ordem: 91 + k, descricao: "Bloq" }),
        alterar: { descricao: "Ficticio Alterado" },
        validarAlteracao: (linha) => linha?.descricao === "Ficticio Alterado",
      },
      {
        tabela: "alunos",
        inserirProf: () => ({
          nome_completo: `Estudante Ficticio B5 ${sufixo}`,
          ano_serie_id: serieId,
          turma: "B",
          ano_letivo: 2026,
          observacoes: "Observacao inicial B5",
        }),
        inserirBloq: (k) => ({
          nome_completo: `Invasao B5 ${k} ${sufixo}`,
          ano_serie_id: serieId,
          turma: "C",
          ano_letivo: 2026,
        }),
        alterar: { observacoes: `Observacao alterada B5 ${sufixo}` },
        validarAlteracao: (linha) => linha?.observacoes === `Observacao alterada B5 ${sufixo}`,
        conferirAuditUpdate: true,
      },
      {
        tabela: "aluno_matriculas",
        inserirProf: () => ({ aluno_id: alunoId, ano_letivo: 2022, ano_serie_id: serieId, turma: "A" }),
        inserirBloq: (k) => ({ aluno_id: alunoId, ano_letivo: 2018 + k, ano_serie_id: serieId, turma: "B" }),
        alterar: { turma: "Z" },
        validarAlteracao: (linha) => linha?.turma === "Z",
      },
      {
        tabela: "aluno_deficiencias",
        inserirProf: () => ({ aluno_id: alunoId, deficiencia_id: defId, observacoes: "Inicial B5" }),
        inserirBloq: (k) => ({
          aluno_id: alunoId,
          deficiencia_id: defsBloqIds[(k - 1) % defsBloqIds.length],
          observacoes: `Bloq B5 ${k}`,
        }),
        alterar: { observacoes: "Alterada B5" },
        validarAlteracao: (linha) => linha?.observacoes === "Alterada B5",
      },
      {
        tabela: "paee",
        inserirProf: () => ({ aluno_id: alunoId, ano_letivo: 2023 }),
        inserirBloq: (k) => ({ aluno_id: alunoId, ano_letivo: 2018 + k }),
        alterar: { ano_letivo: 2024 },
        validarAlteracao: (linha) => linha?.ano_letivo === 2024,
      },
      {
        tabela: "pei",
        inserirProf: () => ({ aluno_id: alunoId, ano_letivo: 2023 }),
        inserirBloq: (k) => ({ aluno_id: alunoId, ano_letivo: 2018 + k }),
        alterar: { ano_letivo: 2024 },
        validarAlteracao: (linha) => linha?.ano_letivo === 2024,
      },
      {
        tabela: "estudos_caso",
        inserirProf: () => ({
          aluno_id: alunoId,
          ano_letivo: 2026,
          titulo: `Estudo B5 ${sufixo}`,
          texto: "Texto ficticio inicial",
        }),
        inserirBloq: (k) => ({
          aluno_id: alunoId,
          ano_letivo: 2026,
          titulo: `Bloqueado ${k}`,
          texto: "Nao deve entrar",
        }),
        alterar: { texto: "Texto ficticio alterado" },
        validarAlteracao: (linha) => linha?.texto === "Texto ficticio alterado",
      },
      {
        tabela: "adaptacoes",
        inserirProf: () => ({
          aluno_id: alunoId,
          ano_letivo: 2026,
          trimestre: 1,
          disciplina_id: discId,
          descricao: `Adaptacao ficticia B5 ${sufixo}`,
        }),
        inserirBloq: (k) => ({
          aluno_id: alunoId,
          ano_letivo: 2026,
          trimestre: 1,
          descricao: `Adaptacao bloqueada ${k}`,
        }),
        alterar: { descricao: `Adaptacao ficticia B5 alterada ${sufixo}` },
        validarAlteracao: (linha) => linha?.descricao === `Adaptacao ficticia B5 alterada ${sufixo}`,
      },
      {
        tabela: "avaliacoes",
        inserirProf: () => ({
          aluno_id: alunoId,
          disciplina_id: discId,
          ano_letivo: 2026,
          trimestre: 1,
          titulo: `Avaliacao B5 ${sufixo}`,
          caminho_arquivo: `${alunoId}/2026/t1/${randomUUID()}.pdf`,
          nome_arquivo_original: "prova-ficticia.pdf",
          tipo_mime: "application/pdf",
          tamanho_bytes: 512,
        }),
        inserirBloq: (k) => ({
          aluno_id: alunoId,
          disciplina_id: discId,
          ano_letivo: 2026,
          trimestre: 1,
          titulo: `Avaliacao bloqueada ${k}`,
          caminho_arquivo: `${alunoId}/2026/t1/${randomUUID()}.pdf`,
          nome_arquivo_original: "bloq.pdf",
          tipo_mime: "application/pdf",
          tamanho_bytes: 256,
        }),
        alterar: { titulo: `Avaliacao B5 Alterada ${sufixo}` },
        validarAlteracao: (linha) => linha?.titulo === `Avaliacao B5 Alterada ${sufixo}`,
      },
      {
        tabela: "competencias",
        inserirProf: () => ({
          ano_serie_id: serieId,
          disciplina_id: discId,
          codigo: `B5-${sufixo.slice(0, 5)}`,
          descricao: `Competencia ficticia B5 ${sufixo}`,
          ordem: 95,
        }),
        inserirBloq: (k) => ({
          ano_serie_id: serieId,
          disciplina_id: discId,
          codigo: `B${k}-${sufixo.slice(0, 5)}`,
          descricao: `Competencia bloqueada ${k}`,
          ordem: 96 + k,
        }),
        alterar: { descricao: `Competencia ficticia B5 alterada ${sufixo}` },
        validarAlteracao: (linha) => linha?.descricao === `Competencia ficticia B5 alterada ${sufixo}`,
      },
      {
        tabela: "avaliacao_competencias",
        inserirProf: () => ({
          aluno_id: alunoId,
          competencia_id: compId,
          ano_letivo: 2026,
          trimestre: 3,
          nivel_id: nivelId,
          observacao: "Observacao inicial B5",
        }),
        inserirBloq: (k) => ({
          aluno_id: alunoId,
          competencia_id: compId,
          ano_letivo: 2020 + k,
          trimestre: 3,
          nivel_id: nivelId,
        }),
        alterar: { observacao: "Observacao alterada B5" },
        validarAlteracao: (linha) => linha?.observacao === "Observacao alterada B5",
      },
      {
        tabela: "relatorios",
        inserirProf: () => ({
          aluno_id: alunoId,
          tipo: "trimestral",
          ano_letivo: 2026,
          trimestre: 3,
          dados_retrato: { ficticio: true },
          observacoes: "Relatorio inicial B5",
        }),
        inserirBloq: (k) => ({
          aluno_id: alunoId,
          tipo: "anual",
          ano_letivo: 2020 + k,
          trimestre: null,
          dados_retrato: {},
        }),
        alterar: { observacoes: "Relatorio alterado B5" },
        validarAlteracao: (linha) => linha?.observacoes === "Relatorio alterado B5",
      },
    ];

    // =========================================================================
    // 3. As 15 tabelas gravaveis x 4 operacoes x 4 perfis + conferencia de audit_log
    // =========================================================================
    for (const item of tabelasGravaveis) {
      const { tabela } = item;

      // Professora: INSERT
      const insProf = await prof.from(tabela).insert(item.inserirProf()).select("id").single();
      const idCriado = insProf.data?.id ?? null;
      if (idCriado) {
        limpezasBanco.push({ tabela, id: idCriado });
      }
      registrar(
        !insProf.error && Boolean(idCriado),
        `tabela ${tabela} [professora]: INSERT permitido`,
        insProf.error?.message || "",
      );

      // Professora: SELECT
      const selProf = await prof.from(tabela).select("*").eq("id", idCriado).maybeSingle();
      registrar(
        !selProf.error && selProf.data?.id === idCriado,
        `tabela ${tabela} [professora]: SELECT permitido`,
        selProf.error?.message || "",
      );

      // Perfis bloqueados (anon, sem.acesso, inativa): SELECT, INSERT, UPDATE, DELETE
      for (let idxPerfil = 0; idxPerfil < perfisBloqueados.length; idxPerfil += 1) {
        const p = perfisBloqueados[idxPerfil];
        const sel = await p.cliente.from(tabela).select("id").limit(5);
        const selBloqueado = p.ehAnon
          ? Boolean(sel.error)
          : !sel.error && Array.isArray(sel.data) && sel.data.length === 0;
        registrar(
          selBloqueado,
          `tabela ${tabela} [${p.nome}]: SELECT bloqueado`,
          sel.error?.message || `linhas=${sel.data?.length ?? 0}`,
        );

        const idTentativaBloq = randomUUID();
        const ins = await p.cliente
          .from(tabela)
          .insert({ id: idTentativaBloq, ...item.inserirBloq(idxPerfil + 1) })
          .select("id");
        if (!ins.error) {
          const idInserido =
            Array.isArray(ins.data) && ins.data[0]?.id ? ins.data[0].id : idTentativaBloq;
          limpezasBanco.push({ tabela, id: idInserido });
        }
        registrar(
          Boolean(ins.error),
          `tabela ${tabela} [${p.nome}]: INSERT bloqueado`,
          ins.error?.message || "inseriu linha indevidamente",
        );

        const upd = await p.cliente.from(tabela).update(item.alterar).eq("id", idCriado).select("id");
        const updBloqueado = Boolean(upd.error) || (Array.isArray(upd.data) && upd.data.length === 0);
        registrar(
          updBloqueado,
          `tabela ${tabela} [${p.nome}]: UPDATE bloqueado`,
          upd.error?.message || `afetadas=${upd.data?.length ?? 0}`,
        );

        const del = await p.cliente.from(tabela).delete().eq("id", idCriado).select("id");
        const delBloqueado = Boolean(del.error) || (Array.isArray(del.data) && del.data.length === 0);
        registrar(
          delBloqueado,
          `tabela ${tabela} [${p.nome}]: DELETE bloqueado`,
          del.error?.message || `apagadas=${del.data?.length ?? 0}`,
        );
      }

      // Professora: UPDATE + (em alunos) conferencia explicita da linha em audit_log
      const updProf = await prof.from(tabela).update(item.alterar).eq("id", idCriado).select("*").single();
      registrar(
        !updProf.error && item.validarAlteracao(updProf.data),
        `tabela ${tabela} [professora]: UPDATE permitido`,
        updProf.error?.message || "",
      );

      if (item.conferirAuditUpdate && idCriado) {
        const aud = await prof
          .from("audit_log")
          .select("operacao, usuario_id, dados_anteriores, dados_novos")
          .eq("esquema", "public")
          .eq("tabela", tabela)
          .eq("operacao", "UPDATE")
          .eq("registro_id", idCriado)
          .maybeSingle();

        const antObs = aud.data?.dados_anteriores?.observacoes;
        const novObs = aud.data?.dados_novos?.observacoes;
        registrar(
          !aud.error &&
            aud.data?.usuario_id === sessaoProfessora.usuarioId &&
            antObs === "Observacao inicial B5" &&
            novObs === `Observacao alterada B5 ${sufixo}`,
          "audit_log: alteracao feita pela professora em alunos grava linha UPDATE com usuario_id, dados_anteriores e dados_novos",
          aud.error?.message || "",
        );
      }

      // Professora: DELETE (desfazendo a linha criada)
      const delProf = await prof.from(tabela).delete().eq("id", idCriado).select("id");
      const apagou = !delProf.error && Array.isArray(delProf.data) && delProf.data.length === 1;
      if (apagou) {
        const idx = limpezasBanco.findIndex((x) => x.tabela === tabela && x.id === idCriado);
        if (idx >= 0) limpezasBanco.splice(idx, 1);
      }
      registrar(
        apagou,
        `tabela ${tabela} [professora]: DELETE permitido e linha de teste removida`,
        delProf.error?.message || "",
      );
    }

    // =========================================================================
    // 4. As 2 tabelas somente leitura pela API: usuarios_autorizados e audit_log
    // =========================================================================
    const tabelasSomenteLeitura = [
      {
        tabela: "usuarios_autorizados",
        tentativaInsert: {
          usuario_id: sessaoSemAcesso.usuarioId,
          nome_exibicao: "Tentativa Invasao B5",
          email: CONTAS.semAcesso,
          ativo: true,
        },
        tentativaUpdate: { nome_exibicao: "Alteracao Proibida B5" },
      },
      {
        tabela: "audit_log",
        tentativaInsert: {
          esquema: "public",
          tabela: "alunos",
          operacao: "INSERT",
          dados_novos: { forjado: true },
        },
        tentativaUpdate: { operacao: "FORJADO" },
      },
    ];

    for (const item of tabelasSomenteLeitura) {
      const { tabela } = item;
      const selProf = await prof.from(tabela).select("id").limit(5);
      const idAlvo = selProf.data?.[0]?.id;
      registrar(
        !selProf.error && Array.isArray(selProf.data) && selProf.data.length > 0 && Boolean(idAlvo),
        `tabela ${tabela} [professora]: SELECT permitido`,
        selProf.error?.message || "",
      );

      for (const p of perfisBloqueados) {
        const sel = await p.cliente.from(tabela).select("id").limit(5);
        const selBloqueado = p.ehAnon
          ? Boolean(sel.error)
          : !sel.error && Array.isArray(sel.data) && sel.data.length === 0;
        registrar(
          selBloqueado,
          `tabela ${tabela} [${p.nome}]: SELECT bloqueado`,
          sel.error?.message || `linhas=${sel.data?.length ?? 0}`,
        );

        const ins = await p.cliente.from(tabela).insert(item.tentativaInsert);
        registrar(
          Boolean(ins.error),
          `tabela ${tabela} [${p.nome}]: INSERT bloqueado`,
          ins.error?.message || "inseriu em tabela imutavel",
        );

        const upd = await p.cliente.from(tabela).update(item.tentativaUpdate).eq("id", idAlvo);
        registrar(
          Boolean(upd.error),
          `tabela ${tabela} [${p.nome}]: UPDATE bloqueado`,
          upd.error?.message || "alterou tabela imutavel",
        );

        const del = await p.cliente.from(tabela).delete().eq("id", idAlvo);
        registrar(
          Boolean(del.error),
          `tabela ${tabela} [${p.nome}]: DELETE bloqueado`,
          del.error?.message || "apagou em tabela imutavel",
        );
      }

      // Mesmo a professora ativa NAO pode inserir, alterar ou apagar em usuarios_autorizados nem audit_log
      const insProf = await prof.from(tabela).insert(item.tentativaInsert);
      registrar(
        Boolean(insProf.error),
        `tabela ${tabela} [professora]: INSERT bloqueado (somente leitura pela API)`,
        insProf.error?.message || "professora conseguiu inserir",
      );

      const updProf = await prof.from(tabela).update(item.tentativaUpdate).eq("id", idAlvo);
      registrar(
        Boolean(updProf.error),
        `tabela ${tabela} [professora]: UPDATE bloqueado (somente leitura pela API)`,
        updProf.error?.message || "professora conseguiu alterar",
      );

      const delProf = await prof.from(tabela).delete().eq("id", idAlvo);
      registrar(
        Boolean(delProf.error),
        `tabela ${tabela} [professora]: DELETE bloqueado (somente leitura pela API)`,
        delProf.error?.message || "professora conseguiu apagar",
      );
    }

    // =========================================================================
    // 5. Funcao RPC public.arquivos_sem_registro nos 4 perfis
    // =========================================================================
    const rpcAnon = await clienteAnon.rpc("arquivos_sem_registro", { p_limite: 10 });
    registrar(
      Boolean(rpcAnon.error),
      "rpc arquivos_sem_registro [anon]: chamada bloqueada (42501)",
      rpcAnon.error?.message || "anon executou RPC",
    );

    const rpcSemAcesso = await sessaoSemAcesso.cliente.rpc("arquivos_sem_registro", { p_limite: 10 });
    registrar(
      !rpcSemAcesso.error && Array.isArray(rpcSemAcesso.data) && rpcSemAcesso.data.length === 0,
      "rpc arquivos_sem_registro [sem.acesso]: retorna zero linhas via RLS (SECURITY INVOKER)",
      rpcSemAcesso.error?.message || `linhas=${rpcSemAcesso.data?.length ?? 0}`,
    );

    const rpcInativa = await sessaoInativa.cliente.rpc("arquivos_sem_registro", { p_limite: 10 });
    registrar(
      !rpcInativa.error && Array.isArray(rpcInativa.data) && rpcInativa.data.length === 0,
      "rpc arquivos_sem_registro [inativa]: retorna zero linhas via RLS (SECURITY INVOKER)",
      rpcInativa.error?.message || `linhas=${rpcInativa.data?.length ?? 0}`,
    );

    const rpcProf = await prof.rpc("arquivos_sem_registro", { p_limite: 10 });
    registrar(
      !rpcProf.error && Array.isArray(rpcProf.data),
      "rpc arquivos_sem_registro [professora]: chamada permitida",
      rpcProf.error?.message || `linhas=${rpcProf.data?.length ?? 0}`,
    );

    // =========================================================================
    // 6. Storage (bucket avaliacoes-adaptadas) nos 4 perfis
    // =========================================================================
    const pdfBytes = new TextEncoder().encode("%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF\n");
    const pastaStorage = `${alunoId}/2026/t1`;
    const nomeArquivo = `${randomUUID()}.pdf`;
    const caminhoStorage = `${pastaStorage}/${nomeArquivo}`;

    for (const p of perfisBloqueados) {
      const caminhoBloq = `${pastaStorage}/bloq-${p.nome.replace(/\W+/g, "")}-${randomUUID()}.pdf`;
      const upBloq = await p.cliente.storage.from(BUCKET).upload(caminhoBloq, pdfBytes, {
        contentType: "application/pdf",
        upsert: false,
      });
      if (!upBloq.error) {
        limpezasStorage.push(caminhoBloq);
      }
      registrar(
        Boolean(upBloq.error),
        `storage [${p.nome}]: envio (upload) bloqueado`,
        upBloq.error?.message || "upload permitido indevidamente",
      );
    }

    const upProf = await prof.storage.from(BUCKET).upload(caminhoStorage, pdfBytes, {
      contentType: "application/pdf",
      upsert: false,
    });
    if (!upProf.error) {
      limpezasStorage.push(caminhoStorage);
    }
    registrar(
      !upProf.error,
      "storage [professora]: envio (upload) de PDF valido permitido",
      upProf.error?.message || "",
    );

    // Listar
    for (const p of perfisBloqueados) {
      const lst = await p.cliente.storage.from(BUCKET).list(pastaStorage);
      const bloqueado = Boolean(lst.error) || (Array.isArray(lst.data) && lst.data.length === 0);
      registrar(
        bloqueado,
        `storage [${p.nome}]: listagem bloqueada`,
        lst.error?.message || `arquivos=${lst.data?.length ?? 0}`,
      );
    }
    const lstProf = await prof.storage.from(BUCKET).list(pastaStorage);
    registrar(
      !lstProf.error && Array.isArray(lstProf.data) && lstProf.data.some((f) => f.name === nomeArquivo),
      "storage [professora]: listagem encontra o arquivo enviado",
      lstProf.error?.message || "",
    );

    // Baixar
    for (const p of perfisBloqueados) {
      const dl = await p.cliente.storage.from(BUCKET).download(caminhoStorage);
      registrar(
        Boolean(dl.error),
        `storage [${p.nome}]: download direto bloqueado`,
        dl.error?.message || "download permitido indevidamente",
      );
    }
    const dlProf = await prof.storage.from(BUCKET).download(caminhoStorage);
    const dlTexto = dlProf.data ? await dlProf.data.text() : "";
    registrar(
      !dlProf.error && dlTexto.startsWith("%PDF-1.4"),
      "storage [professora]: download direto permitido",
      dlProf.error?.message || "",
    );

    // Criar URL assinada
    for (const p of perfisBloqueados) {
      const sig = await p.cliente.storage.from(BUCKET).createSignedUrl(caminhoStorage, 60);
      registrar(
        Boolean(sig.error) || !sig.data?.signedUrl,
        `storage [${p.nome}]: criacao de URL assinada bloqueada`,
        sig.error?.message || "gerou URL assinada indevidamente",
      );
    }
    const sigProf = await prof.storage.from(BUCKET).createSignedUrl(caminhoStorage, 60);
    let statusUrlAssinada = 0;
    if (!sigProf.error && sigProf.data?.signedUrl) {
      const respAssinada = await fetch(sigProf.data.signedUrl);
      statusUrlAssinada = respAssinada.status;
    }
    registrar(
      !sigProf.error && statusUrlAssinada === 200,
      "storage [professora]: criacao e leitura por URL assinada permitidas",
      sigProf.error?.message || `HTTP ${statusUrlAssinada}`,
    );

    // Abrir pela URL publica: TEM DE FALHAR PARA TODOS OS 4 PERFIS
    const { data: pubUrlData } = clienteAnon.storage.from(BUCKET).getPublicUrl(caminhoStorage);
    const urlPublica = pubUrlData.publicUrl;

    for (const p of [
      ...perfisBloqueados,
      { nome: "professora", tokenInterno: sessaoProfessora.tokenInterno },
    ]) {
      const headers = { apikey: chavePublica };
      if (p.tokenInterno) {
        headers.Authorization = `Bearer ${p.tokenInterno}`;
      }
      const respPub = await fetch(urlPublica, { headers });
      registrar(
        !respPub.ok,
        `storage [${p.nome}]: abertura pela URL publica falha (bucket privado)`,
        `HTTP ${respPub.status}`,
      );
    }

    // Apagar no Storage
    for (const p of perfisBloqueados) {
      const rem = await p.cliente.storage.from(BUCKET).remove([caminhoStorage]);
      const naoApagou = Boolean(rem.error) || !Array.isArray(rem.data) || rem.data.length === 0;
      registrar(
        naoApagou,
        `storage [${p.nome}]: remocao de arquivo bloqueada`,
        rem.error?.message || `removidos=${rem.data?.length ?? 0}`,
      );
    }

    // Confere que o arquivo continua intacto antes de a professora apagar
    const aindaExiste = await prof.storage.from(BUCKET).download(caminhoStorage);
    registrar(
      !aindaExiste.error,
      "storage: arquivo permanece integro apos tentativas de remocao pelos perfis bloqueados",
      aindaExiste.error?.message || "",
    );

    const remProf = await prof.storage.from(BUCKET).remove([caminhoStorage]);
    const removeuProf = !remProf.error && Array.isArray(remProf.data) && remProf.data.length === 1;
    if (removeuProf) {
      const idx = limpezasStorage.indexOf(caminhoStorage);
      if (idx >= 0) limpezasStorage.splice(idx, 1);
    }
    registrar(
      removeuProf,
      "storage [professora]: remocao de arquivo permitida",
      remProf.error?.message || "",
    );

    const audStorage = await prof
      .from("audit_log")
      .select("usuario_id, operacao, dados_anteriores")
      .eq("esquema", "storage")
      .eq("tabela", "objects")
      .eq("operacao", "DELETE")
      .contains("dados_anteriores", { bucket_id: BUCKET, name: caminhoStorage })
      .maybeSingle();
    registrar(
      !audStorage.error && audStorage.data?.usuario_id === sessaoProfessora.usuarioId,
      "audit_log: remocao de arquivo no Storage pela professora grava DELETE com usuario_id da professora",
      audStorage.error?.message || "",
    );

    // =========================================================================
    // 7. Realtime: entrar no canal privado `tabela:alunos` nos 4 perfis
    // =========================================================================
    for (const p of perfisBloqueados) {
      const estado = await testarEntradaCanalPrivado(p.cliente, "tabela:alunos");
      registrar(
        estado !== "SUBSCRIBED",
        `realtime [${p.nome}]: entrada no canal privado tabela:alunos recusada`,
        estado,
      );
    }

    const estadoProf = await testarEntradaCanalPrivado(prof, "tabela:alunos");
    registrar(
      estadoProf === "SUBSCRIBED",
      "realtime [professora]: entrada no canal privado tabela:alunos permitida",
      estadoProf,
    );

    // =========================================================================
    // 8. Desfaz eventuais residuos de falhas antes da conferencia final de limpeza
    // =========================================================================
    await desfazerResiduos();

    const contagensFinais = await contarTabelasNaoAudit(prof);
    const divergencias = [];
    for (const [tabela, antes] of contagensIniciais.entries()) {
      const depois = contagensFinais.get(tabela);
      if (antes !== depois) {
        divergencias.push(`${tabela}:${antes}->${depois}`);
      }
    }
    registrar(
      divergencias.length === 0,
      "limpeza: todas as 16 tabelas de negocio/catalogo/acesso permanecem com a mesma contagem do seed",
      divergencias.join(", "),
    );

    const raizBucket = await prof.storage.from(BUCKET).list("", { limit: 100 });
    const subpastaBucket = await prof.storage.from(BUCKET).list(pastaStorage, { limit: 100 });
    const arquivosRestantes =
      (raizBucket.data?.filter((x) => x.id !== null).length ?? 0) +
      (subpastaBucket.data?.length ?? 0);
    registrar(
      !raizBucket.error && !subpastaBucket.error && arquivosRestantes === 0,
      "limpeza: bucket avaliacoes-adaptadas terminou vazio",
      `arquivosRestantes=${arquivosRestantes}`,
    );
  } catch (erroDuranteTestes) {
    registrar(
      false,
      "execucao: falha durante as verificacoes",
      erroDuranteTestes?.message || String(erroDuranteTestes),
    );
  } finally {
    await desfazerResiduos();

    for (const cli of [
      clienteAnon,
      sessaoSemAcesso.cliente,
      sessaoInativa.cliente,
      sessaoProfessora.cliente,
    ]) {
      try {
        cli.realtime.disconnect();
      } catch {
        // Segue a desconexao dos demais clientes.
      }
    }

    for (const sessao of [sessaoSemAcesso, sessaoInativa, sessaoProfessora]) {
      try {
        await sessao.cliente.auth.signOut();
      } catch {
        // Segue o encerramento das demais sessoes.
      }
    }
  }

  console.log(`\nRESUMO | PASSOU: ${totalPassou} | FALHOU: ${totalFalhou}`);
  if (totalFalhou > 0) {
    process.exitCode = 1;
  }
}

main().catch((erro) => {
  console.error(`FALHOU | erro inesperado na execucao: ${sanitizarMensagem(erro?.message || erro)}`);
  process.exit(1);
});
