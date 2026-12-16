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

// ── v0.6.0: the diff against the v0.5.0 capture is ONLY the documented one ──
// test/fixtures/v2-golden-v050.json is the v0.5.0 fixture, kept as captured.
// v0.6.0 moves the speed out of the text (it is the pace now) and the language
// sentence out of the served style; nothing else may change.

import { PACE_SPEED_WORDS_V050, stripV050SpeedWords } from "./support/v050-speed-words.js";

const v050 = JSON.parse(readFileSync(new URL("./fixtures/v2-golden-v050.json", import.meta.url), "utf8")) as unknown;
const now = JSON.parse(raw) as unknown;

/** Every leaf path that differs, with array indexes as [] and the engine folded to <engine>. */
function changedPaths(a: unknown, b: unknown, p = ""): { path: string; before: unknown; after: unknown }[] {
  if (typeof a !== typeof b || Array.isArray(a) !== Array.isArray(b) || (a === null) !== (b === null)) return [{ path: p, before: a, after: b }];
  if (Array.isArray(a) && Array.isArray(b)) {
    if (a.length !== b.length) return [{ path: `${p}[len]`, before: a, after: b }];
    return a.flatMap((x, i) => changedPaths(x, b[i], `${p}[]`));
  }
  if (a && typeof a === "object" && b && typeof b === "object") {
    const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
    return [...keys].flatMap((k) => {
      const q = `${p}.${["openai", "gemini", "xai"].includes(k) ? "<engine>" : k}`;
      const x = (a as Record<string, unknown>)[k];
      const y = (b as Record<string, unknown>)[k];
      return !(k in a) || !(k in b) ? [{ path: q, before: x, after: y }] : changedPaths(x, y, q);
    });
  }
  return a === b ? [] : [{ path: p, before: a, after: b }];
}

const ALLOWED_V2_CHANGES = new Set([
  ".callStyles[].v1.<engine>.instruction",
  ".callStyles[].v1.<engine>.pace",
  ".callStyles[].v1.<engine>.speedFactor",
  ".callStyles[].v2.<engine>.instruction",
  ".callStyles[].v2.<engine>.pace",
  ".callStyles[].v2.<engine>.speedFactor",
  ".callStyles[].v2SpeedEdited.<engine>.instruction",
  ".callStyles[].v2SpeedEdited.<engine>.pace",
  ".callStyles[].v2SpeedEdited.<engine>.speedFactor",
  ".combinations[].engines.<engine>.instruction",
  ".combinations[].engines.<engine>.speedFactor",
  ".languages[].output",
  ".presets[].tenantEditsSpeedHidden[].engines.<engine>.instruction",
  ".presets[].tenantEditsSpeedHidden[].engines.<engine>.speedFactor",
  ".presets[].tenantEditsToneHidden[].engines.<engine>.instruction",
  ".presets[].tenantEditsToneHidden[].engines.<engine>.speedFactor",
  ".presets[].tenantEdits[].engines.<engine>.instruction",
  ".presets[].tenantEdits[].engines.<engine>.speedFactor",
  ".presets[].untouched.engines.<engine>.instruction",
  ".presets[].untouched.engines.<engine>.speedFactor",
  ".readings[].engines.<engine>.instruction",
  ".readings[].engines.<engine>.speedFactor",
  ".style[].engines.<engine>.instruction",
  ".style[].engines.<engine>.speedFactor",
  // The gemini default model moved (3.8 -> 4): the "offered model" case names the new default.
  ".tenant.cases[].body.model",
  ".tenant.cases[].output.value.advanced.model",
]);

test("v2 golden vs v0.5.0: only the documented paths change, and each change is the documented one", () => {
  const diff = changedPaths(v050, now);
  assert.ok(diff.length > 0, "sensor: v0.6.0 does differ from v0.5.0");
  for (const d of diff) assert.ok(ALLOWED_V2_CHANGES.has(d.path), `undocumented change at ${d.path}`);
  for (const d of diff) {
    if (d.path.endsWith(".instruction")) {
      // The new text is the old text with its speed words removed, never anything else.
      assert.equal(d.after, stripV050SpeedWords(d.before as string), `${d.path}: only the speed words go`);
      for (const w of PACE_SPEED_WORDS_V050) assert.ok(!(d.after as string).includes(w), `${d.path}: no speed words left`);
    } else if (d.path.endsWith(".speedFactor")) {
      assert.equal(d.after, 1, `${d.path}: the factor is always 1`);
    } else if (d.path === ".languages[].output") {
      assert.equal(d.after, "", "the language sentence moved to the prompt's block");
    } else if (d.path.endsWith(".model")) {
      assert.equal(d.before, "gemini-3.8-live");
      assert.equal(d.after, "gemini-4-live");
    }
  }
});

test("v2 golden vs v0.5.0: the middle speed stop (and every warmth / emotion stop alone) is byte-identical", () => {
  const before = (v050 as { style: { setting: string; stop: number }[] }).style;
  const after = (now as { style: { setting: string; stop: number }[] }).style;
  const middle = after.filter((r, i) => r.setting !== "speed" || r.stop === 2 ? (assert.deepEqual(r, before[i]), true) : false);
  assert.equal(middle.length, 11, "speed 2 + warmth x5 + emotion x5");
  // Presence control: an off-middle speed stop does change (its sentence left the text).
  assert.notDeepEqual(after.find((r) => r.setting === "speed" && r.stop === 0), before.find((r) => r.setting === "speed" && r.stop === 0));
});
