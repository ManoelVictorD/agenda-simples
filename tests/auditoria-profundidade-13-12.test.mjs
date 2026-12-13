// Auditoria de profundidade 13/12/2026 — validadores de cadastro direto
// (só eram exercitados via API), limiares exatos de agenda/lembretes/
// indicadores, tetos da importação e bordas HTTP da API (429, método
// errado, transição inválida, token curto configurado).
import test from "node:test";
import assert from "node:assert/strict";
import { createAgendaServer } from "../server/api.mjs";
import { reminderLink, reminderMessage, waLink } from "../src/lib/reminder.mjs";
import {
  appointmentsOfDay, canTransition, dayStats, endMin, findConflicts,
  freeSlots, noShowRate, remindersDue, waitlistMatches, weekOccupancy,
} from "../src/lib/schedule.mjs";
import { seedState } from "../src/lib/seed.mjs";
import { decryptState, deserializeState, generateStateKey } from "../src/lib/store.mjs";
import {
  formatDateLong, formatDateShort, formatTime, isValidISODate, isValidStartMin,
  normalizePhone, parseTime, validateAppointmentInput,
  validateProfessionalInput, validateServiceInput, validateWaitlistInput,
} from "../src/lib/validate.mjs";

const HOJE = "2026-12-12"; // sábado

test("cadastro de profissional: bordas de nome, função e cor", () => {
  assert.equal(validateProfessionalInput({ name: "Ana" }).ok, true);
  assert.equal(validateProfessionalInput({ name: "A" }).ok, false);
  assert.equal(validateProfessionalInput({ name: "x".repeat(81) }).ok, false);
  assert.equal(validateProfessionalInput({ name: "Ana", role: "y".repeat(61) }).ok, false);
  assert.equal(validateProfessionalInput({ name: "Ana", role: 42 }).ok, false);
  const cor = validateProfessionalInput({ name: "Ana", color: "#5b21b6" });
  assert.equal(cor.valor.color, "#5B21B6"); // normaliza para maiúsculas
  assert.equal(validateProfessionalInput({ name: "Ana", color: "red" }).ok, false);
  assert.equal(validateProfessionalInput({ name: "Ana", color: "#12345" }).ok, false);
  assert.equal(validateProfessionalInput(null).ok, false);
  assert.equal(validateProfessionalInput(["Ana"]).ok, false);
  // Cor padrão quando ausente.
  assert.equal(validateProfessionalInput({ name: "Ana" }).valor.color, "#5B21B6");
});

test("cadastro de serviço: duração 5–480 e preço 0–100000 nos limites", () => {
  assert.equal(validateServiceInput({ name: "Consulta", minutes: 5 }).ok, true);
  assert.equal(validateServiceInput({ name: "Consulta", minutes: 480 }).ok, true);
  assert.equal(validateServiceInput({ name: "Consulta", minutes: 4 }).ok, false);
  assert.equal(validateServiceInput({ name: "Consulta", minutes: 481 }).ok, false);
  assert.equal(validateServiceInput({ name: "Consulta", minutes: 30.5 }).ok, false);
  assert.equal(validateServiceInput({ name: "Consulta", minutes: "30" }).ok, false);
  assert.equal(validateServiceInput({ name: "Consulta", minutes: 30, price: 100_000 }).ok, true);
  assert.equal(validateServiceInput({ name: "Consulta", minutes: 30, price: 100_000.01 }).ok, false);
  assert.equal(validateServiceInput({ name: "Consulta", minutes: 30, price: -1 }).ok, false);
  assert.equal(validateServiceInput({ name: "Consulta", minutes: 30, price: NaN }).ok, false);
  // Preço arredonda para centavos.
  assert.equal(validateServiceInput({ name: "Consulta", minutes: 30, price: 10.999 }).valor.price, 11);
});

test("telefone: 0055, fixo válido e fixo começando com 9 recusado", () => {
  assert.equal(normalizePhone("0055 11 98765-4321"), "5511987654321");
  assert.equal(normalizePhone("(11) 3456-7890"), "551134567890");
  assert.equal(normalizePhone("(11) 9456-7890"), ""); // fixo não começa com 9
  assert.equal(normalizePhone("+54 11 98765-4321"), ""); // outro país não vira BR
  assert.equal(normalizePhone(11987654321), "");
});

test("hora e data: limites do dia e formatação pt-BR", () => {
  assert.equal(isValidStartMin(0), true);
  assert.equal(isValidStartMin(1439), true);
  assert.equal(isValidStartMin(1440), false);
  assert.equal(isValidStartMin(-1), false);
  assert.equal(parseTime("23:59"), 1439);
  assert.equal(parseTime("24:00"), null);
  assert.equal(parseTime("9:30"), null); // exige dois dígitos
  assert.equal(formatTime(0), "00:00");
  assert.equal(formatTime(9999), "23:59"); // prende no fim do dia
  assert.equal(formatTime(NaN), "--:--");
  assert.match(formatDateLong(HOJE), /12 de dezembro de 2026/);
  assert.equal(formatDateShort(HOJE), "12/12");
  assert.equal(formatDateLong("lixo"), "lixo");
  assert.equal(formatDateShort(null), "");
});

test("agendamento: startMin como 'HH:MM', término exatamente no fechamento", () => {
  const state = seedState(HOJE);
  const base = {
    client: "Maria Silva", phone: "11987654321", date: HOJE,
    professionalId: "prof-ana", serviceId: "svc-consulta",
  };
  const porTexto = validateAppointmentInput({ ...base, startMin: "16:00" }, state, { hojeISO: HOJE });
  assert.equal(porTexto.ok, true);
  assert.equal(porTexto.valor.startMin, 960);
  // Fecha às 19:00; consulta de 30 min às 18:30 termina no fechamento: vale.
  assert.equal(validateAppointmentInput({ ...base, startMin: 18 * 60 + 30 }, state, { hojeISO: HOJE }).ok, true);
  assert.equal(validateAppointmentInput({ ...base, startMin: 18 * 60 + 31 }, state, { hojeISO: HOJE }).ok, false);
  // Antes de abrir (8:00) não vale; exatamente na abertura vale.
  assert.equal(validateAppointmentInput({ ...base, startMin: 7 * 60 + 59 }, state, { hojeISO: HOJE }).ok, false);
  assert.equal(validateAppointmentInput({ ...base, startMin: 8 * 60 }, state, { hojeISO: HOJE }).ok, true);
});

test("lista de espera: profissional fantasma e data passada recusados", () => {
  const state = seedState(HOJE);
  const base = { client: "Maria Silva", phone: "11987654321", date: HOJE, serviceId: "svc-consulta" };
  assert.equal(validateWaitlistInput(base, state, { hojeISO: HOJE }).ok, true);
  assert.equal(validateWaitlistInput({ ...base, professionalId: "fantasma" }, state, { hojeISO: HOJE }).ok, false);
  assert.equal(validateWaitlistInput({ ...base, date: "2026-12-11" }, state, { hojeISO: HOJE }).ok, false);
  assert.equal(validateWaitlistInput({ ...base, serviceId: "fantasma" }, state, { hojeISO: HOJE }).ok, false);
});

test("agenda: serviço desconhecido usa 30 min; conflito respeita encostar", () => {
  const state = seedState(HOJE);
  const orfao = { professionalId: "prof-ana", serviceId: "sumiu", date: HOJE, startMin: 600 };
  assert.equal(endMin(state, orfao), 630);
  // Ana tem retorno 10:00–10:20; candidato encostando às 10:20 não conflita.
  const encostado = { professionalId: "prof-ana", serviceId: "svc-consulta", date: HOJE, startMin: 620 };
  assert.equal(findConflicts(state, encostado).length, 0);
  const sobreposto = { ...encostado, startMin: 619 };
  assert.equal(findConflicts(state, sobreposto).length, 1);
});

test("horários livres: duração que fecha exato, inválidas e dia cheio", () => {
  const state = seedState(HOJE);
  const livres = freeSlots(state, "prof-ana", HOJE, 30);
  assert.ok(livres.includes(18 * 60 + 30)); // último início possível
  assert.ok(!livres.includes(19 * 60 - 29));
  assert.deepEqual(freeSlots(state, "prof-ana", "2026-02-30", 30), []);
  assert.deepEqual(freeSlots(state, "prof-ana", HOJE, 0), []);
  assert.deepEqual(freeSlots(state, "prof-ana", HOJE, NaN), []);
  assert.deepEqual(freeSlots(state, "prof-ana", HOJE, 1441), []);
});

// Regressão (auditoria de profundidade 13/12): profissional inexistente
// devolvia o expediente inteiro como livre.
test("horários livres: profissional inexistente devolve lista vazia", () => {
  const state = seedState(HOJE);
  assert.deepEqual(freeSlots(state, "fantasma", HOJE, 30), []);
  assert.deepEqual(freeSlots(state, null, HOJE, 30), []);
  assert.deepEqual(freeSlots(state, undefined, HOJE, 30), []);
  assert.ok(freeSlots(state, "prof-ana", HOJE, 30).length > 0); // existente segue normal
});

// Regressão (auditoria de profundidade 13/12): seedState("lixo") lançava
// RangeError em vez de degradar para o estado padrão.
test("seed: data inválida degrada para o estado padrão sem lançar", () => {
  for (const entrada of ["lixo", null, undefined, 42, "2026-02-30", ""]) {
    const state = seedState(entrada);
    assert.equal(state.professionals.length, 3);
    assert.ok(state.appointments.length > 0);
    assert.ok(state.appointments.every((a) => isValidISODate(a.date)));
    assert.ok(state.waitlist.every((w) => isValidISODate(w.date)));
  }
  // Data válida continua sendo respeitada.
  assert.ok(seedState(HOJE).appointments.some((a) => a.date === HOJE));
});

test("ordenação do dia desempata por nome; espera respeita duração e chegada", () => {
  const state = seedState(HOJE);
  state.appointments = [
    { id: "b", professionalId: "prof-ana", serviceId: "svc-consulta", client: "Zuleica", phone: "11987654321", date: HOJE, startMin: 600, status: "agendado" },
    { id: "a", professionalId: "prof-ana", serviceId: "svc-consulta", client: "Ana", phone: "11987654321", date: HOJE, startMin: 600, status: "agendado" },
  ];
  assert.deepEqual(appointmentsOfDay(state, HOJE).map((a) => a.id), ["a", "b"]);

  const vaga = { professionalId: "prof-ana", serviceId: "svc-consulta", date: HOJE, startMin: 600 };
  state.waitlist = [
    { id: "tarde", client: "B", serviceId: "svc-consulta", professionalId: null, date: HOJE, createdAt: "2026-12-12T09:00:00Z" },
    { id: "cedo", client: "A", serviceId: "svc-retorno", professionalId: "prof-ana", date: HOJE, createdAt: "2026-12-12T08:00:00Z" },
    { id: "longa", client: "C", serviceId: "svc-limpeza", professionalId: null, date: HOJE, createdAt: "2026-12-12T07:00:00Z" },
    { id: "outro-prof", client: "D", serviceId: "svc-consulta", professionalId: "prof-bruno", date: HOJE, createdAt: "2026-12-12T06:00:00Z" },
  ];
  // Limpeza (60 min) não cabe na vaga de 30; outro profissional não entra.
  assert.deepEqual(waitlistMatches(state, vaga).map((w) => w.id), ["cedo", "tarde"]);
});

test("lembretes devidos: limites da janela de 48h e da tolerância de 1h", () => {
  const state = seedState(HOJE);
  state.appointments = [
    { id: "agora", professionalId: "prof-ana", serviceId: "svc-consulta", client: "A", date: HOJE, startMin: 12 * 60, status: "agendado", remindedAt: null },
    { id: "confirmado", professionalId: "prof-ana", serviceId: "svc-consulta", client: "B", date: HOJE, startMin: 13 * 60, status: "confirmado", remindedAt: null },
    { id: "ja-lembrado", professionalId: "prof-ana", serviceId: "svc-consulta", client: "C", date: HOJE, startMin: 14 * 60, status: "agendado", remindedAt: "2026-12-12T08:00:00Z" },
    { id: "longe", professionalId: "prof-ana", serviceId: "svc-consulta", client: "D", date: "2026-12-20", startMin: 12 * 60, status: "agendado", remindedAt: null },
  ];
  const devidos = remindersDue(state, `${HOJE}T12:00:00`, 48);
  assert.deepEqual(devidos.map((a) => a.id), ["agora"]);
  assert.deepEqual(remindersDue(state, "não é data"), []);
  assert.deepEqual(remindersDue(state, `${HOJE}T12:00:00`, NaN), []);
});

test("indicadores: dia vazio, ocupação com teto e taxa de falta", () => {
  const state = seedState(HOJE);
  const vazio = { ...state, appointments: [], professionals: [] };
  assert.deepEqual(dayStats(vazio, HOJE), {
    total: 0, ativos: 0, confirmados: 0, aguardandoConfirmacao: 0,
    faltas: 0, concluidos: 0, ocupacaoPct: 0,
    receitaPrevista: 0, receitaEmRisco: 0, receitaPerdidaFaltas: 0,
  });
  assert.deepEqual(noShowRate({ appointments: [] }), { concluidos: 0, faltas: 0, taxaPct: 0 });
  assert.equal(noShowRate(state).taxaPct, 25); // seed: 3 concluídos, 1 falta ontem
  // Semana atravessa a virada do ano sem quebrar.
  assert.deepEqual(
    weekOccupancy(state, "2026-12-29").map((d) => d.date),
    ["2026-12-29", "2026-12-30", "2026-12-31", "2027-01-01", "2027-01-02", "2027-01-03", "2027-01-04"],
  );
  assert.deepEqual(weekOccupancy(state, "lixo"), []);
});

test("máquina de estados: protótipo e status desconhecido nunca transicionam", () => {
  assert.equal(canTransition("__proto__", "agendado"), false);
  assert.equal(canTransition("constructor", "agendado"), false);
  assert.equal(canTransition("agendado", "__proto__"), false);
  assert.equal(canTransition("concluido", "agendado"), false);
  assert.equal(canTransition("cancelado", "agendado"), true);
});

test("lembrete sem serviço/profissional degrada; waLink codifica tudo", () => {
  const state = seedState(HOJE);
  const orfao = {
    client: "Maria Silva", phone: "11987654321", date: HOJE, startMin: 600,
    professionalId: "sumiu", serviceId: "sumiu",
  };
  const mensagem = reminderMessage(state, orfao);
  assert.match(mensagem, /atendimento/);
  assert.match(mensagem, /Maria/);
  assert.ok(reminderLink(state, orfao).startsWith("https://wa.me/5511987654321?text="));
  assert.equal(waLink("123", "oi"), "");
  assert.ok(!waLink("11987654321", "a&b=c#d").includes("&b=")); // tudo codificado
});

test("importação: tetos de listas, expediente invertido e dedupe", () => {
  const state = seedState(HOJE);
  const bruto = JSON.parse(JSON.stringify(state));
  bruto.professionals = Array.from({ length: 60 }, (_, i) => ({
    id: `p-${i}`, name: `Profissional ${i}`, role: "", color: "#123456",
  }));
  bruto.business = { name: "Clínica", openMin: 19 * 60, closeMin: 8 * 60, slotMinutes: 7 };
  const limpo = deserializeState(JSON.stringify(bruto));
  assert.equal(limpo.professionals.length, 50); // teto antes de mapear
  assert.equal(limpo.business.closeMin, 19 * 60); // fechamento <= abertura cai no padrão
  assert.equal(limpo.business.slotMinutes, 30); // passo fora da lista cai no padrão
  assert.equal(deserializeState("[]"), null);
  assert.equal(deserializeState(42), null);
});

test("decifrar envelope de versão antiga ou lixo retorna null", async () => {
  const chave = await generateStateKey();
  assert.equal(await decryptState(JSON.stringify({ v: 1, iv: "AA==", data: "AA==" }), chave), null);
  assert.equal(await decryptState("não é json", chave), null);
  assert.equal(await decryptState(JSON.stringify({ v: 2, iv: "!!!", data: "!!!" }), chave), null);
});

// ---------- API: bordas HTTP ----------

const TOKENS = { "clinica-vitta": "token-de-teste-longo-0123456789abcd" };

async function comServidor(fn, opcoes = {}) {
  const servidor = createAgendaServer({ tokens: TOKENS, hojeISO: HOJE, seedDemo: true, ...opcoes });
  await new Promise((resolve) => servidor.listen(0, "127.0.0.1", resolve));
  const base = `http://127.0.0.1:${servidor.address().port}`;
  try {
    await fn(base);
  } finally {
    await new Promise((resolve) => servidor.close(resolve));
  }
}

const cabecalhos = (extra = {}) => ({
  "content-type": "application/json",
  "x-tenant-id": "clinica-vitta",
  authorization: `Bearer ${TOKENS["clinica-vitta"]}`,
  ...extra,
});

test("API: método errado e rota de outro método são 404 genérico", async () => {
  await comServidor(async (base) => {
    assert.equal((await fetch(`${base}/health`, { method: "POST" })).status, 404);
    assert.equal((await fetch(`${base}/api/appointments`, { method: "DELETE", headers: cabecalhos() })).status, 404);
    assert.equal((await fetch(`${base}/api/appointments?date=2026-02-30`, { headers: cabecalhos() })).status, 422);
    assert.equal((await fetch(`${base}/api/appointments`, { headers: cabecalhos() })).status, 422);
    assert.equal((await fetch(`${base}/api/stats?date=lixo`, { headers: cabecalhos() })).status, 422);
    const stats = await fetch(`${base}/api/stats?date=${HOJE}`, { headers: cabecalhos() });
    assert.equal(stats.status, 200);
    assert.equal((await stats.json()).historico.taxaPct, 25);
  });
});

test("API: PATCH em id inexistente é 404; transição proibida é 422", async () => {
  await comServidor(async (base) => {
    const inexistente = await fetch(`${base}/api/appointments/ag-fantasma`, {
      method: "PATCH", headers: cabecalhos(), body: JSON.stringify({ status: "cancelado" }),
    });
    assert.equal(inexistente.status, 404);

    const dia = await (await fetch(`${base}/api/appointments?date=2026-12-11`, { headers: cabecalhos() })).json();
    const concluido = dia.appointments.find((a) => a.status === "concluido");
    const proibida = await fetch(`${base}/api/appointments/${concluido.id}`, {
      method: "PATCH", headers: cabecalhos(), body: JSON.stringify({ status: "agendado" }),
    });
    assert.equal(proibida.status, 422);
    const statusLixo = await fetch(`${base}/api/appointments/${concluido.id}`, {
      method: "PATCH", headers: cabecalhos(), body: JSON.stringify({ status: { malicioso: true } }),
    });
    assert.equal(statusLixo.status, 422);
  });
});

test("API: token curto configurado nunca autentica (fail-closed)", async () => {
  await comServidor(async (base) => {
    const resposta = await fetch(`${base}/api/professionals`, {
      headers: { "x-tenant-id": "curto", authorization: "Bearer abc" },
    });
    assert.equal(resposta.status, 401);
  }, { tokens: { curto: "abc" } });
});

test("API: rate limit devolve 429 depois do teto por IP", async () => {
  await comServidor(async (base) => {
    let ultimo = 0;
    for (let i = 0; i < 245 && ultimo !== 429; i += 1) {
      ultimo = (await fetch(`${base}/health`)).status;
    }
    assert.equal(ultimo, 429);
  });
});
