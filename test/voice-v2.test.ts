// Voice v2 (v0.6.0): per-engine speed, the language rule, the holding phrase,
// the turn controls, the turn timing, Grok native, GPT-Live voices by
// language, Gemini 4 Live. Expected values are written out here (bands,
// curves) or in ./support/spec-wording.ts (the approved wording, verbatim):
// never read from src/, so a typo or a moved constant is caught.
// Mock data only: this repository is public.

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

import { DEFAULT_GEMINI_LIVE_MODEL, GPT_LIVE_VOICES, MODEL_DISPLAY, OPENAI_MALE_VOICES } from "../src/catalogue/index.js";
import {
  clampOpenaiSpeed,
  DEFAULT_VOICE_PROFILE as D,
  FILLERS_OFF,
  FILLERS_OFF_WITH_HOLDING,
  GEMINI_CONTEXT_COMPRESSION,
  GEMINI_VAD_BY_LEVEL,
  geminiLiveOptions,
  geminiLockLine,
  GPT_LIVE_VOICE_BY_LANGUAGE,
  gptLiveOptions,
  GROK_SPEED_BY_STOP,
  grokNative,
  HOLDING_PHRASES,
  holdingLine,
  holdingPhrase,
  LANGUAGE_NAMES,
  languageRule,
  LEGACY_VAD_BY_LEVEL,
  mapGemini,
  mapGrok,
  mapOpenAI,
  OPENAI_SPEED_BAND,
  OPENAI_SPEED_BY_STOP,
  OPENAI_VAD_BY_LEVEL,
  openaiVoiceGender,
  PACING_SENTENCES,
  PACING_WORD_ENGINES,
  profileInstructions,
  resolveVoiceProfile,
  SLOW_TOOLS,
  SPEED_BY_ENGINE,
  speedFor,
  VAD_BY_LEVEL,
  type MapContext,
  type RealtimeProvider,
  type VoiceProfile,
} from "../src/engine/index.js";
import { TURN_CONTROLS, turnControls } from "../src/ui-core/voice-style.js";
import { fill, SPEC_GEMINI_LOCK, SPEC_HOLD, SPEC_LOCK, SPEC_NAMES, SPEC_PACING, SPEC_REPLACED_STOP0, SPEC_STOP2, SPEC_SWITCH } from "./support/spec-wording.js";

const ENGINES: RealtimeProvider[] = ["openai", "gemini", "xai", "openai_live"];
const STOPS = [0, 1, 2, 3, 4] as const;
const PACES = ["very_slow", "slow", "normal", "fast", "very_fast"] as const;
const LANGS = ["fr", "en", "he"] as const;
const ctx = (o: Partial<MapContext> = {}): MapContext => ({ model: "gpt-realtime-2", speed: 1, primaryLanguage: "fr", webhookMode: false, ...o });
const prof = (o: Partial<VoiceProfile> = {}): VoiceProfile => ({ ...D, ...o });

// Expected bands (spec § (1), « Bands »), written out.
const GROK = { 0: 0.85, 1: 0.93, 2: 1.0, 3: 1.15, 4: 1.35 } as const;
const OPENAI = { 0: 0.9, 1: 0.95, 2: 1.0, 3: 1.05, 4: 1.1 } as const;

// ── (1) speed ────────────────────────────────────────────────────────────

test("speed: the bands are the named constants, in ONE place (SPEED_BY_ENGINE)", () => {
  assert.deepEqual({ ...GROK_SPEED_BY_STOP }, GROK);
  assert.deepEqual({ ...OPENAI_SPEED_BY_STOP }, OPENAI);
  assert.deepEqual([...OPENAI_SPEED_BAND], [0.9, 1.1]);
  assert.equal(SPEED_BY_ENGINE.xai, GROK_SPEED_BY_STOP);
  assert.equal(SPEED_BY_ENGINE.openai, OPENAI_SPEED_BY_STOP);
  assert.equal(SPEED_BY_ENGINE.gemini, null);
  assert.equal(SPEED_BY_ENGINE.openai_live, null);
  assert.deepEqual([...PACING_WORD_ENGINES].sort(), ["gemini", "openai", "openai_live"]);
  // Every OpenAI stop sits inside its band.
  for (const s of STOPS) assert.ok(OPENAI_SPEED_BY_STOP[s] >= 0.9 && OPENAI_SPEED_BY_STOP[s] <= 1.1);
});

test("speed: speedFor on every stop × engine × language (+ an unknown language → en)", () => {
  for (const engine of ENGINES) {
    for (const stop of STOPS) {
      for (const lang of [...LANGS, "es", "", null, undefined, "HE"]) {
        const r = speedFor(engine, stop, lang);
        const label = `${engine} stop ${stop} ${String(lang)}`;
        const factor = engine === "openai" ? OPENAI[stop] : engine === "xai" ? GROK[stop] : null;
        assert.equal(r.factor, factor, `${label}: factor`);
        const block = lang === "fr" || lang === "en" || lang === "he" ? lang : "en";
        const sentence = stop === 2 || engine === "xai" ? "" : SPEC_PACING[block][stop];
        assert.equal(r.sentence, sentence, `${label}: sentence`);
      }
    }
  }
  // An unknown stop reads as the middle one.
  assert.deepEqual(speedFor("openai", 7 as never, "fr"), { factor: 1, sentence: "" });
});

test("speed: the wording is block A verbatim, stop 0 = the approved text; the replaced stop 0 and stop 2 are never emitted", () => {
  for (const l of LANGS) {
    assert.deepEqual({ ...PACING_SENTENCES[l] }, SPEC_PACING[l], l);
    assert.deepEqual(Object.keys(PACING_SENTENCES[l]), ["0", "1", "3", "4"], `${l}: no stop 2`);
  }
  const all = JSON.stringify(PACING_SENTENCES);
  for (const l of LANGS) {
    assert.ok(!all.includes(SPEC_REPLACED_STOP0[l]), `${l}: the replaced stop 0 is gone`);
    assert.ok(!all.includes(SPEC_STOP2[l]), `${l}: stop 2 sends nothing`);
  }
});

test("speed: mapOpenAI = clamp(base × the stop's speed) into [0.9, 1.1]; mapGrok sends the stop's speed, never × base", () => {
  for (const [i, pace] of PACES.entries()) {
    for (const base of [0.5, 0.9, 1, 1.1, 1.3, 1.5]) {
      const want = Math.min(1.1, Math.max(0.9, Math.round(base * OPENAI[i as 0] * 100) / 100));
      assert.equal(mapOpenAI(prof({ pace }), ctx({ speed: base })).speed, want, `${pace} × ${base}`);
      assert.equal(mapGrok(prof({ pace }), ctx({ speed: base })).speed, i === 2 ? undefined : GROK[i as 0], `grok ${pace} × ${base}: the base is ignored`);
    }
  }
  // Q8: a legacy 1.3 base at the middle stop is clamped to 1.1 (the stored value is untouched).
  assert.equal(mapOpenAI(prof(), ctx({ speed: 1.3 })).speed, 1.1);
  assert.equal(mapOpenAI(prof(), ctx({ speed: 0.5 })).speed, 0.9);
  assert.equal(clampOpenaiSpeed(Number.NaN), 1, "a non-number base never reaches the API");
  // Gemini / GPT-Live: no number at all.
  assert.ok(!("speed" in mapGemini(prof({ pace: "fast" }), ctx())));
});

test("speed: STOP 2 is byte-identical to v0.5.0 on every engine (the call-path proof)", () => {
  // v0.5.0 at pace normal: OpenAI speed = clampSpeed(base × 1) in [0.5, 1.5]; Grok: nothing;
  // the voice-profile block empty for the default profile.
  for (const base of [0.9, 0.95, 1, 1.05, 1.1]) assert.equal(mapOpenAI(prof(), ctx({ speed: base })).speed, base, `base ${base}`);
  for (const engine of ENGINES) {
    for (const lang of [...LANGS, "es"]) {
      const c = ctx({ primaryLanguage: lang });
      assert.equal(profileInstructions(prof(), engine, c), "", `${engine} ${lang}: empty block`);
      assert.equal(speedFor(engine, 2, lang).sentence, "", `${engine} ${lang}: no sentence`);
      // With other lines present, still no pace line.
      const other = profileInstructions(prof({ fillers: false }), engine, c);
      assert.equal(other, `### Voice profile\n${FILLERS_OFF}`, `${engine} ${lang}: only the fillers line`);
    }
  }
  // Grok at the middle stop: v0.5.0's payload byte for byte (NO speed key), for every base and lock / barge-in shape.
  for (const base of [0.5, 1, 1.3]) {
    for (const o of [{}, { bargeIn: false }, { turnSensitivity: 1 }, { grokReasoning: "none" as const }]) {
      const g = mapGrok(prof(o), ctx({ speed: base }));
      assert.ok(!("speed" in g), `stop 2 ${JSON.stringify(o)} × ${base}: no speed key`);
    }
  }
  assert.equal(JSON.stringify(mapGrok(prof(), ctx())), "{}", "the default Grok payload is v0.5.0's {}");
  // Presence control: off the middle the key IS there (stop 4 = 1.35, stop 0 = 0.85).
  assert.equal(mapGrok(prof({ pace: "very_fast" }), ctx()).speed, 1.35);
  assert.equal(mapGrok(prof({ pace: "very_slow" }), ctx()).speed, 0.85);
  // Presence control: off the middle the sentence IS emitted (the sensor sees one).
  assert.match(profileInstructions(prof({ pace: "fast" }), "gemini", ctx()), /Parle un peu plus vite/);
});

test("speed: resolveVoiceProfile keeps the 5 paces (the worker reads very_slow / very_fast now)", () => {
  for (const pace of PACES) assert.equal(resolveVoiceProfile({ pace }).pace, pace);
  assert.equal(resolveVoiceProfile({ pace: "warp" }).pace, "normal");
});

// ── (4) the language rule ───────────────────────────────────────────────

test("language rule: block B verbatim, 3 prompt languages × (switch, lock) × (2 or 3 supported)", () => {
  for (const lang of LANGS) {
    for (const call of LANGS) {
      for (const supported of [["fr", "en"], ["fr", "en", "he"]]) {
        const name = SPEC_NAMES[lang][call];
        const list = supported.map((s) => SPEC_NAMES[lang][s as "fr"]).join(", ");
        assert.equal(languageRule({ call, supported, lock: false, lang }), SPEC_SWITCH[lang].map((t) => fill(t, name, list)).join("\n"), `${lang}/${call}/${supported}`);
        assert.equal(languageRule({ call, supported, lock: true, lang }), SPEC_LOCK[lang].map((t) => fill(t, name)).join("\n"), `${lang}/${call} lock`);
      }
    }
  }
  assert.deepEqual(LANGUAGE_NAMES, SPEC_NAMES);
});

test("language rule: the Hebrew lock sentence is EXACTLY the approved one (pinned verbatim)", () => {
  assert.equal(
    languageRule({ call: "he", supported: ["he"], lock: true, lang: "he" }).split("\n")[1],
    "- אם המתקשר/ת מדבר/ת בשפה אחרת או מבקש/ת לעבור שפה, יש לומר פעם אחת, בנימוס, שאפשר לענות רק בעברית, ולהמשיך בעברית.",
  );
  assert.equal(
    languageRule({ call: "en", supported: ["en"], lock: true, lang: "en" }).split("\n")[1],
    "- If the caller speaks another language or asks you to switch, tell them once, politely, that you can only answer in English, then continue in English.",
  );
});

test("language rule: names, accents and single words never switch (the lines are present)", () => {
  const fr = languageRule({ call: "fr", supported: ["fr", "en"], lock: false, lang: "fr" });
  for (const w of ["nom", "accent", "mot isolé"]) assert.ok(fr.includes(w), w);
  const en = languageRule({ call: "fr", supported: ["fr", "en"], lock: false, lang: "en" });
  for (const w of ["a name", "an accent", "a single word"]) assert.ok(en.includes(w), w);
  const he = languageRule({ call: "fr", supported: ["fr", "en"], lock: false, lang: "he" });
  for (const w of ["שם", "מבטא", "מילה בודדת"]) assert.ok(he.includes(w), w);
  // Absent from the lock variant (sensor: the switch variant above has them).
  assert.ok(!languageRule({ call: "fr", supported: [], lock: true, lang: "fr" }).includes("mot isolé"));
});

test("language rule: inputs: unknown prompt language → en; supported filtered / de-duplicated / defaulted; unknown call → \"\"", () => {
  assert.equal(languageRule({ call: "fr", supported: ["fr"], lock: false, lang: "es" }), languageRule({ call: "fr", supported: ["fr"], lock: false, lang: "en" }));
  assert.ok(languageRule({ call: "fr", supported: ["fr", "es", "fr", "he"], lock: false, lang: "en" }).includes("only to: French, Hebrew."));
  assert.ok(languageRule({ call: "he", supported: [], lock: false, lang: "en" }).includes("only to: Hebrew."));
  assert.equal(languageRule({ call: "es", supported: ["fr"], lock: false, lang: "fr" }), "");
});

test("language rule: the worker's lock line = block B's lock in the call language (or ctx.promptLanguage); Google's capitals line on gemini ONLY", () => {
  for (const call of LANGS) {
    for (const engine of ENGINES) {
      const text = profileInstructions(prof({ languageLock: true }), engine, ctx({ primaryLanguage: call }));
      const name = SPEC_NAMES[call][call];
      const lock = SPEC_LOCK[call].map((t, i) => (i === 0 ? `- ${fill(t, name)}` : `  ${fill(t, name)}`));
      const google = `- ${SPEC_GEMINI_LOCK.split("{CALL_EN}").join(SPEC_NAMES.en[call].toUpperCase())}`;
      assert.equal(text, ["### Voice profile", ...lock, ...(engine === "gemini" ? [google] : [])].join("\n"), `${engine} ${call}`);
    }
  }
  assert.equal(geminiLockLine("fr"), "RESPOND IN FRENCH. YOU MUST RESPOND UNMISTAKABLY IN FRENCH.");
  // The prompt's language (decision Q10) when the worker passes it.
  assert.match(profileInstructions(prof({ languageLock: true }), "openai", ctx({ primaryLanguage: "he", promptLanguage: "fr" })), /Langue : parle uniquement en hébreu/);
  // A call language outside fr / en / he: v0.5.0's line.
  assert.equal(profileInstructions(prof({ languageLock: true }), "openai", ctx({ primaryLanguage: "es" })), "### Voice profile\n- Always answer in es, even if the caller switches language.");
});

// ── (b) the holding phrase ──────────────────────────────────────────────

test("holding phrase: block C verbatim, gendered Hebrew by the voice; the worker's STALL wording", () => {
  assert.equal(holdingPhrase("fr", "f"), SPEC_HOLD.fr);
  assert.equal(holdingPhrase("fr", "m"), SPEC_HOLD.fr);
  assert.equal(holdingPhrase("en", "m"), SPEC_HOLD.en);
  assert.equal(holdingPhrase("he", "f"), SPEC_HOLD.he.f);
  assert.equal(holdingPhrase("he", "m"), SPEC_HOLD.he.m);
  assert.equal(holdingPhrase("he", undefined), SPEC_HOLD.he.f, "absent gender = the persona's (female)");
  assert.equal(holdingPhrase("es", "f"), SPEC_HOLD.en);
  // The worker's existing STALL line (src/agent-webhook.ts), same words: one wording everywhere.
  const STALL = { fr: "Un instant, je vérifie.", he: "רגע אחד, אני בודקת.", en: "One moment, let me check." };
  for (const l of LANGS) assert.equal(HOLDING_PHRASES[l].f, STALL[l]);
  assert.equal(openaiVoiceGender("cedar"), "m");
  for (const v of OPENAI_MALE_VOICES) assert.equal(openaiVoiceGender(v), "m");
  for (const v of ["marin", "coral", "", null, undefined]) assert.equal(openaiVoiceGender(v), "f");
});

test("holding phrase: the line only with slow tools, per engine wording (GPT-Live: delegation policy); fillers line", () => {
  for (const engine of ENGINES) {
    for (const lang of LANGS) {
      const c = ctx({ primaryLanguage: lang, slowTools: true, voiceGender: "m" });
      const text = profileInstructions(prof(), engine, c);
      const hold = lang === "he" ? SPEC_HOLD.he.m : SPEC_HOLD[lang];
      assert.equal(text, `### Voice profile\n${holdingLine(engine, lang, "m")}`);
      assert.ok(text.includes(`« ${hold} »`), `${engine} ${lang}`);
      assert.ok(text.includes(engine === "openai_live" ? "- Delegation policy: before you delegate" : "- Before a slow lookup"), engine);
      assert.ok(text.includes("never twice in a row"), "the approved once-per-lookup rule");
      // No slow tools: no line (byte-identical), sensor = the line above.
      assert.equal(profileInstructions(prof(), engine, ctx({ primaryLanguage: lang })), "");
      assert.equal(profileInstructions(prof(), engine, ctx({ primaryLanguage: lang, slowTools: false })), "");
    }
    // fillers off: the exception line only with the holding line; without: v0.5.0's line.
    assert.ok(profileInstructions(prof({ fillers: false }), engine, ctx({ slowTools: true })).includes(FILLERS_OFF_WITH_HOLDING));
    assert.equal(profileInstructions(prof({ fillers: false }), engine, ctx()), `### Voice profile\n${FILLERS_OFF}`);
  }
  assert.equal(FILLERS_OFF, '- Never use filler phrases ("let me check", "one moment"): answer directly.', "v0.5.0's line");
  assert.deepEqual([...SLOW_TOOLS], ["list_available_dates", "check_availability", "book_appointment", "find_appointment", "cancel_appointment", "reschedule_appointment", "record_order"]);
});

// ── (5b) the turn controls ──────────────────────────────────────────────

test("turn controls: the capability table; unknown / auto → all shown (fail-open)", () => {
  assert.deepEqual(turnControls("openai"), { patience: true, bargeIn: true, minInterruption: true });
  assert.deepEqual(turnControls("gemini"), { patience: true, bargeIn: true, minInterruption: true });
  assert.deepEqual(turnControls("xai"), { patience: false, bargeIn: true, minInterruption: true });
  assert.deepEqual(turnControls("openai_live"), { patience: false, bargeIn: false, minInterruption: false });
  for (const bad of ["auto", undefined, null, "", "OPENAI_LIVE", "toString", "__proto__", 3]) {
    assert.deepEqual(turnControls(bad), { patience: true, bargeIn: true, minInterruption: true }, String(bad));
  }
  assert.deepEqual(Object.keys(TURN_CONTROLS).sort(), ["gemini", "openai", "openai_live", "xai"]);
  // A hidden control's stored value still maps (Grok patience 1: today's table).
  assert.deepEqual(mapGrok(prof({ turnSensitivity: 1 }), ctx()).turnDetection, {
    type: "server_vad", threshold: 0.85, prefix_padding_ms: 300, silence_duration_ms: 800, create_response: true,
  });
});

// ── (3) turn timing ─────────────────────────────────────────────────────

const V050_TABLE = {
  1: { threshold: 0.85, silenceMs: 800, prefixMs: 300 },
  2: { threshold: 0.8, silenceMs: 550, prefixMs: 200 },
  3: { threshold: 0.75, silenceMs: 350, prefixMs: 150 },
  4: { threshold: 0.7, silenceMs: 250, prefixMs: 120 },
  5: { threshold: 0.6, silenceMs: 180, prefixMs: 100 },
} as const;

test("turn timing: OpenAI prefix 300 at EVERY patience level; thresholds / silences unchanged; level 3 exact", () => {
  assert.deepEqual(mapOpenAI(prof(), ctx()).turnDetection, { type: "server_vad", threshold: 0.75, prefix_padding_ms: 300, silence_duration_ms: 350, create_response: true });
  for (const t of [1, 2, 3, 4, 5] as const) {
    const td = mapOpenAI(prof({ turnSensitivity: t }), ctx()).turnDetection;
    assert.equal(td["prefix_padding_ms"], 300, `level ${t}`);
    assert.equal(td["threshold"], V050_TABLE[t].threshold);
    assert.equal(td["silence_duration_ms"], V050_TABLE[t].silenceMs);
    assert.equal(OPENAI_VAD_BY_LEVEL[t]!.prefixMs, 300);
  }
});

test("turn timing: Gemini's own curve 800 / 700 / 600 / 550 / 500, every level in [500, 800]; prefix unchanged", () => {
  const want = { 1: 800, 2: 700, 3: 600, 4: 550, 5: 500 } as const;
  for (const t of [1, 2, 3, 4, 5] as const) {
    const a = mapGemini(prof({ turnSensitivity: t }), ctx()).automaticActivityDetection;
    assert.equal(a.silenceDurationMs, want[t], `level ${t}`);
    assert.ok(a.silenceDurationMs >= 500 && a.silenceDurationMs <= 800);
    assert.equal(a.prefixPaddingMs, V050_TABLE[t].prefixMs, `level ${t}: prefix unchanged`);
    assert.equal(GEMINI_VAD_BY_LEVEL[t]!.silenceMs, want[t]);
  }
  // geminiLiveOptions' defaults = level 3 (the worker overrides with mapGemini).
  const g = geminiLiveOptions({}, {}).realtimeInputConfig.automaticActivityDetection;
  assert.deepEqual([g.prefixPaddingMs, g.silenceDurationMs], [150, 600]);
});

test("turn timing: Grok byte-identical to v0.5.0 for levels 1..5 (with and without barge-in)", () => {
  assert.deepEqual(LEGACY_VAD_BY_LEVEL, V050_TABLE);
  assert.equal(VAD_BY_LEVEL, LEGACY_VAD_BY_LEVEL, "the v0.5.0 name still exported");
  for (const t of [1, 2, 3, 4, 5] as const) {
    for (const bargeIn of [true, false]) {
      const rest = mapGrok(prof({ turnSensitivity: t, bargeIn }), ctx());
      assert.ok(!("speed" in rest), "no speed key at the middle stop");
      const v = V050_TABLE[t];
      const want = t === 3 && bargeIn ? {} : {
        turnDetection: {
          type: "server_vad", threshold: v.threshold, prefix_padding_ms: v.prefixMs, silence_duration_ms: v.silenceMs, create_response: true,
          ...(bargeIn ? {} : { interrupt_response: false }),
        },
      };
      assert.equal(JSON.stringify(rest), JSON.stringify(want), `level ${t} bargeIn ${bargeIn}`);
    }
  }
});

// ── (a) Grok native ─────────────────────────────────────────────────────

test("grokNative: pronunciations to session.replace by the key rule (rejected → prompt lines); key terms; language hint fr / en only", () => {
  // The default profile: only the language hint (a new field on every Grok call: intended).
  assert.deepEqual(grokNative(prof(), ctx()), { transcription: { language_hint: "fr" }, promptPronunciations: [] });
  assert.deepEqual(grokNative(prof(), ctx({ primaryLanguage: "en" })).transcription, { language_hint: "en" });
  assert.deepEqual(grokNative(prof(), ctx({ primaryLanguage: "he" })).transcription, {}, "never he");
  assert.deepEqual(grokNative(prof(), ctx({ primaryLanguage: "es" })).transcription, {});
  const p = prof({
    pronunciations: [
      { term: "Mock Salon", sayAs: "mok sa-lon" },
      { term: "שלום", sayAs: "sha-lom" }, // Hebrew letters: accepted
      { term: "Ex-ample", sayAs: "eg-zam-pul" }, // a hyphen: rejected
      { term: "mock salon", sayAs: "other" }, // a repeated term (case-insensitive): kept once
      { term: "x".repeat(101), sayAs: "y" }, // too long
      { term: "Ok", sayAs: "y".repeat(129) }, // say-as too long
    ],
    keyTerms: ["Mock", "z".repeat(51)],
  });
  const n = grokNative(p, ctx());
  assert.deepEqual(n.replace, { "Mock Salon": "mok sa-lon", "שלום": "sha-lom" });
  assert.deepEqual(n.promptPronunciations.map((x) => x.term), ["Ex-ample", "mock salon", "x".repeat(101), "Ok"]);
  assert.deepEqual(n.transcription, { language_hint: "fr", keyterms: ["Mock"] });
  // profileInstructions on xai lists only the rejected ones; on other engines all of them.
  const xai = profileInstructions(p, "xai", ctx());
  assert.ok(!xai.includes('"Mock Salon" is pronounced'));
  assert.ok(xai.includes('"Ex-ample" is pronounced "eg-zam-pul"'));
  assert.ok(profileInstructions(p, "openai", ctx()).includes('"Mock Salon" is pronounced'), "sensor: the line exists elsewhere");
  // ≤ 200 entries (the profile caps at 50, so a direct profile is used).
  const many = prof({ pronunciations: Array.from({ length: 205 }, (_, i) => ({ term: `t${i}`, sayAs: `s${i}` })) });
  assert.equal(Object.keys(grokNative(many, ctx()).replace!).length, 200);
  assert.equal(grokNative(many, ctx()).promptPronunciations.length, 5);
});

// ── GPT-Live voices by language ─────────────────────────────────────────

test("GPT-Live: fr → brise (female) / sillage (male); en unchanged for every input; env and the tenant's own kept", () => {
  assert.ok(GPT_LIVE_VOICES.has("brise") && GPT_LIVE_VOICES.has("sillage"));
  assert.deepEqual(GPT_LIVE_VOICE_BY_LANGUAGE, { fr: { f: "brise", m: "sillage" } });
  const fr = (voice: string | null, env = {}) => gptLiveOptions({ voice, primaryLanguage: "fr" }, env).voice;
  assert.equal(fr("marin"), "brise");
  assert.equal(fr("cedar"), "sillage");
  assert.equal(fr("ash"), "sillage");
  assert.equal(fr("coral"), "brise");
  assert.equal(fr(null), "brise");
  assert.equal(fr("sillage"), "sillage", "the tenant's own kept");
  assert.equal(fr(" Brise ", { GPT_LIVE_VOICE: "stone" }), "brise", "the tenant's own beats the env");
  assert.equal(fr("marin", { GPT_LIVE_VOICE: "stone" }), "stone", "the env beats the language");
  // en (and no language): exactly v0.5.0's chain.
  const v050 = (voice: string | null, env: Record<string, string> = {}) => {
    const t = voice?.trim().toLowerCase() ?? "";
    const native = ["beacon", "cedar", "cinder", "marin", "stone", "vesper"];
    return native.includes(t) ? t : env["GPT_LIVE_VOICE"]?.trim() || ({ marin: "marin", cedar: "cedar" } as Record<string, string>)[t] || (OPENAI_MALE_VOICES.has(t) ? "cedar" : "marin");
  };
  for (const lang of ["en", null, undefined, "he"]) {
    for (const voice of ["marin", "cedar", "coral", "ash", "vesper", "x", null]) {
      for (const env of [{}, { GPT_LIVE_VOICE: "stone" }] as Record<string, string>[]) {
        assert.equal(gptLiveOptions({ voice, primaryLanguage: lang }, env).voice, v050(voice, env), `${lang} ${voice} ${JSON.stringify(env)}`);
      }
    }
  }
});

// ── (7) Gemini 4 Live ───────────────────────────────────────────────────

test("Gemini 4 Live: the default model, its display row (3.8 kept), the context compression", () => {
  assert.equal(DEFAULT_GEMINI_LIVE_MODEL, "gemini-4-live");
  assert.deepEqual(MODEL_DISPLAY["gemini-4-live"], { engine: "gemini", supplier: "Google", name: "Gemini Live", version: "4" });
  assert.deepEqual(MODEL_DISPLAY["gemini-3.8-live"], { engine: "gemini", supplier: "Google", name: "Gemini Live", version: "3.8" });
  const g = geminiLiveOptions({}, {});
  assert.equal(g.model, "gemini-4-live");
  assert.deepEqual(g.contextWindowCompression, { triggerTokens: 25000, slidingWindow: { targetTokens: 8000 } });
  assert.deepEqual(GEMINI_CONTEXT_COMPRESSION, { triggerTokens: 25000, slidingWindow: { targetTokens: 8000 } });
  assert.equal(geminiLiveOptions({}, { GEMINI_LIVE_MODEL: " mock-live " }).model, "mock-live", "the env still overrides");
});

// ── The call-path proof on the v0.5.0 capture, counted ──────────────────

test("call-path proof, counted: every captured row at pace normal, no lock, nothing native has the v0.5.0 block on every engine", () => {
  const golden = JSON.parse(readFileSync(new URL("./fixtures/engine-golden.json", import.meta.url), "utf8")) as {
    maps: { profile: VoiceProfile; ctx: MapContext; output: { profileInstructions: Record<string, string>; mapOpenAI: { speed: number } } }[];
  };
  const revive = (x: unknown) => JSON.parse(JSON.stringify(x), (_k, v) => (v === "[undefined]" ? undefined : v));
  let rows = 0;
  let speeds = 0;
  for (const r of golden.maps) {
    const p = revive(r.profile) as VoiceProfile;
    const c = revive(r.ctx) as MapContext;
    if (p.pace !== "normal" || p.languageLock || p.pronunciations.length) continue;
    rows++;
    for (const e of ["openai", "gemini", "xai"] as const) assert.equal(profileInstructions(p, e, c), r.output.profileInstructions[e], `${e} ${JSON.stringify(c)}`);
    if (c.speed >= 0.9 && c.speed <= 1.1) {
      speeds++;
      assert.equal(mapOpenAI(p, c).speed, r.output.mapOpenAI.speed);
    }
  }
  assert.ok(rows >= 50, `rows checked: ${rows}`);
  assert.ok(speeds >= 20, `speeds checked: ${speeds}`);
});
