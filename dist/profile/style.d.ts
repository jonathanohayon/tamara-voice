import { type VoicePace, type VoiceStyle } from "./presets.js";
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
 * The stops each old style preset SHOWS on the three sliders, and what the
 * first edit of any slider writes for the two it does not name. While an
 * account keeps its preset, the instruction text is the preset's own text,
 * byte-identical. "warm" is the default (an empty text = today): all three
 * middle stops, and never in preset mode. dynamic and calm carry a pace, so
 * their speed is off the middle.
 */
export declare const STYLE_PRESET_STOPS: Record<VoiceStyle, DisplayedStyle>;
/**
 * Preset mode: an old preset (not the default) and neither warmth nor emotion
 * set. The instruction text is then the preset's, exactly as today. A speed
 * may be set: it is a v1 pace read as a stop, not a slider edit.
 */
export declare function isPresetMode(v: {
    sampleStyle: VoiceStyle;
    style?: VoiceStyleStops | undefined;
}): boolean;
/**
 * The old presets that carry a speed of their own (off the middle stop:
 * dynamic and calm). Only these can leave a kept preset speed (`presetSpeed`)
 * when the preset is dropped on an engine that hides the speed control.
 */
export declare const SPEED_PRESETS: readonly VoiceStyle[];
/**
 * The old presets that carry a tone of their own (warmth or emotion off the
 * middle stop: professional, dynamic, calm). Only these can leave a kept
 * preset tone (`presetTone`) when the preset is dropped while the warmth /
 * emotion controls are hidden (the rollout gate).
 */
export declare const TONE_PRESETS: readonly VoiceStyle[];
/**
 * The stops the three sliders show. The speed: the stored stop, else a kept
 * v1 pace's stop, else a kept preset speed's stop (`presetSpeed`), else (in
 * preset mode) the preset's speed. In preset mode, or with a kept preset
 * tone (`presetTone`), warmth and emotion are the preset's stops.
 */
export declare function displayedStyle(v: {
    sampleStyle: VoiceStyle;
    style?: VoiceStyleStops | undefined;
    pace?: VoicePace | undefined;
    presetSpeed?: VoiceStyle | undefined;
    presetTone?: VoiceStyle | undefined;
}): DisplayedStyle;
/** The preferred language a profile may name. Absent = "auto" (no preferred language). */
export declare const CALL_LANGUAGES: readonly ["fr", "en", "he", "es", "ar", "ru"];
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
