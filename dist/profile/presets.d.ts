export declare const VOICE_PACES: readonly ["very_slow", "slow", "normal", "fast", "very_fast"];
export type VoicePace = (typeof VOICE_PACES)[number];
export declare const VOICE_STYLES: readonly ["warm", "professional", "dynamic", "calm"];
export type VoiceStyle = (typeof VOICE_STYLES)[number];
/** "warm" = today's behaviour, exactly. */
export declare const DEFAULT_VOICE_STYLE: VoiceStyle;
