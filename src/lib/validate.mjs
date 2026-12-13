/**
 * validate.mjs — validação de entrada (baseline A9/A10).
 * Toda entrada externa (formulário, importação JSON, API) passa por aqui
 * antes de ser usada: tipo, formato, tamanho e faixa. Nada quebra com
 * dado ruim — retorna erro tratado, nunca exceção não tratada.
 */

export const STATUS = ["agendado", "confirmado", "concluido", "faltou", "cancelado"];
export const STATUS_ATIVOS = ["agendado", "confirmado"];

const MAX_TEXTO = 120;

// DDDs brasileiros existentes (plano de numeração Anatel).
const DDDS_VALIDOS = new Set([
  11, 12, 13, 14, 15, 16, 17, 18, 19, 21, 22, 24, 27, 28, 31, 32, 33, 34,
  35, 37, 38, 41, 42, 43, 44, 45, 46, 47, 48, 49, 51, 53, 54, 55, 61, 62,
  63, 64, 65, 66, 67, 68, 69, 71, 73, 74, 75, 77, 79, 81, 82, 83, 84, 85,
  86, 87, 88, 89, 91, 92, 93, 94, 95, 96, 97, 98, 99,
]);

/** Remove caracteres de controle e limita o tamanho. */
export function sanitizeText(valor, max = MAX_TEXTO) {
  if (typeof valor !== "string") return "";
  // Remove controles, bidi (U+202A-202E/U+2066-2069, spoofing em mensagem)
  // e surrogates soltos; o corte nunca parte um par surrogate.
  let limpo = [...valor.replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g, " ")]
    .filter((ch) => !(ch.length === 1 && ch.charCodeAt(0) >= 0xd800 && ch.charCodeAt(0) <= 0xdfff))
    .join("").replace(/\s+/g, " ").trim();
  if (limpo.length > max) {
    limpo = limpo.slice(0, max);
    if (/[\ud800-\udbff]$/.test(limpo)) limpo = limpo.slice(0, -1);
  }
  return limpo;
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
  if (!DDDS_VALIDOS.has(ddd)) return "";
  if (d.length === 13 && d[4] !== "9") return ""; // celular BR começa com 9
  if (d.length === 12 && !"2345".includes(d[4])) return ""; // fixo BR começa com 2-5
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
  if (a < 1000 || a > 9999) return false; // ano com 4 dígitos de verdade
  const dt = new Date(Date.UTC(a, m - 1, d));
  dt.setUTCFullYear(a);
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
export function validateAppointmentInput(input, { professionals = [], services = [], business = null } = {}, { hojeISO = null } = {}) {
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
  // Criação só nasce ativo: concluído/faltou/cancelado são transições.
  if (!STATUS_ATIVOS.includes(status)) erros.push("Status inicial deve ser agendado ou confirmado.");
  if (hojeISO && isValidISODate(src.date) && src.date < hojeISO) {
    erros.push("Data no passado — agendamento novo é para hoje ou depois.");
  }
  if (business && service && isValidStartMin(startMin)) {
    const abre = Number.isInteger(business.openMin) ? business.openMin : 0;
    const fecha = Number.isInteger(business.closeMin) ? business.closeMin : 1439;
    if (startMin < abre || startMin + service.minutes > fecha) {
      erros.push("Horário fora do expediente ou término após o fechamento.");
    }
  }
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

export function validateWaitlistInput(input, { services = [], professionals = [] } = {}, { hojeISO = null } = {}) {
  const erros = [];
  const src = input && typeof input === "object" ? input : {};
  const client = sanitizeText(src.client, 80);
  if (client.length < 2) erros.push("Informe o nome do cliente.");
  const phone = normalizePhone(src.phone);
  if (!phone) erros.push("Telefone inválido — use DDD + número (celular com 9).");
  if (!isValidISODate(src.date)) erros.push("Data inválida.");
  const service = services.find((s) => s.id === src.serviceId);
  if (!service) erros.push("Serviço não encontrado.");
  const professionalId = sanitizeText(src.professionalId, 40) || null;
  if (professionalId && professionals.length > 0 && !professionals.some((p) => p.id === professionalId)) {
    erros.push("Profissional não encontrado.");
  }
  if (hojeISO && isValidISODate(src.date) && src.date < hojeISO) {
    erros.push("Data no passado — lista de espera é para hoje ou depois.");
  }
  if (erros.length > 0) return { ok: false, erros, valor: null };
  return {
    ok: true,
    erros: [],
    valor: {
      client,
      phone,
      date: src.date,
      serviceId: service.id,
      professionalId,
      note: sanitizeText(src.note, 200),
    },
  };
}

/**
 * Cadastro de profissional (auditoria 13/12): tenant novo nasce vazio e
 * precisa cadastrar a própria equipe pela API autenticada — sem isto ele
 * era inutilizável (nenhum agendamento passava na validação).
 */
export function validateProfessionalInput(input) {
  const erros = [];
  const src = input && typeof input === "object" && !Array.isArray(input) ? input : {};
  if (typeof src.name === "string" && src.name.trim().length > 80) {
    erros.push("Nome do profissional acima de 80 caracteres.");
  }
  const name = sanitizeText(src.name, 80);
  if (name.length < 2) erros.push("Informe o nome do profissional.");
  if (src.role !== undefined && (typeof src.role !== "string" || src.role.trim().length > 60)) {
    erros.push("Função (role) deve ser texto de até 60 caracteres.");
  }
  const role = sanitizeText(src.role, 60);
  let color = "#5B21B6";
  if (src.color !== undefined) {
    if (typeof src.color !== "string" || !/^#[0-9A-Fa-f]{6}$/.test(src.color)) {
      erros.push("Cor (color) deve ser hexadecimal #RRGGBB.");
    } else {
      color = src.color.toUpperCase();
    }
  }
  if (erros.length > 0) return { ok: false, erros, valor: null };
  return { ok: true, erros: [], valor: { name, role, color } };
}

/** Cadastro de serviço do tenant (auditoria 13/12, par do profissional). */
export function validateServiceInput(input) {
  const erros = [];
  const src = input && typeof input === "object" && !Array.isArray(input) ? input : {};
  if (typeof src.name === "string" && src.name.trim().length > 80) {
    erros.push("Nome do serviço acima de 80 caracteres.");
  }
  const name = sanitizeText(src.name, 80);
  if (name.length < 2) erros.push("Informe o nome do serviço.");
  const minutes = src.minutes;
  if (!Number.isInteger(minutes) || minutes < 5 || minutes > 480) {
    erros.push("Duração (minutes) deve ser inteiro entre 5 e 480.");
  }
  let price = 0;
  if (src.price !== undefined) {
    if (typeof src.price !== "number" || !Number.isFinite(src.price) || src.price < 0 || src.price > 100_000) {
      erros.push("Preço (price) deve ser número entre 0 e 100000.");
    } else {
      price = Math.round(src.price * 100) / 100;
    }
  }
  if (erros.length > 0) return { ok: false, erros, valor: null };
  return { ok: true, erros: [], valor: { name, minutes, price } };
}
