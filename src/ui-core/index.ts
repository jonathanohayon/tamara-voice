// tamara-voice/ui-core: headless logic for the sites' screens. No DOM, no SDK,
// no styling, no site import; message KEYS only (each site words them).

export {
  MIC_MESSAGE_KEYS,
  MIC_SESSION_LIMIT_MS,
  createMicState,
  micCanStart,
  micClock,
  micMessage,
  micReduce,
  micSessionOpen,
  type MicEndReason,
  type MicErrorCode,
  type MicEvent,
  type MicMessage,
  type MicMessageKey,
  type MicPhase,
  type MicState,
} from "./mic.js";

export {
  STYLE_SCALE_KEYS,
  VOICE_STYLE_MESSAGE_KEYS,
  callLanguages,
  editScale,
  scaleState,
  styleControls,
  type CallLanguageChoice,
  type OpenedStyles,
  type ScaleState,
  type StyleControl,
  type StyleEngine,
  type StyleKey,
  type StyleScaleKeys,
  type StyleViewer,
  type VoiceLanguageCatalogue,
  type VoiceStyleMessageKey,
} from "./voice-style.js";
