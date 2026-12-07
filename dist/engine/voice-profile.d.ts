/**
 * Voice profile -> per-engine options. Moved verbatim from the call worker's
 * src/voice-profile.ts (no behaviour change; the Gemini enums come from
 * ./gemini-enums.ts instead of @google/genai, with the same string values).
 *
 * The web sends the tenant's full effective profile (defaults = today's exact
 * behaviour, web lib/voice-profile.ts). The mapping is pure: with the
 * default profile it returns exactly the options the worker used before the
 * voice profile existed, for every engine (test/voice-profile.test.ts).
 *
 * `VoiceProfile` here is the WORKER's view: `pace` has three values (the web
 * folds its two extra ends into fields the worker reads before serving).
 */
import { ActivityHandling, EndSensitivity, StartSensitivity } from './gemini-enums.js';
import type { RealtimeProvider } from '../catalogue/engines.js';
export interface VoiceProfile {
    turnSensitivity: number;
    bargeIn: boolean;
    keyTerms: string[];
    languageHint: 'auto' | 'fr' | 'he' | 'en';
    voiceOverrides: Partial<Record<RealtimeProvider, string>>;
    minInterruptionMs: number;
    idleHangupSec: number;
    maxDurationMin: number;
    pace: 'slow' | 'normal' | 'fast';
    pronunciations: Array<{
        term: string;
        sayAs: string;
    }>;
    fillers: boolean;
    speakingStyle: string;
    languageLock: boolean;
    openaiTurnMode: 'server_vad' | 'semantic_vad';
    openaiEagerness: 'auto' | 'low' | 'medium' | 'high';
    openaiNoiseReduction: 'off' | 'near_field' | 'far_field';
    openaiReasoning: 'default' | 'none' | 'low' | 'medium' | 'high';
    grokReasoning: 'high' | 'none';
}
/** Mirror of the web DEFAULT_VOICE_PROFILE (2026-11-03 behaviour). */
export declare const DEFAULT_VOICE_PROFILE: VoiceProfile;
/**
 * The cap on the ADMIN's own free text in the speaking style (the web caps
 * it before serving; equal to the v1 contract's advanced.speakingStyle limit).
 */
export declare const ADMIN_STYLE_MAX = 300;
/**
 * The cap resolveVoiceProfile applies to the SERVED speakingStyle. The web
 * serves [styleInstructions, languageInstructions, the admin's text] joined
 * by a space; only the admin's part is capped (ADMIN_STYLE_MAX), so the cap
 * here is the admin's cap + 1 + the module's own longest text
 * (MAX_MODULE_STYLE_LENGTH, computed): the module's sentences are never cut.
 */
export declare const SPEAKING_STYLE_MAX: number;
/** Profile from the agent config; anything missing or invalid -> default. */
export declare function resolveVoiceProfile(raw: unknown): VoiceProfile;
/**
 * Turn sensitivity 1..5 -> server VAD. 3 is today's tuning (threshold 0.75,
 * 350 ms of silence). Lower = waits longer before answering (fewer cut-offs);
 * higher = answers sooner after a pause.
 */
export declare const VAD_BY_LEVEL: Record<number, {
    threshold: number;
    silenceMs: number;
    prefixMs: number;
}>;
export declare const PACE_FACTOR: {
    readonly slow: 0.9;
    readonly normal: 1;
    readonly fast: 1.15;
};
export interface MapContext {
    /** OpenAI model of the tenant (cfg.model). */
    model: string;
    /** Tenant speed setting (cfg.speed), OpenAI only. */
    speed: number;
    primaryLanguage: string | null | undefined;
    /** BYO external brain: the model must not answer on its own. */
    webhookMode: boolean;
}
export interface OpenAIMapped {
    turnDetection: Record<string, unknown>;
    speed: number;
    noiseReduction?: {
        type: 'near_field' | 'far_field';
    };
    reasoning?: {
        effort: 'low' | 'medium' | 'high';
    };
    transcriptionLanguage: string;
}
export declare function mapOpenAI(p: VoiceProfile, ctx: MapContext): OpenAIMapped;
export interface GeminiMapped {
    automaticActivityDetection: {
        startOfSpeechSensitivity: StartSensitivity;
        endOfSpeechSensitivity: EndSensitivity;
        prefixPaddingMs: number;
        silenceDurationMs: number;
    };
    /** Only set when barge-in is off (default: Gemini's own, i.e. interrupts). */
    activityHandling?: ActivityHandling;
    language: string;
}
export declare function mapGemini(p: VoiceProfile, ctx: MapContext): GeminiMapped;
export interface GrokMapped {
    /** undefined = keep the plugin's xAI-tuned default (today). */
    turnDetection?: Record<string, unknown>;
    /** undefined = xAI default ("high"), nothing sent (today). */
    reasoningEffort?: 'none';
}
export declare function mapGrok(p: VoiceProfile, ctx: MapContext): GrokMapped;
/** Session-level settings, same for every engine. */
export interface SessionMapped {
    /** undefined = the SDK defaults (today): interruptions on, 500 ms. */
    interruption?: {
        enabled: boolean;
        minDuration: number;
    };
    idleHangupMs: number;
    maxDurationMs: number;
}
export declare function mapSession(p: VoiceProfile): SessionMapped;
/**
 * Instructions block from our layer (pace on non-OpenAI engines, fillers,
 * style, pronunciations, key terms, language lock). Empty for the default
 * profile, so the prompt is unchanged.
 */
export declare function profileInstructions(p: VoiceProfile, provider: RealtimeProvider, ctx: MapContext): string;
export declare function clampSpeed(s: number): number;
