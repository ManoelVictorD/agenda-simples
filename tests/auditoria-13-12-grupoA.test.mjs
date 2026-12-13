// Regressão auditoria 13/12 (grupo A): tenant novo nasce vazio e era
// inutilizável — sem rota de cadastro, nenhum agendamento passava.
// Agora cadastra profissional + serviço pela API autenticada e agenda.
import test from "node:test";
import assert from "node:assert/strict";
import { createAgendaServer } from "../server/api.mjs";

const HOJE = "2026-12-13";
const TOKENS = { "clinica-nova": "token-de-teste-longo-0123456789abcd" };

async function comServidorNovo(fn) {
  const servidor = createAgendaServer({ tokens: TOKENS, hojeISO: HOJE, seedDemo: false });
  await new Promise((resolve) => servidor.listen(0, "127.0.0.1", resolve));
  const base = `http://127.0.0.1:${servidor.address().port}`;
  try {
    await fn(base);
  } finally {
    await new Promise((resolve) => servidor.close(resolve));
  }
}

const cab = (extra = {}) => ({
  "content-type": "application/json",
  "x-tenant-id": "clinica-nova",
  authorization: `Bearer ${TOKENS["clinica-nova"]}`,
  ...extra,
});
const post = (base, rota, corpo, headers = cab()) =>
  fetch(`${base}${rota}`, { method: "POST", headers, body: JSON.stringify(corpo) });

test("tenant novo: cadastra profissional e serviço e agenda (fluxo completo)", async () => {
  await comServidorNovo(async (base) => {
    const vazio = await (await fetch(`${base}/api/professionals`, { headers: cab() })).json();
    assert.deepEqual(vazio.professionals, []);
    assert.deepEqual(vazio.services, []);

    const prof = await post(base, "/api/professionals", { name: "Dra. Ana", role: "Clínica geral", color: "#0e7c61" });
    assert.equal(prof.status, 201);
    const { professional } = await prof.json();
    assert.match(professional.id, /^prof-/);
    assert.equal(professional.color, "#0E7C61");

    const svc = await post(base, "/api/services", { name: "Consulta", minutes: 30, price: 180 });
    assert.equal(svc.status, 201);
    const { service } = await svc.json();
    assert.match(service.id, /^svc-/);

    const ag = await post(base, "/api/appointments", {
      client: "Maria Silva", phone: "(11) 98765-0000", date: HOJE,
      startMin: 9 * 60, professionalId: professional.id, serviceId: service.id,
    });
    assert.equal(ag.status, 201);
  });
});

test("cadastro exige autenticação e valida entrada", async () => {
  await comServidorNovo(async (base) => {
    assert.equal((await post(base, "/api/professionals", { name: "X Y" }, { "content-type": "application/json" })).status, 401);
    assert.equal((await post(base, "/api/professionals", { name: "A" })).status, 422);
    assert.equal((await post(base, "/api/professionals", { name: "Ana", color: "vermelho" })).status, 422);
    assert.equal((await post(base, "/api/professionals", { name: "x".repeat(81) })).status, 422);
    assert.equal((await post(base, "/api/services", { name: "Consulta", minutes: 3 })).status, 422);
    assert.equal((await post(base, "/api/services", { name: "Consulta", minutes: 30.5 })).status, 422);
    assert.equal((await post(base, "/api/services", { name: "Consulta", minutes: 30, price: -1 })).status, 422);
    assert.equal((await post(base, "/api/services", { name: "Consulta", minutes: 30, price: "180" })).status, 422);
  });
});

test("nome duplicado (sem diferenciar caixa) é 409", async () => {
  await comServidorNovo(async (base) => {
    assert.equal((await post(base, "/api/professionals", { name: "Dra. Ana" })).status, 201);
    assert.equal((await post(base, "/api/professionals", { name: "dra. ana" })).status, 409);
    assert.equal((await post(base, "/api/services", { name: "Consulta", minutes: 30 })).status, 201);
    assert.equal((await post(base, "/api/services", { name: "CONSULTA", minutes: 45 })).status, 409);
  });
});
