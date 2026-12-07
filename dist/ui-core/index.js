// tamara-voice/ui-core: headless logic for the sites' screens. No DOM, no SDK,
// no styling, no site import; message KEYS only (each site words them).
export { MIC_MESSAGE_KEYS, MIC_SESSION_LIMIT_MS, createMicState, micCanStart, micClock, micMessage, micReduce, micSessionOpen, } from "./mic.js";
export { STYLE_SCALE_KEYS, VOICE_STYLE_MESSAGE_KEYS, callLanguages, editScale, scaleState, styleControls, } from "./voice-style.js";
