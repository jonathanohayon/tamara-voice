// The engines' voice and model constants, moved verbatim from the call
// worker (src/realtime-provider.ts). Values only: the functions that use them
// live in src/engine/. test/fixtures/engine-golden.json pins every value.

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
export const DEFAULT_GEMINI_LIVE_MODEL = 'gemini-4-live';
/** The previous default (v0.5.0), kept so old logs still label. */
export const PREVIOUS_GEMINI_LIVE_MODEL = 'gemini-3.8-live';

/** Female voice by default: the tenant personas are written as a woman. */
export const DEFAULT_GEMINI_VOICE = 'Kore';

/** The 30 Gemini Live prebuilt voices (plugin api_proto Voice type). */
export const GEMINI_VOICES = new Set([
  'Achernar', 'Achird', 'Algenib', 'Algieba', 'Alnilam', 'Aoede', 'Autonoe',
  'Callirrhoe', 'Charon', 'Despina', 'Enceladus', 'Erinome', 'Fenrir', 'Gacrux',
  'Iapetus', 'Kore', 'Laomedeia', 'Leda', 'Orus', 'Pulcherrima', 'Puck',
  'Rasalgethi', 'Sadachbia', 'Sadaltager', 'Schedar', 'Sulafat', 'Umbriel',
  'Vindemiatrix', 'Zephyr', 'Zubenelgenubi',
]);

/**
 * Closest Gemini voice for the tenant's OpenAI voice, by Google's style label
 * (https://ai.google.dev/gemini-api/docs/speech-generation#voices). Gender is
 * preserved; the exact match is to confirm by ear in the listening test.
 * marin is the dashboard default; cedar and coral come next in its picker.
 */
export const OPENAI_TO_GEMINI_VOICE: Record<string, string> = {
  marin: 'Sulafat', // female, warm
  cedar: 'Achird', // male, friendly
  coral: 'Aoede', // female, breezy
};
/**
 * Gender of the other OpenAI voices (same table as the web's VOICE_GENDER).
 * Not exported by the worker; exported here so the engine maps can share it.
 */
export const OPENAI_MALE_VOICES = new Set(['ballad', 'verse', 'alloy', 'echo', 'fable', 'onyx', 'ash']);
export const DEFAULT_GEMINI_MALE_VOICE = 'Charon';

/**
 * Grok Voice 3.0, pinned: the plugin's default is the deprecated
 * grok-voice-think-fast-1.0. Doc: https://docs.x.ai/developers/model-capabilities/audio/voice-agent
 * (grok-voice-latest is an alias of grok-voice-3.0). Hebrew is not in xAI's
 * supported-language list: logged as a warning by the caller, not blocked.
 */
export const DEFAULT_GROK_VOICE_MODEL = 'grok-voice-3.0';

/** Closest Grok voice by gender (GET /v1/tts/voices gives the genders). */
export const OPENAI_TO_GROK_VOICE: Record<string, string> = {
  marin: 'eve', // female; xAI's documented default voice
  cedar: 'rex', // male
  coral: 'ara', // female
};
export const GROK_VOICES = new Set([
  'altair', 'ara', 'atlas', 'aurora', 'carina', 'castor', 'celeste', 'cosmo',
  'eve', 'helios', 'helix', 'iris', 'kepler', 'leo', 'liora', 'lumen', 'luna',
  'lux', 'naksh', 'orion', 'perseus', 'rex', 'rigel', 'sal', 'sirius', 'ursa',
  'zagan', 'zenith',
]);

/**
 * OpenAI GPT-Live (admin-only engine, issue #671). Model id from OpenAI's model
 * page (models/gpt-live-1.1). Its voices: @livekit/agents 1.11.0
 * GPTLiveVoices (gpt_live_model.d.ts:54), the names its typings suggest; OpenAI
 * documents more, which this list does not offer until they are heard.
 */
export const DEFAULT_GPT_LIVE_MODEL = 'gpt-live-1.1';
export const GPT_LIVE_VOICES = new Set(['beacon', 'cedar', 'cinder', 'marin', 'stone', 'vesper', 'brise', 'sillage']);
/** Female by default (the tenant personas are written as a woman): marin, OpenAI's own default. */
export const DEFAULT_GPT_LIVE_VOICE = 'marin';
export const DEFAULT_GPT_LIVE_MALE_VOICE = 'cedar';
/** The tenant's OpenAI voice → GPT-Live: the two names both list keep their voice; others go by gender. */
export const OPENAI_TO_GPT_LIVE_VOICE: Record<string, string> = {
  marin: 'marin',
  cedar: 'cedar',
};
