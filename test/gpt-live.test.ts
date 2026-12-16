// OpenAI GPT-Live as an admin-only engine (#671): what this package adds, and
// that it adds nothing to the other engines.
//   1. The provider: 'openai_live' is parsed (config and the staging env), its
//      key is OPENAI_API_KEY (missing → OpenAI, named), Hebrew gets a warning.
//   2. gptLiveOptions: the model (env override), the voice (a GPT-Live name
//      kept; the env override; marin / cedar mapped as themselves; other
//      OpenAI voices by gender; unknown → marin), the key only when set.
//   3. The catalogue: its model row, offered to nobody, fr / en only.
//   4. Style: GPT-Live reads the speed-in-words preset column (xai's), so its
//      style text equals Grok's and the contract's presets are unchanged.
//   5. The other engines: every option builder answers as before for them
//      (the golden replays prove the captured cases; these are spot checks).
import assert from "node:assert/strict";
import { test } from "node:test";

import {
  DEFAULT_ENGINE_LANGUAGES,
  DEFAULT_GPT_LIVE_MODEL,
  GPT_LIVE_VOICES,
  MODEL_DISPLAY,
  OFFERED_MODELS,
  OPENAI_MALE_VOICES,
  modelDisplay,
  offeredModels,
} from "../src/catalogue/index.js";
import {
  gptLiveOptions,
  grokOptions,
  maxStyleInstructionsLength,
  presetColumn,
  presetSpeedWords,
  presetToneWords,
  profileInstructions,
  providerLanguageWarning,
  resolveRealtimeProvider,
  resolveVoiceProfile,
  styleInstructions,
  styleSpeedFactor,
  withKeyFallback,
} from "../src/engine/index.js";
import { VOICE_STYLE_PRESETS } from "../src/profile/contract.js";

test("provider: 'openai_live' parses from the config and the staging env; others unchanged", () => {
  assert.equal(resolveRealtimeProvider("openai_live", {}), "openai_live");
  assert.equal(resolveRealtimeProvider(" OPENAI_LIVE ", {}), "openai_live");
  assert.equal(resolveRealtimeProvider("openai", { REALTIME_PROVIDER: "openai_live" }), "openai_live");
  assert.equal(resolveRealtimeProvider("openai_live", { REALTIME_PROVIDER: "openai" }), "openai", "the env still wins");
  assert.equal(resolveRealtimeProvider("openai-live", {}), "openai", "a near miss is not it");
  assert.equal(resolveRealtimeProvider("gpt-live-1.1", {}), "openai", "a model id is not a provider");
  assert.equal(resolveRealtimeProvider(undefined, {}), "openai");
  assert.equal(resolveRealtimeProvider("xai", {}), "xai");
});

test("key: OPENAI_API_KEY; missing → OpenAI, the variable named (never its value)", () => {
  assert.deepEqual(withKeyFallback("openai_live", {}), { provider: "openai", missingKey: "OPENAI_API_KEY" });
  assert.deepEqual(withKeyFallback("openai_live", { OPENAI_API_KEY: "  " }), { provider: "openai", missingKey: "OPENAI_API_KEY" });
  assert.deepEqual(withKeyFallback("openai_live", { OPENAI_API_KEY: "k" }), { provider: "openai_live", missingKey: null });
  assert.deepEqual(withKeyFallback("openai_live", { XAI_API_KEY: "k", GOOGLE_API_KEY: "k" }), { provider: "openai", missingKey: "OPENAI_API_KEY" });
  // Others unchanged.
  assert.deepEqual(withKeyFallback("openai", {}), { provider: "openai", missingKey: null });
  assert.deepEqual(withKeyFallback("xai", {}), { provider: "openai", missingKey: "XAI_API_KEY" });
});

test("language warning: GPT-Live + Hebrew warns; fr / en do not; Grok's warning unchanged", () => {
  assert.match(providerLanguageWarning("openai_live", "he")!, /GPT-Live does not state Hebrew/);
  for (const l of ["fr", "en", "", null, undefined]) assert.equal(providerLanguageWarning("openai_live", l), null, String(l));
  assert.equal(providerLanguageWarning("xai", "he"), "Grok Voice does not list Hebrew as a supported language; quality may be poor");
  assert.equal(providerLanguageWarning("openai", "he"), null);
  assert.equal(providerLanguageWarning("gemini", "he"), null);
});

test("gptLiveOptions: model, voice mapping, key", () => {
  assert.deepEqual(gptLiveOptions({}, {}), { model: "gpt-live-1.1", voice: "marin" });
  assert.equal(gptLiveOptions({}, { GPT_LIVE_MODEL: " gpt-live-x " }).model, "gpt-live-x");
  assert.equal(gptLiveOptions({}, { GPT_LIVE_MODEL: "  " }).model, DEFAULT_GPT_LIVE_MODEL);
  assert.equal(gptLiveOptions({}, { OPENAI_API_KEY: " k " }).apiKey, "k");
  assert.ok(!("apiKey" in gptLiveOptions({}, { OPENAI_API_KEY: " " })), "a blank key is not sent");
  // The two names both lists hold keep their voice.
  assert.equal(gptLiveOptions({ voice: "marin" }, {}).voice, "marin");
  assert.equal(gptLiveOptions({ voice: "cedar" }, {}).voice, "cedar");
  // A GPT-Live name is kept (case-insensitive), even over the env override.
  assert.equal(gptLiveOptions({ voice: " Vesper " }, { GPT_LIVE_VOICE: "stone" }).voice, "vesper");
  // The env override beats the mapping.
  assert.equal(gptLiveOptions({ voice: "coral" }, { GPT_LIVE_VOICE: "stone" }).voice, "stone");
  // Other OpenAI voices by gender.
  for (const v of OPENAI_MALE_VOICES) assert.equal(gptLiveOptions({ voice: v }, {}).voice, "cedar", v);
  for (const v of ["coral", "sage", "shimmer", "nova"]) assert.equal(gptLiveOptions({ voice: v }, {}).voice, "marin", v);
  assert.equal(gptLiveOptions({ voice: "unknown" }, {}).voice, "marin");
  assert.equal(gptLiveOptions({ voice: null }, {}).voice, "marin");
  // Every voice it can return without an override is a GPT-Live voice.
  for (const v of ["marin", "cedar", "coral", "ash", "x", ...GPT_LIVE_VOICES]) assert.ok(GPT_LIVE_VOICES.has(gptLiveOptions({ voice: v }, {}).voice), v);
});

test("catalogue: one model row, offered to nobody, fr / en only", () => {
  assert.equal(DEFAULT_GPT_LIVE_MODEL, "gpt-live-1.1");
  assert.deepEqual(MODEL_DISPLAY[DEFAULT_GPT_LIVE_MODEL], { engine: "openai_live", supplier: "OpenAI", name: "GPT-Live", version: "1.1" });
  assert.deepEqual(modelDisplay("gpt-live-1.1"), { label: "OpenAI GPT-Live 1.1", known: true });
  assert.deepEqual(OFFERED_MODELS.openai_live, []);
  assert.deepEqual(offeredModels("openai_live"), []);
  assert.deepEqual(DEFAULT_ENGINE_LANGUAGES.openai_live, { "*": ["fr", "en"] });
  assert.ok(!DEFAULT_ENGINE_LANGUAGES.openai_live["*"]!.includes("he"), "never Hebrew");
  // The OpenAI engine's own rows are untouched.
  assert.deepEqual(DEFAULT_ENGINE_LANGUAGES.openai, { "*": ["fr", "en", "he"] });
  assert.deepEqual(offeredModels("openai"), ["gpt-realtime-2.1"]);
});

test("style: v0.6.0: every engine reads the openai preset column (no speed words); the contract has no GPT-Live column", () => {
  // v0.6.0 edit: was « GPT-Live reads xai's preset column ».
  for (const e of ["openai", "gemini", "xai", "openai_live"] as const) assert.equal(presetColumn(e), "openai");
  for (const presets of Object.values(VOICE_STYLE_PRESETS)) assert.deepEqual(Object.keys(presets).sort(), ["gemini", "openai", "xai"]);
  for (const s of Object.keys(VOICE_STYLE_PRESETS) as (keyof typeof VOICE_STYLE_PRESETS)[]) {
    assert.equal(presetSpeedWords(s, "openai_live"), "", s);
    assert.equal(presetToneWords(s, "openai_live"), VOICE_STYLE_PRESETS[s].openai.instruction, s);
  }
  const fast = { sampleStyle: "dynamic" as const };
  assert.equal(styleSpeedFactor(fast as never, "openai_live"), 1);
  assert.equal(styleInstructions(fast as never, "openai_live"), styleInstructions(fast as never, "openai"));
  assert.doesNotMatch(styleInstructions(fast as never, "openai_live"), /brisk/);
  // Presence control: the contract's own xai column does hold the speed words the text no longer carries.
  assert.match(VOICE_STYLE_PRESETS.dynamic.xai.instruction, /brisk/);
  assert.equal(maxStyleInstructionsLength("openai_live"), maxStyleInstructionsLength("xai"));
});

test("profile: the pace goes in the words on GPT-Live (as on Gemini; not on Grok, native speed); a GPT-Live voice override is read", () => {
  // v0.6.0 edit: the v2 pacing sentence in the call language; Grok gets none (native speed); OpenAI gets it too.
  const p = resolveVoiceProfile({ pace: "slow" });
  const ctx = { primaryLanguage: "fr" } as never;
  assert.equal(profileInstructions(p, "openai_live", ctx), profileInstructions(p, "gemini", ctx));
  assert.match(profileInstructions(p, "openai_live", ctx), /Parle un peu plus lentement/);
  assert.equal(profileInstructions(p, "xai", ctx), "", "Grok: native speed, no sentence");
  assert.match(profileInstructions(p, "openai", ctx), /Parle un peu plus lentement/, "OpenAI: the narrow factor + the sentence");
  assert.deepEqual(resolveVoiceProfile({ voiceOverrides: { openai_live: " stone " } }).voiceOverrides, { openai_live: "stone" });
  assert.deepEqual(resolveVoiceProfile({}).voiceOverrides, {}, "nothing added when absent");
});

test("the other engines: Grok's options unchanged (spot check; the golden replays cover every captured case)", () => {
  assert.deepEqual(grokOptions({ voice: "marin" }, {}), { model: "grok-voice-3.0", voice: "eve" });
  assert.deepEqual(grokOptions({ voice: "cedar" }, {}), { model: "grok-voice-3.0", voice: "rex" });
});
