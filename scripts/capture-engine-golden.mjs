// Captures the engine golden fixture (test/fixtures/engine-golden.json) by
// running the CALL WORKER's own code (src/realtime-provider.ts and
// src/voice-profile.ts, with its @google/genai installed), so the module can
// prove it reproduces every output byte for byte. It also reads the web app's
// default engine languages and checks that the voice lists the worker mirrors
// agree with the web's voice catalogue (prints every difference).
//
// Run it against scratch copies (never write into either repo):
//   <worker-copy>  src/realtime-provider.ts, src/voice-profile.ts, package.json
//                  and a node_modules holding the worker's locked @google/genai
//   <web-copy>     lib/engine-languages.ts, lib/realtime-provider.ts,
//                  lib/realtime.ts, lib/voice/catalogue.ts, lib/voice/public.ts
//                  and a tsconfig.json mapping "@/*" to "./*"
//
//   TSX_TSCONFIG_PATH=<web-copy>/tsconfig.json npx tsx scripts/capture-engine-golden.mjs \
//     <worker-copy> <worker-sha> <web-copy> <web-sha> > test/fixtures/engine-golden.json
//
// Serialisation: JSON with two markers, so that nothing is lost silently:
// `undefined` (a value or an explicitly undefined key) becomes "[undefined]"
// and a Set becomes { "[Set]": [...its values in order] }. The golden test
// uses the same replacer. Mock data only: this repository is public.
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";
import { createRequire } from "node:module";

const [workerDir, workerSha, webDir, webSha] = process.argv.slice(2);
if (!workerDir || !workerSha || !webDir || !webSha) {
  console.error("usage: capture-engine-golden.mjs <worker-copy> <worker-sha> <web-copy> <web-sha>");
  process.exit(2);
}
const load = (dir, p) => import(pathToFileURL(resolve(dir, p)).href);
const rp = await load(workerDir, "src/realtime-provider.ts");
const vp = await load(workerDir, "src/voice-profile.ts");
const genai = createRequire(resolve(workerDir, "package.json"))("@google/genai");
const webLang = await load(webDir, "lib/engine-languages.ts");
const webProvider = await load(webDir, "lib/realtime-provider.ts");
const webCatalogue = await load(webDir, "lib/voice/catalogue.ts");
const webPublic = await load(webDir, "lib/voice/public.ts");

// ── Inputs ──────────────────────────────────────────────────────────────
const D = vp.DEFAULT_VOICE_PROFILE;
const P = (name, patch) => [name, { ...D, ...patch }];

const profiles = [
  P("default", {}),
  ...[1, 2, 3, 4, 5].map((t) => P(`turn sensitivity ${t}`, { turnSensitivity: t })),
  // Not reachable through resolveVoiceProfile, but the maps accept any number.
  P("turn sensitivity 0 (unvalidated)", { turnSensitivity: 0 }),
  P("turn sensitivity 6 (unvalidated)", { turnSensitivity: 6 }),
  P("turn sensitivity 2.5 (unvalidated)", { turnSensitivity: 2.5 }),
  P("barge-in off", { bargeIn: false }),
  P("barge-in off, sensitivity 1", { bargeIn: false, turnSensitivity: 1 }),
  P("barge-in off, sensitivity 5", { bargeIn: false, turnSensitivity: 5 }),
  P("pace slow", { pace: "slow" }),
  P("pace fast", { pace: "fast" }),
  P("pace unknown (unvalidated)", { pace: "warp" }),
  P("server vad, eagerness high (ignored)", { openaiEagerness: "high" }),
  ...["auto", "low", "medium", "high"].map((e) => P(`semantic vad, eagerness ${e}`, { openaiTurnMode: "semantic_vad", openaiEagerness: e })),
  P("semantic vad, barge-in off", { openaiTurnMode: "semantic_vad", bargeIn: false }),
  ...["off", "near_field", "far_field"].map((n) => P(`noise ${n}`, { openaiNoiseReduction: n })),
  ...["default", "none", "low", "medium", "high"].map((r) => P(`openai reasoning ${r}`, { openaiReasoning: r })),
  ...["high", "none"].map((r) => P(`grok reasoning ${r}`, { grokReasoning: r })),
  P("min interruption 0", { minInterruptionMs: 0 }),
  P("min interruption 900", { minInterruptionMs: 900 }),
  P("min interruption 2000", { minInterruptionMs: 2000 }),
  P("barge-in off at the default min interruption", { bargeIn: false, minInterruptionMs: 500 }),
  P("idle 10 s, max 1 min", { idleHangupSec: 10, maxDurationMin: 1 }),
  P("idle 120 s, max 60 min", { idleHangupSec: 120, maxDurationMin: 60 }),
  P("fillers off", { fillers: false }),
  P("speaking style", { speakingStyle: "Mock line." }),
  P("speaking style padded", { speakingStyle: "  Mock padded line.  " }),
  P("speaking style blank", { speakingStyle: "   " }),
  ...["auto", "fr", "he", "en"].map((l) => P(`language hint ${l}`, { languageHint: l })),
  ...["auto", "fr", "he", "en"].map((l) => P(`language lock, hint ${l}`, { languageLock: true, languageHint: l })),
  P("key terms", { keyTerms: ["Mock Salon", "Example"] }),
  P("pronunciations", { pronunciations: [{ term: "Mock", sayAs: "mok" }, { term: "Example", sayAs: "eg-ZAM-pul" }] }),
  P("voice overrides (unused by the maps)", { voiceOverrides: { gemini: "Leda", xai: "ara" } }),
  P("everything moved", {
    turnSensitivity: 1, bargeIn: false, minInterruptionMs: 900, idleHangupSec: 45, maxDurationMin: 10,
    pace: "fast", fillers: false, languageLock: true, languageHint: "fr", speakingStyle: "Mock line.",
    keyTerms: ["Mock Salon"], pronunciations: [{ term: "Mock", sayAs: "mok" }],
    openaiTurnMode: "semantic_vad", openaiEagerness: "low", openaiNoiseReduction: "far_field",
    openaiReasoning: "high", grokReasoning: "none",
  }),
];

const baseCtx = { model: "gpt-realtime-2", speed: 1.1, primaryLanguage: "he", webhookMode: false };
const C = (patch) => ({ ...baseCtx, ...patch });
// Every profile under two contexts.
const profileCtx = [C({}), C({ model: "gpt-realtime-2.1", speed: 1, primaryLanguage: "fr", webhookMode: true })];
// Every context under three profiles.
const ctxSweep = [
  ...["fr", "en", "he", "es", "xx", null, undefined, ""].flatMap((primaryLanguage) =>
    [false, true].map((webhookMode) => C({ primaryLanguage, webhookMode }))),
  ...["gpt-realtime-2", "gpt-realtime-2.1", "gpt-realtime-2.1-mini", "mock-model"].flatMap((model) =>
    [0.4, 0.5, 0.95, 1, 1.005, 1.1, 1.3, 1.5, 2].map((speed) => C({ model, speed }))),
];
const sweepProfiles = profiles.filter(([n]) => ["default", "pace slow", "everything moved"].includes(n));

const maps = (profile, ctx) => ({
  mapOpenAI: vp.mapOpenAI(profile, ctx),
  mapGemini: vp.mapGemini(profile, ctx),
  mapGrok: vp.mapGrok(profile, ctx),
  mapSession: vp.mapSession(profile),
  profileInstructions: Object.fromEntries(["openai", "gemini", "xai"].map((p) => [p, vp.profileInstructions(profile, p, ctx)])),
});
const mapRows = [
  ...profiles.flatMap(([name, profile]) => profileCtx.map((ctx) => ({ name, profile, ctx }))),
  ...sweepProfiles.flatMap(([name, profile]) => ctxSweep.map((ctx) => ({ name: `${name} (context sweep)`, profile, ctx }))),
].map((r) => ({ ...r, output: maps(r.profile, r.ctx) }));

const resolveCases = [
  ["undefined", undefined],
  ["null", null],
  ["a string", "profile"],
  ["a number", 3],
  ["an array", []],
  ["empty object", {}],
  ["the default", D],
  ["out of range and unknown values", { turnSensitivity: 9, pace: "warp", grokReasoning: "medium" }],
  ["every field moved", {
    turnSensitivity: 1, bargeIn: false, minInterruptionMs: 900, idleHangupSec: 45, maxDurationMin: 10,
    pace: "fast", fillers: false, languageLock: true, languageHint: "fr", speakingStyle: "Mock line.",
    keyTerms: ["Mock"], pronunciations: [{ term: "Mock", sayAs: "mok" }],
    openaiTurnMode: "semantic_vad", openaiEagerness: "low", openaiNoiseReduction: "far_field",
    openaiReasoning: "high", grokReasoning: "none", voiceOverrides: { xai: "ara", gemini: "" },
  }],
  ["turn sensitivity edges", { turnSensitivity: 5 }],
  ["turn sensitivity zero", { turnSensitivity: 0 }],
  ["turn sensitivity not an integer", { turnSensitivity: 2.5 }],
  ["turn sensitivity as a string", { turnSensitivity: "3" }],
  ["min interruption edges", { minInterruptionMs: 2000 }],
  ["min interruption too high", { minInterruptionMs: 2001 }],
  ["idle hangup too low", { idleHangupSec: 9 }],
  ["idle hangup max", { idleHangupSec: 120 }],
  ["max duration too high", { maxDurationMin: 61 }],
  ["language hint es (not in the list)", { languageHint: "es" }],
  ["language hint he", { languageHint: "he" }],
  ["pace very_slow (web-only value)", { pace: "very_slow" }],
  ["pace very_fast (web-only value)", { pace: "very_fast" }],
  ["booleans as strings", { bargeIn: "false", fillers: "no", languageLock: 1 }],
  ["key terms filtered", { keyTerms: ["  ", "Mock", 4, null, "  Example  "] }],
  ["key terms capped at 50", { keyTerms: Array.from({ length: 55 }, (_, i) => `t${i}`) }],
  ["key terms not an array", { keyTerms: "Mock" }],
  ["pronunciations filtered", { pronunciations: [{ term: "a", sayAs: "b", x: 1 }, { term: "c" }, null, { term: 1, sayAs: "d" }] }],
  ["pronunciations capped at 50", { pronunciations: Array.from({ length: 52 }, (_, i) => ({ term: `t${i}`, sayAs: `s${i}` })) }],
  ["speaking style capped at 300", { speakingStyle: "x".repeat(310) }],
  ["speaking style not a string", { speakingStyle: 7 }],
  ["voice overrides trimmed, blanks and unknown engines dropped", { voiceOverrides: { openai: " ash ", gemini: "  ", xai: 3, mock: "x" } }],
  ["voice overrides null", { voiceOverrides: null }],
  ["unknown key ignored", { extra: 1 }],
  ["eagerness unknown", { openaiEagerness: "max" }],
  ["noise unknown", { openaiNoiseReduction: "studio" }],
  ["reasoning unknown", { openaiReasoning: "max" }],
];

const OPENAI_VOICES = Object.keys(webPublic.VOICE_GENDER);
const tenantVoices = [
  ...OPENAI_VOICES, ...[...rp.GEMINI_VOICES], ...[...rp.GROK_VOICES],
  " marin ", "MARIN", "kore", "KORE", "Leo", " Rex ", "mock-voice", "", "   ", null, undefined,
];
const geminiEnvs = [
  {}, { GEMINI_VOICE: "Leda" }, { GEMINI_VOICE: " Leda " }, { GEMINI_VOICE: "  " },
  { GEMINI_LIVE_MODEL: "mock-live-model" }, { GEMINI_LIVE_MODEL: "  " },
  { GOOGLE_API_KEY: "mock-key" }, { GOOGLE_API_KEY: " mock-key " }, { GOOGLE_API_KEY: "  " },
  { GEMINI_VOICE: "Puck", GEMINI_LIVE_MODEL: " mock-live-model ", GOOGLE_API_KEY: "mock-key" },
];
const grokEnvs = [
  {}, { GROK_VOICE: "luna" }, { GROK_VOICE: " Luna " }, { GROK_VOICE: "  " },
  { GROK_VOICE_MODEL: "grok-voice-latest" }, { GROK_VOICE_MODEL: "  " },
  { XAI_API_KEY: "mock-key" }, { XAI_API_KEY: " mock-key " }, { XAI_API_KEY: "  " },
  { GROK_VOICE: "orion", GROK_VOICE_MODEL: " mock-voice-model ", XAI_API_KEY: "mock-key" },
];
const envVoices = ["marin", "cedar", "coral", "echo", "shimmer", "Aoede", "leo", undefined];
const languages = ["fr", "en", "he", "es", "xx", "HE", "", null, undefined];

const geminiCases = [
  ...tenantVoices.map((voice) => [{ voice, primaryLanguage: "he" }, {}]),
  ...languages.map((primaryLanguage) => [{ voice: "marin", primaryLanguage }, {}]),
  [{}, {}],
  ...geminiEnvs.flatMap((env) => envVoices.map((voice) => [{ voice }, env])),
];
const grokCases = [
  ...tenantVoices.map((voice) => [{ voice }, {}]),
  [{}, {}],
  ...grokEnvs.flatMap((env) => envVoices.map((voice) => [{ voice }, env])),
];

const providerConfigs = [undefined, null, "", "openai", "gemini", "xai", "GEMINI", " xai ", "something-else"];
const providerEnvs = [{}, { REALTIME_PROVIDER: " Gemini " }, { REALTIME_PROVIDER: "openai" }, { REALTIME_PROVIDER: "gemni" }, { REALTIME_PROVIDER: "" }, { REALTIME_PROVIDER: "XAI" }];
const keyEnvs = [
  {}, { GOOGLE_API_KEY: "k" }, { GOOGLE_API_KEY: "  " }, { XAI_API_KEY: "k" }, { XAI_API_KEY: "  " },
  { OPENAI_API_KEY: "" }, { GOOGLE_API_KEY: "k", XAI_API_KEY: "k" },
];
const models = ["gpt-realtime-2", "gpt-realtime-2.1", "gpt-realtime-2.1-mini", "gpt-realtime-2.10", "gpt-realtime", "mock-model", ""];
const providers = ["openai", "gemini", "xai"];

// ── Web / worker agreement on the values the worker mirrors ─────────────
const webNames = (engine) => webCatalogue.engineVoices(engine).map((v) => v.name);
const workerMale = OPENAI_VOICES.filter(
  (v) => !(v in rp.OPENAI_TO_GEMINI_VOICE) && rp.geminiLiveOptions({ voice: v }, {}).voice === rp.DEFAULT_GEMINI_MALE_VOICE,
);
const webMale = OPENAI_VOICES.filter((v) => !(v in rp.OPENAI_TO_GEMINI_VOICE) && webPublic.VOICE_GENDER[v] === "m");
const webGender = (engine, name) => webCatalogue.engineVoices(engine).find((v) => v.name === name)?.gender ?? null;
const comparisons = [
  ["GEMINI_VOICES = the web catalogue's Gemini names, in order", [...rp.GEMINI_VOICES], webNames("gemini")],
  ["GROK_VOICES = the web catalogue's Grok names, in order", [...rp.GROK_VOICES], webNames("xai")],
  ["OPENAI_MALE_VOICES (by behaviour) = the web's male OpenAI voices outside the mapping", workerMale, webMale],
  ["DEFAULT_GEMINI_LIVE_MODEL = the web's REALTIME_PROVIDER_MODEL.gemini", rp.DEFAULT_GEMINI_LIVE_MODEL, webProvider.REALTIME_PROVIDER_MODEL.gemini],
  ["DEFAULT_GROK_VOICE_MODEL = the web's REALTIME_PROVIDER_MODEL.xai", rp.DEFAULT_GROK_VOICE_MODEL, webProvider.REALTIME_PROVIDER_MODEL.xai],
  ["OPENAI_TO_GEMINI_VOICE keeps the web's gender", Object.entries(rp.OPENAI_TO_GEMINI_VOICE).map(([o, g]) => [o, webGender("gemini", g)]), Object.keys(rp.OPENAI_TO_GEMINI_VOICE).map((o) => [o, webPublic.VOICE_GENDER[o]])],
  ["OPENAI_TO_GROK_VOICE keeps the web's gender", Object.entries(rp.OPENAI_TO_GROK_VOICE).map(([o, g]) => [o, webGender("xai", g)]), Object.keys(rp.OPENAI_TO_GROK_VOICE).map((o) => [o, webPublic.VOICE_GENDER[o]])],
  ["Gemini gender defaults keep the web's gender", [webGender("gemini", rp.DEFAULT_GEMINI_VOICE), webGender("gemini", rp.DEFAULT_GEMINI_MALE_VOICE)], ["f", "m"]],
].map(([check, worker, web]) => {
  const agree = JSON.stringify(worker) === JSON.stringify(web);
  if (!agree) console.error(`DISAGREEMENT: ${check}\n  worker: ${JSON.stringify(worker)}\n  web:    ${JSON.stringify(web)}`);
  return { check, agree };
});

// ── Capture ─────────────────────────────────────────────────────────────
const golden = {
  capturedFrom: { worker: workerSha, web: webSha },
  webWorkerAgreement: comparisons,
  constants: {
    DEFAULT_GEMINI_LIVE_MODEL: rp.DEFAULT_GEMINI_LIVE_MODEL,
    DEFAULT_GEMINI_VOICE: rp.DEFAULT_GEMINI_VOICE,
    GEMINI_VOICES: rp.GEMINI_VOICES,
    OPENAI_TO_GEMINI_VOICE: rp.OPENAI_TO_GEMINI_VOICE,
    DEFAULT_GEMINI_MALE_VOICE: rp.DEFAULT_GEMINI_MALE_VOICE,
    DEFAULT_GROK_VOICE_MODEL: rp.DEFAULT_GROK_VOICE_MODEL,
    OPENAI_TO_GROK_VOICE: rp.OPENAI_TO_GROK_VOICE,
    GROK_VOICES: rp.GROK_VOICES,
  },
  engineLanguages: {
    ANY_MODEL: webLang.ANY_MODEL,
    DEFAULT_ENGINE_LANGUAGES: webLang.DEFAULT_ENGINE_LANGUAGES,
  },
  geminiEnums: {
    StartSensitivity: { ...genai.StartSensitivity },
    EndSensitivity: { ...genai.EndSensitivity },
    ActivityHandling: { ...genai.ActivityHandling },
  },
  DEFAULT_VOICE_PROFILE: D,
  resolveVoiceProfile: resolveCases.map(([name, input]) => ({ name, input, output: vp.resolveVoiceProfile(input) })),
  maps: mapRows,
  geminiLiveOptions: geminiCases.map(([cfg, env]) => ({ cfg, env, output: rp.geminiLiveOptions(cfg, env) })),
  grokOptions: grokCases.map(([cfg, env]) => ({ cfg, env, output: rp.grokOptions(cfg, env) })),
  resolveRealtimeProvider: providerConfigs.flatMap((configProvider) =>
    providerEnvs.map((env) => ({ configProvider, env, output: rp.resolveRealtimeProvider(configProvider, env) }))),
  withKeyFallback: providers.flatMap((provider) =>
    keyEnvs.map((env) => ({ provider, env, output: rp.withKeyFallback(provider, env) }))),
  openaiReasoning: models.map((model) => ({ model, output: rp.openaiReasoning(model) })),
  providerLanguageWarning: providers.flatMap((provider) =>
    languages.map((primaryLanguage) => ({ provider, primaryLanguage, output: rp.providerLanguageWarning(provider, primaryLanguage) }))),
};

const replacer = (_key, value) =>
  value === undefined ? "[undefined]" : value instanceof Set ? { "[Set]": [...value] } : value;
process.stdout.write(JSON.stringify(golden, replacer, 2) + "\n");
