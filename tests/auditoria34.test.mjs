// Regressões da auditoria 12/12 passadas 3/4 (frente 1, subconjunto C).
import test from "node:test";
import assert from "node:assert/strict";
import { createAgendaServer } from "../server/api.mjs";
import { freeSlots, remindersDue } from "../src/lib/schedule.mjs";
import { seedState } from "../src/lib/seed.mjs";
import { deserializeState, serializeState } from "../src/lib/store.mjs";
import {
  isValidISODate, normalizePhone, sanitizeText,
  validateAppointmentInput, validateWaitlistInput,
} from "../src/lib/validate.mjs";

const HOJE = "2026-12-20";
const TOKEN = "token-de-teste-longo-0123456789abcd";

async function comServidor(fn, opcoes = {}) {
  const servidor = createAgendaServer({
    tokens: { vitta: TOKEN }, hojeISO: HOJE, seedDemo: true, ...opcoes,
  });
  await new Promise((resolve) => servidor.listen(0, "127.0.0.1", resolve));
  const base = `http://127.0.0.1:${servidor.address().port}`;
  try { await fn(base); } finally { await new Promise((r) => servidor.close(r)); }
}
const H = (extra = {}) => ({
  "content-type": "application/json", "x-tenant-id": "vitta",
  authorization: `Bearer ${TOKEN}`, ...extra,
});
const payload = (extra = {}) => ({
  client: "Cliente Teste", phone: "11987650010", date: HOJE, startMin: 600,
  professionalId: "prof-ana", serviceId: "svc-consulta", ...extra,
});
const post = (base, corpo, headers = H()) => fetch(`${base}/api/appointments`, {
  method: "POST", headers, body: JSON.stringify(corpo),
});
const patch = (base, id, corpo) => fetch(`${base}/api/appointments/${id}`, {
  method: "PATCH", headers: H(), body: JSON.stringify(corpo),
});

test("reativação via API não cria double-booking (409)", async () => {
  await comServidor(async (base) => {
    const a = await (await post(base, payload({ startMin: 16 * 60 }))).json();
    await patch(base, a.appointment.id, { status: "cancelado" });
    assert.equal((await post(base, payload({ startMin: 16 * 60, client: "Outro" }))).status, 201);
    assert.equal((await patch(base, a.appointment.id, { status: "agendado" })).status, 409);
  });
});

test("tenant de protótipo e token não-string: 401, nunca 500", async () => {
  await comServidor(async (base) => {
    for (const tenant of ["__proto__", "constructor", "toString", "hasOwnProperty"]) {
      const r = await fetch(`${base}/api/professionals`, {
        headers: { "x-tenant-id": tenant, authorization: `Bearer ${TOKEN}` },
      });
      assert.equal(r.status, 401, tenant);
    }
    const semBearer = await fetch(`${base}/api/professionals`, {
      headers: { "x-tenant-id": "vitta", authorization: TOKEN },
    });
    assert.equal(semBearer.status, 401);
  });
  await comServidor(async (base) => {
    const r = await fetch(`${base}/api/professionals`, { headers: H() });
    assert.equal(r.status, 401);
  }, { tokens: { vitta: 123 } });
  await comServidor(async (base) => {
    const r = await fetch(`${base}/api/professionals`, {
      headers: { "x-tenant-id": "vitta", authorization: "Bearer x" },
    });
    assert.equal(r.status, 401, "token curto configurado é recusado");
  }, { tokens: { vitta: "x" } });
});

test("idempotência: corpo diferente com a mesma chave é 422; concorrentes criam um só", async () => {
  await comServidor(async (base) => {
    const headers = H({ "idempotency-key": "k-1" });
    assert.equal((await post(base, payload({ startMin: 15 * 60 }), headers)).status, 201);
    assert.equal((await post(base, payload({ startMin: 15 * 60, client: "Outro Corpo" }), headers)).status, 422);
    const headers2 = H({ "idempotency-key": "k-2" });
    const [r1, r2] = await Promise.all([
      post(base, payload({ startMin: 17 * 60 }), headers2),
      post(base, payload({ startMin: 17 * 60 }), headers2),
    ]);
    const [c1, c2] = await Promise.all([r1.json(), r2.json()]);
    assert.equal(c1.appointment.id, c2.appointment.id);
  });
});

test("criação rejeita passado, fora do expediente, término após fechar e status final", async () => {
  await comServidor(async (base) => {
    assert.equal((await post(base, payload({ date: "2020-01-01" }))).status, 422);
    assert.equal((await post(base, payload({ startMin: 1439, serviceId: "svc-limpeza" }))).status, 422);
    assert.equal((await post(base, payload({ startMin: 18 * 60 + 30, serviceId: "svc-limpeza" }))).status, 422);
    assert.equal((await post(base, payload({ status: "concluido" }))).status, 422);
    assert.equal((await post(base, payload({ startMin: 7 * 60 }))).status, 422);
  });
});

test("lembrete_enviado em cancelado é 422; tenant novo nasce vazio sem seed", async () => {
  await comServidor(async (base) => {
    const a = await (await post(base, payload({ startMin: 16 * 60 }))).json();
    await patch(base, a.appointment.id, { status: "cancelado" });
    assert.equal((await patch(base, a.appointment.id, { status: "lembrete_enviado" })).status, 422);
  });
  await comServidor(async (base) => {
    const profs = await (await fetch(`${base}/api/professionals`, { headers: H() })).json();
    assert.deepEqual(profs.professionals, []);
    const dia = await (await fetch(`${base}/api/appointments?date=${HOJE}`, { headers: H() })).json();
    assert.deepEqual(dia.appointments, []);
  }, { seedDemo: false });
});

test("validação: bordas (ano, DDD, fixo com 9, bidi, surrogate, espera fantasma)", () => {
  assert.equal(isValidISODate("0026-01-01"), false);
  assert.equal(normalizePhone("20987654321"), "");
  assert.equal(normalizePhone("1198765432"), ""); // fixo começando com 9
  assert.ok(!sanitizeText("Ana\u202e Maria").includes("\u202e"));
  assert.ok(!/[\ud800-\udbff]$/.test(sanitizeText("a".repeat(119) + "\u{1f600}")));
  const state = seedState(HOJE);
  const espera = validateWaitlistInput(
    { client: "João", phone: "11987654321", date: HOJE, serviceId: "svc-consulta", professionalId: "fantasma" },
    state, { hojeISO: HOJE });
  assert.equal(espera.ok, false);
  assert.deepEqual(freeSlots(state, "prof-ana", HOJE, -30), []);
  const criado = validateAppointmentInput(payload({ status: "faltou" }), state, { hojeISO: HOJE });
  assert.equal(criado.ok, false);
});

test("lembretes: janela padrão é 48h (igual à UI)", () => {
  const state = seedState(HOJE);
  const devidos = remindersDue(state, `${HOJE}T07:00:00`);
  const devidos48 = remindersDue(state, `${HOJE}T07:00:00`, 48);
  assert.equal(devidos.length, devidos48.length);
});

test("importação: dedupe por id e preço absurdo não vira Infinity", () => {
  const state = seedState(HOJE);
  state.professionals.push({ ...state.professionals[0] });
  state.appointments.push({ ...state.appointments[0] });
  state.services[0].price = 1e308;
  const limpo = deserializeState(serializeState(state));
  assert.equal(limpo.professionals.length, 3);
  assert.equal(new Set(limpo.appointments.map((a) => a.id)).size, limpo.appointments.length);
  assert.ok(Number.isFinite(limpo.services[0].price));
});
