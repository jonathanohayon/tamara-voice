// The "verbatim" proof for the catalogue and the engine maps:
// test/fixtures/engine-golden.json was captured by running the call worker's
// own code (and the web app's default engine languages) with
// scripts/capture-engine-golden.mjs; this module must reproduce every output
// byte for byte, with the same serialisation ("[undefined]" for undefined,
// { "[Set]": [...] } for a Set).
//
// v0.6.0 (voice v2, declared edit): the fixture is KEPT as captured (it is
// v0.5.0's worker truth). Every replayed output must equal the captured one
// except on the documented v0.6.0 paths (V060_PATHS), and each of those must
// hold its documented value (v060Expected). The middle speed stop is the
// call-path proof: at pace normal, a base speed inside the band, no lock and
// no native-able pronunciation, the speed and the voice-profile block are
// byte-identical to v0.5.0 on every engine.

import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { test } from "node:test";

import * as catalogue from "../src/catalogue/index.js";
import * as engine from "../src/engine/index.js";
import { DEFAULT_VOICE_PROFILE as WEB_DEFAULT_VOICE_PROFILE } from "../src/index.js";
import { V050_FIXTURE_SHA256, v060Expected } from "./support/v060-engine-delta.js";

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

/**
 * The ONE intentional ADDITION to the captured catalogue (v0.5.0, #671): the
 * admin-only GPT-Live engine's row in DEFAULT_ENGINE_LANGUAGES. The fixture
 * is kept as captured; this gives the value the capture must equal: the live
 * table WITHOUT that row, after checking the row is exactly the addition and
 * that every captured engine's entry is untouched.
 */
const GPT_LIVE_LANGUAGES_ROW = { "*": ["fr", "en"] };
const capturedPart = (name: string, value: unknown): unknown => {
  if (name !== "DEFAULT_ENGINE_LANGUAGES") return value;
  const { openai_live, ...rest } = value as Record<string, unknown>;
  assert.equal(ser(openai_live), ser(GPT_LIVE_LANGUAGES_ROW), "the GPT-Live row is exactly the addition");
  return rest;
};

test("golden: catalogue constants (v0.6.0: only DEFAULT_GEMINI_LIVE_MODEL moved, 3.8 -> 4)", () => {
  for (const [name, expected] of Object.entries(golden.constants)) {
    assert.ok(name in cat, `${name} is exported by tamara-voice/catalogue`);
    if (name === "DEFAULT_GEMINI_LIVE_MODEL") {
      assert.equal(expected, "gemini-3.8-live", "the captured value");
      assert.equal(cat[name], "gemini-4-live", "v0.6.0");
      assert.equal(cat["PREVIOUS_GEMINI_LIVE_MODEL"], expected, "the old id is kept");
      continue;
    }
    same(cat[name], expected, name);
  }
  for (const [name, expected] of Object.entries(golden.engineLanguages)) {
    assert.ok(name in cat, `${name} is exported by tamara-voice/catalogue`);
    same(capturedPart(name, cat[name]), expected, name);
  }
});

test("golden: the v0.5.0 addition is ONE row (GPT-Live in DEFAULT_ENGINE_LANGUAGES); every captured engine is unchanged", () => {
  const live = cat["DEFAULT_ENGINE_LANGUAGES"] as Record<string, unknown>;
  const captured = golden.engineLanguages["DEFAULT_ENGINE_LANGUAGES"] as Record<string, unknown>;
  assert.deepEqual(Object.keys(live).sort(), [...Object.keys(captured), "openai_live"].sort());
  for (const k of Object.keys(captured)) same(live[k], captured[k], `DEFAULT_ENGINE_LANGUAGES.${k}`);
  // Sensor: the helper does see a changed captured row.
  assert.throws(() => same(capturedPart("DEFAULT_ENGINE_LANGUAGES", { ...live, xai: { "*": ["fr"] } }), captured, "mutant"));
});

test("golden: the Gemini enums equal @google/genai's", () => {
  for (const [name, expected] of Object.entries(golden.geminiEnums)) same(eng[name], expected, name);
});

test("golden: DEFAULT_VOICE_PROFILE (worker mirror) equals the worker's and the web's", () => {
  same(engine.DEFAULT_VOICE_PROFILE, golden.DEFAULT_VOICE_PROFILE, "DEFAULT_VOICE_PROFILE");
  same(engine.DEFAULT_VOICE_PROFILE, WEB_DEFAULT_VOICE_PROFILE, "DEFAULT_VOICE_PROFILE vs the web's");
});

/**
 * The ONE intentional divergence from the worker's capture (v0.4.1): the
 * served speakingStyle is capped at engine.SPEAKING_STYLE_MAX, no longer 300
 * (the 300 cap is the admin's text only, applied by the web). The fixture is
 * kept as captured; this gives the expected output under v0.4.1: the captured
 * output with speakingStyle = the input cut at SPEAKING_STYLE_MAX. It differs
 * from the captured output only on inputs longer than 300 characters.
 */
const expectedOutput = (name: string, r: Row): unknown => {
  if (name !== "resolveVoiceProfile") return r.output;
  const input = revive(r["input"]) as Record<string, unknown> | undefined;
  const style = input && typeof input === "object" ? input["speakingStyle"] : undefined;
  if (typeof style !== "string" || style.length <= 300) return r.output;
  return { ...(r.output as Record<string, unknown>), speakingStyle: style.slice(0, engine.SPEAKING_STYLE_MAX) };
};

test("golden: the v0.4.1 speakingStyle cap diverges from the capture on exactly one row (310 characters, kept whole)", () => {
  const diverging = golden.resolveVoiceProfile.filter((r) => ser(expectedOutput("resolveVoiceProfile", r)) !== ser(r.output));
  assert.equal(diverging.length, 1);
  assert.equal(diverging[0]!["name"], "speaking style capped at 300");
  assert.equal((diverging[0]!.output as { speakingStyle: string }).speakingStyle.length, 300); // the worker's v0.4.0 cut
  assert.equal(engine.resolveVoiceProfile(revive(diverging[0]!["input"])).speakingStyle.length, 310); // kept whole now
});

for (const [name, fn] of Object.entries(replay)) {
  test(`golden: ${name} on every captured input (v0.6.0: only the documented paths differ)`, () => {
    const rows = golden[name] as Row[];
    assert.ok(rows.length > 0);
    rows.forEach((r, i) => {
      const label = `${name}[${i}]${r["name"] ? ` (${r["name"]})` : ""}`;
      const expected = v060Expected(name, r, expectedOutput(name, r));
      same((fn as (r: Row) => unknown)(r), expected, label);
    });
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

test("golden: the fixture is the v0.5.0 capture, unchanged (sha-256 pinned)", () => {
  assert.equal(createHash("sha256").update(raw).digest("hex"), V050_FIXTURE_SHA256);
});
