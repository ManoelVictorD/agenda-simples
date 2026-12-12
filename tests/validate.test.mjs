import test from "node:test";
import assert from "node:assert/strict";
import {
  formatTime, isValidISODate, maskPhone, normalizePhone, parseTime,
  sanitizeText, validateAppointmentInput, validateWaitlistInput,
} from "../src/lib/validate.mjs";
import { seedState } from "../src/lib/seed.mjs";

const state = seedState("2026-12-12");

test("telefone: normaliza celular com máscara para wa.me", () => {
  assert.equal(normalizePhone("(11) 98765-4321"), "5511987654321");
  assert.equal(normalizePhone("+55 11 98765-4321"), "5511987654321");
  assert.equal(normalizePhone("11987654321"), "5511987654321");
});

test("telefone: rejeita número curto, DDD inválido e celular sem 9", () => {
  assert.equal(normalizePhone("123"), "");
  assert.equal(normalizePhone("01987654321"), "");
  assert.equal(normalizePhone("11887654321"), "");
  assert.equal(normalizePhone(null), "");
  assert.equal(normalizePhone(11987654321), "");
});

test("telefone mascarado nunca expõe o número cheio (A11)", () => {
  assert.equal(maskPhone("11987654321"), "***-4321");
  assert.equal(maskPhone("lixo"), "***");
});

test("data ISO: rejeita data inexistente e formato errado", () => {
  assert.equal(isValidISODate("2026-12-12"), true);
  assert.equal(isValidISODate("2026-02-30"), false);
  assert.equal(isValidISODate("12/12/2026"), false);
  assert.equal(isValidISODate(null), false);
});

test("hora: parse e formato", () => {
  assert.equal(parseTime("09:30"), 570);
  assert.equal(parseTime("24:00"), null);
  assert.equal(parseTime("9:30"), null);
  assert.equal(formatTime(570), "09:30");
  assert.equal(formatTime(0), "00:00");
});

test("sanitizeText remove controle e limita tamanho", () => {
  assert.equal(sanitizeText("  Ana\u0007 Maria  "), "Ana Maria");
  assert.equal(sanitizeText("x".repeat(300)).length, 120);
  assert.equal(sanitizeText(null), "");
  assert.equal(sanitizeText(42), "");
});

test("agendamento válido passa sanitizado", () => {
  const r = validateAppointmentInput({
    client: "  Maria Silva ", phone: "(11) 98765-4321", date: "2026-12-12",
    startMin: 600, professionalId: "prof-ana", serviceId: "svc-consulta",
  }, state);
  assert.equal(r.ok, true);
  assert.equal(r.valor.client, "Maria Silva");
  assert.equal(r.valor.phone, "5511987654321");
  assert.equal(r.valor.status, "agendado");
});

test("agendamento inválido acumula erros sem quebrar (A9/A10)", () => {
  const r = validateAppointmentInput({ client: "", phone: "1", date: "x", startMin: -5, professionalId: "?", serviceId: "?" }, state);
  assert.equal(r.ok, false);
  assert.ok(r.erros.length >= 5);
  assert.equal(validateAppointmentInput(null, state).ok, false);
  assert.equal(validateAppointmentInput("texto", state).ok, false);
});

test("lista de espera: validação completa", () => {
  const ok = validateWaitlistInput({
    client: "João", phone: "11987654321", date: "2026-12-12", serviceId: "svc-consulta",
  }, state);
  assert.equal(ok.ok, true);
  assert.equal(ok.valor.professionalId, null);
  assert.equal(validateWaitlistInput({}, state).ok, false);
});
