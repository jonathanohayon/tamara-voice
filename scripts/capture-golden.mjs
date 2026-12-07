// Captures the golden fixture (test/fixtures/golden.json) by running the WEB
// app's own voice contract code, so the module can prove it behaves
// byte-identically. Run it against a scratch copy of the web repo that holds
// lib/voice/contract.ts, lib/voice/public.ts and lib/voice-profile.ts, with
// zod installed there (never commit anything into the web repo):
//
//   npx tsx scripts/capture-golden.mjs <web-copy-dir> <web-commit-sha> > test/fixtures/golden.json
//
// Mock data only: this repository is public.
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";

const [webDir, sha] = process.argv.slice(2);
if (!webDir || !sha) {
  console.error("usage: capture-golden.mjs <web-copy-dir> <web-commit-sha>");
  process.exit(2);
}
const load = (p) => import(pathToFileURL(resolve(webDir, p)).href);
const contract = await load("lib/voice/contract.ts");
const pub = await load("lib/voice/public.ts");
const profile = await load("lib/voice-profile.ts");

const D = contract.DEFAULT_VOICE;
const A = D.advanced;
const adv = (patch) => ({ ...D, advanced: { ...A, ...patch } });

const parseCases = [
  ["default voice", D],
  ["every voice field moved", {
    ...D, voiceId: "cedar", style: "calm", pace: "very_fast", patience: 5, bargeIn: false,
    keyTerms: ["Mock Salon", "Example"], pronunciations: [{ term: "Mock", sayAs: "mok" }],
    noiseReduction: 1, languageLock: true, engine: "xai",
    advanced: {
      ...A, speed: 1.13, model: "mock-model-1", languageHint: "he",
      voiceOverrides: { openai: "ash", gemini: "Kore", xai: "Mock" }, minInterruptionMs: 2000,
      idleHangupSec: 120, maxDurationMin: 60, fillers: false, speakingStyle: "Mock line.",
      openaiTurnMode: "semantic_vad", openaiEagerness: "high", openaiNoiseReduction: "far_field",
      openaiReasoning: "none", grokReasoning: "none",
    },
  }],
  ["strings are trimmed", { ...D, voiceId: "  coral  ", keyTerms: ["  Mock  "], advanced: { ...A, model: "  mock-model-2 " } }],
  ["speed at the low edge", adv({ speed: 0.25 })],
  ["speed above the range", adv({ speed: 4.01 })],
  ["patience too high", { ...D, patience: 6 }],
  ["patience zero", { ...D, patience: 0 }],
  ["patience not an integer", { ...D, patience: 2.5 }],
  ["unknown style", { ...D, style: "loud" }],
  ["unknown engine", { ...D, engine: "gpt" }],
  ["version 2", { ...D, version: 2 }],
  ["unknown top-level key", { ...D, extra: 1 }],
  ["unknown advanced key", adv({ extra: true })],
  ["unknown voice override engine", adv({ voiceOverrides: { mock: "x" } })],
  ["noise reduction zero", { ...D, noiseReduction: 0 }],
  ["empty voice id", { ...D, voiceId: "   " }],
  ["voice id too long", { ...D, voiceId: "x".repeat(41) }],
  ["speaking style too long", adv({ speakingStyle: "x".repeat(301) })],
  ["too many key terms", { ...D, keyTerms: Array.from({ length: 51 }, (_, i) => `t${i}`) }],
  ["pronunciation with an extra key", { ...D, pronunciations: [{ term: "a", sayAs: "b", x: 1 }] }],
  ["language hint outside the list", adv({ languageHint: "es" })],
  ["missing advanced", (() => { const { advanced, ...rest } = D; return rest; })()],
  ["idle hangup below 10", adv({ idleHangupSec: 5 })],
  ["null", null],
  ["a string", "voice"],
  ["a number", 42],
  ["an array", []],
  ["empty object", {}],
];

const custom = adv({ speed: 1.13 });
const mergeCases = [
  ["pace clears the custom speed", custom, { pace: "normal" }],
  ["pace with a speed keeps that speed", custom, { pace: "slow", advanced: { speed: 1.2 } }],
  ["another write keeps the custom speed", custom, { bargeIn: true }],
  ["advanced merges key by key", D, { advanced: { idleHangupSec: 60 } }],
  ["advanced value out of range", D, { advanced: { idleHangupSec: 5 } }],
  ["version in the patch is forced to 1", D, { version: 2, voiceId: "sage" }],
  ["unknown key in the patch", D, { extra: 1 }],
  ["advanced not an object is ignored", D, { advanced: "x", style: "dynamic" }],
  ["advanced replaced by null is ignored", D, { advanced: null }],
  ["voice overrides replaced whole", adv({ voiceOverrides: { gemini: "Kore" } }), { advanced: { voiceOverrides: { xai: "Mock" } } }],
  ["empty patch", D, {}],
  ["null patch", D, null],
  ["string patch", D, "x"],
  ["number patch", D, 7],
  ["array patch", D, []],
];

const golden = {
  capturedFrom: `web ${sha}`,
  constants: {
    VOICE_CONTRACT_VERSION: contract.VOICE_CONTRACT_VERSION,
    VOICE_IDS: contract.VOICE_IDS,
    VOICE_GENDER: contract.VOICE_GENDER,
    VOICE_ORDER: pub.VOICE_ORDER,
    VOICE_PACES: pub.VOICE_PACES,
    PACE_SPEED: pub.PACE_SPEED,
    VOICE_STYLES: contract.VOICE_STYLES,
    DEFAULT_VOICE_ID: contract.DEFAULT_VOICE_ID,
    DEFAULT_VOICE_STYLE: contract.DEFAULT_VOICE_STYLE,
    STYLE_SELECTOR_TENANT_VISIBLE: contract.STYLE_SELECTOR_TENANT_VISIBLE,
    RECOMMENDED_VOICE_IDS: pub.RECOMMENDED_VOICE_IDS,
    SAMPLE_LANGUAGES: pub.SAMPLE_LANGUAGES,
    VOICE_ENGINES: contract.VOICE_ENGINES,
    VOICE_FIELD_LEVEL: contract.VOICE_FIELD_LEVEL,
    VOICE_ADMIN_ONLY_FIELDS: contract.VOICE_ADMIN_ONLY_FIELDS,
    VOICE_STYLE_PRESETS: contract.VOICE_STYLE_PRESETS,
    PACES: profile.PACES,
    LANGUAGE_HINTS: profile.LANGUAGE_HINTS,
    OPENAI_TURN_MODES: profile.OPENAI_TURN_MODES,
    OPENAI_EAGERNESS: profile.OPENAI_EAGERNESS,
    OPENAI_NOISE: profile.OPENAI_NOISE,
    OPENAI_REASONING: profile.OPENAI_REASONING,
    GROK_REASONING: profile.GROK_REASONING,
    DEFAULT_VOICE_PROFILE: profile.DEFAULT_VOICE_PROFILE,
  },
  DEFAULT_VOICE: D,
  voiceContractRules: contract.voiceContractRules(),
  paceMode: [D, custom].map((v) => ({ input: v, output: contract.paceMode(v) })),
  parseVoice: parseCases.map(([name, input]) => ({ name, input, output: contract.parseVoice(input) })),
  mergeVoice: mergeCases.map(([name, stored, patch]) => ({ name, stored, patch, output: contract.mergeVoice(stored, patch) })),
};
process.stdout.write(JSON.stringify(golden, null, 2) + "\n");
