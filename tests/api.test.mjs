import test from "node:test";
import assert from "node:assert/strict";
import { createAgendaServer } from "../server/api.mjs";

const HOJE = "2026-12-12";
const TOKENS = { "clinica-vitta": "token-de-teste-longo-0123456789abcd", "salao-bella": "outro-token-longo-0123456789abcdef" };

async function comServidor(fn) {
  const servidor = createAgendaServer({ tokens: TOKENS, hojeISO: HOJE, seedDemo: true });
  await new Promise((resolve) => servidor.listen(0, "127.0.0.1", resolve));
  const base = `http://127.0.0.1:${servidor.address().port}`;
  try {
    await fn(base);
  } finally {
    await new Promise((resolve) => servidor.close(resolve));
  }
}

function cabecalhos(tenant = "clinica-vitta", token = TOKENS["clinica-vitta"], extra = {}) {
  return { "content-type": "application/json", "x-tenant-id": tenant, authorization: `Bearer ${token}`, ...extra };
}

test("health público e rota desconhecida com erro genérico", async () => {
  await comServidor(async (base) => {
    const health = await fetch(`${base}/health`);
    assert.equal(health.status, 200);
    const naoExiste = await fetch(`${base}/nada`);
    assert.equal(naoExiste.status, 404);
    const corpo = await naoExiste.json();
    assert.ok(corpo.ref, "erro traz ID de referência (A8)");
    assert.ok(!JSON.stringify(corpo).includes("at "), "sem stack trace");
  });
});

test("sem token ou com token errado: 401 (fail-closed)", async () => {
  await comServidor(async (base) => {
    assert.equal((await fetch(`${base}/api/professionals`)).status, 401);
    const errado = await fetch(`${base}/api/professionals`, { headers: cabecalhos("clinica-vitta", "errado") });
    assert.equal(errado.status, 401);
    const tenantFantasma = await fetch(`${base}/api/professionals`, { headers: cabecalhos("fantasma", "x") });
    assert.equal(tenantFantasma.status, 401);
  });
});

test("lista profissionais e agenda do dia com indicadores", async () => {
  await comServidor(async (base) => {
    const profs = await (await fetch(`${base}/api/professionals`, { headers: cabecalhos() })).json();
    assert.equal(profs.professionals.length, 3);
    const dia = await (await fetch(`${base}/api/appointments?date=${HOJE}`, { headers: cabecalhos() })).json();
    assert.ok(dia.appointments.length >= 8);
    assert.ok(dia.stats.ocupacaoPct > 0);
    const dataRuim = await fetch(`${base}/api/appointments?date=ontem`, { headers: cabecalhos() });
    assert.equal(dataRuim.status, 422);
  });
});

test("criar agendamento: 201 com link de lembrete; conflito: 409", async () => {
  await comServidor(async (base) => {
    const payload = {
      client: "Novo Cliente", phone: "(11) 98765-0000", date: HOJE,
      startMin: 16 * 60, professionalId: "prof-ana", serviceId: "svc-consulta",
    };
    const criado = await fetch(`${base}/api/appointments`, {
      method: "POST", headers: cabecalhos(), body: JSON.stringify(payload),
    });
    assert.equal(criado.status, 201);
    const corpo = await criado.json();
    assert.ok(corpo.reminderLink.startsWith("https://wa.me/5511987650000"));
    const conflito = await fetch(`${base}/api/appointments`, {
      method: "POST", headers: cabecalhos(), body: JSON.stringify({ ...payload, client: "Outro" }),
    });
    assert.equal(conflito.status, 409);
  });
});

test("idempotência: mesma chave não cria dois agendamentos (A22)", async () => {
  await comServidor(async (base) => {
    const payload = {
      client: "Cliente Idempotente", phone: "11987650001", date: HOJE,
      startMin: 17 * 60, professionalId: "prof-ana", serviceId: "svc-retorno",
    };
    const headers = cabecalhos("clinica-vitta", TOKENS["clinica-vitta"], { "idempotency-key": "chave-1" });
    const um = await (await fetch(`${base}/api/appointments`, { method: "POST", headers, body: JSON.stringify(payload) })).json();
    const dois = await (await fetch(`${base}/api/appointments`, { method: "POST", headers, body: JSON.stringify(payload) })).json();
    assert.equal(um.appointment.id, dois.appointment.id);
  });
});

test("validação no servidor: payload inválido e JSON quebrado", async () => {
  await comServidor(async (base) => {
    const invalido = await fetch(`${base}/api/appointments`, {
      method: "POST", headers: cabecalhos(), body: JSON.stringify({ client: "" }),
    });
    assert.equal(invalido.status, 422);
    const quebrado = await fetch(`${base}/api/appointments`, {
      method: "POST", headers: cabecalhos(), body: "{quebrado",
    });
    assert.equal(quebrado.status, 400);
    const gigante = await fetch(`${base}/api/appointments`, {
      method: "POST", headers: cabecalhos(), body: JSON.stringify({ client: "x".repeat(70_000) }),
    });
    assert.equal(gigante.status, 413);
  });
});

test("transição de status e encaixe sugerido ao cancelar", async () => {
  await comServidor(async (base) => {
    const dia = await (await fetch(`${base}/api/appointments?date=${HOJE}`, { headers: cabecalhos() })).json();
    const alvo = dia.appointments.find((a) => a.client === "Fernanda Alves");
    const cancelado = await (await fetch(`${base}/api/appointments/${alvo.id}`, {
      method: "PATCH", headers: cabecalhos(), body: JSON.stringify({ status: "cancelado" }),
    })).json();
    assert.equal(cancelado.appointment.status, "cancelado");
    assert.ok(cancelado.encaixesSugeridos.some((e) => e.client === "Gustavo Teles"));
    const proibida = await fetch(`${base}/api/appointments/${alvo.id}`, {
      method: "PATCH", headers: cabecalhos(), body: JSON.stringify({ status: "concluido" }),
    });
    assert.equal(proibida.status, 422);
  });
});

test("lembretes devidos e lista de espera pela API", async () => {
  await comServidor(async (base) => {
    const lembretes = await (await fetch(`${base}/api/reminders/due`, { headers: cabecalhos() })).json();
    assert.ok(Array.isArray(lembretes.reminders));
    const espera = await fetch(`${base}/api/waitlist`, {
      method: "POST", headers: cabecalhos(),
      body: JSON.stringify({ client: "Espera Nova", phone: "11987650002", date: HOJE, serviceId: "svc-consulta" }),
    });
    assert.equal(espera.status, 201);
  });
});

test("isolamento multi-tenant: um tenant não vê a agenda do outro", async () => {
  await comServidor(async (base) => {
    await fetch(`${base}/api/appointments`, {
      method: "POST", headers: cabecalhos(),
      body: JSON.stringify({
        client: "Só Da Vitta", phone: "11987650003", date: HOJE,
        startMin: 18 * 60, professionalId: "prof-ana", serviceId: "svc-retorno",
      }),
    });
    const outro = await (await fetch(`${base}/api/appointments?date=${HOJE}`, {
      headers: cabecalhos("salao-bella", TOKENS["salao-bella"]),
    })).json();
    assert.ok(!outro.appointments.some((a) => a.client === "Só Da Vitta"));
  });
});

test("headers de segurança na resposta da API (A7)", async () => {
  await comServidor(async (base) => {
    const r = await fetch(`${base}/api/professionals`, { headers: cabecalhos() });
    assert.equal(r.headers.get("x-content-type-options"), "nosniff");
    assert.equal(r.headers.get("x-frame-options"), "DENY");
    assert.equal(r.headers.get("cache-control"), "private, no-store");
  });
});
