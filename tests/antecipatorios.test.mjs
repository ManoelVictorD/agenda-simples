// Testes antecipatórios (A109): metamórfico + combinatorial + fuso/DST.
import assert from "node:assert/strict";
import { test } from "node:test";
import { overlaps, canTransition, TRANSICOES, appointmentTimestamp } from "../src/lib/schedule.mjs";
import { STATUS } from "../src/lib/validate.mjs";

test("metamórfico: overlaps é simétrico e invariante a translação", () => {
  for (let a = 0; a < 600; a += 37) for (let b = 0; b < 600; b += 53) {
    assert.equal(overlaps(a, a + 60, b, b + 45), overlaps(b, b + 45, a, a + 60));
    assert.equal(overlaps(a, a + 60, b, b + 45), overlaps(a + 1440, a + 1500, b + 1440, b + 1485));
  }
  assert.equal(overlaps(0, 60, 60, 120), false); // encostar não conflita
});
test("combinatorial: toda transição status×status confere com a máquina", () => {
  for (const de of STATUS) for (const para of STATUS)
    assert.equal(canTransition(de, para), TRANSICOES[de].includes(para), `${de}->${para}`);
  assert.equal(canTransition("concluido", "agendado"), false);
});
test("fuso/DST: timestamp local preserva hora de parede e ordem", () => {
  const t1 = appointmentTimestamp({ date: "2026-12-17", startMin: 540 });
  const t2 = appointmentTimestamp({ date: "2026-12-17", startMin: 600 });
  assert.equal(t2 - t1, 3600_000);
  assert.equal(new Date(t1).getHours(), 9);
});
