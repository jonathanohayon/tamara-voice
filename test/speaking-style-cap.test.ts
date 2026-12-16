// The cap on the SERVED speakingStyle (v0.4.1). The web serves
// [styleInstructions, languageInstructions, the admin's text] joined by a
// space, the admin's text capped at ADMIN_STYLE_MAX. resolveVoiceProfile caps
// the whole at SPEAKING_STYLE_MAX = ADMIN_STYLE_MAX + 1 + MAX_MODULE_STYLE_LENGTH,
// so the module's own sentences are never cut.

import assert from "node:assert/strict";
import { test } from "node:test";

import {
  ADMIN_STYLE_MAX,
  V050_SPEAKING_STYLE_MAX,
  languageInstructions,
  MAX_LANGUAGE_INSTRUCTIONS_LENGTH,
  MAX_MODULE_STYLE_LENGTH,
  maxStyleInstructionsLength,
  resolveVoiceProfile,
  SPEAKING_STYLE_MAX,
  STYLE_ENGINES,
  STYLE_SENTENCES,
  styleInstructions,
  type RealtimeProvider,
} from "../src/engine/index.js";
import { DEFAULT_VOICE, parseVoice } from "../src/profile/contract.js";
import { VOICE_STYLES, type VoiceStyle } from "../src/profile/public.js";
import { CALL_LANGUAGES, STYLE_STOPS, type StyleStop } from "../src/profile/style.js";

type Input = Parameters<typeof styleInstructions>[0];

/** Every input styleInstructions can be given: preset × 3 stops × presetSpeed × presetTone. */
function* everyStyleInput(): Generator<Input> {
  const stops: (StyleStop | undefined)[] = [undefined, ...STYLE_STOPS];
  const presets: (VoiceStyle | undefined)[] = [undefined, ...VOICE_STYLES];
  for (const sampleStyle of VOICE_STYLES)
    for (const speed of stops)
      for (const warmth of stops)
        for (const emotion of stops)
          for (const presetSpeed of presets)
            for (const presetTone of presets)
              yield { sampleStyle, style: { speed, warmth, emotion }, presetSpeed, presetTone };
}

/** The longest styleInstructions text on `engine`, by brute force. */
function bruteLongest(engine: RealtimeProvider): string {
  let best = "";
  for (const input of everyStyleInput()) {
    const t = styleInstructions(input, engine);
    if (t.length > best.length) best = t;
  }
  return best;
}

const longestLanguage = CALL_LANGUAGES.map((l) => languageInstructions({ language: { preferred: l }, languageLock: false })).reduce(
  (a, b) => (b.length > a.length ? b : a),
  "",
);

/** The served speakingStyle, joined as the web does. */
const served = (...parts: string[]) => parts.filter((p) => p !== "").join(" ");

/** v0.4.0's reading of speakingStyle. */
const v040 = (v: unknown) => (typeof v === "string" ? v.slice(0, 300) : "");

test("the constants: ADMIN_STYLE_MAX is 300; SPEAKING_STYLE_MAX = max(300 + 1 + the module's computed maximum, v0.5.0's 678): caps never shrink", () => {
  // v0.6.0 (declared edit): the cap never goes below its v0.5.0 value (an old web + a new worker never cut text).
  assert.equal(ADMIN_STYLE_MAX, 300);
  assert.equal(
    MAX_MODULE_STYLE_LENGTH,
    Math.max(...STYLE_ENGINES.map(maxStyleInstructionsLength)) + 1 + MAX_LANGUAGE_INSTRUCTIONS_LENGTH,
  );
  assert.equal(V050_SPEAKING_STYLE_MAX, 678);
  assert.equal(SPEAKING_STYLE_MAX, Math.max(ADMIN_STYLE_MAX + 1 + MAX_MODULE_STYLE_LENGTH, 678));
  assert.ok(SPEAKING_STYLE_MAX >= 678, "never below v0.5.0");
  assert.equal(MAX_LANGUAGE_INSTRUCTIONS_LENGTH, 113, "pinned at its v0.5.0 value");
  assert.deepEqual([...STYLE_ENGINES].sort(), ["gemini", "openai", "openai_live", "xai"]);
});

test("ADMIN_STYLE_MAX equals the contract's limit on the admin's speakingStyle", () => {
  const withStyle = (s: string) => ({ ...DEFAULT_VOICE, advanced: { ...DEFAULT_VOICE.advanced, speakingStyle: s } });
  assert.equal(parseVoice(withStyle("a".repeat(ADMIN_STYLE_MAX))).ok, true);
  assert.equal(parseVoice(withStyle("a".repeat(ADMIN_STYLE_MAX + 1))).ok, false);
});

test("(d) the computed maximum is the real maximum: no input exceeds it, one reaches it (every engine)", () => {
  for (const engine of STYLE_ENGINES) {
    const max = maxStyleInstructionsLength(engine);
    const longest = bruteLongest(engine);
    assert.equal(longest.length, max, `${engine}: the brute-force longest text reaches the computed maximum`);
  }
  // v0.6.0 (declared edit): languageInstructions is "" for every input (the rule is in the prompt's block).
  for (const l of CALL_LANGUAGES) {
    for (const lock of [false, true]) assert.equal(languageInstructions({ language: { preferred: l }, languageLock: lock }), "");
  }
  assert.equal(longestLanguage, "");
  assert.equal(languageInstructions({ language: {}, languageLock: false }), "");
});

test("(a) the maximum served text is kept WHOLE on every engine, every module sentence present; an old web's 678 too", () => {
  const admin = "a".repeat(ADMIN_STYLE_MAX);
  for (const engine of STYLE_ENGINES) {
    const style = bruteLongest(engine);
    const text = served(style, longestLanguage, admin);
    assert.ok(text.length <= SPEAKING_STYLE_MAX, `${engine}: ${text.length} <= ${SPEAKING_STYLE_MAX}`);
    const out = resolveVoiceProfile({ speakingStyle: text }).speakingStyle;
    assert.equal(out, text, `${engine}: kept whole`);
    assert.ok(out.startsWith(style), `${engine}: the style sentences`);
    assert.ok(out.endsWith(admin), `${engine}: the admin's whole text`);
  }
  // v0.6.0 (declared edit): an OLD web's longest served text (v0.5.0's cap, 678) is kept whole by a new worker.
  const old = "o".repeat(678);
  assert.equal(resolveVoiceProfile({ speakingStyle: old }).speakingStyle, old);
});

test("(a) three sliders off the middle: every tone sentence survives on gemini and xai; no speed sentence in the text (v0.6.0)", () => {
  // v0.6.0 (declared edit): the speed and language sentences are no longer in the served style.
  const admin = "b".repeat(ADMIN_STYLE_MAX);
  for (const engine of ["gemini", "xai"] as const) {
    for (const lang of CALL_LANGUAGES) {
      const style = styleInstructions({ sampleStyle: "warm", style: { speed: 3, warmth: 0, emotion: 0 } }, engine);
      const language = languageInstructions({ language: { preferred: lang }, languageLock: false });
      const text = served(style, language, admin);
      const out = resolveVoiceProfile({ speakingStyle: text }).speakingStyle;
      assert.equal(out, text);
      for (const s of [STYLE_SENTENCES.warmth[0], STYLE_SENTENCES.emotion[0]]) assert.ok(out.includes(s), `${engine}/${lang}: ${s}`);
      assert.ok(!out.includes(STYLE_SENTENCES.speed[3]), `${engine}/${lang}: no speed sentence`);
    }
  }
});

test("(b) a text longer than SPEAKING_STYLE_MAX is cut at SPEAKING_STYLE_MAX", () => {
  for (const extra of [1, 2, 50, 1000]) {
    const text = "z".repeat(SPEAKING_STYLE_MAX - 3) + "end" + "y".repeat(extra);
    const out = resolveVoiceProfile({ speakingStyle: text }).speakingStyle;
    assert.equal(out.length, SPEAKING_STYLE_MAX);
    assert.equal(out, text.slice(0, SPEAKING_STYLE_MAX));
    assert.ok(out.endsWith("end"));
  }
  const exact = "q".repeat(SPEAKING_STYLE_MAX);
  assert.equal(resolveVoiceProfile({ speakingStyle: exact }).speakingStyle, exact);
});

test("(c) any value of at most 300 characters reads byte-identically to v0.4.0", () => {
  const values: unknown[] = [
    "",
    " ",
    "   ",
    "Mock line.",
    "  Mock padded line.  ",
    "x".repeat(299),
    "x".repeat(300),
    "é".repeat(300),
    "שלום ".repeat(60),
    `${STYLE_SENTENCES.warmth[3]} Mock line.`,
    7,
    null,
    undefined,
    ["a"],
    { a: 1 },
  ];
  for (const engine of STYLE_ENGINES) {
    for (const input of everyStyleInput()) {
      const t = styleInstructions(input, engine);
      if (t.length <= 300) values.push(t);
    }
  }
  for (const v of values) {
    assert.ok(typeof v !== "string" || v.length <= 300);
    const now = resolveVoiceProfile({ speakingStyle: v });
    assert.equal(now.speakingStyle, v040(v), JSON.stringify(v));
    // Every other field is untouched by the speakingStyle value.
    assert.deepEqual({ ...now, speakingStyle: "" }, { ...resolveVoiceProfile({}), speakingStyle: "" });
  }
  assert.equal(resolveVoiceProfile(undefined).speakingStyle, "");
});
