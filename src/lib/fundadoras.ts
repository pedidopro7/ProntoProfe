/** Situação devolvida por founder_try_activate, em linguagem simples. */
export const SITUACAO: Record<string, string> = {
  activated: "Liberada na conta da professora.",
  no_account: "Vaga registrada. Falta a professora criar a conta com este e-mail; a liberação é automática.",
  unconfirmed: "Vaga registrada. Falta a professora confirmar o e-mail da conta.",
  not_onboarded: "Vaga registrada. Falta a professora terminar o cadastro e escolher o ano escolar.",
  has_subscription: "Vaga registrada, mas a professora já tem uma assinatura ativa. Nada foi alterado: combine com ela e tente liberar quando a atual terminar.",
  two_grades: "Vaga registrada, mas a conta tem dois anos escolares. Informe abaixo o ano comprado e tente de novo.",
  canceled: "Esta vaga está cancelada.",
};

export function mensagemConvite(nome: string, email: string, site: string, inicio: string) {
  return `Olá, ${nome.trim().split(/\s+/)[0]}! Sua vaga de fundadora do ProntoProfe está garantida. 🧡\n\n1. Crie sua conta em ${site}/cadastrar usando este e-mail: ${email}\n2. Confirme o e-mail que você vai receber\n3. Escolha o seu ano escolar\n\nSeu acesso às atividades começa em ${inicio}. Se já tem conta com esse e-mail, é só entrar.`;
}
