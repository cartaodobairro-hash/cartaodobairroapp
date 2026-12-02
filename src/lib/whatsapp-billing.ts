import { brl, dateBR, waLink, waNumber } from "./format";

type BillingContact = {
  name?: string | null;
  phone?: string | null;
  amount?: number | null;
  dueDate?: string | null;
};

/** Uses the customer's own checkout so no order is created or credited by a reminder. */
export function whatsappBillingLink({ name, phone, amount, dueDate }: BillingContact) {
  if (!/^55\d{10,11}$/.test(waNumber(phone))) return "";
  const message = [
    `Olá, ${name?.trim() || "cliente"}!`,
    "Este é um lembrete sobre a mensalidade do seu Cartão do Bairro.",
    amount != null && Number.isFinite(amount) ? `Valor da mensalidade: ${brl(amount)}.` : "",
    dueDate ? `Vencimento: ${dateBR(dueDate)}.` : "",
    "Para consultar e pagar sua mensalidade, acesse https://cartaodobairro.online/app/pagamento e entre com seu login e senha. Se ainda não escolheu um plano, selecione-o para continuar.",
    "Se já realizou o pagamento, desconsidere este lembrete. Obrigado!",
  ].filter(Boolean).join("\n\n");
  return waLink(phone, message);
}