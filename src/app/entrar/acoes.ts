"use server";

import { redirect } from "next/navigation";
import {
  PAGINA_INICIAL,
  ROTA_RETORNO,
  enderecoDoSite,
} from "@/lib/supabase/config";
import { criarClienteServidor } from "@/lib/supabase/servidor";

export type EstadoFormulario = {
  /** Mensagem geral (erro ou confirmação) mostrada no topo do formulário. */
  mensagem?: string;
  tipo?: "erro" | "sucesso";
  erros?: { email?: string; senha?: string };
  /** Devolvido para o campo não perder o que foi digitado. */
  email?: string;
};

const EMAIL_VALIDO = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function lerEmail(formData: FormData) {
  return String(formData.get("email") ?? "").trim().toLowerCase();
}

function validarEmail(email: string): string | undefined {
  if (!email) return "Digite seu e-mail.";
  if (!EMAIL_VALIDO.test(email))
    return "Confira o e-mail. Ele deve ter o formato nome@escola.com.br.";
  return undefined;
}

function muitasTentativas(status?: number, codigo?: string) {
  return status === 429 || codigo === "over_request_rate_limit" || codigo === "over_email_send_rate_limit";
}

/** Limite que não depende do e-mail (vale para o pedido de link de entrada). */
function limiteDePedidos(status?: number, codigo?: string) {
  if (codigo === "over_email_send_rate_limit") return false;
  return status === 429 || codigo === "over_request_rate_limit";
}

export async function entrarComSenha(
  _anterior: EstadoFormulario,
  formData: FormData,
): Promise<EstadoFormulario> {
  const email = lerEmail(formData);
  const senha = String(formData.get("senha") ?? "");

  const erros: EstadoFormulario["erros"] = {};
  const erroEmail = validarEmail(email);
  if (erroEmail) erros.email = erroEmail;
  if (!senha) erros.senha = "Digite sua senha.";
  if (erros.email || erros.senha) {
    return {
      tipo: "erro",
      mensagem: "Faltam informações para entrar. Confira os campos marcados.",
      erros,
      email,
    };
  }

  const supabase = await criarClienteServidor();
  const { error } = await supabase.auth.signInWithPassword({
    email,
    password: senha,
  });

  if (error) {
    if (muitasTentativas(error.status, error.code)) {
      return {
        tipo: "erro",
        mensagem: "Foram muitas tentativas seguidas. Espere alguns minutos e tente de novo.",
        email,
      };
    }
    if (error.code === "invalid_credentials" || error.status === 400) {
      return {
        tipo: "erro",
        mensagem: "E-mail ou senha incorretos. Confira e tente de novo.",
        email,
      };
    }
    return {
      tipo: "erro",
      mensagem: "Não foi possível entrar agora. Tente de novo em instantes.",
      email,
    };
  }

  redirect(PAGINA_INICIAL);
}

export async function pedirLinkDeEntrada(
  _anterior: EstadoFormulario,
  formData: FormData,
): Promise<EstadoFormulario> {
  const email = lerEmail(formData);
  const erroEmail = validarEmail(email);
  if (erroEmail) {
    return { tipo: "erro", erros: { email: erroEmail }, email };
  }

  // Endereço de retorno vem da configuração (NEXT_PUBLIC_SITE_URL), nunca do
  // cabeçalho Host. Sem a variável, o Supabase usa o "Site URL" dele.
  const site = enderecoDoSite();

  const supabase = await criarClienteServidor();
  const { error } = await supabase.auth.signInWithOtp({
    email,
    options: {
      // Nunca cria conta: as contas são criadas pela equipe de TI.
      shouldCreateUser: false,
      ...(site ? { emailRedirectTo: `${site}${ROTA_RETORNO}` } : {}),
    },
  });

  // O único erro mostrado é o limite de pedidos que NÃO depende do e-mail
  // (over_request_rate_limit, ou 429 com outro código). O limite de envio de e-mail
  // (over_email_send_rate_limit) só acontece para quem tem conta, porque só para essa
  // conta um e-mail foi enviado; mostrar a diferença revelaria quem tem acesso. Por
  // isso ele recebe a mesma resposta genérica de sucesso, logo abaixo.
  if (error && limiteDePedidos(error.status, error.code)) {
    return {
      tipo: "erro",
      mensagem: "Foram muitos pedidos seguidos. Espere alguns minutos e peça de novo.",
      email,
    };
  }

  // Mesma resposta para e-mail cadastrado ou não, para não revelar quem tem acesso.
  return {
    tipo: "sucesso",
    mensagem:
      "Se este e-mail tiver acesso à plataforma, enviamos um link de entrada. Abra o e-mail e toque no link. Ele vale por pouco tempo.",
    email,
  };
}

// "Sair" fica em ./sair/route.ts (POST de formulário comum, que troca o documento inteiro).
