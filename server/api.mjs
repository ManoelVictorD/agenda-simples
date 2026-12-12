/**
 * api.mjs — back-end SaaS da Agenda Viva (Node puro, zero dependências).
 *
 * Multi-tenant: cada clínica/salão é um tenant isolado (cabeçalho
 * X-Tenant-Id), autenticado por token Bearer por tenant. A mesma lógica
 * pura da demo (src/lib) valida tudo no servidor — nunca confiar no
 * cliente (baseline B9). Erro para o cliente é genérico + ID de
 * referência (A8); log nunca contém telefone cheio nem token (A11).
 *
 * Este é o núcleo testado da API; em produção ele roda atrás de HTTPS
 * (A6/B3) com o estado persistido em banco com RLS por tenant
 * (ver docs/architecture.md e THREAT-MODEL.md).
 */
import { createServer } from "node:http";
import { randomUUID, timingSafeEqual } from "node:crypto";
import { validateAppointmentInput, validateWaitlistInput, isValidISODate, maskPhone } from "../src/lib/validate.mjs";
import { appointmentsOfDay, canTransition, dayStats, hasConflict, noShowRate, remindersDue, waitlistMatches } from "../src/lib/schedule.mjs";
import { reminderLink, reminderMessage } from "../src/lib/reminder.mjs";
import { seedState } from "../src/lib/seed.mjs";

const MAX_BODY = 64 * 1024; // A20: limite de payload
const RATE_LIMIT = 240; // requisições por minuto por IP (B8)
const RATE_JANELA_MS = 60_000;

function tokenConfere(recebido, esperado) {
  if (!recebido || !esperado) return false;
  const a = Buffer.from(recebido);
  const b = Buffer.from(esperado);
  return a.length === b.length && timingSafeEqual(a, b);
}

export function createAgendaServer({ tokens = {}, hojeISO = null, logger = () => {} } = {}) {
  const tenants = new Map(); // tenantId -> estado
  const idempotencia = new Map(); // tenantId+chave -> resposta
  const rate = new Map(); // ip -> { inicio, contagem }

  function estadoDoTenant(tenantId) {
    if (!tenants.has(tenantId)) {
      const hoje = hojeISO ?? new Date().toISOString().slice(0, 10);
      tenants.set(tenantId, seedState(hoje));
    }
    return tenants.get(tenantId);
  }

  function dentroDoLimite(ip) {
    const agora = Date.now();
    const atual = rate.get(ip);
    if (!atual || agora - atual.inicio > RATE_JANELA_MS) {
      rate.set(ip, { inicio: agora, contagem: 1 });
      return true;
    }
    atual.contagem += 1;
    return atual.contagem <= RATE_LIMIT;
  }

  function responder(res, status, corpo, ref) {
    const payload = JSON.stringify(corpo);
    res.writeHead(status, {
      "content-type": "application/json; charset=utf-8",
      "content-length": Buffer.byteLength(payload),
      "x-content-type-options": "nosniff",
      "x-frame-options": "DENY",
      "referrer-policy": "no-referrer",
      "cache-control": "private, no-store",
      "content-security-policy": "default-src 'none'",
      "x-request-id": ref,
    });
    res.end(payload);
  }

  function erro(res, status, mensagem, ref) {
    responder(res, status, { erro: mensagem, ref }, ref);
  }

  async function lerBody(req) {
    const partes = [];
    let total = 0;
    for await (const parte of req) {
      total += parte.length;
      if (total > MAX_BODY) return { grandeDemais: true };
      partes.push(parte);
    }
    if (total === 0) return { valor: {} };
    try {
      const valor = JSON.parse(Buffer.concat(partes).toString("utf-8"));
      return { valor: valor && typeof valor === "object" ? valor : {} };
    } catch {
      return { invalido: true };
    }
  }

  const servidor = createServer(async (req, res) => {
    const ref = randomUUID();
    try {
      const url = new URL(req.url, "https://interno.invalid");
      const caminho = url.pathname;
      if (!dentroDoLimite(req.socket.remoteAddress ?? "?")) {
        return erro(res, 429, "Muitas requisições. Tente de novo em instantes.", ref);
      }
      if (caminho === "/health" && req.method === "GET") {
        return responder(res, 200, { status: "ok" }, ref);
      }
      if (!caminho.startsWith("/api/")) return erro(res, 404, "Rota não encontrada.", ref);

      const tenantId = String(req.headers["x-tenant-id"] ?? "").slice(0, 60);
      const esperado = tokens[tenantId];
      const recebido = String(req.headers.authorization ?? "").replace(/^Bearer\s+/i, "");
      if (!esperado || !tokenConfere(recebido, esperado)) {
        logger({ ref, evento: "auth_negada", tenant: tenantId || null });
        return erro(res, 401, "Não autorizado.", ref);
      }
      const state = estadoDoTenant(tenantId);

      if (caminho === "/api/professionals" && req.method === "GET") {
        return responder(res, 200, { professionals: state.professionals, services: state.services, business: state.business }, ref);
      }

      if (caminho === "/api/appointments" && req.method === "GET") {
        const date = url.searchParams.get("date") ?? "";
        if (!isValidISODate(date)) return erro(res, 422, "Informe ?date=AAAA-MM-DD válido.", ref);
        return responder(res, 200, { date, appointments: appointmentsOfDay(state, date), stats: dayStats(state, date) }, ref);
      }

      if (caminho === "/api/appointments" && req.method === "POST") {
        const chave = String(req.headers["idempotency-key"] ?? "").slice(0, 80);
        if (chave && idempotencia.has(`${tenantId}:${chave}`)) {
          const salva = idempotencia.get(`${tenantId}:${chave}`);
          return responder(res, salva.status, salva.corpo, ref);
        }
        const body = await lerBody(req);
        if (body.grandeDemais) return erro(res, 413, "Payload grande demais.", ref);
        if (body.invalido) return erro(res, 400, "JSON inválido.", ref);
        const validacao = validateAppointmentInput(body.valor, state);
        if (!validacao.ok) return responder(res, 422, { erro: "Dados inválidos.", detalhes: validacao.erros, ref }, ref);
        if (hasConflict(state, validacao.valor)) {
          return erro(res, 409, "Horário ocupado para este profissional.", ref);
        }
        const novo = {
          id: `ag-${randomUUID()}`, ...validacao.valor,
          remindedAt: null, createdAt: new Date().toISOString(),
        };
        state.appointments.push(novo);
        logger({ ref, evento: "agendamento_criado", tenant: tenantId, cliente: maskPhone(novo.phone) });
        const corpo = { appointment: novo, reminderLink: reminderLink(state, novo) };
        if (chave) idempotencia.set(`${tenantId}:${chave}`, { status: 201, corpo });
        return responder(res, 201, corpo, ref);
      }

      const matchId = caminho.match(/^\/api\/appointments\/([A-Za-z0-9-]+)$/);
      if (matchId && req.method === "PATCH") {
        const appt = state.appointments.find((a) => a.id === matchId[1]);
        if (!appt) return erro(res, 404, "Agendamento não encontrado.", ref);
        const body = await lerBody(req);
        if (body.grandeDemais) return erro(res, 413, "Payload grande demais.", ref);
        if (body.invalido) return erro(res, 400, "JSON inválido.", ref);
        const para = body.valor.status;
        if (para === "lembrete_enviado") {
          appt.remindedAt = new Date().toISOString();
          return responder(res, 200, { appointment: appt }, ref);
        }
        if (!canTransition(appt.status, para)) {
          return erro(res, 422, `Transição de ${appt.status} para ${String(para)} não é permitida.`, ref);
        }
        appt.status = para;
        logger({ ref, evento: "status_alterado", tenant: tenantId, para });
        const encaixes = para === "cancelado"
          ? waitlistMatches(state, appt).map((w) => ({ waitlistId: w.id, client: w.client }))
          : [];
        return responder(res, 200, { appointment: appt, encaixesSugeridos: encaixes }, ref);
      }

      if (caminho === "/api/waitlist" && req.method === "POST") {
        const body = await lerBody(req);
        if (body.grandeDemais) return erro(res, 413, "Payload grande demais.", ref);
        if (body.invalido) return erro(res, 400, "JSON inválido.", ref);
        const validacao = validateWaitlistInput(body.valor, state);
        if (!validacao.ok) return responder(res, 422, { erro: "Dados inválidos.", detalhes: validacao.erros, ref }, ref);
        const entrada = { id: `espera-${randomUUID()}`, ...validacao.valor, createdAt: new Date().toISOString() };
        state.waitlist.push(entrada);
        return responder(res, 201, { waitlist: entrada }, ref);
      }

      if (caminho === "/api/reminders/due" && req.method === "GET") {
        const devidos = remindersDue(state, new Date().toISOString()).map((a) => ({
          appointmentId: a.id, client: a.client, date: a.date, startMin: a.startMin,
          mensagem: reminderMessage(state, a), link: reminderLink(state, a),
        }));
        return responder(res, 200, { reminders: devidos }, ref);
      }

      if (caminho === "/api/stats" && req.method === "GET") {
        const date = url.searchParams.get("date") ?? new Date().toISOString().slice(0, 10);
        if (!isValidISODate(date)) return erro(res, 422, "Informe ?date=AAAA-MM-DD válido.", ref);
        return responder(res, 200, { date, dia: dayStats(state, date), historico: noShowRate(state) }, ref);
      }

      return erro(res, 404, "Rota não encontrada.", ref);
    } catch {
      logger({ ref, evento: "erro_interno" });
      return erro(res, 500, "Erro interno. Informe o código de referência.", ref);
    }
  });

  servidor.headersTimeout = 10_000; // A20
  servidor.requestTimeout = 30_000; // A20
  return servidor;
}
