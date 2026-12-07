// Voice contract v2: the style sliders and the call languages, as plain
// data. Tenant-safe (no supplier name, no zod): re-exported by
// tamara-voice/public so a dashboard screen can draw the sliders.

import { DEFAULT_VOICE_STYLE, type VoicePace, type VoiceStyle } from "./public.js";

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
 * The (warmth, emotion) pair each old style preset SHOWS on the sliders.
 * Display only: while an account keeps its preset, the instruction text is
 * the preset's own text, byte-identical. "warm" is the default (an empty
 * text = today), so it is never in preset mode and shows the middle stops.
 */
export const STYLE_PRESET_PAIRS: Record<VoiceStyle, { warmth: StyleStop; emotion: StyleStop }> = {
  warm: { warmth: 3, emotion: 2 },
  professional: { warmth: 1, emotion: 1 },
  dynamic: { warmth: 2, emotion: 3 },
  calm: { warmth: 2, emotion: 1 },
};

/**
 * Preset mode: an old preset (not the default) and neither warmth nor emotion
 * set. The instruction text is then the preset's, exactly as today.
 */
export function isPresetMode(v: { sampleStyle: VoiceStyle; style?: VoiceStyleStops | undefined }): boolean {
  return v.sampleStyle !== DEFAULT_VOICE_STYLE && v.style?.warmth === undefined && v.style?.emotion === undefined;
}

/** The stops the three sliders show; in preset mode, the preset's pair. */
export function displayedStyle(v: { sampleStyle: VoiceStyle; style?: VoiceStyleStops | undefined }): DisplayedStyle {
  const pair = isPresetMode(v) ? STYLE_PRESET_PAIRS[v.sampleStyle] : undefined;
  return {
    speed: v.style?.speed ?? STYLE_MIDDLE_STOP,
    warmth: pair ? pair.warmth : (v.style?.warmth ?? STYLE_MIDDLE_STOP),
    emotion: pair ? pair.emotion : (v.style?.emotion ?? STYLE_MIDDLE_STOP),
  };
}

// ── Languages of the call ──────────────────────────────────────────────

/** The preferred language a profile may name. Absent = "auto" (no preferred language). */
export const CALL_LANGUAGES = ["fr", "en", "he", "es", "ar", "ru"] as const;
export type CallLanguage = (typeof CALL_LANGUAGES)[number];

/** The stored `language` object. adapt absent = !languageLock. */
export type VoiceLanguage = {
  preferred?: CallLanguage | undefined;
  adapt?: boolean | undefined;
};
