/**
 * validate.mjs — validação de entrada (baseline A9/A10).
 * Toda entrada externa (formulário, importação JSON, API) passa por aqui
 * antes de ser usada: tipo, formato, tamanho e faixa. Nada quebra com
 * dado ruim — retorna erro tratado, nunca exceção não tratada.
 */

export const STATUS = ["agendado", "confirmado", "concluido", "faltou", "cancelado"];
export const STATUS_ATIVOS = ["agendado", "confirmado"];

const MAX_TEXTO = 120;

/** Remove caracteres de controle e limita o tamanho. */
export function sanitizeText(valor, max = MAX_TEXTO) {
  if (typeof valor !== "string") return "";
  return valor.replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim().slice(0, max);
}

/** Só dígitos. */
export function onlyDigits(valor) {
  return typeof valor === "string" ? valor.replace(/\D/g, "") : "";
}

/**
 * Normaliza telefone brasileiro para o formato internacional usado pelo
 * link wa.me (55 + DDD + número). Retorna "" se não for um número válido.
 * Aceita com ou sem +55, com máscara, fixo (10 dígitos) ou celular (11).
 */
export function normalizePhone(valor) {
  let d = onlyDigits(valor);
  if (d.startsWith("0055")) d = d.slice(2);
  if (d.length === 10 || d.length === 11) d = "55" + d;
  if (d.length !== 12 && d.length !== 13) return "";
  if (!d.startsWith("55")) return "";
  const ddd = Number(d.slice(2, 4));
  if (ddd < 11 || ddd > 99) return "";
  if (d.length === 13 && d[4] !== "9") return ""; // celular BR começa com 9
  return d;
}

export function isValidPhone(valor) {
  return normalizePhone(valor) !== "";
}

/** Telefone mascarado para exibição/log (baseline A11): nunca o número cheio em log. */
export function maskPhone(valor) {
  const d = normalizePhone(valor);
  if (!d) return "***";
  return `***-${d.slice(-4)}`;
}

/** Data ISO AAAA-MM-DD válida de verdade (rejeita 2026-02-30). */
export function isValidISODate(valor) {
  if (typeof valor !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(valor)) return false;
  const [a, m, d] = valor.split("-").map(Number);
  const dt = new Date(Date.UTC(a, m - 1, d));
  return dt.getUTCFullYear() === a && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

/** Minutos desde a meia-noite dentro do dia (0–1439). */
export function isValidStartMin(valor) {
  return Number.isInteger(valor) && valor >= 0 && valor <= 1439;
}

/** "09:30" -> 570. Retorna null se inválido. */
export function parseTime(valor) {
  if (typeof valor !== "string") return null;
  const m = valor.match(/^([01]\d|2[0-3]):([0-5]\d)$/);
  if (!m) return null;
  return Number(m[1]) * 60 + Number(m[2]);
}

/** 570 -> "09:30". */
export function formatTime(min) {
  if (!Number.isFinite(min)) return "--:--";
  const m = Math.max(0, Math.min(1439, Math.round(min)));
  return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
}

/** "2026-12-12" -> "sábado, 12 de dezembro de 2026" (pt-BR, sem depender de fuso). */
export function formatDateLong(iso) {
  if (!isValidISODate(iso)) return iso ?? "";
  const [a, m, d] = iso.split("-").map(Number);
  return new Intl.DateTimeFormat("pt-BR", {
    weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC",
  }).format(new Date(Date.UTC(a, m - 1, d)));
}

export function formatDateShort(iso) {
  if (!isValidISODate(iso)) return iso ?? "";
  const [, m, d] = iso.split("-");
  return `${d}/${m}`;
}

export function formatBRL(valor) {
  const n = Number.isFinite(valor) ? valor : 0;
  return n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

/**
 * Valida o payload de um agendamento. Retorna { ok, erros, valor } —
 * `valor` já vem sanitizado/normalizado quando ok.
 */
export function validateAppointmentInput(input, { professionals = [], services = [] } = {}) {
  const erros = [];
  const src = input && typeof input === "object" ? input : {};
  const client = sanitizeText(src.client, 80);
  if (client.length < 2) erros.push("Informe o nome do cliente.");
  const phone = normalizePhone(src.phone);
  if (!phone) erros.push("Telefone inválido — use DDD + número (celular com 9).");
  if (!isValidISODate(src.date)) erros.push("Data inválida.");
  const startMin = typeof src.startMin === "string" ? parseTime(src.startMin) : src.startMin;
  if (!isValidStartMin(startMin)) erros.push("Horário inválido.");
  const professional = professionals.find((p) => p.id === src.professionalId);
  if (!professional) erros.push("Profissional não encontrado.");
  const service = services.find((s) => s.id === src.serviceId);
  if (!service) erros.push("Serviço não encontrado.");
  const status = src.status === undefined ? "agendado" : src.status;
  if (!STATUS.includes(status)) erros.push("Status inválido.");
  if (erros.length > 0) return { ok: false, erros, valor: null };
  return {
    ok: true,
    erros: [],
    valor: {
      client,
      phone,
      date: src.date,
      startMin,
      professionalId: professional.id,
      serviceId: service.id,
      status,
      note: sanitizeText(src.note, 200),
    },
  };
}

export function validateWaitlistInput(input, { services = [] } = {}) {
  const erros = [];
  const src = input && typeof input === "object" ? input : {};
  const client = sanitizeText(src.client, 80);
  if (client.length < 2) erros.push("Informe o nome do cliente.");
  const phone = normalizePhone(src.phone);
  if (!phone) erros.push("Telefone inválido — use DDD + número (celular com 9).");
  if (!isValidISODate(src.date)) erros.push("Data inválida.");
  const service = services.find((s) => s.id === src.serviceId);
  if (!service) erros.push("Serviço não encontrado.");
  if (erros.length > 0) return { ok: false, erros, valor: null };
  return {
    ok: true,
    erros: [],
    valor: {
      client,
      phone,
      date: src.date,
      serviceId: service.id,
      professionalId: sanitizeText(src.professionalId, 40) || null,
      note: sanitizeText(src.note, 200),
    },
  };
}
