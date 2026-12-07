// tamara-voice/ui-core/scale: the style scales for BROWSER code, with no
// supplier name, no engine, no voice table and no zod anywhere in its import
// graph (a test walks the built graph). What a scale shows (scaleState), what
// moving it makes the scales show (editScale), the stops, the preset stops,
// and the message KEYS (each site words them).
//
// The engine is not an input here: the caller passes `visibleControls`, the
// keys of the controls its screen shows, computed by the server with
// ui-core/voice-style's styleControls(engine, viewer, opened). The rules are
// the contract's own (../profile/style-edit.ts, which the contract itself
// runs), applied to the STYLE keys of the voice only: the full read and the
// real write stay the server's (parseVoiceV2, applyTenantVoiceEdit /
// mergeVoiceV2). Pure: no DOM, no I/O, never throws.

import { applyStyleEdit, hiddenStyleControls, readStyleVoice, type StyleVoice } from "../profile/style-edit.js";
import { displayedStyle, isPresetMode, STYLE_MIDDLE_STOP, STYLE_SETTINGS, STYLE_STOPS, type StyleSetting, type StyleStop } from "../profile/style.js";

export {
  displayedStyle,
  isPresetMode,
  STYLE_MIDDLE_STOP,
  STYLE_PRESET_STOPS,
  STYLE_SETTINGS,
  STYLE_STOPS,
  type DisplayedStyle,
  type StyleSetting,
  type StyleStop,
  type VoiceStyleStops,
} from "../profile/style.js";
export { DEFAULT_VOICE_STYLE, VOICE_STYLES, type VoicePace, type VoiceStyle } from "../profile/presets.js";
export { readStyleVoice, type StyleVoice, type StyleVoiceParse } from "../profile/style-edit.js";

/** A style setting (speed / warmth / emotion). */
export type StyleKey = StyleSetting;

// ── Message keys ─────────────────────────────────────────────────────────

export const VOICE_STYLE_MESSAGE_KEYS = [
  "voiceStyle.speed",
  "voiceStyle.speedLow",
  "voiceStyle.speedHigh",
  "voiceStyle.warmth",
  "voiceStyle.warmthLow",
  "voiceStyle.warmthHigh",
  "voiceStyle.emotion",
  "voiceStyle.emotionLow",
  "voiceStyle.emotionHigh",
  "voiceStyle.default",
  "voiceStyle.inTest",
  "voiceStyle.language",
] as const;
export type VoiceStyleMessageKey = (typeof VOICE_STYLE_MESSAGE_KEYS)[number];

/** A scale's three keys: its name, its low end, its high end. */
export type StyleScaleKeys = { readonly label: VoiceStyleMessageKey; readonly low: VoiceStyleMessageKey; readonly high: VoiceStyleMessageKey };

export const STYLE_SCALE_KEYS: Readonly<Record<StyleKey, StyleScaleKeys>> = {
  speed: { label: "voiceStyle.speed", low: "voiceStyle.speedLow", high: "voiceStyle.speedHigh" },
  warmth: { label: "voiceStyle.warmth", low: "voiceStyle.warmthLow", high: "voiceStyle.warmthHigh" },
  emotion: { label: "voiceStyle.emotion", low: "voiceStyle.emotionLow", high: "voiceStyle.emotionHigh" },
};

/** A control to draw (what styleControls returns; plain data the server can send). */
export type StyleControl = { readonly key: StyleKey; readonly inTest: boolean; readonly messages: StyleScaleKeys };

export function isStyleKey(key: unknown): key is StyleKey {
  return typeof key === "string" && (STYLE_SETTINGS as readonly string[]).includes(key);
}

// ── A scale's state ──────────────────────────────────────────────────────

export type ScaleState = {
  /** The stop the scale shows, 0..4 (the contract's displayedStyle). */
  readonly stop: StyleStop;
  /** « par défaut »: the middle stop, stored absent, and no preset. */
  readonly isDefault: boolean;
  /**
   * The stop is an old preset's: the account is still on it, or the call
   * takes this setting from it through a kept marker (`presetSpeed` /
   * `presetTone`).
   */
  readonly fromPreset: boolean;
};

/**
 * Whether the CALL takes this setting from a kept preset marker: the setting
 * itself absent, and `presetSpeed` (for speed) or `presetTone` (for warmth /
 * emotion) carrying the preset's words. A kept v1 pace is the speed the call
 * keeps before any marker, so the speed is then not the marker's.
 */
function fromMarker(v: StyleVoice, key: StyleKey): boolean {
  if (v.style?.[key] !== undefined) return false;
  if (key === "speed") return v.presetSpeed !== undefined && v.pace === undefined;
  return v.presetTone !== undefined;
}

/**
 * What a scale shows for an ALREADY READ voice (the style keys of a
 * parseVoiceV2 / readStyleVoice result). Unknown key → null.
 */
export function scaleStateOf(v: StyleVoice, key: unknown): ScaleState | null {
  if (!isStyleKey(key)) return null;
  const preset = isPresetMode(v);
  const stop = displayedStyle(v)[key];
  if (!preset && fromMarker(v, key)) return { stop, isDefault: false, fromPreset: true };
  return { stop, isDefault: !preset && stop === STYLE_MIDDLE_STOP, fromPreset: preset };
}

/**
 * What a scale shows for a STORED voice (v1 or v2): what the call does. A
 * preset account shows the preset's stops and is never « par défaut »; so is
 * a setting the call takes from a kept preset marker (the preset's stop,
 * `fromPreset`). A setting with its own stop shows it. Reads the style keys
 * only (readStyleVoice): unreadable style keys or unknown key → null.
 */
export function scaleState(stored: unknown, key: unknown): ScaleState | null {
  if (!isStyleKey(key)) return null;
  const r = readStyleVoice(stored);
  return r.ok ? scaleStateOf(r.value, key) : null;
}

// ── An edit ──────────────────────────────────────────────────────────────

/**
 * The style keys stored after moving one scale (the contract's slider rule:
 * the middle stop stored absent; a value equal to what the scale shows is no
 * edit; on a preset account the first edit writes the shown stops and drops
 * the preset; a hidden control is never written, a preset's own words for it
 * kept as `presetSpeed` / `presetTone`).
 *
 * `visibleControls`: the keys of the controls the screen SHOWS (the server's
 * styleControls(engine, viewer, opened)); REQUIRED, a non-array → null. An
 * edit of a hidden control → null. Refused (unreadable style keys, unknown
 * key, stop outside 0..4) → null.
 *
 * Returns the STYLE keys only, equal to those of the stored voice the
 * server's write returns. An admin's speed edit also clears the admin's
 * custom speed (`advanced.speed`), which is not a style key: the server's
 * write does it.
 */
export function editScale(stored: unknown, key: unknown, stop: unknown, visibleControls: readonly StyleKey[]): StyleVoice | null {
  if (!isStyleKey(key) || !(STYLE_STOPS as readonly unknown[]).includes(stop)) return null;
  if (!Array.isArray(visibleControls)) return null;
  const s = readStyleVoice(stored);
  if (!s.ok) return null;
  const next: Record<string, unknown> = { ...s.value };
  const r = applyStyleEdit(s.value, next, { [key]: stop }, false, hiddenStyleControls(visibleControls));
  if (!r.ok) return null;
  // The contract reads its write back (checks + canonical form): so does this.
  const back = readStyleVoice({ ...next, version: 2 });
  return back.ok ? back.value : null;
}
