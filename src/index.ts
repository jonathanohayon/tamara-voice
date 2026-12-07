// tamara-voice: the public entry point. Functions, plain TS types and
// constants only: no zod type is part of the public API (a test checks the
// emitted declarations).

export * from "./profile/contract.js";
export {
  PACE_SPEED,
  RECOMMENDED_VOICE_IDS,
  SAMPLE_LANGUAGES,
  VOICE_ORDER,
  VOICE_PACES,
  type SampleLanguage,
  type VoicePace,
} from "./profile/public.js";
export {
  DEFAULT_VOICE_PROFILE,
  GROK_REASONING,
  LANGUAGE_HINTS,
  OPENAI_EAGERNESS,
  OPENAI_NOISE,
  OPENAI_REASONING,
  OPENAI_TURN_MODES,
  PACES,
  type GrokReasoning,
  type LanguageHint,
  type OpenaiEagerness,
  type OpenaiNoise,
  type OpenaiReasoning,
  type OpenaiTurnMode,
  type VoiceProfile,
} from "./profile/voice-profile.js";
export * from "./profile/contract-v2.js";
export * from "./profile/style.js";
