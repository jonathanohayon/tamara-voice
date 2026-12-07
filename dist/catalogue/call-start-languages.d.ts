/** The languages a call can start in, in the worker's order. */
export declare const CALL_START_LANGUAGES: readonly ["fr", "he", "en"];
export type CallStartLanguage = (typeof CALL_START_LANGUAGES)[number];
/** True only for a language a call can start in. */
export declare function isCallStartLanguage(x: unknown): x is CallStartLanguage;
