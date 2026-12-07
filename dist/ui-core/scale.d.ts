import { type StyleVoice } from "../profile/style-edit.js";
import { type StyleSetting, type StyleStop } from "../profile/style.js";
export { displayedStyle, isPresetMode, STYLE_MIDDLE_STOP, STYLE_PRESET_STOPS, STYLE_SETTINGS, STYLE_STOPS, type DisplayedStyle, type StyleSetting, type StyleStop, type VoiceStyleStops, } from "../profile/style.js";
export { DEFAULT_VOICE_STYLE, VOICE_STYLES, type VoicePace, type VoiceStyle } from "../profile/presets.js";
export { readStyleVoice, type StyleVoice, type StyleVoiceParse } from "../profile/style-edit.js";
/** A style setting (speed / warmth / emotion). */
export type StyleKey = StyleSetting;
export declare const VOICE_STYLE_MESSAGE_KEYS: readonly ["voiceStyle.speed", "voiceStyle.speedLow", "voiceStyle.speedHigh", "voiceStyle.warmth", "voiceStyle.warmthLow", "voiceStyle.warmthHigh", "voiceStyle.emotion", "voiceStyle.emotionLow", "voiceStyle.emotionHigh", "voiceStyle.default", "voiceStyle.inTest", "voiceStyle.language"];
export type VoiceStyleMessageKey = (typeof VOICE_STYLE_MESSAGE_KEYS)[number];
/** A scale's three keys: its name, its low end, its high end. */
export type StyleScaleKeys = {
    readonly label: VoiceStyleMessageKey;
    readonly low: VoiceStyleMessageKey;
    readonly high: VoiceStyleMessageKey;
};
export declare const STYLE_SCALE_KEYS: Readonly<Record<StyleKey, StyleScaleKeys>>;
/** A control to draw (what styleControls returns; plain data the server can send). */
export type StyleControl = {
    readonly key: StyleKey;
    readonly inTest: boolean;
    readonly messages: StyleScaleKeys;
};
export declare function isStyleKey(key: unknown): key is StyleKey;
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
 * What a scale shows for an ALREADY READ voice (the style keys of a
 * parseVoiceV2 / readStyleVoice result). Unknown key → null.
 */
export declare function scaleStateOf(v: StyleVoice, key: unknown): ScaleState | null;
/**
 * What a scale shows for a STORED voice (v1 or v2): what the call does. A
 * preset account shows the preset's stops and is never « par défaut »; so is
 * a setting the call takes from a kept preset marker (the preset's stop,
 * `fromPreset`). A setting with its own stop shows it. Reads the style keys
 * only (readStyleVoice): unreadable style keys or unknown key → null.
 */
export declare function scaleState(stored: unknown, key: unknown): ScaleState | null;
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
export declare function editScale(stored: unknown, key: unknown, stop: unknown, visibleControls: readonly StyleKey[]): StyleVoice | null;
