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
import { createHash, randomUUID, timingSafeEqual } from "node:crypto";
import { validateAppointmentInput, validateProfessionalInput, validateServiceInput, validateWaitlistInput, isValidISODate, maskPhone } from "../src/lib/validate.mjs";
import { appointmentsOfDay, canTransition, dayStats, hasConflict, noShowRate, remindersDue, waitlistMatches } from "../src/lib/schedule.mjs";
import { reminderLink, reminderMessage } from "../src/lib/reminder.mjs";
import { seedState } from "../src/lib/seed.mjs";

const MAX_BODY = 64 * 1024; // A20: limite de payload
const RATE_LIMIT = 240; // requisições por minuto por IP (B8)
const RATE_JANELA_MS = 60_000;
const IDEMPOTENCIA_TTL_MS = 24 * 3600_000; // chave expira em 24h
const MAX_CHAVES_IDEMPOTENCIA = 10_000;
const MAX_IPS_RATE = 10_000;
const MAX_AGENDAMENTOS_TENANT = 10_000;
const MAX_ESPERA_TENANT = 5_000;
const MAX_PROFISSIONAIS_TENANT = 200;
const MAX_SERVICOS_TENANT = 200;
export const TOKEN_MINIMO = 32; // token de tenant com menos que isso é recusado

function tokenConfere(recebido, esperado) {
  if (typeof recebido !== "string" || typeof esperado !== "string") return false;
  if (!recebido || esperado.length < TOKEN_MINIMO) return false;
  const a = Buffer.from(recebido);
  const b = Buffer.from(esperado);
  return a.length === b.length && timingSafeEqual(a, b);
}

export function createAgendaServer({ tokens = {}, hojeISO = null, logger = () => {}, seedDemo = false } = {}) {
  const tenants = new Map(); // tenantId -> estado
  const idempotencia = new Map(); // tenantId+chave -> {status, corpo, fingerprint, expiraEm}
  const travasIdempotencia = new Map(); // tenantId+chave -> promise (serializa concorrentes)
  const rate = new Map(); // ip -> { inicio, contagem }

  function estadoDoTenant(tenantId) {
    if (!tenants.has(tenantId)) {
      // Tenant novo nasce VAZIO: a clínica fictícia é só da demonstração
      // (seedDemo, usado em teste/demo) — dado fictício nunca mistura com
      // dado real nem entrega IDs previsíveis em produção.
      const hoje = hojeISO ?? new Date().toISOString().slice(0, 10);
      tenants.set(tenantId, seedDemo ? seedState(hoje) : {
        version: 1,
        business: { name: "Minha clínica", openMin: 8 * 60, closeMin: 19 * 60, slotMinutes: 30 },
        professionals: [], services: [], appointments: [], waitlist: [],
      });
    }
    return tenants.get(tenantId);
  }

  function podarMapa(mapa, teto) {
    while (mapa.size > teto) mapa.delete(mapa.keys().next().value);
  }

  function dentroDoLimite(ip) {
    const agora = Date.now();
    if (rate.size > MAX_IPS_RATE) {
      for (const [chave, v] of rate) if (agora - v.inicio > RATE_JANELA_MS) rate.delete(chave);
      podarMapa(rate, MAX_IPS_RATE);
    }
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
    if (total === 0) return { valor: {}, bruto: "" };
    const bruto = Buffer.concat(partes).toString("utf-8");
    try {
      const valor = JSON.parse(bruto);
      return { valor: valor && typeof valor === "object" ? valor : {}, bruto };
    } catch {
      return { invalido: true };
    }
  }

  const servidor = createServer(async (req, res) => {
    const ref = randomUUID();
    try {
      let url;
      try {
        url = new URL(req.url, "https://interno.invalid");
      } catch {
        return erro(res, 400, "URL inválida.", ref);
      }
      const caminho = url.pathname;
      if (!dentroDoLimite(req.socket.remoteAddress ?? "?")) {
        return erro(res, 429, "Muitas requisições. Tente de novo em instantes.", ref);
      }
      if (caminho === "/health" && req.method === "GET") {
        return responder(res, 200, { status: "ok" }, ref);
      }
      if (!caminho.startsWith("/api/")) return erro(res, 404, "Rota não encontrada.", ref);

      const tenantId = String(req.headers["x-tenant-id"] ?? "").slice(0, 60);
      // hasOwn: tenant "__proto__"/"constructor" não pode ler o protótipo.
      const esperado = tokens && typeof tokens === "object" && Object.hasOwn(tokens, tenantId)
        ? tokens[tenantId] : undefined;
      const auth = String(req.headers.authorization ?? "");
      const recebido = /^Bearer\s+\S/i.test(auth) ? auth.replace(/^Bearer\s+/i, "") : "";
      if (!tokenConfere(recebido, esperado)) {
        logger({ ref, evento: "auth_negada", tenant: tenantId.replace(/[^A-Za-z0-9_-]/g, "?").slice(0, 60) || null });
        return erro(res, 401, "Não autorizado.", ref);
      }
      const state = estadoDoTenant(tenantId);

      if (caminho === "/api/professionals" && req.method === "GET") {
        return responder(res, 200, { professionals: state.professionals, services: state.services, business: state.business }, ref);
      }

      // Cadastro autenticado (auditoria 13/12): tenant novo nasce vazio;
      // sem estas rotas ele nunca agendava nada. ID sempre do servidor,
      // nome duplicado (sem diferenciar caixa) é 409, teto por tenant.
      if ((caminho === "/api/professionals" || caminho === "/api/services") && req.method === "POST") {
        const ehProfissional = caminho === "/api/professionals";
        const lista = ehProfissional ? state.professionals : state.services;
        const teto = ehProfissional ? MAX_PROFISSIONAIS_TENANT : MAX_SERVICOS_TENANT;
        const body = await lerBody(req);
        if (body.grandeDemais) return erro(res, 413, "Payload grande demais.", ref);
        if (body.invalido) return erro(res, 400, "JSON inválido.", ref);
        const validacao = ehProfissional
          ? validateProfessionalInput(body.valor)
          : validateServiceInput(body.valor);
        if (!validacao.ok) return responder(res, 422, { erro: "Dados inválidos.", detalhes: validacao.erros, ref }, ref);
        if (lista.length >= teto) {
          return erro(res, 422, ehProfissional
            ? "Limite de profissionais do tenant atingido."
            : "Limite de serviços do tenant atingido.", ref);
        }
        const nomeNorm = validacao.valor.name.toLocaleLowerCase("pt-BR");
        if (lista.some((item) => item.name.toLocaleLowerCase("pt-BR") === nomeNorm)) {
          return erro(res, 409, ehProfissional
            ? "Já existe profissional com esse nome."
            : "Já existe serviço com esse nome.", ref);
        }
        const novo = { id: `${ehProfissional ? "prof" : "svc"}-${randomUUID()}`, ...validacao.valor };
        lista.push(novo);
        logger({ ref, evento: ehProfissional ? "profissional_criado" : "servico_criado", tenant: tenantId.replace(/[^A-Za-z0-9_-]/g, "?") });
        return responder(res, 201, ehProfissional ? { professional: novo } : { service: novo }, ref);
      }

      if (caminho === "/api/appointments" && req.method === "GET") {
        const date = url.searchParams.get("date") ?? "";
        if (!isValidISODate(date)) return erro(res, 422, "Informe ?date=AAAA-MM-DD válido.", ref);
        return responder(res, 200, { date, appointments: appointmentsOfDay(state, date), stats: dayStats(state, date) }, ref);
      }

      if (caminho === "/api/appointments" && req.method === "POST") {
        const chave = String(req.headers["idempotency-key"] ?? "").slice(0, 80);
        const chaveMapa = chave ? `${tenantId}:${chave}` : null;
        // Serializa por tenant+chave ANTES de ler o corpo: dois POST
        // concorrentes com a mesma chave não criam dois agendamentos.
        let liberarTrava = null;
        if (chaveMapa) {
          while (travasIdempotencia.has(chaveMapa)) await travasIdempotencia.get(chaveMapa);
          travasIdempotencia.set(chaveMapa, new Promise((resolve) => { liberarTrava = resolve; }));
        }
        try {
          const body = await lerBody(req);
          if (body.grandeDemais) return erro(res, 413, "Payload grande demais.", ref);
          if (body.invalido) return erro(res, 400, "JSON inválido.", ref);
          const fingerprint = createHash("sha256").update(body.bruto ?? "").digest("hex");
          if (chaveMapa && idempotencia.has(chaveMapa)) {
            const salva = idempotencia.get(chaveMapa);
            if (salva.expiraEm <= Date.now()) {
              idempotencia.delete(chaveMapa);
            } else if (salva.fingerprint !== fingerprint) {
              return erro(res, 422, "Idempotency-Key já usada com outro corpo.", ref);
            } else {
              return responder(res, salva.status, salva.corpo, ref);
            }
          }
          const hoje = hojeISO ?? new Date().toISOString().slice(0, 10);
          const validacao = validateAppointmentInput(body.valor, state, { hojeISO: hoje });
          if (!validacao.ok) return responder(res, 422, { erro: "Dados inválidos.", detalhes: validacao.erros, ref }, ref);
          if (state.appointments.length >= MAX_AGENDAMENTOS_TENANT) {
            return erro(res, 422, "Limite de agendamentos do tenant atingido.", ref);
          }
          if (hasConflict(state, validacao.valor)) {
            return erro(res, 409, "Horário ocupado para este profissional.", ref);
          }
          const novo = {
            id: `ag-${randomUUID()}`, ...validacao.valor,
            remindedAt: null, createdAt: new Date().toISOString(),
          };
          state.appointments.push(novo);
          logger({ ref, evento: "agendamento_criado", tenant: tenantId.replace(/[^A-Za-z0-9_-]/g, "?"), cliente: maskPhone(novo.phone) });
          const corpo = { appointment: novo, reminderLink: reminderLink(state, novo) };
          if (chaveMapa) {
            idempotencia.set(chaveMapa, {
              status: 201, corpo, fingerprint, expiraEm: Date.now() + IDEMPOTENCIA_TTL_MS,
            });
            podarMapa(idempotencia, MAX_CHAVES_IDEMPOTENCIA);
          }
          return responder(res, 201, corpo, ref);
        } finally {
          if (chaveMapa) {
            travasIdempotencia.delete(chaveMapa);
            liberarTrava?.();
          }
        }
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
          if (!["agendado", "confirmado"].includes(appt.status)) {
            return erro(res, 422, "Lembrete só para agendamento ativo.", ref);
          }
          appt.remindedAt = new Date().toISOString();
          return responder(res, 200, { appointment: appt }, ref);
        }
        if (!canTransition(appt.status, para)) {
          return erro(res, 422, `Transição de ${appt.status} para ${String(para).slice(0, 40)} não é permitida.`, ref);
        }
        // Reativar checa conflito igual à UI: dois clientes nunca caem no
        // mesmo horário, nem pela API.
        if (para === "agendado" && hasConflict(state, appt, appt.id)) {
          return erro(res, 409, "Horário já ocupado por outro cliente — não dá para reativar.", ref);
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
        const validacao = validateWaitlistInput(body.valor, state, { hojeISO: hojeISO ?? new Date().toISOString().slice(0, 10) });
        if (!validacao.ok) return responder(res, 422, { erro: "Dados inválidos.", detalhes: validacao.erros, ref }, ref);
        if (state.waitlist.length >= MAX_ESPERA_TENANT) {
          return erro(res, 422, "Limite da lista de espera do tenant atingido.", ref);
        }
        const entrada = { id: `espera-${randomUUID()}`, ...validacao.valor, createdAt: new Date().toISOString() };
        state.waitlist.push(entrada);
        return responder(res, 201, { waitlist: entrada }, ref);
      }

      if (caminho === "/api/reminders/due" && req.method === "GET") {
        const devidos = remindersDue(state, new Date().toISOString(), 48).map((a) => ({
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
