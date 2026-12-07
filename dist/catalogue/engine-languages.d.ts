import type { RealtimeProvider } from './engines.js';
/** The wildcard entry: the engine's languages for any model without its own. */
export declare const ANY_MODEL = "*";
/** model id | "*" → language codes (lowercase ISO 639-1, unique). */
export type EngineLanguageEntry = Record<string, string[]>;
export type EngineLanguages = Record<RealtimeProvider, EngineLanguageEntry>;
export declare const DEFAULT_ENGINE_LANGUAGES: EngineLanguages;
