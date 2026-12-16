// tamara-voice/engine: the pure maps from a voice profile and a tenant
// config to each speech engine's options. No I/O, no logging, and no
// process.env: every function that reads the environment takes it as a
// required `env` parameter (pass `process.env` at the call site).

export * from './gemini-enums.js';
export * from './realtime-provider.js';
export * from './voice-profile.js';
export type { RealtimeProvider } from '../catalogue/engines.js';
export * from './style-instructions.js';
export * from './speed.js';
export * from './wording.js';
