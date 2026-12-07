// The parts of the web app's admin voice profile (lib/voice-profile.ts) that
// the voice contract v1 needs: the enum lists and today's defaults. Values
// moved verbatim. The admin profile's own schema and field table stay in the
// web app; `VoiceProfile` is written out here as a plain type so the public
// API exposes no zod type.
// 5 notches. The worker live today reads only slow / normal / fast: the two
// ends are folded into fields it already reads when served, never sent as is.
export { VOICE_PACES as PACES } from "./public.js";
export const LANGUAGE_HINTS = ["auto", "fr", "he", "en"];
export const OPENAI_TURN_MODES = ["server_vad", "semantic_vad"];
export const OPENAI_EAGERNESS = ["auto", "low", "medium", "high"];
export const OPENAI_NOISE = ["off", "near_field", "far_field"];
export const OPENAI_REASONING = ["default", "none", "low", "medium", "high"];
export const GROK_REASONING = ["high", "none"];
/** Today's exact behaviour (worker on 2026-11-03). */
export const DEFAULT_VOICE_PROFILE = {
    turnSensitivity: 3, // = server_vad threshold 0.75, prefix 150 ms, silence 350 ms
    bargeIn: true,
    keyTerms: [],
    languageHint: "auto", // = the tenant's primaryLanguage, caller can switch
    voiceOverrides: {}, // = automatic per-engine mapping of the tenant voice
    minInterruptionMs: 500, // LiveKit agents default
    idleHangupSec: 30, // SILENCE_HANGUP_MS
    maxDurationMin: 30, // MAX_CALL_DURATION_MS
    pace: "normal", // = the tenant's speed setting as is
    pronunciations: [],
    fillers: true, // prompt unchanged
    speakingStyle: "",
    languageLock: false,
    openaiTurnMode: "server_vad",
    openaiEagerness: "auto",
    openaiNoiseReduction: "off", // ai-coustics cleans the audio before the model
    openaiReasoning: "default", // = by model: none on gpt-realtime-2, low on 2.1
    grokReasoning: "high", // xAI default
};
