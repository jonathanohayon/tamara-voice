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
 * `VoiceProfile` here is the WORKER's view. v0.6.0 (voice v2): `pace` has the
 * five values (very_slow … very_fast = speed stops 0..4), mapped per engine by
 * speedFor() (./speed.ts): a native speed and / or a pacing sentence.
 */
import { ActivityHandling, EndSensitivity, StartSensitivity } from './gemini-enums.js';
import type { RealtimeProvider } from '../catalogue/engines.js';
import type { VoicePace } from '../profile/public.js';
import { type PromptLanguage } from './speed.js';
import { type VoiceGender } from './wording.js';
export interface VoiceProfile {
    turnSensitivity: number;
    bargeIn: boolean;
    keyTerms: string[];
    languageHint: 'auto' | 'fr' | 'he' | 'en';
    voiceOverrides: Partial<Record<RealtimeProvider, string>>;
    minInterruptionMs: number;
    idleHangupSec: number;
    maxDurationMin: number;
    pace: VoicePace;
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
/** v0.5.0's SPEAKING_STYLE_MAX: the cap never shrinks (an old web + a new worker never cut text). */
export declare const V050_SPEAKING_STYLE_MAX = 678;
export declare const SPEAKING_STYLE_MAX: number;
/** Profile from the agent config; anything missing or invalid -> default. */
export declare function resolveVoiceProfile(raw: unknown): VoiceProfile;
/**
 * Turn sensitivity (patience) 1..5 -> server VAD. 3 is the default (threshold
 * 0.75, 350 ms of silence). Lower = waits longer before answering (fewer
 * cut-offs); higher = answers sooner after a pause.
 *
 * LEGACY_VAD_BY_LEVEL: the v0.5.0 table, unchanged. Grok reads it (its calls
 * stay byte-identical), and Gemini reads its prefix padding.
 */
export declare const LEGACY_VAD_BY_LEVEL: Record<number, {
    threshold: number;
    silenceMs: number;
    prefixMs: number;
}>;
/** @deprecated v0.5.0 name of LEGACY_VAD_BY_LEVEL (kept for consumers). */
export declare const VAD_BY_LEVEL: Record<number, {
    threshold: number;
    silenceMs: number;
    prefixMs: number;
}>;
/** OpenAI's prefix padding at EVERY patience level (OpenAI's schema default; decision Q1). */
export declare const OPENAI_PREFIX_PADDING_MS = 300;
/** OpenAI server VAD per level: v0.5.0's thresholds and silences, the prefix 300 everywhere. */
export declare const OPENAI_VAD_BY_LEVEL: Record<number, {
    threshold: number;
    silenceMs: number;
    prefixMs: number;
}>;
/**
 * Gemini's own silence curve (Google: « Recommended (500ms–800ms) », its
 * internal default ≈ 800 ms); the prefix padding stays v0.5.0's.
 */
export declare const GEMINI_VAD_BY_LEVEL: Record<number, {
    silenceMs: number;
    prefixMs: number;
}>;
/** @deprecated v0.5.0's pace factor; the OpenAI speed now comes from SPEED_BY_ENGINE.openai. */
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
    /**
     * v0.6.0: the slow lookup tools are registered (calendar or orders): the
     * holding sentence is added. Absent = false (no line: today's prompt).
     */
    slowTools?: boolean;
    /** v0.6.0: the served voice's gender (the Hebrew holding phrase). Absent = 'f'. */
    voiceGender?: VoiceGender;
    /**
     * v0.6.0: the language the lock line is written in (decision Q10: the prompt's
     * language). Absent = the call language.
     */
    promptLanguage?: PromptLanguage;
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
    /**
     * v0.6.0: the native `audio.output.speed`, sent at stops 0 / 1 / 3 / 4 only.
     * Absent at the middle stop: the payload stays byte-identical to v0.5.0
     * (xAI's default, 1.0, applies).
     */
    speed?: number;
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
 * Instructions block from our layer (pace, holding sentence, fillers, style,
 * language lock, key terms, pronunciations). Empty for the default profile
 * without slow tools, so the prompt is unchanged.
 * - pace: speedFor(provider, stop, call language).sentence (none on Grok,
 *   none at the middle stop);
 * - holding sentence: only with ctx.slowTools (block C, the voice's gender);
 * - lock: block B's lock text in ctx.promptLanguage ?? the call language,
 *   plus Google's capitals line on Gemini;
 * - Grok: only the pronunciations grokNative() could not send natively.
 */
export declare function profileInstructions(p: VoiceProfile, provider: RealtimeProvider, ctx: MapContext): string;
/** xAI `session.replace` limits (ours; xAI's key rule: letters, digits, apostrophes, spaces). */
export declare const GROK_REPLACE_MAX_ENTRIES = 200;
export declare const GROK_REPLACE_TERM_MAX = 100;
export declare const GROK_REPLACE_SAY_AS_MAX = 128;
export declare const GROK_REPLACE_KEY: RegExp;
/** xAI `keyterms`: « Max 100 terms, each up to 50 characters ». */
export declare const GROK_KEYTERMS_MAX = 100;
export declare const GROK_KEYTERM_MAX_LENGTH = 50;
/** The call languages xAI's language_hint gets (never Hebrew: not supported). */
export declare const GROK_LANGUAGE_HINTS: readonly string[];
export interface GrokNative {
    /** `session.replace`: phrase → spoken substitution. Absent when there is none. */
    replace?: Record<string, string>;
    /** `audio.input.transcription` (replaces the plugin's inherited OpenAI transcription model). */
    transcription: {
        language_hint?: string;
        keyterms?: string[];
    };
    /** The pronunciations xAI cannot take natively: they stay as prompt lines. */
    promptPronunciations: Array<{
        term: string;
        sayAs: string;
    }>;
}
/**
 * The Grok-native payload of a profile. A pronunciation goes to `replace`
 * when its term fits GROK_REPLACE_KEY and the length limits, up to
 * GROK_REPLACE_MAX_ENTRIES (a repeated term, case-insensitive, is kept once);
 * every other one stays a prompt line. Key terms ≤ 50 characters go to
 * `keyterms` (the prompt's key-term line is kept). language_hint: fr / en only.
 */
export declare function grokNative(p: VoiceProfile, ctx: MapContext): GrokNative;
/** @deprecated v0.5.0's [0.5, 1.5] clamp; mapOpenAI now uses clampOpenaiSpeed (OPENAI_SPEED_BAND). */
export declare function clampSpeed(s: number): number;
