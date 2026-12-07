/**
 * Voice contract v2 -> the diction and language instruction text for each
 * engine. Pure. With no style and no language set, every function returns
 * today's value: the preset's text ("" for the default), a speed factor of
 * 1, and no language text.
 *
 * Where the text goes: styleInstructions() is the text today's style preset
 * holds (VOICE_STYLE_PRESETS[style][engine].instruction), i.e. what is
 * prepended to the speaking-style line of the voice profile.
 */
import type { RealtimeProvider } from '../catalogue/engines.js';
import { type VoiceV2 } from '../profile/contract-v2.js';
import type { VoicePace } from '../profile/public.js';
import { STYLE_MIDDLE_STOP, type CallLanguage, type StyleSetting, type StyleStop } from '../profile/style.js';
type OffMiddleStop = Exclude<StyleStop, typeof STYLE_MIDDLE_STOP>;
/**
 * The fixed sentence of each stop (English, about diction only). The middle
 * stop has none: absent = today's behaviour. Speed's sentences are used only
 * by engines without a native speed setting.
 */
export declare const STYLE_SENTENCES: Record<StyleSetting, Record<OffMiddleStop, string>>;
/** Engines with a native speed setting: speed goes to the factor, never to the text. */
export declare const NATIVE_SPEED_ENGINES: ReadonlySet<RealtimeProvider>;
/**
 * Native speed factor of each speed stop. Stops 1 / 2 / 3 = today's
 * PACE_FACTOR (slow / normal / fast); the two ends = the five-notch pace's
 * ends (PACE_SPEED very_slow / very_fast).
 */
export declare const SPEED_STOP_FACTOR: Record<StyleStop, number>;
type StyleInput = Pick<VoiceV2, 'sampleStyle' | 'style'>;
/**
 * The diction text for `engine`: one sentence per set setting, in the order
 * speed (engines without a native speed only), warmth, emotion, joined by a
 * space. In preset mode (an old preset, no warmth or emotion set) the warmth
 * and emotion part is the preset's text, byte-identical to today's. Nothing
 * set -> today's text ("" for the default style).
 */
export declare function styleInstructions(p: StyleInput, engine: RealtimeProvider): string;
/**
 * The factor the style applies to the engine's native speed (1 for an engine
 * without one, which gets the speed in words instead): the speed stop's
 * factor, times the preset's own factor while in preset mode (today's
 * VOICE_STYLE_PRESETS speedFactor). Rounded to 3 decimals.
 */
export declare function styleSpeedFactor(p: StyleInput, engine: RealtimeProvider): number;
/** English names of the call languages, for the instruction text. */
export declare const CALL_LANGUAGE_NAMES: Record<CallLanguage, string>;
type LanguageInput = Pick<VoiceV2, 'language' | 'languageLock'>;
/**
 * The language rule as instruction text: with a preferred language, ONE
 * sentence (start the call in it and keep to it; switch to the caller's
 * language if the caller speaks another one). No preferred language ("auto")
 * -> "" (today). The admin's languageLock is the only thing that stops the
 * adaptation: when it is on -> "", and the admin's lock line (written by
 * today's profileInstructions) stays the only language rule. A stored
 * `language.adapt` (admin-only) has no effect on the text in v0.3.0.
 */
export declare function languageInstructions(p: LanguageInput): string;
/** The style of a call, for one engine: one speed form only (see callStyle). */
export interface CallStyle {
    /** The stored contract version the style was read from (0 = unreadable: today's default). */
    version: 0 | 1 | 2;
    /** The diction text (what today's preset instruction holds). */
    instruction: string;
    /** Factor on the engine's native speed (1 on an engine without one). */
    speedFactor: number;
    /**
     * The pace to serve in the worker's voice profile. A v1 voice: its own pace,
     * so today's pace words / factors apply exactly as today. A v2 voice:
     * always "normal", since its speed is already in `instruction` (gemini /
     * xai) or in `speedFactor` (openai). So the two speed forms never meet.
     */
    pace: VoicePace;
}
/**
 * The style of a call from a STORED voice (v1 or v2), fail-open: an
 * unreadable voice gives today's default. A v1 voice keeps today's text,
 * factor and pace words (its pace is served as is); the v2 speed sentence
 * and factor apply to v2 voices only.
 */
export declare function callStyle(stored: unknown, engine: RealtimeProvider): CallStyle;
export {};
