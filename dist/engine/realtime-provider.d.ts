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
}
/**
 * Maps the tenant config to Gemini Live options.
 * - voice: tenant voices are OpenAI names (marin, cedar…), which Gemini does
 *   not have. A Gemini voice name is kept; GEMINI_VOICE overrides; otherwise
 *   OPENAI_TO_GEMINI_VOICE, then Kore (female) / Charon (male).
 * - language: BCP-47 hint from primaryLanguage. It only seeds the session:
 *   the prompt still tells the model to follow the caller's language.
 * - turn detection: closest to our OpenAI server_vad tuning (threshold 0.75,
 *   prefix 150 ms, silence 350 ms): low start sensitivity ignores short
 *   noises, high end sensitivity ends the turn sooner.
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
/**
 * GPT-Live's session options (#671): the model and a voice. Nothing else is
 * tunable: no turn detection, no speed, no temperature (full duplex; speed and
 * style go in the instructions, as on Gemini / Grok).
 * - voice: a GPT-Live voice name is kept; GPT_LIVE_VOICE overrides; otherwise
 *   OPENAI_TO_GPT_LIVE_VOICE, then marin (female) / cedar (male).
 */
export declare function gptLiveOptions(cfg: {
    voice?: string | null;
}, env: Env): {
    model: string;
    voice: string;
    apiKey?: string;
};
/** xAI's voice agent doesn't list Hebrew (doc above): worth a warning. GPT-Live: OpenAI does not state Hebrew. */
export declare function providerLanguageWarning(provider: RealtimeProvider, primaryLanguage?: string | null): string | null;
