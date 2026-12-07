import { type VoicePace, type VoiceStyle } from "./public.js";
/** The five stops of every style slider. */
export declare const STYLE_STOPS: readonly [0, 1, 2, 3, 4];
export type StyleStop = (typeof STYLE_STOPS)[number];
/** The middle stop: today's behaviour. Stored ABSENT (a write of 2 removes the key). */
export declare const STYLE_MIDDLE_STOP: 2;
export declare const STYLE_SETTINGS: readonly ["speed", "warmth", "emotion"];
export type StyleSetting = (typeof STYLE_SETTINGS)[number];
/** The stored `style` object: every key optional, absent = the middle stop. */
export type VoiceStyleStops = {
    speed?: StyleStop | undefined;
    warmth?: StyleStop | undefined;
    emotion?: StyleStop | undefined;
};
/** What the three sliders show (every key present). */
export type DisplayedStyle = {
    speed: StyleStop;
    warmth: StyleStop;
    emotion: StyleStop;
};
/**
 * v1 pace <-> v2 speed stop. slow / normal / fast = stops 1 / 2 / 3; the two
 * ends of the five-notch pace are the two end stops.
 */
export declare const PACE_TO_SPEED_STOP: Record<VoicePace, StyleStop>;
export declare const SPEED_STOP_TO_PACE: Record<StyleStop, VoicePace>;
/**
 * The (warmth, emotion) pair each old style preset SHOWS on the sliders.
 * Display only: while an account keeps its preset, the instruction text is
 * the preset's own text, byte-identical. "warm" is the default (an empty
 * text = today), so it is never in preset mode and shows the middle stops.
 */
export declare const STYLE_PRESET_PAIRS: Record<VoiceStyle, {
    warmth: StyleStop;
    emotion: StyleStop;
}>;
/**
 * Preset mode: an old preset (not the default) and neither warmth nor emotion
 * set. The instruction text is then the preset's, exactly as today.
 */
export declare function isPresetMode(v: {
    sampleStyle: VoiceStyle;
    style?: VoiceStyleStops | undefined;
}): boolean;
/** The stops the three sliders show; in preset mode, the preset's pair. */
export declare function displayedStyle(v: {
    sampleStyle: VoiceStyle;
    style?: VoiceStyleStops | undefined;
}): DisplayedStyle;
/** The preferred language a profile may name. Absent = "auto" (no preferred language). */
export declare const CALL_LANGUAGES: readonly ["fr", "en", "he", "es", "ar", "ru"];
export type CallLanguage = (typeof CALL_LANGUAGES)[number];
/** The stored `language` object. adapt absent = !languageLock. */
export type VoiceLanguage = {
    preferred?: CallLanguage | undefined;
    adapt?: boolean | undefined;
};
