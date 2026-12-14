// Which languages each speech engine speaks by default, as DATA, moved
// verbatim from the web app (lib/engine-languages.ts). Only the defaults and
// their shape: parsing, storage and the admin write stay in the web app.
//
// Shape: engine -> (model id | "*") -> the supported language codes.
//   "*"       the engine's languages for any model without its own entry
//             (required for every engine);
//   "<model>" an optional per-model entry that REPLACES "*" for that model.
// Rule: UNKNOWN = NOT SUPPORTED (a language absent from the list is not spoken).

import type { RealtimeProvider } from './engines.js';

/** The wildcard entry: the engine's languages for any model without its own. */
export const ANY_MODEL = "*";

/** model id | "*" → language codes (lowercase ISO 639-1, unique). */
export type EngineLanguageEntry = Record<string, string[]>;
export type EngineLanguages = Record<RealtimeProvider, EngineLanguageEntry>;

export const DEFAULT_ENGINE_LANGUAGES: EngineLanguages = {
  openai: { [ANY_MODEL]: ["fr", "en", "he"] },
  gemini: { [ANY_MODEL]: ["fr", "en"] },
  xai: { [ANY_MODEL]: ["fr", "en"] },
  // GPT-Live (#671): only the languages we have proven on it; OpenAI does not
  // state Hebrew, so a Hebrew account falls back through the language guard.
  openai_live: { [ANY_MODEL]: ["fr", "en"] },
};
