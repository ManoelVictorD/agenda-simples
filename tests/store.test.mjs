import test from "node:test";
import assert from "node:assert/strict";
import { deserializeState, serializeState } from "../src/lib/store.mjs";
import { seedState } from "../src/lib/seed.mjs";

test("ida e volta: serializar e desserializar preserva a agenda", () => {
  const original = seedState("2026-12-12");
  const restaurado = deserializeState(serializeState(original));
  assert.equal(restaurado.appointments.length, original.appointments.length);
  assert.equal(restaurado.professionals.length, 3);
  assert.equal(restaurado.business.name, original.business.name);
});

test("JSON quebrado ou tipo errado retorna null sem quebrar (A10)", () => {
  assert.equal(deserializeState("{quebrado"), null);
  assert.equal(deserializeState("[]"), null);
  assert.equal(deserializeState(null), null);
  assert.equal(deserializeState(42), null);
  assert.equal(deserializeState("{}"), null);
});

test("importação hostil: item inválido é descartado, válido fica", () => {
  const state = seedState("2026-12-12");
  state.appointments.push(
    { id: "x1", client: "<script>alert(1)</script>", phone: "11987654321", professionalId: "prof-ana", serviceId: "svc-consulta", date: "2026-12-12", startMin: 700, status: "agendado" },
    { id: "x2", client: "Sem telefone", phone: "1", professionalId: "prof-ana", serviceId: "svc-consulta", date: "2026-12-12", startMin: 700, status: "agendado" },
    { id: "x3", client: "Status inventado", phone: "11987654321", professionalId: "prof-ana", serviceId: "svc-consulta", date: "2026-12-12", startMin: 700, status: "hackeado" },
    { id: "x4", client: "Profissional fantasma", phone: "11987654321", professionalId: "ninguem", serviceId: "svc-consulta", date: "2026-12-12", startMin: 700, status: "agendado" },
  );
  const limpo = deserializeState(serializeState(state));
  const ids = limpo.appointments.map((a) => a.id);
  assert.ok(ids.includes("x1"));
  assert.ok(!ids.includes("x2") && !ids.includes("x3") && !ids.includes("x4"));
});

test("expediente inválido na importação cai para o padrão seguro", () => {
  const state = seedState("2026-12-12");
  state.business = { name: "", openMin: 9999, closeMin: 1, slotMinutes: 7 };
  const limpo = deserializeState(serializeState(state));
  assert.equal(limpo.business.openMin, 480);
  assert.equal(limpo.business.closeMin, 1140);
  assert.equal(limpo.business.slotMinutes, 30);
});

import { decryptState, encryptState, generateStateKey } from "../src/lib/store.mjs";

test("estado cifrado em repouso: ida e volta com AES-GCM, sem texto claro", async () => {
  const chave = await generateStateKey();
  const original = seedState("2026-12-12");
  const cifrado = await encryptState(original, chave);
  assert.ok(!cifrado.includes("Mariana"), "nome em claro no payload cifrado");
  assert.ok(!cifrado.includes("11987654321"), "telefone em claro no payload cifrado");
  const restaurado = await decryptState(cifrado, chave);
  assert.equal(restaurado.appointments.length, original.appointments.length);
});

test("chave errada ou payload adulterado não decifra (retorna null)", async () => {
  const chave = await generateStateKey();
  const outra = await generateStateKey();
  const cifrado = await encryptState(seedState("2026-12-12"), chave);
  assert.equal(await decryptState(cifrado, outra), null);
  assert.equal(await decryptState(cifrado.replace("2", "9"), chave), null);
  assert.equal(await decryptState("lixo", chave), null);
});
