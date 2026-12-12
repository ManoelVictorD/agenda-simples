/**
 * store.mjs — serialização e validação do estado (localStorage na demo,
 * memória na API). Importação de JSON é entrada não confiável: tudo é
 * revalidado item a item e o que não presta é descartado, nunca quebra.
 */
import { STATUS, isValidISODate, isValidStartMin, normalizePhone, sanitizeText } from "./validate.mjs";

export function serializeState(state) {
  return JSON.stringify(state);
}

function limpaProfissional(p) {
  if (!p || typeof p !== "object") return null;
  const id = sanitizeText(p.id, 40);
  const name = sanitizeText(p.name, 80);
  if (!id || !name) return null;
  const color = typeof p.color === "string" && /^#[0-9a-fA-F]{6}$/.test(p.color) ? p.color : "#5B21B6";
  return { id, name, role: sanitizeText(p.role, 60), color };
}

function limpaServico(s) {
  if (!s || typeof s !== "object") return null;
  const id = sanitizeText(s.id, 40);
  const name = sanitizeText(s.name, 80);
  const minutes = Number(s.minutes);
  const price = Number(s.price);
  if (!id || !name || !Number.isFinite(minutes) || minutes < 5 || minutes > 480) return null;
  return { id, name, minutes: Math.round(minutes), price: Number.isFinite(price) && price >= 0 ? price : 0 };
}

function limpaAgendamento(a, profIds, svcIds) {
  if (!a || typeof a !== "object") return null;
  const id = sanitizeText(a.id, 60);
  const client = sanitizeText(a.client, 80);
  const phone = normalizePhone(a.phone);
  if (!id || !client || !phone) return null;
  if (!profIds.has(a.professionalId) || !svcIds.has(a.serviceId)) return null;
  if (!isValidISODate(a.date) || !isValidStartMin(a.startMin)) return null;
  if (!STATUS.includes(a.status)) return null;
  return {
    id, client, phone,
    professionalId: a.professionalId, serviceId: a.serviceId,
    date: a.date, startMin: a.startMin, status: a.status,
    note: sanitizeText(a.note, 200),
    remindedAt: typeof a.remindedAt === "string" ? a.remindedAt.slice(0, 40) : null,
    createdAt: typeof a.createdAt === "string" ? a.createdAt.slice(0, 40) : "",
  };
}

function limpaEspera(w, svcIds) {
  if (!w || typeof w !== "object") return null;
  const id = sanitizeText(w.id, 60);
  const client = sanitizeText(w.client, 80);
  const phone = normalizePhone(w.phone);
  if (!id || !client || !phone || !svcIds.has(w.serviceId) || !isValidISODate(w.date)) return null;
  return {
    id, client, phone, serviceId: w.serviceId,
    professionalId: sanitizeText(w.professionalId, 40) || null,
    date: w.date, note: sanitizeText(w.note, 200),
    createdAt: typeof w.createdAt === "string" ? w.createdAt.slice(0, 40) : "",
  };
}

/** Retorna o estado limpo ou null se o JSON não for aproveitável. */
export function deserializeState(json) {
  let raw;
  try {
    raw = typeof json === "string" ? JSON.parse(json) : json;
  } catch {
    return null;
  }
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const professionals = (Array.isArray(raw.professionals) ? raw.professionals : []).map(limpaProfissional).filter(Boolean).slice(0, 50);
  const services = (Array.isArray(raw.services) ? raw.services : []).map(limpaServico).filter(Boolean).slice(0, 100);
  if (professionals.length === 0 || services.length === 0) return null;
  const profIds = new Set(professionals.map((p) => p.id));
  const svcIds = new Set(services.map((s) => s.id));
  const appointments = (Array.isArray(raw.appointments) ? raw.appointments : [])
    .map((a) => limpaAgendamento(a, profIds, svcIds)).filter(Boolean).slice(0, 5000);
  const waitlist = (Array.isArray(raw.waitlist) ? raw.waitlist : [])
    .map((w) => limpaEspera(w, svcIds)).filter(Boolean).slice(0, 1000);
  const b = raw.business && typeof raw.business === "object" ? raw.business : {};
  const openMin = isValidStartMin(b.openMin) ? b.openMin : 8 * 60;
  const closeMin = isValidStartMin(b.closeMin) && b.closeMin > openMin ? b.closeMin : 19 * 60;
  const slotMinutes = [5, 10, 15, 20, 30, 60].includes(b.slotMinutes) ? b.slotMinutes : 30;
  return {
    version: 1,
    business: { name: sanitizeText(b.name, 80) || "Minha clínica", openMin, closeMin, slotMinutes },
    professionals, services, appointments, waitlist,
  };
}
