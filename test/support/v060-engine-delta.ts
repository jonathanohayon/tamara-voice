// The documented v0.6.0 delta on the engine golden (test/fixtures/engine-golden.json,
// the v0.5.0 worker capture, kept as is). v060Expected(name, row, captured)
// returns what v0.6.0 must output for that captured row: the captured output
// with ONLY the documented paths changed. Every value is written out here
// (bands, curves, wording), NOT read from src/, so a mutant in the module is
// caught.

import { fill, SPEC_GEMINI_LOCK, SPEC_LOCK, SPEC_NAMES, SPEC_PACING } from "./spec-wording.js";

/** sha-256 of test/fixtures/engine-golden.json as captured for v0.5.0. */
export const V050_FIXTURE_SHA256 = "160ef6961fb1b31156da5c45fde06cb5afdb62f3f433141981a67e08455fe6c9";

const STOP: Record<string, 0 | 1 | 2 | 3 | 4> = { very_slow: 0, slow: 1, normal: 2, fast: 3, very_fast: 4 };
const OPENAI_SPEED = { 0: 0.9, 1: 0.95, 2: 1, 3: 1.05, 4: 1.1 } as const;
const GROK_SPEED = { 0: 0.85, 1: 0.93, 2: 1, 3: 1.15, 4: 1.35 } as const;
const GEMINI_SILENCE: Record<number, number> = { 1: 800, 2: 700, 3: 600, 4: 550, 5: 500 };
const V050_PACE_LINES = ["- Speak slowly and clearly.", "- Speak at a brisk, efficient pace."];

type Obj = Record<string, unknown>;
const clone = <T>(x: T): T => JSON.parse(JSON.stringify(x)) as T;

const stopOf = (pace: unknown): 0 | 1 | 2 | 3 | 4 => (typeof pace === "string" && pace in STOP ? STOP[pace]! : 2);
// The fixture writes undefined as "[undefined]" (the capture's marker).
const val = (x: unknown): unknown => (x === "[undefined]" ? undefined : x);
const callLang = (p: Obj, ctx: Obj): string =>
  p["languageHint"] !== "auto" && p["languageHint"] !== undefined ? String(p["languageHint"]) : (val(ctx["primaryLanguage"]) as string) || "fr";
const block = (l: string): "fr" | "en" | "he" => (l === "fr" || l === "he" ? l : "en");
const nativePron = (t: { term: string; sayAs: string }) =>
  t.term.length <= 100 && t.sayAs.length <= 128 && t.sayAs.trim() !== "" && /^[\p{L}\p{N}' ]+$/u.test(t.term) && t.term.trim() !== "";

/** The voice profile block v0.6.0 must write, from the captured v0.5.0 one. */
function profileBlock(captured: string, engine: string, p: Obj, ctx: Obj): string {
  const stop = stopOf(p["pace"]);
  const lang = callLang(p, ctx);
  const lock = p["languageLock"] === true;
  const prons = (p["pronunciations"] as { term: string; sayAs: string }[]) ?? [];
  const native = engine === "xai" ? new Set(prons.filter(nativePron).map((x) => `  - "${x.term}" is pronounced "${x.sayAs}"`)) : new Set<string>();
  // THE call-path proof: the middle stop, no lock, nothing sent natively → byte-identical.
  if (p["pace"] === "normal" && !lock && native.size === 0) return captured;
  let lines = captured === "" ? [] : captured.split("\n").slice(1);
  lines = lines.filter((l) => !V050_PACE_LINES.includes(l) && !native.has(l));
  if (!lines.some((l) => l.startsWith("  - \""))) lines = lines.filter((l) => l !== "- Pronunciation:");
  if (stop !== 2 && engine !== "xai") lines.unshift(`- ${SPEC_PACING[block(lang)][stop]}`);
  if (lock && (lang === "fr" || lang === "en" || lang === "he")) {
    const i = lines.findIndex((l) => l.startsWith("- Always answer in "));
    const name = SPEC_NAMES[lang][lang];
    const rule = SPEC_LOCK[lang].map((t, k) => (k === 0 ? `- ${fill(t, name)}` : `  ${fill(t, name)}`));
    if (engine === "gemini") rule.push(`- ${SPEC_GEMINI_LOCK.split("{CALL_EN}").join(SPEC_NAMES.en[lang].toUpperCase())}`);
    lines.splice(i, 1, ...rule);
  }
  return lines.length ? `### Voice profile\n${lines.join("\n")}` : "";
}

export function v060Expected(name: string, row: Obj, captured: unknown): unknown {
  if (name === "maps") {
    const p = row["profile"] as Obj;
    const ctx = row["ctx"] as Obj;
    const out = clone(captured) as Obj;
    const stop = stopOf(p["pace"]);
    const oa = out["mapOpenAI"] as Obj;
    const r = Math.round((ctx["speed"] as number) * OPENAI_SPEED[stop] * 100) / 100;
    oa["speed"] = Math.min(1.1, Math.max(0.9, r));
    const td = oa["turnDetection"] as Obj;
    if (td["type"] === "server_vad") td["prefix_padding_ms"] = 300;
    const aad = (out["mapGemini"] as Obj)["automaticActivityDetection"] as Obj;
    aad["silenceDurationMs"] = GEMINI_SILENCE[p["turnSensitivity"] as number] ?? 600;
    // Grok: the speed key only off the middle stop (stop 2 = v0.5.0's payload, byte for byte).
    if (stop !== 2) out["mapGrok"] = { ...(out["mapGrok"] as Obj), speed: GROK_SPEED[stop] };
    const pi = out["profileInstructions"] as Record<string, string>;
    for (const e of Object.keys(pi)) pi[e] = profileBlock(pi[e]!, e, p, ctx);
    return out;
  }
  if (name === "resolveVoiceProfile") {
    const input = row["input"] as Obj | undefined;
    const pace = input && typeof input === "object" ? input["pace"] : undefined;
    if (pace === "very_slow" || pace === "very_fast") return { ...(captured as Obj), pace };
    return captured;
  }
  if (name === "geminiLiveOptions") {
    const out = clone(captured) as Obj;
    if (out["model"] === "gemini-3.8-live") out["model"] = "gemini-4-live";
    const aad = (out["realtimeInputConfig"] as Obj)["automaticActivityDetection"] as Obj;
    aad["silenceDurationMs"] = 600;
    out["contextWindowCompression"] = { triggerTokens: 25000, slidingWindow: { targetTokens: 8000 } };
    return out;
  }
  return captured;
}
