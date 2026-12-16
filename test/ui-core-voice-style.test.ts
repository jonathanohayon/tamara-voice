// The « Voix et style » block's headless logic (src/ui-core/voice-style.ts):
// which controls show, a scale's state, an edit (delegated to the contract),
// the call languages, message KEYS only, purity, a source guard. Mock data only.

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

import { DEFAULT_VOICE, type Voice } from "../src/profile/contract.js";
import { DEFAULT_VOICE_V2, applyTenantVoiceEdit, mergeVoiceV2, parseVoiceV2, type VoiceV2 } from "../src/profile/contract-v2.js";
import { STYLE_PRESET_STOPS, VOICE_STYLES, type VoicePace, type VoiceStyle } from "../src/profile/public.js";
import { displayedStyle, isPresetMode } from "../src/profile/style.js";
import {
  STYLE_SCALE_KEYS,
  VOICE_STYLE_MESSAGE_KEYS,
  callLanguages,
  editScale,
  scaleState,
  styleControls,
  type StyleKey,
  type VoiceLanguageCatalogue,
} from "../src/ui-core/voice-style.js";

const KEYS: StyleKey[] = ["speed", "warmth", "emotion"];
/** warmth / emotion opened to tenants on openai (the rollout gate open). */
const OPEN_OPENAI = { openai: ["warmth", "emotion"] as StyleKey[] };
const keysOf = (c: ReturnType<typeof styleControls>) => c.map((x) => `${x.key}${x.inTest ? "*" : ""}`);
const v1 = (style: VoiceStyle, pace: VoicePace = "normal"): Voice => ({ ...DEFAULT_VOICE, style, pace });
const v2 = (o: Partial<VoiceV2>): VoiceV2 => {
  const r = parseVoiceV2({ ...DEFAULT_VOICE_V2, ...o });
  assert.ok(r.ok, JSON.stringify(r));
  return r.value;
};

// ── 1. Which controls show ──────────────────────────────────────────────

test("speed shows on every engine (v0.6.0: native speed and / or a pacing sentence); auto shows nothing", () => {
  // v0.6.0 edit: gemini / xai now show the speed (was: absent).
  for (const engine of ["openai", "gemini", "xai"] as const) assert.deepEqual(keysOf(styleControls(engine, "tenant", {})), ["speed"], engine);
  assert.deepEqual(styleControls("auto", "tenant", {}), [], "auto is never resolved here: the caller resolves it");
  assert.deepEqual(styleControls("auto", "admin", { openai: ["warmth", "emotion"] }), []);
  // Opening speed changes nothing (it is not gated).
  assert.deepEqual(keysOf(styleControls("gemini", "tenant", { gemini: ["speed"] })), ["speed"]);
});

test("warmth / emotion: hidden from tenants until opened; an admin sees them « en test »", () => {
  // v0.6.0 edit: gemini / xai lists now start with the speed.
  assert.deepEqual(keysOf(styleControls("openai", "admin", {})), ["speed", "warmth*", "emotion*"]);
  assert.deepEqual(keysOf(styleControls("gemini", "admin", {})), ["speed", "warmth*", "emotion*"]);
  const opened = { openai: ["warmth"] as const };
  assert.deepEqual(keysOf(styleControls("openai", "tenant", opened)), ["speed", "warmth"]);
  assert.deepEqual(keysOf(styleControls("openai", "admin", opened)), ["speed", "warmth", "emotion*"]);
  // Opened per engine: openai's opening does not open gemini.
  assert.deepEqual(keysOf(styleControls("gemini", "tenant", opened)), ["speed"]);
  assert.deepEqual(keysOf(styleControls("xai", "tenant", { xai: ["warmth", "emotion"] })), ["speed", "warmth", "emotion"]);
  // Every control carries its message keys.
  for (const c of styleControls("openai", "admin", {})) assert.deepEqual(c.messages, STYLE_SCALE_KEYS[c.key]);
});

test("fail-closed for display: an unknown engine, viewer or malformed `opened` shows nothing more", () => {
  assert.deepEqual(styleControls("whisper-9", "admin", {}), []);
  assert.deepEqual(styleControls(undefined, "admin", {}), []);
  assert.deepEqual(styleControls("openai", "owner", {}), []);
  assert.deepEqual(keysOf(styleControls("openai", "tenant", { openai: "warmth" } as never)), ["speed"]);
  assert.deepEqual(keysOf(styleControls("openai", "tenant", null as never)), ["speed"]);
  assert.deepEqual(keysOf(styleControls("openai", "tenant", { openai: ["loudness"] } as never)), ["speed"]);
});

// ── 2. A scale's state ──────────────────────────────────────────────────

test("no settings: every scale at the middle, « par défaut », not from a preset", () => {
  for (const stored of [DEFAULT_VOICE, DEFAULT_VOICE_V2]) {
    for (const k of KEYS) assert.deepEqual(scaleState(stored, k), { stop: 2, isDefault: true, fromPreset: false });
  }
});

test("a preset account shows the preset's stops, never « par défaut » (each preset, v1 and v2)", () => {
  for (const style of VOICE_STYLES) {
    for (const stored of [v1(style), v2({ sampleStyle: style })]) {
      for (const k of KEYS) {
        const s = scaleState(stored, k);
        if (style === "warm") assert.deepEqual(s, { stop: 2, isDefault: true, fromPreset: false });
        else assert.deepEqual(s, { stop: STYLE_PRESET_STOPS[style][k], isDefault: false, fromPreset: true }, `${style} ${k}`);
      }
    }
  }
  // professional's speed sits at the middle, still not « par défaut ».
  assert.deepEqual(scaleState(v1("professional"), "speed"), { stop: 2, isDefault: false, fromPreset: true });
});

test("stored stops and a kept v1 pace show as stored", () => {
  const s = v2({ style: { warmth: 4 } });
  assert.deepEqual(scaleState(s, "warmth"), { stop: 4, isDefault: false, fromPreset: false });
  assert.deepEqual(scaleState(s, "emotion"), { stop: 2, isDefault: true, fromPreset: false });
  assert.deepEqual(scaleState(v1("warm", "slow"), "speed"), { stop: 1, isDefault: false, fromPreset: false });
  assert.deepEqual(scaleState(v1("calm", "very_fast"), "speed"), { stop: 4, isDefault: false, fromPreset: true });
});

test("a marker: a dynamic / calm / professional preset dropped by a SPEED edit on openai (tone hidden) shows the preset's tone", () => {
  for (const style of ["professional", "dynamic", "calm"] as const) {
    const r = editScale(v1(style), "speed", 0, "tenant", "openai");
    assert.ok(r, style);
    assert.equal(r.presetTone, style, `${style}: the tone is kept as a marker`);
    // What the call does: the preset's tone words, so the scales show its stops (admin « en test » view).
    for (const k of ["warmth", "emotion"] as const) {
      assert.deepEqual(scaleState(r, k), { stop: STYLE_PRESET_STOPS[style][k], isDefault: false, fromPreset: true }, `${style} ${k}`);
    }
    // The speed has its own edited stop: shown as stored.
    assert.deepEqual(scaleState(r, "speed"), { stop: 0, isDefault: false, fromPreset: false });
  }
});

test("a marker: a dynamic / calm preset dropped by a WARMTH edit on gemini writes the preset's speed as its own stop (v0.6.0: speed shown)", () => {
  // v0.6.0 edit: gemini shows the speed, so the first edit writes all three stops (no presetSpeed marker).
  for (const viewer of ["tenant", "admin"] as const) {
    for (const style of ["dynamic", "calm"] as const) {
      const stop = STYLE_PRESET_STOPS[style].warmth === 4 ? 0 : 4;
      const r = editScale(v1(style), "warmth", stop, viewer, "gemini", { gemini: ["warmth", "emotion"] });
      assert.ok(r, `${style} ${viewer}`);
      assert.equal(r.presetSpeed, undefined);
      assert.equal(r.presetTone, undefined);
      assert.equal(r.style?.speed, STYLE_PRESET_STOPS[style].speed);
      assert.deepEqual(scaleState(r, "speed"), { stop: STYLE_PRESET_STOPS[style].speed, isDefault: false, fromPreset: false }, `${style} speed`);
      assert.deepEqual(scaleState(r, "warmth"), { stop, isDefault: false, fromPreset: false });
      const emotion = STYLE_PRESET_STOPS[style].emotion;
      assert.deepEqual(scaleState(r, "emotion"), { stop: emotion, isDefault: emotion === 2, fromPreset: false });
    }
  }
});

test("a marker never overrides a setting's own stop; a kept v1 pace stays the speed shown", () => {
  // Own speed beside a kept tone: the speed is its own.
  assert.deepEqual(scaleState(v2({ presetTone: "calm", style: { speed: 4 } }), "speed"), { stop: 4, isDefault: false, fromPreset: false });
  // Own tone stops beside a kept speed: warmth / emotion are their own.
  const s = v2({ presetSpeed: "dynamic", style: { warmth: 4, emotion: 2 } });
  assert.deepEqual(scaleState(s, "warmth"), { stop: 4, isDefault: false, fromPreset: false });
  assert.deepEqual(scaleState(s, "emotion"), { stop: 2, isDefault: true, fromPreset: false });
  assert.deepEqual(scaleState(s, "speed"), { stop: 3, isDefault: false, fromPreset: true });
  // A kept v1 pace beside a kept speed: the pace's stop, as before.
  assert.deepEqual(scaleState(v2({ presetSpeed: "calm", pace: "fast", style: { warmth: 3 } }), "speed"), { stop: 3, isDefault: false, fromPreset: false });
  // Both markers: every scale from the preset.
  const both = v2({ presetSpeed: "calm", presetTone: "calm" });
  for (const k of KEYS) assert.deepEqual(scaleState(both, k), { stop: STYLE_PRESET_STOPS.calm[k], isDefault: false, fromPreset: true }, k);
});

test("no marker: scaleState is byte-identical to before for every existing shape", () => {
  // The rule before markers were read, kept here as the reference.
  const before = (stored: unknown, key: StyleKey) => {
    const r = parseVoiceV2(stored);
    if (!r.ok) return null;
    const preset = isPresetMode(r.value);
    const stop = displayedStyle(r.value)[key];
    return { stop, isDefault: !preset && stop === 2, fromPreset: preset };
  };
  const shapes: unknown[] = [DEFAULT_VOICE, DEFAULT_VOICE_V2, null, { version: 2, junk: true }];
  const paces: VoicePace[] = ["very_slow", "slow", "normal", "fast", "very_fast"];
  for (const style of VOICE_STYLES) {
    for (const pace of paces) {
      shapes.push(v1(style, pace));
      for (const stop of [0, 1, 2, 3, 4] as const) {
        shapes.push({ ...DEFAULT_VOICE_V2, sampleStyle: style, pace, style: { speed: stop } });
        shapes.push({ ...DEFAULT_VOICE_V2, sampleStyle: style, pace, style: { warmth: stop } });
        shapes.push({ ...DEFAULT_VOICE_V2, sampleStyle: style, style: { speed: stop, warmth: stop, emotion: 4 - stop } });
      }
    }
  }
  let checked = 0;
  for (const stored of shapes) {
    const p = parseVoiceV2(stored);
    if (p.ok) assert.ok(p.value.presetSpeed === undefined && p.value.presetTone === undefined);
    for (const k of KEYS) {
      assert.equal(JSON.stringify(scaleState(stored, k)), JSON.stringify(before(stored, k)), `${JSON.stringify(stored)} ${k}`);
      checked++;
    }
  }
  assert.ok(checked > 600);
});

test("fail-closed for display: an unknown key or an unreadable voice → null", () => {
  assert.equal(scaleState(DEFAULT_VOICE_V2, "loudness"), null);
  assert.equal(scaleState(DEFAULT_VOICE_V2, undefined), null);
  assert.equal(scaleState(null, "speed"), null);
  assert.equal(scaleState({ version: 2, junk: true }, "speed"), null);
  assert.equal(scaleState({ ...DEFAULT_VOICE_V2, style: { speed: 7 } }, "speed"), null);
});

// ── 3. An edit (delegated to the contract) ──────────────────────────────

test("editScale from absent: writes the stop; back to the middle removes the key", () => {
  const a = editScale(DEFAULT_VOICE_V2, "warmth", 3, "tenant", "openai", OPEN_OPENAI);
  assert.deepEqual(a?.style, { warmth: 3 });
  const b = editScale(a, "warmth", 2, "tenant", "openai", OPEN_OPENAI);
  assert.equal(b?.style, undefined, "the middle stop is stored absent");
  assert.deepEqual(scaleState(b, "warmth"), { stop: 2, isDefault: true, fromPreset: false });
  const c = editScale(v2({ style: { warmth: 1, emotion: 4 } }), "emotion", 2, "tenant", "openai", OPEN_OPENAI);
  assert.deepEqual(c?.style, { warmth: 1 });
});

test("editScale on a preset account, per preset and key: all three stops written, preset dropped (= the contract)", () => {
  for (const style of ["professional", "dynamic", "calm"] as const) {
    for (const k of KEYS) {
      const shown = STYLE_PRESET_STOPS[style][k];
      const stop = shown === 4 ? 0 : 4; // a real edit
      const r = editScale(v1(style), k, stop, "tenant", "openai", OPEN_OPENAI);
      assert.ok(r, `${style} ${k}`);
      assert.equal(r.sampleStyle, "warm", "the preset is dropped");
      const want = { ...STYLE_PRESET_STOPS[style], [k]: stop };
      for (const kk of KEYS) assert.equal(r.style?.[kk] ?? 2, want[kk], `${style} ${k} → ${kk}`);
      for (const kk of KEYS) assert.deepEqual(scaleState(r, kk), { stop: want[kk], isDefault: want[kk] === 2, fromPreset: false });
    }
  }
  // A value equal to what the scale shows is no edit: the preset stays.
  const same = editScale(v1("calm"), "warmth", 3, "tenant", "openai", OPEN_OPENAI);
  assert.equal(same?.sampleStyle, "calm");
  assert.equal(same?.style, undefined);
  // warm is the default: an edit writes only its own stop.
  assert.deepEqual(editScale(v1("warm"), "emotion", 0, "tenant", "openai", OPEN_OPENAI)?.style, { emotion: 0 });
});

test("editScale equals the contract's own write for every stored shape × key × stop × viewer × engine", () => {
  const shapes: unknown[] = [DEFAULT_VOICE, DEFAULT_VOICE_V2, v2({ style: { warmth: 1 } }), v2({ style: { speed: 4, emotion: 0 } })];
  for (const style of VOICE_STYLES) for (const pace of ["very_slow", "normal", "fast"] as const) shapes.push(v1(style, pace));
  // A preset dropped on an engine hiding the speed: its speed kept.
  shapes.push(v2({ presetSpeed: "dynamic", style: { warmth: 4, emotion: 3 } }), v2({ presetSpeed: "calm", pace: "fast", style: { warmth: 3 } }));
  const OPEN_ALL = { openai: KEYS, gemini: KEYS, xai: KEYS };
  for (const stored of shapes) {
    const parsed = parseVoiceV2(stored);
    assert.ok(parsed.ok);
    for (const engine of ["openai", "gemini", "xai"] as const) {
      for (const opened of [{}, OPEN_ALL]) {
        for (const viewer of ["tenant", "admin"] as const) {
          // The controls this screen shows: ui-core's one per-engine source.
          const visibleControls: StyleKey[] = styleControls(engine, viewer, opened).map((c) => c.key);
          for (const k of KEYS) {
            for (const stop of [0, 1, 2, 3, 4] as const) {
              const patch = { style: { [k]: stop } };
              const want: ReturnType<typeof mergeVoiceV2> = viewer === "tenant" ? applyTenantVoiceEdit(stored, patch, { visibleControls }) : mergeVoiceV2(parsed.value, patch, { visibleControls });
              assert.deepEqual(editScale(stored, k, stop, viewer, engine, opened), want.ok ? want.value : null);
            }
          }
        }
      }
    }
  }
  // Strict engine: "auto", a missing or an unknown engine → nothing to write
  // (the caller resolves "auto" to the engine the calls run on).
  for (const stored of shapes) {
    for (const k of KEYS) {
      for (const viewer of ["tenant", "admin"] as const) {
        for (const bad of ["auto", undefined, null, "whisper-9", "OPENAI"]) {
          assert.equal(editScale(stored, k, 0, viewer, bad as never, OPEN_ALL), null, `${String(bad)} ${k} ${viewer}`);
        }
      }
    }
  }
  assert.equal(editScale(DEFAULT_VOICE_V2, "warmth", 3, "tenant", "whisper-9" as never), null, "unknown engine: nothing to write");
});

test("editScale: a hidden control stays absent (the rollout gate); gemini / xai now write the speed (v0.6.0)", () => {
  // v0.6.0 edit: on gemini / xai the speed is shown, so a warmth edit on a preset writes the triple.
  for (const engine of ["gemini", "xai"] as const) {
    for (const viewer of ["tenant", "admin"] as const) {
      for (const style of ["dynamic", "calm"] as const) {
        const stop = STYLE_PRESET_STOPS[style].warmth === 4 ? 0 : 4;
        const r = editScale(v1(style), "warmth", stop, viewer, engine, { [engine]: ["warmth", "emotion"] });
        assert.ok(r, `${style} ${engine} ${viewer}`);
        assert.equal(r.sampleStyle, "warm", "the preset is dropped");
        assert.equal(r.presetSpeed, undefined, "no marker: the speed is shown");
        assert.deepEqual(r.style, { speed: STYLE_PRESET_STOPS[style].speed, warmth: stop, emotion: STYLE_PRESET_STOPS[style].emotion });
        // The speed itself can be edited here now.
        assert.equal(editScale(r, "speed", 0, viewer, engine)?.style?.speed, 0);
      }
    }
  }
  // The rollout gate: a tenant on openai with warmth / emotion not opened moves
  // the SPEED on a preset: the speed only; the preset's tone is kept.
  for (const style of ["professional", "dynamic", "calm"] as const) {
    const r = editScale(v1(style), "speed", 0, "tenant", "openai");
    assert.ok(r, style);
    assert.equal(r.sampleStyle, "warm");
    assert.deepEqual(r.style, { speed: 0 }, `${style}: warmth / emotion not written`);
    assert.equal(r.presetTone, style);
    assert.equal(scaleState(r, "warmth")?.stop, STYLE_PRESET_STOPS[style].warmth, "the hidden scale still reads the preset's stop");
    assert.equal(editScale(r, "warmth", 0, "tenant", "openai"), null, "a hidden warmth cannot be edited");
  }
  // The same edit on openai stores the triple, as released.
  const o = editScale(v1("dynamic"), "warmth", 4, "admin", "openai");
  assert.deepEqual(o?.style, { speed: 3, warmth: 4, emotion: 3 });
  assert.equal(o?.presetSpeed, undefined);
});

test("editScale refuses (null, no throw) an unknown key, a stop off the scale, an unreadable voice or viewer", () => {
  assert.equal(editScale(DEFAULT_VOICE_V2, "loudness", 3, "tenant", "openai", OPEN_OPENAI), null);
  for (const bad of [5, -1, 1.5, "3", null]) assert.equal(editScale(DEFAULT_VOICE_V2, "speed", bad, "tenant", "openai", OPEN_OPENAI), null, String(bad));
  assert.equal(editScale(null, "speed", 3, "tenant", "openai", OPEN_OPENAI), null);
  assert.equal(editScale({ version: 9 }, "speed", 3, "tenant", "openai", OPEN_OPENAI), null);
  assert.equal(editScale(DEFAULT_VOICE_V2, "speed", 3, "owner" as never, "openai"), null);
});

// ── 4. The call languages ───────────────────────────────────────────────

const CATALOGUE: VoiceLanguageCatalogue = {
  engines: { openai: ["fr", "en", "he", "es"], gemini: ["fr", "en"] },
  voices: { marin: ["he", "en", "fr", "es", "ar", "ru"], cedar: ["fr", "en"], mock_no_fr: ["en", "he"] },
};

test("callLanguages: the languages BOTH the engine and the voice speak, in the fixed order, no « auto »", () => {
  assert.deepEqual(callLanguages("openai", "marin", CATALOGUE, "fr"), { offered: ["fr", "en", "he"], defaultLanguage: "fr" }, "es is spoken but no call can start in it");
  assert.deepEqual(callLanguages("openai", "cedar", CATALOGUE, "he"), { offered: ["fr", "en"], defaultLanguage: "fr" }, "the voice lacks he");
  assert.deepEqual(callLanguages("openai", "mock_no_fr", CATALOGUE, "fr"), { offered: ["en", "he"], defaultLanguage: "en" });
  assert.deepEqual(callLanguages("gemini", "marin", CATALOGUE, "en"), { offered: ["fr", "en"], defaultLanguage: "en" });
  assert.deepEqual(callLanguages("auto", "cedar", CATALOGUE), { offered: [], defaultLanguage: null }, "auto is never resolved here");
  assert.deepEqual(callLanguages("openai", "cedar", CATALOGUE).offered, ["fr", "en"], "the resolved engine");
  assert.equal(callLanguages("openai", "marin", CATALOGUE, "auto").defaultLanguage, "fr");
  for (const l of callLanguages("openai", "marin", CATALOGUE).offered) assert.notEqual(l, "auto");
});

test("callLanguages: an unknown engine or voice (or one the catalogue lacks) offers nothing", () => {
  const none = { offered: [], defaultLanguage: null };
  assert.deepEqual(callLanguages("xai", "marin", CATALOGUE, "fr"), none);
  assert.deepEqual(callLanguages("whisper-9", "marin", CATALOGUE), none);
  assert.deepEqual(callLanguages("openai", "nobody", CATALOGUE), none);
  assert.deepEqual(callLanguages("openai", "toString", CATALOGUE), none);
  assert.deepEqual(callLanguages("openai", "marin", null as never), none);
  assert.deepEqual(callLanguages("openai", "marin", { engines: { openai: ["fr", "xx"] }, voices: { marin: ["xx", "fr"] } }).offered, ["fr"]);
});

// ── 5. Keys, purity, source guard ───────────────────────────────────────

test("message keys only: every scale key is listed, the vox words map one to one", () => {
  for (const k of KEYS) for (const m of Object.values(STYLE_SCALE_KEYS[k])) assert.ok(VOICE_STYLE_MESSAGE_KEYS.includes(m));
  for (const m of ["voiceStyle.default", "voiceStyle.inTest"] as const) assert.ok(VOICE_STYLE_MESSAGE_KEYS.includes(m));
  for (const m of VOICE_STYLE_MESSAGE_KEYS) {
    assert.match(m, /^voiceStyle\.[a-zA-Z]+$/);
    assert.doesNotMatch(m, /openai|gemini|grok|xai|livekit|twilio/i, "no supplier name in a key");
  }
});

test("pure: inputs are not mutated and the same call gives the same answer", () => {
  const stored = v1("dynamic", "fast");
  const snapshot = JSON.stringify(stored);
  const opened = { openai: ["warmth"] as StyleKey[] };
  const cat = JSON.parse(JSON.stringify(CATALOGUE)) as VoiceLanguageCatalogue;
  for (let i = 0; i < 2; i++) {
    assert.deepEqual(editScale(stored, "warmth", 0, "tenant", "xai"), editScale(stored, "warmth", 0, "tenant", "xai"));
    assert.deepEqual(scaleState(stored, "speed"), scaleState(stored, "speed"));
    assert.deepEqual(styleControls("openai", "admin", opened), styleControls("openai", "admin", opened));
    assert.deepEqual(callLanguages("openai", "marin", cat, "he"), callLanguages("openai", "marin", cat, "he"));
  }
  assert.equal(JSON.stringify(stored), snapshot);
  assert.deepEqual(opened, { openai: ["warmth"] });
  assert.deepEqual(cat, CATALOGUE);
});

test("source guard: imports only ./ and ../profile | ../catalogue, no DOM, no clock, no sentence", () => {
  const file = resolve(dirname(fileURLToPath(import.meta.url)), "../src/ui-core/voice-style.ts");
  const code = readFileSync(file, "utf8").replace(/\/\/[^\n]*/g, "").replace(/\/\*[\s\S]*?\*\//g, "");
  const imports = [...code.matchAll(/from\s+["']([^"']+)["']/g)].map((m) => m[1]!);
  assert.ok(imports.length > 0);
  for (const p of imports) assert.match(p, /^(\.\/|\.\.\/(profile|catalogue)\/)/, p);
  assert.doesNotMatch(code, /\b(document|window|navigator|setTimeout|setInterval|Date\.now|performance|fetch|process)\b/);
  // Every string literal is a key, an engine / viewer / setting id, or a language code: no sentence to show.
  for (const [, s] of code.matchAll(/"([^"]*)"/g)) assert.doesNotMatch(s!, /\s/, `no sentence: "${s}"`);
});

test("two entries: tamara-voice/ui-core stays the light mic machine; voice-style is its own subpath", async () => {
  const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
  for (const f of ["index.ts", "mic.ts"]) {
    const code = readFileSync(resolve(root, "src/ui-core", f), "utf8").replace(/\/\/[^\n]*/g, "").replace(/\/\*[\s\S]*?\*\//g, "");
    const imports = [...code.matchAll(/(?:from|import)\s*\(?\s*["']([^"']+)["']/g)].map((m) => m[1]!);
    for (const p of imports) assert.equal(p, "./mic.js", `${f}: imports only ./mic (no contract, no zod, no catalogue): ${p}`);
  }
  const pkg = JSON.parse(readFileSync(resolve(root, "package.json"), "utf8")) as { exports: Record<string, { types: string; import: string; default: string }> };
  assert.deepEqual(pkg.exports["./ui-core/voice-style"], { types: "./dist/ui-core/voice-style.d.ts", import: "./dist/ui-core/voice-style.js", default: "./dist/ui-core/voice-style.js" });
  const mod = (await import("tamara-voice/ui-core/voice-style")) as Record<string, unknown>;
  for (const name of ["styleControls", "scaleState", "editScale", "callLanguages"]) assert.equal(typeof mod[name], "function", name);
  const mic = (await import("tamara-voice/ui-core")) as Record<string, unknown>;
  assert.equal(mic.styleControls, undefined, "the mic entry does not carry voice-style");
});
