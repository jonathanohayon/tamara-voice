export type VoiceGender = "f" | "m";
/** Gender of each voice — the ONE table. */
export declare const VOICE_GENDER: Record<string, VoiceGender>;
export declare const VOICE_IDS: string[];
/**
 * Customer-facing voice numbers ("Voice 1"…): each voice's position here.
 * Supplier voice ids never reach the UI. APPEND ONLY — reordering would
 * rename every customer's voice.
 */
export declare const VOICE_ORDER: readonly ["marin", "cedar", "coral", "sage", "shimmer", "nova", "ballad", "verse", "alloy", "echo", "ash", "fable", "onyx"];
export declare const DEFAULT_VOICE_ID = "marin";
export declare const VOICE_PACES: readonly ["very_slow", "slow", "normal", "fast", "very_fast"];
export type VoicePace = (typeof VOICE_PACES)[number];
/**
 * Speed factor of each pace (engines without a speed setting get the pace in
 * words). slow / normal / fast = TODAY's values (applied by the voice agent);
 * the two ends are folded in when serving.
 * The two ends are PROVISIONAL until heard: tune them here only.
 */
export declare const PACE_SPEED: Record<VoicePace, number>;
export declare const VOICE_STYLES: readonly ["warm", "professional", "dynamic", "calm"];
export type VoiceStyle = (typeof VOICE_STYLES)[number];
/** "warm" = today's behaviour, exactly. */
export declare const DEFAULT_VOICE_STYLE: VoiceStyle;
/** Tenants can't pick a style until the styles are tuned and heard. Admins can. */
export declare const STYLE_SELECTOR_TENANT_VISIBLE = false;
/** Recommended voices, 3 female + 3 male, interleaved (picker and samples). */
export declare const RECOMMENDED_VOICE_IDS: readonly ["marin", "cedar", "coral", "ballad", "sage", "ash"];
export declare const SAMPLE_LANGUAGES: readonly ["fr", "he", "en"];
export type SampleLanguage = (typeof SAMPLE_LANGUAGES)[number];
export * from "./style.js";
export { CALL_START_LANGUAGES, isCallStartLanguage, type CallStartLanguage } from "../catalogue/call-start-languages.js";
