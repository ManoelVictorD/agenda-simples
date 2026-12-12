/**
 * reminder.mjs — lembrete anti-falta sem custo e sem API paga.
 * A mensagem vai pronta num link wa.me: a recepção toca, o WhatsApp abre
 * com o texto preenchido e o envio é de quem atende. Nenhum dado passa
 * por servidor nosso e não há cobrança por mensagem.
 */
import { formatDateLong, formatTime, normalizePhone, sanitizeText } from "./validate.mjs";
import { professionalOf, serviceOf } from "./schedule.mjs";

function primeiroNome(nome) {
  return sanitizeText(nome, 80).split(" ")[0] || "tudo bem";
}

/** Mensagem de lembrete com pedido de confirmação (SIM/NÃO). */
export function reminderMessage(state, appt) {
  const svc = serviceOf(state, appt);
  const prof = professionalOf(state, appt);
  const linhas = [
    `Olá, ${primeiroNome(appt.client)}! Aqui é da ${state.business.name}.`,
    `Passando para lembrar do seu horário: ${svc ? svc.name : "atendimento"}${prof ? ` com ${prof.name}` : ""}, ${formatDateLong(appt.date)}, às ${formatTime(appt.startMin)}.`,
    "Você confirma a presença? Responda SIM para confirmar ou NÃO se precisar remarcar — assim conseguimos oferecer o horário para quem está na lista de espera.",
    "Obrigado!",
  ];
  return linhas.join("\n");
}

/** Mensagem de encaixe para quem está na lista de espera. */
export function waitlistMessage(state, entrada, vaga) {
  const svc = state.services.find((s) => s.id === entrada.serviceId);
  const prof = state.professionals.find((p) => p.id === vaga.professionalId);
  const linhas = [
    `Olá, ${primeiroNome(entrada.client)}! Aqui é da ${state.business.name}.`,
    `Vagou um horário para ${svc ? svc.name : "atendimento"}${prof ? ` com ${prof.name}` : ""}: ${formatDateLong(vaga.date)}, às ${formatTime(vaga.startMin)}.`,
    "Quer que eu reserve para você? Responda SIM que já deixo agendado.",
  ];
  return linhas.join("\n");
}

/** Link wa.me com a mensagem pronta. Retorna "" se o telefone for inválido. */
export function waLink(phone, mensagem) {
  const numero = normalizePhone(phone);
  if (!numero) return "";
  return `https://wa.me/${numero}?text=${encodeURIComponent(mensagem)}`;
}

export function reminderLink(state, appt) {
  return waLink(appt.phone, reminderMessage(state, appt));
}
