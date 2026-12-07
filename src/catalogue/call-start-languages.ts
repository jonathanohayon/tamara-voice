// The languages a call can actually START in: the one set shared by the web
// app (what the language select offers) and the call worker (the primary
// languages it accepts). No import and no supplier name, so the tenant-safe
// entry (tamara-voice/public) re-exports it as well.
//
// Rule: the select never offers a language the worker refuses. Adding one
// (es / ar / ru later) = a worker change + a by-ear check + editing this one
// constant. It restricts only the OFFER: a stored voice may still name any
// CALL_LANGUAGES value (no data refusal).

/** The languages a call can start in, in the worker's order. */
export const CALL_START_LANGUAGES = ["fr", "he", "en"] as const;
export type CallStartLanguage = (typeof CALL_START_LANGUAGES)[number];

/** True only for a language a call can start in. */
export function isCallStartLanguage(x: unknown): x is CallStartLanguage {
  return typeof x === "string" && (CALL_START_LANGUAGES as readonly string[]).includes(x);
}
