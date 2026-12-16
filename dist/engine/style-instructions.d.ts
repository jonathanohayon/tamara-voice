/**
 * Voice contract v2 -> the diction and language instruction text for each
 * engine. Pure. With no style and no language set, every function returns
 * today's value: the preset's text ("" for the default), a speed factor of
 * 1, and no language text.
 *
 * v0.6.0 (voice v2): the SPEED is never in this text any more. It travels as
 * the pace (5 values, CallStyle.pace) and the worker maps it per engine
 * (speedFor, ./speed.ts). The language rule lives in the prompt's language
 * block (languageRule, ./wording.ts): languageInstructions() returns "".
 *
 * Where the text goes: styleInstructions() is the text today's style preset
 * holds (VOICE_STYLE_PRESETS[style][engine].instruction), i.e. what is
 * prepended to the speaking-style line of the voice profile.
 */
import type { RealtimeProvider } from '../catalogue/engines.js';
import { type VoiceV2 } from '../profile/contract-v2.js';
import { type VoicePace, type VoiceStyle } from '../profile/public.js';
import { STYLE_MIDDLE_STOP, type CallLanguage, type StyleSetting, type StyleStop } from '../profile/style.js';
type OffMiddleStop = Exclude<StyleStop, typeof STYLE_MIDDLE_STOP>;
/**
 * The fixed sentence of each stop (English, about diction only). The middle
 * stop has none: absent = today's behaviour. Speed's sentences are used only
 * by engines without a native speed setting.
 */
export declare const STYLE_SENTENCES: Record<StyleSetting, Record<OffMiddleStop, string>>;
/**
 * @deprecated v0.6.0: no longer read (speed is never in the text; see speedFor).
 * Engines with a native speed setting in v0.5.0.
 */
export declare const NATIVE_SPEED_ENGINES: ReadonlySet<RealtimeProvider>;
/**
 * @deprecated v0.6.0: no longer read (see SPEED_BY_ENGINE in ./speed.ts).
 * Native speed factor of each speed stop. Stops 1 / 2 / 3 = today's
 * PACE_FACTOR (slow / normal / fast); the two ends = the five-notch pace's
 * ends (PACE_SPEED very_slow / very_fast).
 */
export declare const SPEED_STOP_FACTOR: Record<StyleStop, number>;
type StyleInput = Pick<VoiceV2, 'sampleStyle' | 'style'> & Pick<Partial<VoiceV2>, 'presetSpeed' | 'presetTone'>;
/**
 * The VOICE_STYLE_PRESETS column an engine reads. v0.6.0: 'openai' for EVERY
 * engine, the column without speed words (a preset's speed is its stop, served
 * as the pace and mapped per engine by the worker). The contract is unchanged.
 */
export declare function presetColumn(_engine: RealtimeProvider): 'openai' | 'gemini' | 'xai';
/**
 * An old preset's own speed WORDS on `engine`: what its instruction holds
 * beyond the native-speed engine's (openai) instruction, e.g. dynamic's
 * "Speak at a brisk pace." on gemini / xai. "" on a native-speed engine (the
 * preset's speed is its factor there) and for a preset without a speed.
 * Derived from VOICE_STYLE_PRESETS: no second table.
 */
export declare function presetSpeedWords(preset: VoiceStyle, engine: RealtimeProvider): string;
/**
 * An old preset's TONE words on `engine` (its warmth / emotion text, one
 * text): its instruction without its speed words (presetSpeedWords), e.g.
 * dynamic's "Sound upbeat and energetic, ...". Derived from
 * VOICE_STYLE_PRESETS: no second table.
 */
export declare function presetToneWords(preset: VoiceStyle, engine: RealtimeProvider): string;
/**
 * The diction text for `engine`: one sentence per set setting, in the order
 * speed (engines without a native speed only), warmth, emotion, joined by a
 * space. In preset mode (an old preset, no warmth or emotion set) the warmth
 * and emotion part is the preset's text, byte-identical to today's. A kept
 * preset speed (`presetSpeed`: the preset was dropped on an engine hiding the
 * speed control) adds that preset's own speed words to the speed part; a
 * kept preset tone (`presetTone`) is that preset's tone words in place of
 * the warmth / emotion sentences. Nothing set -> today's text ("" for the default style).
 */
export declare function styleInstructions(p: StyleInput, engine: RealtimeProvider): string;
/**
 * The factor the style applies to the engine's native speed (1 for an engine
 * without one, which gets the speed in words instead): the speed stop's
 * factor, times the preset's own factor while in preset mode (today's
 * VOICE_STYLE_PRESETS speedFactor) or of a kept preset speed (`presetSpeed`).
 * Rounded to 3 decimals.
 */
export declare function styleSpeedFactor(_p: StyleInput, _engine: RealtimeProvider): number;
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
export declare function languageInstructions(_p: LanguageInput): string;
/** The engines the module writes style text for. */
export declare const STYLE_ENGINES: readonly RealtimeProvider[];
/**
 * The longest text styleInstructions() can return on `engine`, computed from
 * the module's own data (STYLE_SENTENCES, VOICE_STYLE_PRESETS): its speed
 * part (the longest speed sentence + the longest kept preset speed words, on
 * engines without a native speed) and its tone part (the longest of: a
 * preset's text, a kept preset's tone words, the longest warmth + emotion
 * sentences). A new or longer sentence raises it automatically; a test
 * brute-forces every input combination and checks none exceeds it.
 */
export declare function maxStyleInstructionsLength(engine: RealtimeProvider): number;
/**
 * Pinned at its v0.5.0 value (the longest v0.5.0 language sentence): caps
 * never shrink, so an old web's sentence is never cut by a new worker.
 */
export declare const MAX_LANGUAGE_INSTRUCTIONS_LENGTH = 113;
/**
 * The longest text the module itself puts in the served speakingStyle: the
 * longest styleInstructions() over every engine, a space, the longest
 * languageInstructions(). Computed, so a new sentence is never cut silently.
 */
export declare const MAX_MODULE_STYLE_LENGTH: number;
/** The style of a call, for one engine: one speed form only (see callStyle). */
export interface CallStyle {
    /** The stored contract version the style was read from (0 = unreadable: today's default). */
    version: 0 | 1 | 2;
    /** The diction text (what today's preset instruction holds). */
    instruction: string;
    /** v0.6.0: always 1 (the speed is the pace). */
    speedFactor: number;
    /**
     * v0.6.0: the pace to serve in the worker's voice profile, the ONE speed
     * carrier (5 values = stops 0..4): the slider's stop, else a kept v1 pace,
     * else a kept preset speed, else (preset mode) the preset's stop. The worker
     * maps it per engine (speedFor).
     */
    pace: VoicePace;
}
/**
 * The style of a call from a STORED voice (v1 or v2), fail-open: an
 * unreadable voice gives today's default. A v1 voice, and a v2 voice that
 * still keeps its v1 pace, keep today's pace words and factor; the v2 speed
 * sentence and factor apply only once the speed slider was edited.
 */
export declare function callStyle(stored: unknown, engine: RealtimeProvider): CallStyle;
export {};
