import test from "node:test";
import assert from "node:assert/strict";
import { reminderLink, reminderMessage, waLink, waitlistMessage } from "../src/lib/reminder.mjs";
import { seedState } from "../src/lib/seed.mjs";

const state = seedState("2026-12-12");
const appt = state.appointments.find((a) => a.client === "João Pedro Santos");

test("mensagem de lembrete traz nome, serviço, profissional, data e hora", () => {
  const msg = reminderMessage(state, appt);
  assert.match(msg, /Olá, João!/);
  assert.match(msg, /Retorno/);
  assert.match(msg, /Dra\. Ana Ribeiro/);
  assert.match(msg, /10:00/);
  assert.match(msg, /SIM/);
  assert.match(msg, /lista de espera/);
});

test("link wa.me com mensagem codificada e telefone internacional", () => {
  const link = reminderLink(state, appt);
  assert.ok(link.startsWith("https://wa.me/5511976543210?text="));
  assert.ok(!link.includes(" "), "espaço tem que estar codificado");
  assert.match(decodeURIComponent(link.split("text=")[1]), /João/);
});

test("waLink com telefone inválido retorna vazio, nunca link quebrado", () => {
  assert.equal(waLink("123", "oi"), "");
  assert.equal(waLink(null, "oi"), "");
});

test("mensagem de encaixe da lista de espera", () => {
  const entrada = state.waitlist[0];
  const vaga = state.appointments.find((a) => a.professionalId === "prof-ana" && a.startMin === 660);
  const msg = waitlistMessage(state, entrada, vaga);
  assert.match(msg, /Gustavo/);
  assert.match(msg, /Vagou um horário/);
  assert.match(msg, /11:00/);
});
