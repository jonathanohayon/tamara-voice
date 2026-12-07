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
import type { VoiceV2 } from '../profile/contract-v2.js';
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
 * The language rule as instruction text (sentences joined by a space):
 *   - a preferred language: the greeting and the first turn are in it;
 *   - adapt on (default: !languageLock): when the caller speaks another
 *     language, answer in the caller's language; adapt off: keep to the
 *     preferred language.
 * No preferred language ("auto") -> "" (today). languageLock on (an admin
 * setting) -> "": the admin's lock line, which today's profileInstructions
 * already writes, governs the language and nothing may contradict it.
 */
export declare function languageInstructions(p: LanguageInput): string;
export {};
