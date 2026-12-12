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
  return { id, name, minutes: Math.round(minutes), price: Number.isFinite(price) && price >= 0 && price <= 1_000_000 ? price : 0 };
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
  // Corte ANTES de mapear (import gigante não vira CPU) + dedupe por id.
  const dedupe = (lista) => {
    const vistos = new Set();
    return lista.filter((item) => {
      if (vistos.has(item.id)) return false;
      vistos.add(item.id);
      return true;
    });
  };
  const professionals = dedupe((Array.isArray(raw.professionals) ? raw.professionals.slice(0, 50) : []).map(limpaProfissional).filter(Boolean));
  const services = dedupe((Array.isArray(raw.services) ? raw.services.slice(0, 100) : []).map(limpaServico).filter(Boolean));
  if (professionals.length === 0 || services.length === 0) return null;
  const profIds = new Set(professionals.map((p) => p.id));
  const svcIds = new Set(services.map((s) => s.id));
  const appointments = dedupe((Array.isArray(raw.appointments) ? raw.appointments.slice(0, 5000) : [])
    .map((a) => limpaAgendamento(a, profIds, svcIds)).filter(Boolean));
  const waitlist = dedupe((Array.isArray(raw.waitlist) ? raw.waitlist.slice(0, 1000) : [])
    .map((w) => limpaEspera(w, svcIds)).filter(Boolean));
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

/**
 * Criptografia em repouso da demonstração (baseline B4 adaptado):
 * o estado guardado no navegador vai cifrado com AES-GCM; a chave é
 * gerada no aparelho e guardada como CryptoKey não-extraível no
 * IndexedDB — nunca em texto claro, nunca sai do aparelho.
 */
function paraBase64(bytes) {
  let binario = "";
  for (const b of bytes) binario += String.fromCharCode(b);
  return btoa(binario);
}
function deBase64(texto) {
  const binario = atob(texto);
  const bytes = new Uint8Array(binario.length);
  for (let i = 0; i < binario.length; i++) bytes[i] = binario.charCodeAt(i);
  return bytes;
}

export async function generateStateKey() {
  return globalThis.crypto.subtle.generateKey({ name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
}

export async function encryptState(state, key) {
  const iv = globalThis.crypto.getRandomValues(new Uint8Array(12));
  const dados = new TextEncoder().encode(serializeState(state));
  const cifrado = await globalThis.crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, dados);
  return JSON.stringify({ v: 2, iv: paraBase64(iv), data: paraBase64(new Uint8Array(cifrado)) });
}

/** Retorna o estado decifrado e revalidado, ou null se não der. */
export async function decryptState(payload, key) {
  try {
    const envelope = JSON.parse(payload);
    if (!envelope || envelope.v !== 2 || typeof envelope.iv !== "string" || typeof envelope.data !== "string") return null;
    const claro = await globalThis.crypto.subtle.decrypt(
      { name: "AES-GCM", iv: deBase64(envelope.iv) }, key, deBase64(envelope.data));
    return deserializeState(new TextDecoder().decode(claro));
  } catch {
    return null;
  }
}
