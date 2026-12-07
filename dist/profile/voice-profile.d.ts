export { VOICE_PACES as PACES } from "./public.js";
import type { VoicePace } from "./public.js";
export declare const LANGUAGE_HINTS: readonly ["auto", "fr", "he", "en"];
export declare const OPENAI_TURN_MODES: readonly ["server_vad", "semantic_vad"];
export declare const OPENAI_EAGERNESS: readonly ["auto", "low", "medium", "high"];
export declare const OPENAI_NOISE: readonly ["off", "near_field", "far_field"];
export declare const OPENAI_REASONING: readonly ["default", "none", "low", "medium", "high"];
export declare const GROK_REASONING: readonly ["high", "none"];
export type LanguageHint = (typeof LANGUAGE_HINTS)[number];
export type OpenaiTurnMode = (typeof OPENAI_TURN_MODES)[number];
export type OpenaiEagerness = (typeof OPENAI_EAGERNESS)[number];
export type OpenaiNoise = (typeof OPENAI_NOISE)[number];
export type OpenaiReasoning = (typeof OPENAI_REASONING)[number];
export type GrokReasoning = (typeof GROK_REASONING)[number];
/** The admin voice profile's shape, as the web app's profile schema infers it. */
export type VoiceProfile = {
    turnSensitivity: number;
    bargeIn: boolean;
    keyTerms: string[];
    languageHint: LanguageHint;
    voiceOverrides: {
        openai?: string | undefined;
        gemini?: string | undefined;
        xai?: string | undefined;
    };
    minInterruptionMs: number;
    idleHangupSec: number;
    maxDurationMin: number;
    pace: VoicePace;
    pronunciations: {
        term: string;
        sayAs: string;
    }[];
    fillers: boolean;
    speakingStyle: string;
    languageLock: boolean;
    openaiTurnMode: OpenaiTurnMode;
    openaiEagerness: OpenaiEagerness;
    openaiNoiseReduction: OpenaiNoise;
    openaiReasoning: OpenaiReasoning;
    grokReasoning: GrokReasoning;
};
/** Today's exact behaviour (worker on 2026-11-03). */
export declare const DEFAULT_VOICE_PROFILE: VoiceProfile;
