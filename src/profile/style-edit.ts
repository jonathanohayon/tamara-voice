// The style part of the voice contract v2, with no supplier name and no zod:
// the stored keys a style scale reads and writes (sampleStyle, style, pace,
// presetSpeed, presetTone), their checks, and the slider edit rule (the
// preset rule, hidden controls, kept markers). ./contract-v2.ts runs every
// voice read and write through these functions, so there is ONE rule; the
// browser entry tamara-voice/ui-core/scale runs them on the style keys alone.
//
// Imports only ./presets.ts and ./style.ts (plain data).

import { DEFAULT_VOICE_STYLE, VOICE_PACES, VOICE_STYLES, type VoicePace, type VoiceStyle } from "./presets.js";
import {
  displayedStyle,
  isPresetMode,
  SPEED_PRESETS,
  STYLE_MIDDLE_STOP,
  STYLE_SETTINGS,
  STYLE_STOPS,
  TONE_PRESETS,
  type StyleSetting,
  type VoiceStyleStops,
} from "./style.js";

/**
 * The style keys of a stored v2 voice, in the contract's canonical form and
 * key order (a middle stop or an empty `style` dropped, a "normal" pace
 * dropped). Every other key of the voice is left out.
 */
export type StyleVoice = {
  sampleStyle: VoiceStyle;
  style?: VoiceStyleStops | undefined;
  pace?: Exclude<VoicePace, "normal"> | undefined;
  presetSpeed?: VoiceStyle | undefined;
  presetTone?: VoiceStyle | undefined;
};

export type StyleVoiceParse = { ok: true; value: StyleVoice } | { ok: false; error: string };

type Obj = Record<string, unknown>;
const isObj = (x: unknown): x is Obj => !!x && typeof x === "object" && !Array.isArray(x);

/** Only the keys off the middle stop; undefined when none is left. */
export function canonStyle(s: VoiceStyleStops | undefined): VoiceStyleStops | undefined {
  if (!s) return undefined;
  const out: VoiceStyleStops = {};
  if (s.speed !== undefined && s.speed !== STYLE_MIDDLE_STOP) out.speed = s.speed;
  if (s.warmth !== undefined && s.warmth !== STYLE_MIDDLE_STOP) out.warmth = s.warmth;
  if (s.emotion !== undefined && s.emotion !== STYLE_MIDDLE_STOP) out.emotion = s.emotion;
  return Object.keys(out).length ? out : undefined;
}

/** The canonical style keys, in the contract's key order. */
export function buildStyleVoice(
  sampleStyle: VoiceStyle,
  style: VoiceStyleStops | undefined,
  pace: VoicePace | undefined,
  presetSpeed: VoiceStyle | undefined,
  presetTone: VoiceStyle | undefined,
): StyleVoice {
  const s = canonStyle(style);
  const kept = pace && pace !== "normal" ? pace : undefined;
  return {
    sampleStyle,
    ...(s ? { style: s } : {}),
    ...(kept ? { pace: kept } : {}),
    ...(presetSpeed ? { presetSpeed } : {}),
    ...(presetTone ? { presetTone } : {}),
  };
}

/**
 * The rules BETWEEN the style keys of a v2 voice (each key already of its
 * type): the error the contract gives, else null. The texts are the
 * contract's own (parseVoiceV2 returns them as is).
 */
export function styleVoiceError(v: {
  sampleStyle: VoiceStyle;
  style?: VoiceStyleStops | undefined;
  pace?: VoicePace | undefined;
  presetSpeed?: VoiceStyle | undefined;
  presetTone?: VoiceStyle | undefined;
}): string | null {
  const { sampleStyle, style, pace, presetSpeed, presetTone } = v;
  const speed = style?.speed ?? STYLE_MIDDLE_STOP;
  if (pace && pace !== "normal" && speed !== STYLE_MIDDLE_STOP) {
    return "voice.pace: a kept v1 pace and style.speed are never stored together";
  }
  if (presetSpeed !== undefined && !SPEED_PRESETS.includes(presetSpeed)) {
    return "voice.presetSpeed: only a preset with a speed of its own (dynamic, calm)";
  }
  if (presetSpeed !== undefined && sampleStyle !== DEFAULT_VOICE_STYLE) {
    return "voice.presetSpeed: never stored with an old preset (sampleStyle)";
  }
  if (presetTone !== undefined && !TONE_PRESETS.includes(presetTone)) {
    return "voice.presetTone: only a preset with a tone of its own (professional, dynamic, calm)";
  }
  if (presetTone !== undefined && sampleStyle !== DEFAULT_VOICE_STYLE) {
    return "voice.presetTone: never stored with an old preset (sampleStyle)";
  }
  if (presetTone !== undefined && ((style?.warmth ?? STYLE_MIDDLE_STOP) !== STYLE_MIDDLE_STOP || (style?.emotion ?? STYLE_MIDDLE_STOP) !== STYLE_MIDDLE_STOP)) {
    return "voice.presetTone: never stored with style.warmth / style.emotion";
  }
  return null;
}

const isIn = <T extends string | number>(list: readonly T[], x: unknown): x is T => (list as readonly unknown[]).includes(x);
const optionalIn = <T extends string | number>(list: readonly T[], o: Obj, k: string): boolean => o[k] === undefined || isIn(list, o[k]);

/**
 * Reads the STYLE keys of a stored voice (v1 or v2) with the contract's
 * checks for those keys: their types, and the rules between them
 * (styleVoiceError). A v1 voice reads as v2 does (sampleStyle = its style,
 * its pace kept, normal = absent). The other keys of the voice are NOT read:
 * the full read is the contract's parseVoiceV2, run by the server. Errors
 * name the key (`voice.<key>: invalid`), or are the contract's own texts for
 * the rules between keys. Never throws.
 */
export function readStyleVoice(raw: unknown): StyleVoiceParse {
  if (!isObj(raw)) return { ok: false, error: "voice: invalid" };
  const bad = (k: string): StyleVoiceParse => ({ ok: false, error: `voice.${k}: invalid` });
  if (raw.version === 1) {
    if (!isIn(VOICE_STYLES, raw.style)) return bad("style");
    if (!isIn(VOICE_PACES, raw.pace)) return bad("pace");
    return { ok: true, value: buildStyleVoice(raw.style, undefined, raw.pace, undefined, undefined) };
  }
  if (raw.version !== 2) return bad("version");
  if (!isIn(VOICE_STYLES, raw.sampleStyle)) return bad("sampleStyle");
  const st = raw.style;
  if (st !== undefined) {
    if (!isObj(st)) return bad("style");
    for (const k of Object.keys(st)) if (!isIn(STYLE_SETTINGS, k)) return bad(`style.${k}`);
    for (const k of STYLE_SETTINGS) if (!optionalIn(STYLE_STOPS, st, k)) return bad(`style.${k}`);
  }
  if (!optionalIn(VOICE_PACES, raw, "pace")) return bad("pace");
  if (!optionalIn(VOICE_STYLES, raw, "presetSpeed")) return bad("presetSpeed");
  if (!optionalIn(VOICE_STYLES, raw, "presetTone")) return bad("presetTone");
  const style = st as VoiceStyleStops | undefined;
  const v = {
    sampleStyle: raw.sampleStyle,
    style: style ? { speed: style.speed, warmth: style.warmth, emotion: style.emotion } : undefined,
    pace: raw.pace as VoicePace | undefined,
    presetSpeed: raw.presetSpeed as VoiceStyle | undefined,
    presetTone: raw.presetTone as VoiceStyle | undefined,
  };
  const error = styleVoiceError(v);
  if (error) return { ok: false, error };
  return { ok: true, value: buildStyleVoice(v.sampleStyle, v.style, v.pace, v.presetSpeed, v.presetTone) };
}

/**
 * The style controls NOT shown on the screen an edit is made on.
 * `visibleControls` absent = all three shown (the rule as released in v0.3.0).
 */
export const hiddenStyleControls = (visibleControls: readonly StyleSetting[] | undefined): ReadonlySet<StyleSetting> =>
  new Set(visibleControls ? STYLE_SETTINGS.filter((k) => !visibleControls.includes(k)) : []);

export type StyleEditResult = { ok: true; speedEdited: boolean } | { ok: false; error: string };

/**
 * Applies a write's `style` object (a plain object) onto `next`, the voice
 * being written (the stored voice with the write overlaid). Reads the stored
 * style keys from `stored`; sets or removes `style`, `sampleStyle`, `pace`,
 * `presetSpeed` and `presetTone` on `next`. `sampleStyleWritten`: the same
 * write names `sampleStyle` (an admin picking a preset), which turns the
 * preset rule off. `hidden`: hiddenStyleControls(visibleControls).
 *
 * The rules (as released): a value equal to what a slider shows is no edit;
 * an edit of a hidden control is refused; on an account still on an old
 * preset, the first edit writes all three stops and drops the preset, a
 * hidden control staying absent and the preset's own words for it kept
 * (`presetSpeed`, `presetTone`); a kept tone ends at the first warmth /
 * emotion edit; a speed edit removes a kept v1 pace and a kept preset speed.
 * The result is not canonical: the caller reads it back.
 */
export function applyStyleEdit(stored: StyleVoice, next: Obj, styleWrite: Obj, sampleStyleWritten: boolean, hidden: ReadonlySet<StyleSetting>): StyleEditResult {
  const sp: Obj = { ...styleWrite };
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
  if (isPresetMode(stored) && !sampleStyleWritten && Object.keys(sp).length) {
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
  return { ok: true, speedEdited };
}
