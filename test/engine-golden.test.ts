// The "verbatim" proof for the catalogue and the engine maps:
// test/fixtures/engine-golden.json was captured by running the call worker's
// own code (and the web app's default engine languages) with
// scripts/capture-engine-golden.mjs; this module must reproduce every output
// byte for byte, with the same serialisation ("[undefined]" for undefined,
// { "[Set]": [...] } for a Set).

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

import * as catalogue from "../src/catalogue/index.js";
import * as engine from "../src/engine/index.js";
import { DEFAULT_VOICE_PROFILE as WEB_DEFAULT_VOICE_PROFILE } from "../src/index.js";

type Row = Record<string, unknown> & { output: unknown };

const replacer = (_key: string, value: unknown) =>
  value === undefined ? "[undefined]" : value instanceof Set ? { "[Set]": [...value] } : value;
const ser = (v: unknown) => JSON.stringify(v, replacer, 2);
// Inputs back to live values: "[undefined]" -> undefined (an absent key, which
// the worker code reads the same way), { "[Set]": [...] } -> a Set.
const revive = (v: unknown): unknown =>
  JSON.parse(JSON.stringify(v), (_k, x) =>
    x === "[undefined]" ? undefined : x && typeof x === "object" && "[Set]" in x ? new Set(x["[Set]"]) : x,
  );

const raw = readFileSync(new URL("./fixtures/engine-golden.json", import.meta.url), "utf8");
const golden = JSON.parse(raw) as Record<string, unknown> & {
  capturedFrom: unknown;
  webWorkerAgreement: { check: string; agree: boolean }[];
  constants: Record<string, unknown>;
  engineLanguages: Record<string, unknown>;
  geminiEnums: Record<string, unknown>;
  DEFAULT_VOICE_PROFILE: unknown;
  resolveVoiceProfile: Row[];
  maps: Row[];
  geminiLiveOptions: Row[];
  grokOptions: Row[];
  resolveRealtimeProvider: Row[];
  withKeyFallback: Row[];
  openaiReasoning: Row[];
  providerLanguageWarning: Row[];
};

const same = (actual: unknown, expected: unknown, what: string) =>
  assert.equal(ser(actual), ser(expected), `${what}: not byte-identical to the worker`);

const cat = catalogue as unknown as Record<string, unknown>;
const eng = engine as unknown as Record<string, unknown>;

const replay = {
  resolveVoiceProfile: (r: Row) => engine.resolveVoiceProfile(revive(r["input"])),
  maps: (r: Row) => {
    const p = revive(r["profile"]) as engine.VoiceProfile;
    const ctx = revive(r["ctx"]) as engine.MapContext;
    return {
      mapOpenAI: engine.mapOpenAI(p, ctx),
      mapGemini: engine.mapGemini(p, ctx),
      mapGrok: engine.mapGrok(p, ctx),
      mapSession: engine.mapSession(p),
      profileInstructions: Object.fromEntries(
        (["openai", "gemini", "xai"] as const).map((x) => [x, engine.profileInstructions(p, x, ctx)]),
      ),
    };
  },
  geminiLiveOptions: (r: Row) => engine.geminiLiveOptions(revive(r["cfg"]) as never, revive(r["env"]) as engine.Env),
  grokOptions: (r: Row) => engine.grokOptions(revive(r["cfg"]) as never, revive(r["env"]) as engine.Env),
  resolveRealtimeProvider: (r: Row) =>
    engine.resolveRealtimeProvider(revive(r["configProvider"]) as string | undefined, revive(r["env"]) as engine.Env),
  withKeyFallback: (r: Row) => engine.withKeyFallback(r["provider"] as engine.RealtimeProvider, revive(r["env"]) as engine.Env),
  openaiReasoning: (r: Row) => engine.openaiReasoning(r["model"] as string),
  providerLanguageWarning: (r: Row) =>
    engine.providerLanguageWarning(r["provider"] as engine.RealtimeProvider, revive(r["primaryLanguage"]) as string | undefined),
} as const;

test("golden: the web and the worker agree on every value the catalogue holds", () => {
  assert.ok(golden.webWorkerAgreement.length >= 8);
  for (const c of golden.webWorkerAgreement) assert.equal(c.agree, true, c.check);
});

test("golden: catalogue constants", () => {
  for (const [name, expected] of Object.entries(golden.constants)) {
    assert.ok(name in cat, `${name} is exported by tamara-voice/catalogue`);
    same(cat[name], expected, name);
  }
  for (const [name, expected] of Object.entries(golden.engineLanguages)) {
    assert.ok(name in cat, `${name} is exported by tamara-voice/catalogue`);
    same(cat[name], expected, name);
  }
});

test("golden: the Gemini enums equal @google/genai's", () => {
  for (const [name, expected] of Object.entries(golden.geminiEnums)) same(eng[name], expected, name);
});

test("golden: DEFAULT_VOICE_PROFILE (worker mirror) equals the worker's and the web's", () => {
  same(engine.DEFAULT_VOICE_PROFILE, golden.DEFAULT_VOICE_PROFILE, "DEFAULT_VOICE_PROFILE");
  same(engine.DEFAULT_VOICE_PROFILE, WEB_DEFAULT_VOICE_PROFILE, "DEFAULT_VOICE_PROFILE vs the web's");
});

for (const [name, fn] of Object.entries(replay)) {
  test(`golden: ${name} on every captured input`, () => {
    const rows = golden[name] as Row[];
    assert.ok(rows.length > 0);
    rows.forEach((r, i) => same((fn as (r: Row) => unknown)(r), r.output, `${name}[${i}]${r["name"] ? ` (${r["name"]})` : ""}`));
  });
}

test("golden: the capture covers every enumerated setting", () => {
  const seen = (key: string) => new Set(golden.maps.map((r) => (r["profile"] as Record<string, unknown>)[key]));
  for (const t of [1, 2, 3, 4, 5]) assert.ok(seen("turnSensitivity").has(t));
  for (const v of ["slow", "normal", "fast"]) assert.ok(seen("pace").has(v));
  for (const v of ["server_vad", "semantic_vad"]) assert.ok(seen("openaiTurnMode").has(v));
  for (const v of ["auto", "low", "medium", "high"]) assert.ok(seen("openaiEagerness").has(v));
  for (const v of ["off", "near_field", "far_field"]) assert.ok(seen("openaiNoiseReduction").has(v));
  for (const v of ["default", "none", "low", "medium", "high"]) assert.ok(seen("openaiReasoning").has(v));
  for (const v of ["high", "none"]) assert.ok(seen("grokReasoning").has(v));
  const langs = new Set(golden.maps.map((r) => (r["ctx"] as Record<string, unknown>)["primaryLanguage"]));
  for (const l of ["fr", "en", "he", "es", "xx"]) assert.ok(langs.has(l), `primaryLanguage ${l}`);
  const hooks = new Set(golden.maps.map((r) => (r["ctx"] as Record<string, unknown>)["webhookMode"]));
  assert.deepEqual([...hooks].sort(), [false, true]);
  assert.ok(golden.geminiLiveOptions.some((r) => Object.keys(r["env"] as object).length > 0), "env overrides");
  assert.ok(golden.grokOptions.some((r) => Object.keys(r["env"] as object).length > 0), "env overrides");
});

test("golden: the whole fixture re-serialises byte-identically", () => {
  const rebuilt: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(golden)) {
    if (key in replay) {
      const fn = replay[key as keyof typeof replay] as (r: Row) => unknown;
      rebuilt[key] = (value as Row[]).map((r) => ({ ...r, output: fn(r) }));
    } else if (key === "constants" || key === "engineLanguages") {
      rebuilt[key] = Object.fromEntries(Object.keys(value as object).map((k) => [k, cat[k]]));
    } else if (key === "geminiEnums") {
      rebuilt[key] = Object.fromEntries(Object.keys(value as object).map((k) => [k, eng[k]]));
    } else if (key === "DEFAULT_VOICE_PROFILE") {
      rebuilt[key] = engine.DEFAULT_VOICE_PROFILE;
    } else {
      rebuilt[key] = value; // capturedFrom, webWorkerAgreement: provenance, checked above
    }
  }
  assert.equal(ser(rebuilt) + "\n", raw);
});
