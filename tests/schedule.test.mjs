import test from "node:test";
import assert from "node:assert/strict";
import {
  appointmentsOfDay, canTransition, dayStats, freeSlots, hasConflict,
  noShowRate, overlaps, remindersDue, waitlistMatches, weekOccupancy,
} from "../src/lib/schedule.mjs";
import { seedState } from "../src/lib/seed.mjs";

const HOJE = "2026-12-12";

test("sobreposição: encostar no fim não é conflito", () => {
  assert.equal(overlaps(540, 570, 570, 600), false);
  assert.equal(overlaps(540, 570, 569, 600), true);
  assert.equal(overlaps(540, 570, 500, 540), false);
});

test("conflito: mesmo profissional e horário ocupado bloqueia", () => {
  const state = seedState(HOJE);
  const candidato = { professionalId: "prof-ana", serviceId: "svc-consulta", date: HOJE, startMin: 9 * 60 + 15 };
  assert.equal(hasConflict(state, candidato), true);
});

test("conflito: outro profissional no mesmo horário é livre", () => {
  const state = seedState(HOJE);
  const candidato = { professionalId: "prof-carla", serviceId: "svc-avaliacao", date: HOJE, startMin: 9 * 60 };
  assert.equal(hasConflict(state, candidato), false);
});

test("conflito: cancelado não bloqueia e ignoreId permite remarcar", () => {
  const state = seedState(HOJE);
  const alvo = state.appointments.find((a) => a.professionalId === "prof-ana" && a.startMin === 540);
  assert.equal(hasConflict(state, { ...alvo }, alvo.id), false);
  alvo.status = "cancelado";
  assert.equal(hasConflict(state, { professionalId: "prof-ana", serviceId: "svc-consulta", date: HOJE, startMin: 540 }), false);
});

test("horários livres respeitam expediente, duração e ocupados", () => {
  const state = seedState(HOJE);
  const livres = freeSlots(state, "prof-ana", HOJE, 30);
  assert.ok(!livres.includes(540), "09:00 ocupado");
  assert.ok(livres.includes(570), "09:30 livre (encosta no fim)");
  assert.ok(livres.every((m) => m >= 480 && m + 30 <= 1140));
  assert.deepEqual(freeSlots(state, "prof-ana", "data-ruim", 30), []);
});

test("agendamentos do dia vêm ordenados por horário", () => {
  const state = seedState(HOJE);
  const doDia = appointmentsOfDay(state, HOJE);
  const horarios = doDia.map((a) => a.startMin);
  assert.deepEqual(horarios, [...horarios].sort((a, b) => a - b));
  assert.ok(doDia.length >= 8);
});

test("lista de espera: encaixe por data, profissional e duração", () => {
  const state = seedState(HOJE);
  const vaga = state.appointments.find((a) => a.professionalId === "prof-ana" && a.startMin === 660);
  const encaixes = waitlistMatches(state, vaga);
  assert.ok(encaixes.some((w) => w.client === "Gustavo Teles"));
  assert.ok(!encaixes.some((w) => w.client === "Patrícia Gomes"), "limpeza de 60 min não cabe em consulta de 30");
});

test("lembretes devidos: só quem não confirmou e não foi lembrado", () => {
  const state = seedState(HOJE);
  const agora = `${HOJE}T07:00:00`;
  const devidos = remindersDue(state, agora, 24);
  assert.ok(devidos.length >= 4);
  assert.ok(devidos.every((a) => a.status === "agendado" && !a.remindedAt));
  assert.deepEqual(remindersDue(state, "não-é-data"), []);
});

test("indicadores do dia: ocupação, receita e risco", () => {
  const state = seedState(HOJE);
  const s = dayStats(state, HOJE);
  assert.ok(s.ocupacaoPct > 0 && s.ocupacaoPct <= 100);
  assert.ok(s.receitaPrevista > 0);
  assert.ok(s.receitaEmRisco > 0 && s.receitaEmRisco <= s.receitaPrevista);
  assert.equal(s.confirmados + s.aguardandoConfirmacao, s.ativos);
});

test("taxa de falta histórica", () => {
  const state = seedState(HOJE);
  const r = noShowRate(state);
  assert.equal(r.faltas, 1);
  assert.equal(r.concluidos, 3);
  assert.equal(r.taxaPct, 25);
});

test("semana: 7 dias com ocupação calculada", () => {
  const state = seedState(HOJE);
  const semana = weekOccupancy(state, HOJE);
  assert.equal(semana.length, 7);
  assert.equal(semana[0].date, HOJE);
  assert.deepEqual(weekOccupancy(state, "x"), []);
});

test("máquina de estados: transições permitidas e proibidas", () => {
  assert.equal(canTransition("agendado", "confirmado"), true);
  assert.equal(canTransition("confirmado", "concluido"), true);
  assert.equal(canTransition("concluido", "cancelado"), false);
  assert.equal(canTransition("cancelado", "agendado"), true);
  assert.equal(canTransition("inventado", "agendado"), false);
});
