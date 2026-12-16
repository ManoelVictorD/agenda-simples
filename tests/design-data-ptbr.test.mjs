/** Regressão design 16/12/2026: data mm/dd/yyyy na agenda e nos
 * formulários. Campos dd/mm/aaaa mascarados, ISO por dentro. */
import { readFileSync } from "node:fs";
import { test } from "node:test";
import assert from "node:assert/strict";
const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const js = readFileSync(new URL("../src/app.js", import.meta.url), "utf8");
test("sem input nativo de data; placeholder dd/mm/aaaa nos 3 campos", () => {
  assert.ok(!html.includes('type="date"'));
  assert.equal((html.match(/placeholder="dd\/mm\/aaaa"/g) ?? []).length, 3);
  assert.ok(js.includes("function isoDeBr") && js.includes("function brDeIso"));
});
