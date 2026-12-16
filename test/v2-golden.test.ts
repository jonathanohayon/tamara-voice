// The contract v2 golden: test/fixtures/v2-golden.json, captured from this
// module (scripts/capture-v2-golden.mjs), must be reproduced byte for byte.
// A change to v2's behaviour is therefore a visible fixture diff.

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

import { v2GoldenCases } from "./v2-golden-cases.js";

const raw = readFileSync(new URL("./fixtures/v2-golden.json", import.meta.url), "utf8");

test("v2 golden: the whole fixture re-serialises byte-identically", () => {
  assert.equal(JSON.stringify(v2GoldenCases(), null, 2) + "\n", raw);
});

test("v2 golden: the capture covers every stop, setting, engine, preset and language", () => {
  const g = JSON.parse(raw) as ReturnType<typeof v2GoldenCases>;
  assert.equal(g.style.length, 3 * 5, "3 settings x 5 stops");
  for (const row of g.style) assert.deepEqual(Object.keys(row.engines), ["openai", "gemini", "xai"]);
  assert.deepEqual(g.presets.map((p) => p.preset), ["warm", "professional", "dynamic", "calm"]);
  const prefs = new Set(g.languages.map((l) => l.language?.preferred));
  for (const l of ["fr", "en", "he", "es", "ar", "ru", undefined]) assert.ok(prefs.has(l as never), `language ${l}`);
  for (const p of g.presets) {
    assert.equal(p.tenantEditsSpeedHidden.length, p.tenantEdits.length, `${p.preset}: the hidden-speed edits`);
    for (const e of p.tenantEditsSpeedHidden) {
      if ("presetSpeed" in e) assert.equal(e.stored?.speed, undefined, `${p.preset} ${JSON.stringify(e.edit)}: a hidden speed stays absent`);
    }
  }
  for (const p of g.presets) {
    assert.equal(p.tenantEditsToneHidden.length, p.tenantEdits.length, `${p.preset}: the hidden-tone edits`);
    for (const e of p.tenantEditsToneHidden) {
      if ("presetTone" in e) {
        assert.equal(e.stored?.warmth, undefined, `${p.preset} ${JSON.stringify(e.edit)}: a hidden warmth stays absent`);
        assert.equal(e.stored?.emotion, undefined, `${p.preset} ${JSON.stringify(e.edit)}: a hidden emotion stays absent`);
      }
    }
  }
  assert.ok(g.tenant.cases.length >= 40);
  assert.ok(g.readings.length >= 3 && g.readings.every((r) => r.backToV1), "v1 -> v2 -> v1 is the identity");
});
