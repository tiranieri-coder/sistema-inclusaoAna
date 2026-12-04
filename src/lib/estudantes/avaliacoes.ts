/**
 * Avaliações adaptadas: tipos de arquivo aceitos, limites, caminho no Storage e validação.
 * Código puro, usado pela tela (para avisar antes de enviar) e pelo servidor (que valida
 * tudo de novo e confere o objeto real no Storage).
 *
 * TIPOS E LIMITE FICAM SÓ AQUI. Para aceitar um formato novo (ex.: HEIC, se a professora
 * pedir e o bucket passar a aceitar), acrescente em TIPOS_ACEITOS, com a assinatura do arquivo.
 */
import { ehDiaValido } from "@/lib/datas";
import { lerAnoLetivo, LIMITES_ESTUDANTE } from "./cadastro";
import { ehUuid } from "./filtros";

export const BUCKET_AVALIACOES = "avaliacoes-adaptadas";

/** 10 MiB, o mesmo limite do bucket. */
export const LIMITE_BYTES = 10 * 1024 * 1024;
export const LIMITE_TITULO = 200;
export const LIMITE_OBSERVACOES = 4000;
export const LIMITE_NOME_ARQUIVO = 200;

type TipoAceito = {
  extensao: string;
  /** Como aparece na lista: "PDF" ou "Imagem". */
  palavra: "PDF" | "Imagem";
  /** Confere os primeiros bytes do arquivo (a "assinatura" do formato). */
  assinatura: (b: Uint8Array) => boolean;
};

const comeca = (b: Uint8Array, bytes: number[], desde = 0) =>
  bytes.every((v, i) => b[desde + i] === v);
const ascii = (texto: string) => [...texto].map((c) => c.charCodeAt(0));

export const TIPOS_ACEITOS: Record<string, TipoAceito> = {
  "application/pdf": {
    extensao: "pdf",
    palavra: "PDF",
    assinatura: (b) => comeca(b, ascii("%PDF-")),
  },
  "image/jpeg": {
    extensao: "jpg",
    palavra: "Imagem",
    assinatura: (b) => comeca(b, [0xff, 0xd8, 0xff]),
  },
  "image/png": {
    extensao: "png",
    palavra: "Imagem",
    assinatura: (b) => comeca(b, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  },
  "image/webp": {
    extensao: "webp",
    palavra: "Imagem",
    assinatura: (b) => comeca(b, ascii("RIFF")) && comeca(b, ascii("WEBP"), 8),
  },
};

/** Valor do atributo `accept` do campo de arquivo. */
export const ACEITAR_ARQUIVO = [
  ...Object.keys(TIPOS_ACEITOS),
  ...Object.values(TIPOS_ACEITOS).map((t) => `.${t.extensao}`),
  ".jpeg",
].join(",");

/** Bytes que bastam para reconhecer o formato pela assinatura. */
export const BYTES_DA_ASSINATURA = 16;

/** Formato pelos primeiros bytes (o nome e o tipo declarado podem mentir). */
export function tipoPelaAssinatura(bytes: Uint8Array): string | null {
  for (const [mime, tipo] of Object.entries(TIPOS_ACEITOS)) {
    if (tipo.assinatura(bytes)) return mime;
  }
  return null;
}

/** "1,2 MB", "350 KB", "820 bytes" */
export function formatarTamanho(bytes: number): string {
  if (bytes < 1024) return `${bytes} bytes`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  const mb = bytes / (1024 * 1024);
  return `${mb.toLocaleString("pt-BR", { maximumFractionDigits: 1, minimumFractionDigits: mb < 10 ? 1 : 0 })} MB`;
}

export const MSG_ARQUIVO = {
  falta: "Escolha o arquivo da avaliação.",
  tipo: "Este tipo de arquivo não é aceito. Envie PDF, JPG, PNG ou WebP.",
  heic: "Fotos em HEIC (iPhone) ainda não são aceitas. Envie em JPG, PNG, WebP ou PDF.",
  vazio: "O arquivo está vazio. Escolha outro arquivo.",
  /**
   * Nunca mostra um tamanho igual ao limite: se o arredondamento der 10 MB ou menos,
   * diz "mais de 10 MB"; senão, o tamanho com uma casa ("12,4 MB").
   */
  grande: (bytes: number) => {
    const limiteMb = LIMITE_BYTES / (1024 * 1024);
    const mb = Math.round((bytes / (1024 * 1024)) * 10) / 10;
    const tamanho =
      mb <= limiteMb
        ? `mais de ${limiteMb}`
        : mb.toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
    return `O arquivo tem ${tamanho} MB. O limite é ${limiteMb} MB.`;
  },
} as const;

export type DadosDoArquivo = { nome: string; tipo: string; tamanho: number };

/**
 * Confere nome, tipo declarado e tamanho. A assinatura (primeiros bytes) é conferida
 * à parte: na tela, lendo o arquivo; no servidor, lendo o objeto já enviado.
 * Devolve a mensagem de erro, ou null se estiver tudo certo.
 */
export function validarArquivo(arquivo: DadosDoArquivo | null): string | null {
  if (!arquivo) return MSG_ARQUIVO.falta;
  const nome = arquivo.nome.toLowerCase();
  if (/\.(heic|heif)$/.test(nome) || /heic|heif/.test(arquivo.tipo)) return MSG_ARQUIVO.heic;
  // Só chaves próprias do objeto: "constructor", "toString"… não são tipos aceitos.
  if (!Object.hasOwn(TIPOS_ACEITOS, arquivo.tipo)) return MSG_ARQUIVO.tipo;
  if (arquivo.tamanho <= 0) return MSG_ARQUIVO.vazio;
  if (arquivo.tamanho > LIMITE_BYTES) return MSG_ARQUIVO.grande(arquivo.tamanho);
  return null;
}

/**
 * Tipo do arquivo como o navegador informa; quando vem vazio, deduz pela extensão
 * (o servidor confere de novo pelos primeiros bytes do objeto).
 */
export function tipoDeclarado(nome: string, tipoDoNavegador: string): string {
  if (tipoDoNavegador) return tipoDoNavegador === "image/jpg" ? "image/jpeg" : tipoDoNavegador;
  const ext = nome.toLowerCase().split(".").pop() ?? "";
  if (ext === "jpeg" || ext === "jpg") return "image/jpeg";
  const achado = Object.entries(TIPOS_ACEITOS).find(([, t]) => t.extensao === ext);
  return achado ? achado[0] : "";
}

/** Só o nome (sem pasta), sem caracteres de controle, até 200 caracteres. */
export function limparNomeArquivo(nome: string): string {
  const semPasta = nome.split(/[\\/]/).pop() ?? "";
  const semControle = semPasta.replace(/[\u0000-\u001f\u007f-\u009f]/g, "").trim();
  return (semControle || "arquivo").slice(0, LIMITE_NOME_ARQUIVO);
}

/** Caminho no bucket: <aluno_id>/<ano_letivo>/t<trimestre>/<uuid>.<ext> */
export function montarCaminho(
  alunoId: string,
  anoLetivo: number,
  trimestre: number,
  uuid: string,
  mime: string,
): string {
  // Quem chama já validou o tipo; isto só impede caminho com chave herdada (".undefined").
  if (!Object.hasOwn(TIPOS_ACEITOS, mime)) throw new Error("tipo de arquivo não aceito");
  return `${alunoId}/${anoLetivo}/t${trimestre}/${uuid}.${TIPOS_ACEITOS[mime].extensao}`;
}

/**
 * O caminho lido do banco está dentro da pasta deste estudante (`<aluno_id>/…`)?
 * Conferido antes de remover ou assinar: uma linha gravada fora do site, apontando para
 * a pasta de outro estudante, não pode fazer a ação de um estudante mexer no arquivo de
 * outro. Sem trechos vazios, "." ou "..".
 */
export function caminhoDoEstudante(caminho: string, alunoId: string): boolean {
  const prefixo = `${alunoId.toLowerCase()}/`;
  if (!ehUuid(alunoId) || !caminho.startsWith(prefixo) || caminho.includes("\\")) return false;
  return caminho
    .slice(prefixo.length)
    .split("/")
    .every((trecho) => trecho !== "" && trecho !== "." && trecho !== "..");
}

/** O caminho segue o padrão e é daquele estudante, ano e trimestre? Devolve o tipo pela extensão. */
export function conferirCaminho(
  caminho: string,
  alunoId: string,
  anoLetivo: number,
  trimestre: number,
): string | null {
  const m = /^([0-9a-f-]{36})\/(\d{4})\/t([123])\/([0-9a-f-]{36})\.([a-z]+)$/.exec(caminho);
  if (!m) return null;
  const [, aluno, ano, tri, uuid, ext] = m;
  if (aluno !== alunoId || Number(ano) !== anoLetivo || Number(tri) !== trimestre) return null;
  if (!ehUuid(aluno) || !ehUuid(uuid)) return null;
  const achado = Object.entries(TIPOS_ACEITOS).find(([, t]) => t.extensao === ext);
  return achado ? achado[0] : null;
}

/* ------------------------------------------------------------------------ */
/* Campos do formulário                                                     */
/* ------------------------------------------------------------------------ */

export type CamposAvaliacao = {
  titulo: string;
  disciplinaId: string;
  anoLetivo: string;
  trimestre: string;
  data: string;
  descricao: string;
};

export type CampoAvaliacao = keyof CamposAvaliacao | "arquivo";

export const ROTULOS_AVALIACAO: Record<CampoAvaliacao, string> = {
  arquivo: "Arquivo",
  titulo: "Título",
  disciplinaId: "Disciplina",
  anoLetivo: "Ano letivo",
  trimestre: "Trimestre",
  data: "Data da avaliação",
  descricao: "Observações",
};

export type ErrosAvaliacao = Partial<Record<CampoAvaliacao, string>>;

export type AvaliacaoValida = {
  titulo: string;
  disciplinaId: string;
  anoLetivo: number;
  trimestre: 1 | 2 | 3;
  data: string;
  descricao: string | null;
};

const texto = (valor: FormDataEntryValue | null) =>
  typeof valor === "string" ? valor : "";

export function lerCamposAvaliacao(form: FormData): CamposAvaliacao {
  return {
    titulo: texto(form.get("titulo")),
    disciplinaId: texto(form.get("disciplinaId")),
    anoLetivo: texto(form.get("anoLetivo")),
    trimestre: texto(form.get("trimestre")),
    data: texto(form.get("data")),
    descricao: texto(form.get("descricao")),
  };
}

/**
 * Validação de formato. Na edição (`edicao = true`), ano letivo e trimestre não
 * mudam e não são conferidos aqui. `hoje` é "AAAA-MM-DD" em Brasília.
 */
export function validarCamposAvaliacao(
  campos: CamposAvaliacao,
  hoje: string,
  edicao = false,
): { erros: ErrosAvaliacao; valores: AvaliacaoValida | null } {
  const erros: ErrosAvaliacao = {};

  const titulo = campos.titulo.trim();
  if (!titulo) erros.titulo = "Escreva o título da avaliação.";
  else if (titulo.length > LIMITE_TITULO)
    erros.titulo = `Use no máximo ${LIMITE_TITULO} caracteres.`;

  const disciplinaId = campos.disciplinaId.trim().toLowerCase();
  if (!disciplinaId) erros.disciplinaId = "Escolha a disciplina.";
  else if (!ehUuid(disciplinaId)) erros.disciplinaId = "Escolha uma disciplina da lista.";

  let anoLetivo = 0;
  let trimestre: 1 | 2 | 3 = 1;
  if (!edicao) {
    const ano = lerAnoLetivo(campos.anoLetivo);
    if (!campos.anoLetivo.trim()) erros.anoLetivo = "Escreva o ano letivo.";
    else if (ano === null)
      erros.anoLetivo = `Use um ano entre ${LIMITES_ESTUDANTE.anoLetivoMinimo} e ${LIMITES_ESTUDANTE.anoLetivoMaximo}, com 4 números.`;
    else anoLetivo = ano;

    const tri = campos.trimestre.trim();
    if (!tri) erros.trimestre = "Escolha o trimestre.";
    else if (tri === "1" || tri === "2" || tri === "3") trimestre = Number(tri) as 1 | 2 | 3;
    else erros.trimestre = "Escolha um trimestre da lista.";
  }

  const data = campos.data.trim();
  if (!data) erros.data = "Escolha a data da avaliação.";
  else if (!ehDiaValido(data)) erros.data = "Escolha uma data válida.";
  else if (data > hoje) erros.data = "A data não pode ser depois de hoje.";

  const descricao = campos.descricao.trim();
  if (descricao.length > LIMITE_OBSERVACOES)
    erros.descricao = `Use no máximo ${LIMITE_OBSERVACOES} caracteres.`;

  if (Object.keys(erros).length > 0) return { erros, valores: null };

  return {
    erros,
    valores: {
      titulo,
      disciplinaId,
      anoLetivo,
      trimestre,
      data,
      descricao: descricao || null,
    },
  };
}
