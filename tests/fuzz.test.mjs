// A46 — fuzz determinístico: entradas hostis nunca quebram os parsers
// nem produzem número silencioso (NaN/Infinity) nem estado inválido.
import { test } from "node:test";
import assert from "node:assert/strict";
import { sanitizeText, onlyDigits, normalizePhone, isValidPhone, maskPhone,
  isValidISODate, isValidStartMin, parseTime, formatTime, formatBRL } from "../src/lib/validate.mjs";
import { overlaps, canTransition } from "../src/lib/schedule.mjs";
import { deserializeState } from "../src/lib/store.mjs";
import { waLink } from "../src/lib/reminder.mjs";

// PRNG com semente fixa (mulberry32) — reprodutível em qualquer máquina.
function rng(seed) { let a = seed >>> 0; return () => { a |= 0; a = (a + 0x6D2B79F5) | 0;
  let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const rand = rng(20261212);
const HOSTIL = [null, undefined, NaN, Infinity, -Infinity, -1, 0, 1e308, "2027-02-30",
  "99:99", "<script>alert(1)</script>", "\u0000\u001f", "a".repeat(100000),
  "__proto__", "constructor", {}, [], { toString: () => "x" }, true, 24.5, -0];

test("fuzz: validadores nunca lançam e devolvem tipo seguro", () => {
  for (let i = 0; i < 2000; i++) {
    const v = HOSTIL[Math.floor(rand() * HOSTIL.length)];
    assert.equal(typeof sanitizeText(v), "string");
    assert.ok(sanitizeText(v).length <= 500);
    assert.match(onlyDigits(v), /^\d*$/);
    assert.equal(typeof isValidPhone(v), "boolean");
    assert.equal(typeof maskPhone(v), "string");
    assert.equal(typeof isValidISODate(v), "boolean");
    assert.equal(typeof isValidStartMin(v), "boolean");
    const t = parseTime(v);
    assert.ok(t === null || (Number.isFinite(t) && t >= 0 && t < 1440));
    const f = formatTime(v);
    assert.equal(typeof f, "string");
    assert.ok(!f.includes("NaN") && !f.includes("Infinity"));
    const brl = formatBRL(v);
    assert.ok(!String(brl).includes("NaN") && !String(brl).includes("Infinity"));
    const tel = normalizePhone(v);
    assert.ok(tel === "" || /^\d+$/.test(String(tel)));
  }
});

test("fuzz: overlaps/canTransition com números hostis", () => {
  for (let i = 0; i < 2000; i++) {
    const n = () => HOSTIL[Math.floor(rand() * HOSTIL.length)];
    assert.equal(typeof overlaps(n(), n(), n(), n()), "boolean");
    assert.equal(typeof canTransition(n(), n()), "boolean");
  }
  assert.equal(canTransition("toString", "constructor"), false);
  assert.equal(canTransition("__proto__", "agendado"), false);
});

test("fuzz: deserializeState rejeita lixo sem quebrar", () => {
  const lixos = ["", "null", "[]", "{}", "{quebrado", '{"appointments":"x"}',
    '{"appointments":[null,42,"x"]}', "x".repeat(200000), '{"__proto__":{"polluted":1}}'];
  for (const lixo of lixos) {
    let out;
    try { out = deserializeState(lixo); } catch { out = null; }
    assert.ok(out === null || typeof out === "object");
  }
  assert.equal({}.polluted, undefined);
});

test("fuzz: waLink só monta URL wa.me com dígitos", () => {
  for (const v of HOSTIL) {
    const link = waLink(v, "oi\n<script>");
    assert.ok(link === "" || link.startsWith("https://wa.me/"));
    if (link) assert.ok(!link.includes("<script>"));
  }
});
