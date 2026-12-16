/**
 * The speech engines. 'openai_live' = OpenAI GPT-Live (a separate API,
 * v1/live/sessions, full duplex, not an OpenAI Realtime model id): admin-only,
 * never a default, offered to no developer (OFFERED_MODELS), fr / en only.
 */
export type RealtimeProvider = 'openai' | 'gemini' | 'xai' | 'openai_live';
/**
 * Gemini 4 Live (v0.6.0): « replaces both Gemini 3.8 Live and Gemini 3.8 Live
 * Extended Thinking »; « Token pricing stays the same ». No thinking level is
 * sent (fast mode). The 3.8 id keeps its MODEL_DISPLAY row for old logs.
 */
export declare const DEFAULT_GEMINI_LIVE_MODEL = "gemini-4-live";
/** The previous default (v0.5.0), kept so old logs still label. */
export declare const PREVIOUS_GEMINI_LIVE_MODEL = "gemini-3.8-live";
/** Female voice by default: the tenant personas are written as a woman. */
export declare const DEFAULT_GEMINI_VOICE = "Kore";
/** The 30 Gemini Live prebuilt voices (plugin api_proto Voice type). */
export declare const GEMINI_VOICES: Set<string>;
/**
 * Closest Gemini voice for the tenant's OpenAI voice, by Google's style label
 * (https://ai.google.dev/gemini-api/docs/speech-generation#voices). Gender is
 * preserved; the exact match is to confirm by ear in the listening test.
 * marin is the dashboard default; cedar and coral come next in its picker.
 */
export declare const OPENAI_TO_GEMINI_VOICE: Record<string, string>;
/**
 * Gender of the other OpenAI voices (same table as the web's VOICE_GENDER).
 * Not exported by the worker; exported here so the engine maps can share it.
 */
export declare const OPENAI_MALE_VOICES: Set<string>;
export declare const DEFAULT_GEMINI_MALE_VOICE = "Charon";
/**
 * Grok Voice 3.0, pinned: the plugin's default is the deprecated
 * grok-voice-think-fast-1.0. Doc: https://docs.x.ai/developers/model-capabilities/audio/voice-agent
 * (grok-voice-latest is an alias of grok-voice-3.0). Hebrew is not in xAI's
 * supported-language list: logged as a warning by the caller, not blocked.
 */
export declare const DEFAULT_GROK_VOICE_MODEL = "grok-voice-3.0";
/** Closest Grok voice by gender (GET /v1/tts/voices gives the genders). */
export declare const OPENAI_TO_GROK_VOICE: Record<string, string>;
export declare const GROK_VOICES: Set<string>;
/**
 * OpenAI GPT-Live (admin-only engine, issue #671). Model id from OpenAI's model
 * page (models/gpt-live-1.1). Its voices: @livekit/agents 1.11.0
 * GPTLiveVoices (gpt_live_model.d.ts:54), the names its typings suggest; OpenAI
 * documents more, which this list does not offer until they are heard.
 */
export declare const DEFAULT_GPT_LIVE_MODEL = "gpt-live-1.1";
export declare const GPT_LIVE_VOICES: Set<string>;
/** Female by default (the tenant personas are written as a woman): marin, OpenAI's own default. */
export declare const DEFAULT_GPT_LIVE_VOICE = "marin";
export declare const DEFAULT_GPT_LIVE_MALE_VOICE = "cedar";
/** The tenant's OpenAI voice → GPT-Live: the two names both list keep their voice; others go by gender. */
export declare const OPENAI_TO_GPT_LIVE_VOICE: Record<string, string>;
