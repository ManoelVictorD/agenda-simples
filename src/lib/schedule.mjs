/**
 * schedule.mjs — regras da agenda: conflito, horários livres, lista de
 * espera, lembretes devidos e indicadores. Lógica pura, sem DOM e sem
 * rede: o mesmo código roda no navegador (demo), nos testes e na API.
 */
import { STATUS_ATIVOS, isValidISODate } from "./validate.mjs";

export function serviceOf(state, appt) {
  return state.services.find((s) => s.id === appt.serviceId) ?? null;
}
export function professionalOf(state, appt) {
  return state.professionals.find((p) => p.id === appt.professionalId) ?? null;
}
export function endMin(state, appt) {
  const svc = serviceOf(state, appt);
  return appt.startMin + (svc ? svc.minutes : 30);
}

/** Dois intervalos [aIni,aFim) e [bIni,bFim) se sobrepõem? Encostar não é conflito. */
export function overlaps(aIni, aFim, bIni, bFim) {
  return aIni < bFim && bIni < aFim;
}

/**
 * Conflitos de um agendamento candidato: mesmo profissional, mesma data,
 * status ativo e intervalo sobreposto. `ignoreId` permite remarcar sem
 * conflitar consigo mesmo.
 */
export function findConflicts(state, candidato, ignoreId = null) {
  const svc = state.services.find((s) => s.id === candidato.serviceId);
  const fim = candidato.startMin + (svc ? svc.minutes : 30);
  return state.appointments.filter((a) =>
    a.id !== ignoreId &&
    a.professionalId === candidato.professionalId &&
    a.date === candidato.date &&
    STATUS_ATIVOS.includes(a.status) &&
    overlaps(candidato.startMin, fim, a.startMin, endMin(state, a)));
}

export function hasConflict(state, candidato, ignoreId = null) {
  return findConflicts(state, candidato, ignoreId).length > 0;
}

/**
 * Horários livres de um profissional numa data, dentro do expediente,
 * para um serviço de `minutes`. Passo = slotMinutes do negócio.
 */
export function freeSlots(state, professionalId, date, minutes) {
  // Profissional inexistente não tem horário livre: sem esta trava, a
  // lista de ocupados vinha vazia e o expediente inteiro parecia livre.
  if (!state.professionals?.some((p) => p.id === professionalId)) return [];
  if (!isValidISODate(date)) return [];
  if (!Number.isFinite(minutes) || minutes <= 0 || minutes > 1440) return [];
  const { openMin, closeMin, slotMinutes } = state.business;
  const ocupados = state.appointments
    .filter((a) => a.professionalId === professionalId && a.date === date && STATUS_ATIVOS.includes(a.status))
    .map((a) => [a.startMin, endMin(state, a)]);
  const livres = [];
  for (let ini = openMin; ini + minutes <= closeMin; ini += slotMinutes) {
    if (!ocupados.some(([oIni, oFim]) => overlaps(ini, ini + minutes, oIni, oFim))) livres.push(ini);
  }
  return livres;
}

export function appointmentsOfDay(state, date) {
  return state.appointments
    .filter((a) => a.date === date)
    .sort((a, b) => a.startMin - b.startMin || a.client.localeCompare(b.client, "pt-BR"));
}

/**
 * Quem da lista de espera pode ocupar um horário que vagou: mesma data,
 * mesmo serviço (ou serviço que cabe na duração vaga) e profissional
 * compatível (sem preferência ou o mesmo). Ordem de chegada.
 */
export function waitlistMatches(state, vaga) {
  const duracaoVaga = endMin(state, vaga) - vaga.startMin;
  return state.waitlist
    .filter((w) => w.date === vaga.date)
    .filter((w) => !w.professionalId || w.professionalId === vaga.professionalId)
    .filter((w) => {
      const svc = state.services.find((s) => s.id === w.serviceId);
      return svc && svc.minutes <= duracaoVaga;
    })
    .sort((a, b) => String(a.createdAt).localeCompare(String(b.createdAt)));
}

/**
 * Lembretes devidos: agendamentos ativos nas próximas `janelaHoras`,
 * ainda não confirmados e sem lembrete enviado. É a fila anti-falta:
 * quem não confirmou é quem recebe a mensagem pronta no WhatsApp.
 */
export function remindersDue(state, agoraISO, janelaHoras = 48) {
  const agora = new Date(agoraISO).getTime();
  if (!Number.isFinite(agora)) return [];
  const limite = agora + janelaHoras * 3600_000;
  return state.appointments
    .filter((a) => a.status === "agendado" && !a.remindedAt)
    .filter((a) => {
      const quando = appointmentTimestamp(a);
      return quando >= agora - 3600_000 && quando <= limite;
    })
    .sort((a, b) => appointmentTimestamp(a) - appointmentTimestamp(b));
}

/** Timestamp local do agendamento (data + startMin no fuso de quem usa). */
export function appointmentTimestamp(appt) {
  if (!isValidISODate(appt.date)) return NaN;
  const [a, m, d] = appt.date.split("-").map(Number);
  return new Date(a, m - 1, d, Math.floor(appt.startMin / 60), appt.startMin % 60).getTime();
}

/** Indicadores do dia: ocupação, confirmações, faltas e receita em risco. */
export function dayStats(state, date) {
  const doDia = appointmentsOfDay(state, date);
  const ativos = doDia.filter((a) => STATUS_ATIVOS.includes(a.status));
  const confirmados = doDia.filter((a) => a.status === "confirmado");
  const faltas = doDia.filter((a) => a.status === "faltou");
  const concluidos = doDia.filter((a) => a.status === "concluido");
  const minutosOcupados = ativos.reduce((s, a) => s + (endMin(state, a) - a.startMin), 0);
  const minutosExpediente = Math.max(1, (state.business.closeMin - state.business.openMin) * state.professionals.length);
  const receita = (lista) => lista.reduce((s, a) => s + (serviceOf(state, a)?.price ?? 0), 0);
  return {
    total: doDia.length,
    ativos: ativos.length,
    confirmados: confirmados.length,
    aguardandoConfirmacao: doDia.filter((a) => a.status === "agendado").length,
    faltas: faltas.length,
    concluidos: concluidos.length,
    ocupacaoPct: Math.min(100, Math.round((minutosOcupados / minutosExpediente) * 100)),
    receitaPrevista: receita(ativos),
    receitaEmRisco: receita(doDia.filter((a) => a.status === "agendado")),
    receitaPerdidaFaltas: receita(faltas),
  };
}

/** Taxa de falta histórica (faltou / (concluído + faltou)). */
export function noShowRate(state) {
  const concluidos = state.appointments.filter((a) => a.status === "concluido").length;
  const faltas = state.appointments.filter((a) => a.status === "faltou").length;
  const base = concluidos + faltas;
  return { concluidos, faltas, taxaPct: base === 0 ? 0 : Math.round((faltas / base) * 1000) / 10 };
}

/** Ocupação dos próximos 7 dias a partir de `date` (para o gráfico da semana). */
export function weekOccupancy(state, date) {
  if (!isValidISODate(date)) return [];
  const [a, m, d] = date.split("-").map(Number);
  const dias = [];
  for (let i = 0; i < 7; i++) {
    const dt = new Date(Date.UTC(a, m - 1, d + i));
    const iso = dt.toISOString().slice(0, 10);
    dias.push({ date: iso, ...dayStats(state, iso) });
  }
  return dias;
}

/** Transições de status permitidas (máquina de estados explícita — A22). */
export const TRANSICOES = {
  agendado: ["confirmado", "cancelado", "faltou", "concluido"],
  confirmado: ["cancelado", "faltou", "concluido", "agendado"],
  concluido: [],
  faltou: ["agendado"],
  cancelado: ["agendado"],
};

export function canTransition(de, para) {
  return Object.hasOwn(TRANSICOES, de) && TRANSICOES[de].includes(para);
}
