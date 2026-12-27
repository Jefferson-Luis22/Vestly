const messages: Record<string, string> = {
  invalid_credentials: "E-mail ou senha incorretos.",
  email_not_confirmed:
    "Falta confirmar o e-mail. Confira a caixa de entrada e o spam ou reenvie a confirmação.",
  email_address_not_authorized:
    "O serviço de envio do Vestly recusou este destinatário. Avise o suporte para verificar o envio de e-mails.",
  email_address_invalid:
    "Confira se o endereço de e-mail está completo e sem espaços.",
  over_email_send_rate_limit:
    "O limite de envio de e-mails foi atingido. Confira o spam e aguarde antes de solicitar outra mensagem.",
  over_request_rate_limit:
    "Muitas tentativas. Aguarde antes de tentar novamente.",
  weak_password: "Escolha uma senha mais forte, com pelo menos 8 caracteres.",
  signup_disabled: "O cadastro está temporariamente indisponível.",
  email_provider_disabled: "O cadastro por e-mail está indisponível.",
  validation_failed: "Confira o formato dos dados informados.",
  otp_expired: "O link expirou. Solicite outro.",
  same_password: "Escolha uma senha diferente da anterior.",
};

export function authMessage(
  error: {
    code?: string;
    status?: number;
    name?: string;
    message?: string;
  } | null,
) {
  const code = error?.code ?? "";
  if (Object.hasOwn(messages, code)) return messages[code];
  if (code === "user_already_exists" || code === "email_exists")
    return "Se já fez o cadastro, use Entrar ou Recuperar senha.";
  if (error?.status === 429) return messages.over_request_rate_limit;
  if ((error?.status ?? 0) >= 500) {
    if (
      /error sending (confirmation|recovery|magic link) (email|mail)/i.test(
        error?.message ?? "",
      )
    )
      return "O servidor não conseguiu enviar o e-mail. Avise o suporte do Vestly para verificar o serviço de envio.";
    return "O serviço de contas do Vestly está indisponível. Tente novamente mais tarde.";
  }
  if (error?.name === "AuthRetryableFetchError" && error.status === 0)
    return "Não foi possível conectar ao serviço de contas. Confira sua conexão ou tente outra rede.";
  return "Não foi possível concluir a solicitação. Tente novamente ou contate o suporte.";
}
