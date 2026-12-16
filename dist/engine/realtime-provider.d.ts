/**
 * Which speech-to-speech model answers the phone, and its options. The pure
 * parts of the call worker's src/realtime-provider.ts, moved verbatim.
 *
 * Per tenant: `realtimeProvider` from the agent config (admin-only setting,
 * 'openai' when unset). REALTIME_PROVIDER in the env overrides it, for
 * worker-staging only. If the chosen provider's API key is missing, the call
 * falls back to OpenAI (the caller logs it loudly).
 *
 * ENV IS A REQUIRED PARAMETER here. In the worker, `env` defaults to
 * `process.env`; this module never reads process.env, so a consumer passes
 * `process.env` explicitly at its call site (same behaviour as the default).
 */
import { type RealtimeProvider } from '../catalogue/engines.js';
import { EndSensitivity, StartSensitivity } from './gemini-enums.js';
export type Env = Record<string, string | undefined>;
/**
 * v0.6.0: GPT-Live's voice by CALL language, by gender. OpenAI's GPT-Live
 * voice table lists brise and sillage as French voices. en keeps marin /
 * cedar (byte-identical); Hebrew is never served on GPT-Live.
 */
export declare const GPT_LIVE_VOICE_BY_LANGUAGE: Readonly<Record<string, Readonly<{
    f: string;
    m: string;
}>>>;
/** Env override (staging) wins over the tenant setting; default OpenAI. */
export declare function resolveRealtimeProvider(configProvider: string | null | undefined, env: Env): RealtimeProvider;
/**
 * A provider whose key is not configured can't take the call: fall back to
 * OpenAI rather than leave the caller in silence. `missingKey` names the
 * variable (never its value) for the loud log.
 */
export declare function withKeyFallback(provider: RealtimeProvider, env: Env): {
    provider: RealtimeProvider;
    missingKey: string | null;
};
/**
 * Reasoning effort for OpenAI Realtime: 'low' (latency first) on
 * gpt-realtime-2.1*, an admin-only model. Nothing on gpt-realtime-2, so the
 * default tenants keep their exact current behaviour.
 */
export declare function openaiReasoning(model: string): {
    effort: 'low';
} | undefined;
export interface GeminiLiveOptions {
    model: string;
    voice: string;
    language: string;
    apiKey?: string;
    instructions?: string;
    inputAudioTranscription: Record<string, never>;
    outputAudioTranscription: Record<string, never>;
    realtimeInputConfig: {
        automaticActivityDetection: {
            startOfSpeechSensitivity: StartSensitivity;
            endOfSpeechSensitivity: EndSensitivity;
            prefixPaddingMs: number;
            silenceDurationMs: number;
        };
    };
    /** v0.6.0: lifts Google's 15-minute audio-only session limit. */
    contextWindowCompression: {
        triggerTokens: number;
        slidingWindow: {
            targetTokens: number;
        };
    };
}
/** Gemini's context window compression (v0.6.0, decision Q9). */
export declare const GEMINI_CONTEXT_COMPRESSION: Readonly<{
    triggerTokens: number;
    slidingWindow: Readonly<{
        targetTokens: number;
    }>;
}>;
/**
 * Maps the tenant config to Gemini Live options.
 * - voice: tenant voices are OpenAI names (marin, cedar…), which Gemini does
 *   not have. A Gemini voice name is kept; GEMINI_VOICE overrides; otherwise
 *   OPENAI_TO_GEMINI_VOICE, then Kore (female) / Charon (male).
 * - language: BCP-47 hint from primaryLanguage. It only seeds the session:
 *   the prompt still tells the model to follow the caller's language.
 * - turn detection: low start sensitivity ignores short noises, high end
 *   sensitivity ends the turn sooner; prefix 150 ms, silence 600 ms = level 3
 *   of GEMINI_VAD_BY_LEVEL (v0.6.0: Gemini's own curve). The worker
 *   overrides these with mapGemini.
 * - context window compression (v0.6.0): GEMINI_CONTEXT_COMPRESSION.
 * - no temperature (we don't send one to OpenAI either), no speed (Gemini
 *   Live has no speaking-rate setting).
 */
export declare function geminiLiveOptions(cfg: {
    voice?: string | null;
    primaryLanguage?: string | null;
}, env: Env): GeminiLiveOptions;
export declare function grokOptions(cfg: {
    voice?: string | null;
}, env: Env): {
    model: string;
    voice: string;
    apiKey?: string;
};
/** A tenant voice's gender, as the engine maps read it: cedar and OPENAI_MALE_VOICES are male, anything else female. */
export declare function openaiVoiceGender(voice: string | null | undefined): 'f' | 'm';
/**
 * GPT-Live's session options (#671): the model and a voice. Nothing else is
 * tunable: no turn detection, no speed, no temperature (full duplex; speed and
 * style go in the instructions, as on Gemini / Grok).
 * - voice, a call in a language of GPT_LIVE_VOICE_BY_LANGUAGE (fr, v0.6.0):
 *   1. the tenant voice is already that language's voice → kept;
 *   2. GPT_LIVE_VOICE overrides;
 *   3. the language's voice by gender (openaiVoiceGender).
 * - voice, any other call (en…): v0.5.0's chain, byte-identical: a GPT-Live
 *   voice name is kept; GPT_LIVE_VOICE overrides; otherwise
 *   OPENAI_TO_GPT_LIVE_VOICE, then marin (female) / cedar (male).
 */
export declare function gptLiveOptions(cfg: {
    voice?: string | null;
    primaryLanguage?: string | null;
}, env: Env): {
    model: string;
    voice: string;
    apiKey?: string;
};
/** xAI's voice agent doesn't list Hebrew (doc above): worth a warning. GPT-Live: OpenAI does not state Hebrew. */
export declare function providerLanguageWarning(provider: RealtimeProvider, primaryLanguage?: string | null): string | null;
