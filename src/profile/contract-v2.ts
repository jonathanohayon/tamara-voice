// The Voice contract v2. v1 (./contract.ts) is frozen and unchanged; v2 adds,
// all OPTIONAL (absent = today's behaviour):
//   - `style: { speed?, warmth?, emotion? }`: three sliders, integer stops
//     0-4; the middle stop 2 is stored ABSENT (a write of 2 removes the key).
//     `style.speed` and v1's `pace` are one setting (PACE_TO_SPEED_STOP).
//   - `pace`: a v1 pace (never "normal") KEPT from a v1 voice until the speed
//     slider itself is edited. While it is there, the call keeps today's pace
//     words and factor; `style.speed` and `pace` are never both stored.
//   - `sampleStyle`: v1's `style` preset enum, renamed. Read-only for tenants.
//   - `language: { preferred?, adapt? }`: preferred absent = "auto" (no
//     preferred language). `adapt` is admin-only and has no effect on the
//     text in v0.3.0: only the admin's languageLock stops the adaptation.
//
//   - `presetSpeed`: an old preset (dynamic / calm) whose SPEED is kept after
//     the preset was dropped by an edit made on an engine that hides the
//     speed control (gemini / xai). Read-only; cleared by a speed edit.
//   - `presetTone`: the same for the TONE (warmth + emotion, one text in a
//     preset): an old preset whose tone is kept after the preset was dropped
//     by a speed edit while warmth / emotion were hidden (the rollout gate).
//     Read-only; cleared by a warmth or emotion edit.
//
// THE rule of v2: a setting changes on a call only when its own control was
// edited. Converting a v1 voice to v2 (any save) changes nothing a caller
// hears; a preset keeps its text until one of its sliders is edited. A
// control the customer cannot see was not edited by them: on an engine that
// hides it, its stop stays absent and the preset's own words for it are kept.
//
// Every other key is v1's, with v1's meaning and v1's validation (a v2 shape
// is validated by reading it as the v1 shape it extends).
//
// Public API rule (as v1): no zod type is exported.

import { z } from "zod";

import { DEFAULT_GEMINI_LIVE_MODEL, DEFAULT_GROK_VOICE_MODEL, type RealtimeProvider } from "../catalogue/engines.js";
import { DEFAULT_VOICE, parseVoice, VOICE_ENGINES, type Voice, type VoiceEngine } from "./contract.js";
import { DEFAULT_VOICE_STYLE, VOICE_GENDER, VOICE_PACES, VOICE_STYLES, type VoicePace, type VoiceStyle } from "./public.js";
import {
  CALL_LANGUAGES,
  displayedStyle,
  isPresetMode,
  SPEED_PRESETS,
  SPEED_STOP_TO_PACE,
  TONE_PRESETS,
  STYLE_MIDDLE_STOP,
  STYLE_PRESET_STOPS,
  STYLE_SETTINGS,
  STYLE_STOPS,
  type StyleSetting,
  type VoiceLanguage,
  type VoiceStyleStops,
} from "./style.js";

export const VOICE_CONTRACT_VERSION_V2 = 2 as const;

/** A full v2 voice (what is stored). Key order is the canonical order. */
export type VoiceV2 = {
  version: typeof VOICE_CONTRACT_VERSION_V2;
  voiceId: string;
  /** v1's `style` preset, renamed. Read-only for tenants. */
  sampleStyle: VoiceStyle;
  /** Absent, or only the keys off the middle stop. */
  style?: VoiceStyleStops | undefined;
  /**
   * A v1 pace kept from a v1 voice (never "normal"), until the speed slider
   * is edited: the call keeps today's pace words and factor. Never stored
   * with style.speed. Read-only: no write names it.
   */
  pace?: Exclude<VoicePace, "normal"> | undefined;
  /**
   * An old preset whose SPEED is kept (dynamic or calm only; sampleStyle is
   * then "warm"): written when the preset was dropped by an edit of another
   * slider on an engine that hides the speed control. The call keeps that
   * preset's own speed (its words on gemini / xai, its factor on openai)
   * until the speed slider itself is edited. Read-only: no write names it.
   */
  presetSpeed?: VoiceStyle | undefined;
  /**
   * An old preset whose TONE (its warmth / emotion words, one text) is kept
   * (professional, dynamic or calm; sampleStyle is then "warm", and warmth /
   * emotion are not stored): written when the preset was dropped by a speed
   * edit while the warmth / emotion controls were hidden. The call keeps that
   * preset's tone text until the warmth or emotion slider is edited.
   * Read-only: no write names it.
   */
  presetTone?: VoiceStyle | undefined;
  /** Absent, or only the keys set. */
  language?: VoiceLanguage | undefined;
  patience: number;
  bargeIn: boolean;
  keyTerms: string[];
  pronunciations: { term: string; sayAs: string }[];
  noiseReduction: number;
  languageLock: boolean;
  engine: VoiceEngine;
  advanced: Voice["advanced"];
};

export type VoiceV2Parse = { ok: true; value: VoiceV2 } | { ok: false; error: string };

// ── Schema of the keys v2 adds (the v1 keys are checked by parseVoice) ──

const stopSchema = z.literal([...STYLE_STOPS]);
const v2Schema = z
  .object({
    version: z.literal(VOICE_CONTRACT_VERSION_V2),
    voiceId: z.unknown(),
    sampleStyle: z.enum(VOICE_STYLES),
    style: z
      .object({ speed: stopSchema.optional(), warmth: stopSchema.optional(), emotion: stopSchema.optional() })
      .strict()
      .optional(),
    pace: z.enum(VOICE_PACES).optional(),
    presetSpeed: z.enum(VOICE_STYLES).optional(),
    presetTone: z.enum(VOICE_STYLES).optional(),
    language: z
      .object({ preferred: z.enum(CALL_LANGUAGES).optional(), adapt: z.boolean().optional() })
      .strict()
      .optional(),
    patience: z.unknown(),
    bargeIn: z.unknown(),
    keyTerms: z.unknown(),
    pronunciations: z.unknown(),
    noiseReduction: z.unknown(),
    languageLock: z.unknown(),
    engine: z.unknown(),
    advanced: z.unknown(),
  })
  .strict();

const fail = (issue: { path: PropertyKey[]; message: string } | undefined): VoiceV2Parse => ({
  ok: false,
  error: `voice.${issue?.path.map(String).join(".") ?? ""}: ${issue?.message ?? "invalid"}`,
});

/** Only the keys off the middle stop; undefined when none is left. */
function canonStyle(s: VoiceStyleStops | undefined): VoiceStyleStops | undefined {
  if (!s) return undefined;
  const out: VoiceStyleStops = {};
  if (s.speed !== undefined && s.speed !== STYLE_MIDDLE_STOP) out.speed = s.speed;
  if (s.warmth !== undefined && s.warmth !== STYLE_MIDDLE_STOP) out.warmth = s.warmth;
  if (s.emotion !== undefined && s.emotion !== STYLE_MIDDLE_STOP) out.emotion = s.emotion;
  return Object.keys(out).length ? out : undefined;
}

function canonLanguage(l: VoiceLanguage | undefined): VoiceLanguage | undefined {
  if (!l) return undefined;
  const out: VoiceLanguage = {};
  if (l.preferred !== undefined) out.preferred = l.preferred;
  if (l.adapt !== undefined) out.adapt = l.adapt;
  return Object.keys(out).length ? out : undefined;
}

function build(
  v1: Voice,
  sampleStyle: VoiceStyle,
  style: VoiceStyleStops | undefined,
  pace: VoicePace | undefined,
  presetSpeed: VoiceStyle | undefined,
  presetTone: VoiceStyle | undefined,
  language: VoiceLanguage | undefined,
): VoiceV2 {
  const s = canonStyle(style);
  const l = canonLanguage(language);
  const kept = pace && pace !== "normal" ? pace : undefined;
  return {
    version: VOICE_CONTRACT_VERSION_V2,
    voiceId: v1.voiceId,
    sampleStyle,
    ...(s ? { style: s } : {}),
    ...(kept ? { pace: kept } : {}),
    ...(presetSpeed ? { presetSpeed } : {}),
    ...(presetTone ? { presetTone } : {}),
    ...(l ? { language: l } : {}),
    patience: v1.patience,
    bargeIn: v1.bargeIn,
    keyTerms: v1.keyTerms,
    pronunciations: v1.pronunciations,
    noiseReduction: v1.noiseReduction,
    languageLock: v1.languageLock,
    engine: v1.engine,
    advanced: v1.advanced,
  };
}

// ── v1 <-> v2 ───────────────────────────────────────────────────────────

/**
 * The v1 -> v2 reading: a v1 voice reads as v2 with sampleStyle = its style,
 * its pace KEPT as `pace` (normal = absent; the speed slider shows its stop,
 * PACE_TO_SPEED_STOP), and no style stop, no language. Every other key is
 * kept as is. Nothing a caller hears changes.
 */
export function voiceV1ToV2(v1: Voice): VoiceV2 {
  return build(v1, v1.style, undefined, v1.pace, undefined, undefined, undefined);
}

/**
 * The v1-compatible reading (for a consumer that knows only v1, e.g. the
 * worker before it reads v2): style = sampleStyle, pace = the kept v1 pace,
 * else the speed stop's pace (a kept preset speed reads as its stop's pace).
 * warmth, emotion, a kept preset tone and language have no v1 form and are left out: they
 * reach a call only through the instruction builder (tamara-voice/engine).
 * toVoiceV1(voiceV1ToV2(v)) equals v for every v1 voice.
 */
export function toVoiceV1(v: VoiceV2): Voice {
  return {
    version: 1,
    voiceId: v.voiceId,
    style: v.sampleStyle,
    pace:
      v.pace ??
      SPEED_STOP_TO_PACE[v.style?.speed ?? (v.presetSpeed ? STYLE_PRESET_STOPS[v.presetSpeed].speed : STYLE_MIDDLE_STOP)],
    patience: v.patience,
    bargeIn: v.bargeIn,
    keyTerms: v.keyTerms,
    pronunciations: v.pronunciations,
    noiseReduction: v.noiseReduction,
    languageLock: v.languageLock,
    engine: v.engine,
    advanced: v.advanced,
  };
}

/** Today's behaviour for a receptionist with no settings (= DEFAULT_VOICE read as v2). */
export const DEFAULT_VOICE_V2: VoiceV2 = voiceV1ToV2(DEFAULT_VOICE);

// ── Validation ──────────────────────────────────────────────────────────

/**
 * Strict read of a stored voice, v1 or v2, as v2. A v1 shape is checked by
 * parseVoice and read with voiceV1ToV2. A v2 shape: unknown keys refused, the
 * keys v2 adds checked here, every v1 key checked by parseVoice. The result
 * is canonical: a middle stop or an empty object is dropped.
 */
export function parseVoiceV2(raw: unknown): VoiceV2Parse {
  if (raw && typeof raw === "object" && (raw as { version?: unknown }).version === 1) {
    const r = parseVoice(raw);
    return r.ok ? { ok: true, value: voiceV1ToV2(r.value) } : r;
  }
  const r = v2Schema.safeParse(raw);
  if (!r.success) return fail(r.error.issues[0]);
  const { sampleStyle, style, pace, presetSpeed, presetTone, language, version: _version, ...shared } = r.data;
  const speed = style?.speed ?? STYLE_MIDDLE_STOP;
  if (pace && pace !== "normal" && speed !== STYLE_MIDDLE_STOP) {
    return { ok: false, error: "voice.pace: a kept v1 pace and style.speed are never stored together" };
  }
  if (presetSpeed !== undefined && !SPEED_PRESETS.includes(presetSpeed)) {
    return { ok: false, error: "voice.presetSpeed: only a preset with a speed of its own (dynamic, calm)" };
  }
  if (presetSpeed !== undefined && sampleStyle !== DEFAULT_VOICE_STYLE) {
    return { ok: false, error: "voice.presetSpeed: never stored with an old preset (sampleStyle)" };
  }
  if (presetTone !== undefined && !TONE_PRESETS.includes(presetTone)) {
    return { ok: false, error: "voice.presetTone: only a preset with a tone of its own (professional, dynamic, calm)" };
  }
  if (presetTone !== undefined && sampleStyle !== DEFAULT_VOICE_STYLE) {
    return { ok: false, error: "voice.presetTone: never stored with an old preset (sampleStyle)" };
  }
  if (presetTone !== undefined && ((style?.warmth ?? STYLE_MIDDLE_STOP) !== STYLE_MIDDLE_STOP || (style?.emotion ?? STYLE_MIDDLE_STOP) !== STYLE_MIDDLE_STOP)) {
    return { ok: false, error: "voice.presetTone: never stored with style.warmth / style.emotion" };
  }
  const v1 = parseVoice({
    ...shared,
    version: 1,
    style: sampleStyle,
    pace: pace ?? SPEED_STOP_TO_PACE[speed],
  });
  if (!v1.ok) return v1;
  return { ok: true, value: build(v1.value, sampleStyle, style, pace, presetSpeed, presetTone, language) };
}

type Obj = Record<string, unknown>;
const isObj = (x: unknown): x is Obj => !!x && typeof x === "object" && !Array.isArray(x);

/**
 * Applies the style / language / advanced parts of a write; the rest is
 * overlaid. `hidden`: the style controls NOT shown on the screen the edit was
 * made on (see StyleEditOptions.visibleControls).
 */
function mergeInto(stored: VoiceV2, p: Obj, clearCustomSpeed: boolean, hidden: ReadonlySet<StyleSetting>): VoiceV2Parse {
  const next: Obj = { ...stored, ...p, version: VOICE_CONTRACT_VERSION_V2 };
  const advancedPatch = isObj(p.advanced) ? p.advanced : {};
  next.advanced = { ...stored.advanced, ...advancedPatch };

  if ("style" in p) {
    if (!isObj(p.style)) {
      next.style = p.style; // refused by the parse below
    } else {
      const sp: Obj = { ...p.style };
      const shown = displayedStyle(stored);
      // A write equal to what a slider shows is not an edit of it.
      for (const k of STYLE_SETTINGS) if (k in sp && sp[k] === shown[k]) delete sp[k];
      // A control the customer cannot see is never edited by them.
      for (const k of STYLE_SETTINGS) {
        if (k in sp && hidden.has(k)) return { ok: false, error: `voice.style.${k}: the ${k} control is not shown on this engine` };
      }
      const speedEdited = "speed" in sp;
      const toneEdited = "warmth" in sp || "emotion" in sp;
      let style: Obj = { ...stored.style, ...sp };
      // The preset rule: the first edit of ANY slider on an account still on
      // an old preset writes ALL THREE stops (the edited ones, and what the
      // sliders showed for the others: the preset's stops) and drops the
      // preset. A kept v1 pace stays as it is unless the speed is edited.
      // A HIDDEN control is not written (a control the customer cannot see
      // was not edited by them): a hidden speed keeps its stored value
      // (usually absent) and the preset's own speed is kept as `presetSpeed`;
      // hidden warmth / emotion stay absent and the preset's tone text is
      // kept as `presetTone`. The tone is ONE text for warmth and emotion, so
      // it is kept only while neither is edited: a warmth / emotion edit
      // writes both tone stops (the edited one and the shown value).
      if (isPresetMode(stored) && !("sampleStyle" in p) && Object.keys(sp).length) {
        const keepTone = !toneEdited && (hidden.has("warmth") || hidden.has("emotion"));
        style = {};
        for (const k of STYLE_SETTINGS) {
          if (k in sp) style[k] = sp[k];
          else if (k === "speed") {
            if (hidden.has("speed")) {
              if (stored.style?.speed !== undefined) style.speed = stored.style.speed;
            } else if (!stored.pace) style.speed = shown.speed;
          } else if (!keepTone) style[k] = shown[k];
        }
        if (!speedEdited && hidden.has("speed") && SPEED_PRESETS.includes(stored.sampleStyle)) next.presetSpeed = stored.sampleStyle;
        if (keepTone && TONE_PRESETS.includes(stored.sampleStyle)) next.presetTone = stored.sampleStyle;
        next.sampleStyle = DEFAULT_VOICE_STYLE;
      } else if (stored.presetTone && toneEdited) {
        // The kept tone ends at the first warmth / emotion edit: both tone
        // stops are written (the edited one, and what the other showed).
        // The customer did edit the tone: the second stop is written at the
        // value they were SHOWN. Keeping the preset's sentence beside the new
        // one would give the model two contradictory sentences, which is worse.
        for (const k of ["warmth", "emotion"] as const) if (!(k in sp)) style[k] = shown[k];
        delete next.presetTone;
      }
      next.style = style;
      // Editing the speed slider replaces a kept v1 pace and a kept preset speed.
      if (speedEdited) {
        delete next.pace;
        delete next.presetSpeed;
      }
      // As v1's pace: a write of the speed clears the admin's custom speed,
      // unless the same write sets one.
      if (clearCustomSpeed && speedEdited && !("speed" in advancedPatch)) {
        (next.advanced as Obj).speed = null;
      }
    }
  }

  // An admin picking an old preset goes back to preset mode: the three
  // stops are cleared unless the same write sets them.
  if ("sampleStyle" in p && p.sampleStyle !== DEFAULT_VOICE_STYLE && isObj(next.style)) {
    const sp = isObj(p.style) ? p.style : {};
    const style = { ...next.style };
    for (const k of STYLE_SETTINGS) if (!(k in sp)) delete style[k];
    next.style = style;
  }
  // Back in preset mode, the preset carries its own speed and tone: kept ones go.
  if ("sampleStyle" in p && p.sampleStyle !== DEFAULT_VOICE_STYLE) {
    delete next.presetSpeed;
    delete next.presetTone;
  }

  if ("language" in p) {
    if (!isObj(p.language)) {
      next.language = p.language; // refused by the parse below
    } else {
      const language: Obj = { ...stored.language, ...p.language };
      // "auto" = no preferred language: a write of it removes the key.
      if (language.preferred === "auto") delete language.preferred;
      next.language = language;
    }
  }

  return parseVoiceV2(next);
}

/**
 * Applies a partial write (an ADMIN screen save) onto a stored v2 voice.
 * `style`, `language` and `advanced` merge key by key; a style stop of 2
 * removes its key; `language.preferred: "auto"` removes the preferred
 * language. Unknown keys are refused; every key the write does not name is
 * kept. Writing style.speed clears advanced.speed unless the same write sets
 * one (v1's pace rule).
 */
export function mergeVoiceV2(stored: VoiceV2, patch: unknown, options: StyleEditOptions = {}): VoiceV2Parse {
  if (!isObj(patch)) return { ok: false, error: "voice: invalid" };
  if ("pace" in patch) return { ok: false, error: "voice.pace: read-only (write style.speed)" };
  if ("presetSpeed" in patch) return { ok: false, error: "voice.presetSpeed: read-only (write style.speed)" };
  if ("presetTone" in patch) return { ok: false, error: "voice.presetTone: read-only (write style.warmth / style.emotion)" };
  if ("version" in patch && patch.version !== VOICE_CONTRACT_VERSION_V2) {
    return { ok: false, error: "voice.version: a write must be a v2 shape" };
  }
  return mergeInto(stored, patch, true, hiddenControls(options));
}

// ── The tenant validator ────────────────────────────────────────────────

/**
 * The only keys a tenant body may carry. `model` is the engine model
 * (advanced.model). Under `language`, only `preferred`: `adapt` is admin-only.
 */
export const TENANT_VOICE_KEYS = ["voiceId", "style", "language", "engine", "model"] as const;

/**
 * The admin keys: never taken from a tenant body, always from the stored
 * voice (paths into VoiceV2). sampleStyle is read-only for tenants, but the
 * preset rule resets it on the first slider edit.
 */
export const VOICE_V2_ADMIN_KEYS = [
  "patience",
  "bargeIn",
  "keyTerms",
  "pronunciations",
  "noiseReduction",
  "languageLock",
  "advanced.speed",
  "advanced.languageHint",
  "advanced.voiceOverrides",
  "advanced.minInterruptionMs",
  "advanced.idleHangupSec",
  "advanced.maxDurationMin",
  "advanced.fillers",
  "advanced.speakingStyle",
  "advanced.openaiTurnMode",
  "advanced.openaiEagerness",
  "advanced.openaiNoiseReduction",
  "advanced.openaiReasoning",
  "advanced.grokReasoning",
] as const;

/**
 * Which style controls the editing screen SHOWS on the engine the edit is made
 * on. A control the customer cannot see was not edited by them.
 */
export interface StyleEditOptions {
  /**
   * The style controls shown on the edit's engine: pass the keys of
   * ui-core's styleControls(engine, viewer, opened) (the one per-engine
   * source: an engine without a native speed hides the speed; the rollout
   * gate hides warmth / emotion until opened). Absent = all three shown (the
   * rule as released in v0.3.0). An edit of a hidden control is refused. An
   * edit that drops a preset leaves every hidden stop absent and keeps the
   * preset's own words for it: `presetSpeed` for a hidden speed,
   * `presetTone` for a hidden warmth / emotion.
   */
  visibleControls?: readonly StyleSetting[] | undefined;
}

const hiddenControls = (o: StyleEditOptions): ReadonlySet<StyleSetting> =>
  new Set(o.visibleControls ? STYLE_SETTINGS.filter((k) => !o.visibleControls!.includes(k)) : []);

export interface TenantVoiceEditOptions extends StyleEditOptions {
  /**
   * Engine models the site offers its tenants, per engine. A model in a
   * tenant body must be in this list (or be the engine's catalogue default)
   * for the effective engine; null always means "the default model".
   */
  models?: Partial<Record<RealtimeProvider, readonly string[]>>;
}

const CATALOGUE_DEFAULT_MODEL: Partial<Record<RealtimeProvider, string>> = {
  gemini: DEFAULT_GEMINI_LIVE_MODEL,
  xai: DEFAULT_GROK_VOICE_MODEL,
};

const provider = (e: VoiceEngine): RealtimeProvider => (e === "auto" ? "openai" : e);

const at = (v: VoiceV2, path: string): unknown =>
  path.split(".").reduce<unknown>((o, k) => (isObj(o) ? o[k] : undefined), v);

/**
 * A tenant's save. The server re-reads `stored` (v1 or v2) and OVERLAYS only
 * the tenant keys: voiceId, style (speed / warmth / emotion),
 * language.preferred, engine, model. Every admin key comes from `stored`.
 *
 * A body carrying ANY other key (an admin key, language.adapt, sampleStyle,
 * version, an unknown key), even with the stored value, is REFUSED as a whole: nothing is
 * written, so the stored value stands. The same for a voice id outside the
 * voice table and a model outside the offered list: a tenant's free text is
 * never accepted. Changing the engine without naming a model resets the model
 * to the new engine's default. The preset rule applies (see mergeVoiceV2).
 * `options.visibleControls`: the controls the tenant's screen shows on the
 * edit's engine; a hidden control is never written by this edit (see
 * StyleEditOptions).
 */
export function applyTenantVoiceEdit(stored: unknown, tenantBody: unknown, options: TenantVoiceEditOptions = {}): VoiceV2Parse {
  const s = parseVoiceV2(stored);
  if (!s.ok) return { ok: false, error: `stored ${s.error}` };
  if (!isObj(tenantBody)) return { ok: false, error: "voice: invalid" };

  for (const key of Object.keys(tenantBody)) {
    if (!(TENANT_VOICE_KEYS as readonly string[]).includes(key)) {
      return { ok: false, error: `voice.${key}: not editable by a tenant` };
    }
  }
  const b = tenantBody;
  if ("voiceId" in b && !(typeof b.voiceId === "string" && Object.hasOwn(VOICE_GENDER, b.voiceId))) {
    return { ok: false, error: "voice.voiceId: not a voice of the table" };
  }
  // v0.3.0: a tenant sets only language.preferred. Adapting is stopped only
  // by the admin's languageLock, so language.adapt is not a tenant key.
  if (isObj(b.language) && "adapt" in b.language) {
    return { ok: false, error: "voice.language.adapt: not editable by a tenant" };
  }
  if ("engine" in b && !(VOICE_ENGINES as readonly unknown[]).includes(b.engine)) {
    return { ok: false, error: "voice.engine: not an engine" };
  }

  const patch: Obj = {};
  if ("voiceId" in b) patch.voiceId = b.voiceId;
  if ("style" in b) patch.style = b.style;
  if ("language" in b) patch.language = b.language;
  if ("engine" in b) patch.engine = b.engine;

  const engine = provider(("engine" in b ? b.engine : s.value.engine) as VoiceEngine);
  if ("model" in b) {
    const m = b.model;
    const offered = [...(options.models?.[engine] ?? []), CATALOGUE_DEFAULT_MODEL[engine]];
    if (m !== null && !(typeof m === "string" && offered.includes(m))) {
      return { ok: false, error: "voice.model: not a model offered for this engine" };
    }
    patch.advanced = { model: m };
  } else if ("engine" in b && b.engine !== s.value.engine) {
    patch.advanced = { model: null };
  }

  const r = mergeInto(s.value, patch, false, hiddenControls(options));
  if (!r.ok) return r;
  // Defence in depth: no admin key may differ from the stored voice.
  for (const path of VOICE_V2_ADMIN_KEYS) {
    if (JSON.stringify(at(r.value, path)) !== JSON.stringify(at(s.value, path))) {
      return { ok: false, error: `voice.${path}: not editable by a tenant` };
    }
  }
  return r;
}
