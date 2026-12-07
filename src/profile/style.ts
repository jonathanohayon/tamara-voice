// Voice contract v2: the style sliders and the call languages, as plain
// data. Tenant-safe (no supplier name, no zod): re-exported by
// tamara-voice/public so a dashboard screen can draw the sliders.

import { DEFAULT_VOICE_STYLE, type VoicePace, type VoiceStyle } from "./presets.js";

// ── Style: three sliders, five stops each ──────────────────────────────

/** The five stops of every style slider. */
export const STYLE_STOPS = [0, 1, 2, 3, 4] as const;
export type StyleStop = (typeof STYLE_STOPS)[number];
/** The middle stop: today's behaviour. Stored ABSENT (a write of 2 removes the key). */
export const STYLE_MIDDLE_STOP = 2 as const;

export const STYLE_SETTINGS = ["speed", "warmth", "emotion"] as const;
export type StyleSetting = (typeof STYLE_SETTINGS)[number];

/** The stored `style` object: every key optional, absent = the middle stop. */
export type VoiceStyleStops = {
  speed?: StyleStop | undefined;
  warmth?: StyleStop | undefined;
  emotion?: StyleStop | undefined;
};

/** What the three sliders show (every key present). */
export type DisplayedStyle = { speed: StyleStop; warmth: StyleStop; emotion: StyleStop };

/**
 * v1 pace <-> v2 speed stop. slow / normal / fast = stops 1 / 2 / 3; the two
 * ends of the five-notch pace are the two end stops.
 */
export const PACE_TO_SPEED_STOP: Record<VoicePace, StyleStop> = {
  very_slow: 0,
  slow: 1,
  normal: 2,
  fast: 3,
  very_fast: 4,
};
export const SPEED_STOP_TO_PACE: Record<StyleStop, VoicePace> = {
  0: "very_slow",
  1: "slow",
  2: "normal",
  3: "fast",
  4: "very_fast",
};

/**
 * The stops each old style preset SHOWS on the three sliders, and what the
 * first edit of any slider writes for the two it does not name. While an
 * account keeps its preset, the instruction text is the preset's own text,
 * byte-identical. "warm" is the default (an empty text = today): all three
 * middle stops, and never in preset mode. dynamic and calm carry a pace, so
 * their speed is off the middle.
 */
export const STYLE_PRESET_STOPS: Record<VoiceStyle, DisplayedStyle> = {
  warm: { speed: 2, warmth: 2, emotion: 2 },
  professional: { speed: 2, warmth: 1, emotion: 1 },
  dynamic: { speed: 3, warmth: 3, emotion: 3 },
  calm: { speed: 1, warmth: 3, emotion: 1 },
};

/**
 * Preset mode: an old preset (not the default) and neither warmth nor emotion
 * set. The instruction text is then the preset's, exactly as today. A speed
 * may be set: it is a v1 pace read as a stop, not a slider edit.
 */
export function isPresetMode(v: { sampleStyle: VoiceStyle; style?: VoiceStyleStops | undefined }): boolean {
  return v.sampleStyle !== DEFAULT_VOICE_STYLE && v.style?.warmth === undefined && v.style?.emotion === undefined;
}

/**
 * The old presets that carry a speed of their own (off the middle stop:
 * dynamic and calm). Only these can leave a kept preset speed (`presetSpeed`)
 * when the preset is dropped on an engine that hides the speed control.
 */
export const SPEED_PRESETS: readonly VoiceStyle[] = (Object.keys(STYLE_PRESET_STOPS) as VoiceStyle[]).filter(
  (s) => STYLE_PRESET_STOPS[s].speed !== STYLE_MIDDLE_STOP,
);

/**
 * The old presets that carry a tone of their own (warmth or emotion off the
 * middle stop: professional, dynamic, calm). Only these can leave a kept
 * preset tone (`presetTone`) when the preset is dropped while the warmth /
 * emotion controls are hidden (the rollout gate).
 */
export const TONE_PRESETS: readonly VoiceStyle[] = (Object.keys(STYLE_PRESET_STOPS) as VoiceStyle[]).filter(
  (s) => STYLE_PRESET_STOPS[s].warmth !== STYLE_MIDDLE_STOP || STYLE_PRESET_STOPS[s].emotion !== STYLE_MIDDLE_STOP,
);

/**
 * The stops the three sliders show. The speed: the stored stop, else a kept
 * v1 pace's stop, else a kept preset speed's stop (`presetSpeed`), else (in
 * preset mode) the preset's speed. In preset mode, or with a kept preset
 * tone (`presetTone`), warmth and emotion are the preset's stops.
 */
export function displayedStyle(v: {
  sampleStyle: VoiceStyle;
  style?: VoiceStyleStops | undefined;
  pace?: VoicePace | undefined;
  presetSpeed?: VoiceStyle | undefined;
  presetTone?: VoiceStyle | undefined;
}): DisplayedStyle {
  const preset = isPresetMode(v) ? STYLE_PRESET_STOPS[v.sampleStyle] : undefined;
  const tone = preset ?? (v.presetTone ? STYLE_PRESET_STOPS[v.presetTone] : undefined);
  const kept = v.presetSpeed ? STYLE_PRESET_STOPS[v.presetSpeed]?.speed : undefined;
  const speed = v.style?.speed ?? (v.pace ? PACE_TO_SPEED_STOP[v.pace] : (kept ?? preset?.speed ?? STYLE_MIDDLE_STOP));
  return {
    speed,
    warmth: tone ? tone.warmth : (v.style?.warmth ?? STYLE_MIDDLE_STOP),
    emotion: tone ? tone.emotion : (v.style?.emotion ?? STYLE_MIDDLE_STOP),
  };
}

// ── Languages of the call ──────────────────────────────────────────────

/** The preferred language a profile may name. Absent = "auto" (no preferred language). */
export const CALL_LANGUAGES = ["fr", "en", "he", "es", "ar", "ru"] as const;
export type CallLanguage = (typeof CALL_LANGUAGES)[number];

/**
 * The stored `language` object. A tenant sets only `preferred`. `adapt` is
 * admin-only and, in v0.3.0, has no effect on the instruction text: the
 * adaptation is stopped only by the admin's languageLock (adapt = !languageLock).
 */
export type VoiceLanguage = {
  preferred?: CallLanguage | undefined;
  adapt?: boolean | undefined;
};
