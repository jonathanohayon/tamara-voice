/**
 * Voice v2 (v0.6.0): the approved wording, verbatim (spec 2026-12-16, blocks
 * B and C, with the binding review decisions). Pure text builders, no I/O.
 *
 * - languageRule(): the language block (block B), rendered in the PROMPT's
 *   language (`lang`), naming the call language and the supported languages.
 * - geminiLockLine(): Google's own lock template, Gemini only, under the lock.
 * - holdingPhrase() / holding lines: the one sentence said before a slow
 *   lookup (block C), gendered in Hebrew by the VOICE's gender.
 */
import type { RealtimeProvider } from '../catalogue/engines.js';
import { type PromptLanguage } from './speed.js';
/** The supported languages' names, in each block language. */
export declare const LANGUAGE_NAMES: Readonly<Record<PromptLanguage, Readonly<Record<PromptLanguage, string>>>>;
/** The separator between the supported languages' names in {LIST}. */
export declare const LANGUAGE_LIST_SEPARATOR = ", ";
type Fill = (call: string, list: string) => string;
/** Block B, switch allowed, per block language. */
export declare const LANGUAGE_RULE_SWITCH: Readonly<Record<PromptLanguage, Fill>>;
/** Block B, language lock (+ the approved added sentence), per block language. */
export declare const LANGUAGE_RULE_LOCK: Readonly<Record<PromptLanguage, (call: string) => string>>;
/**
 * The language block (block B), written in `lang` = the PROMPT's language
 * (decision Q10; outside fr / en / he → en):
 * - lock: the lock sentence + the approved « tell them once » sentence;
 * - else: start in `call`, switch only on a full sentence, only to `supported`.
 * `supported` is filtered to fr / en / he, de-duplicated, in the given order;
 * empty → the call language alone. A `call` outside fr / en / he → "" (no
 * rule rather than a wrong one). Multi-line: a header line, then "- " lines.
 */
export declare function languageRule(input: {
    call: string;
    supported: readonly string[];
    lock: boolean;
    lang: string;
}): string;
/**
 * Google's lock template (Gemini only, under the lock), the language name in
 * English capitals as Google writes it. A call outside fr / en / he → "".
 */
export declare function geminiLockLine(call: string): string;
export type VoiceGender = 'f' | 'm';
/** Block C, by call language and voice gender (only Hebrew differs). Same words as the worker's STALL line. */
export declare const HOLDING_PHRASES: Readonly<Record<PromptLanguage, Readonly<Record<VoiceGender, string>>>>;
/** The holding phrase for a call in `lang` (outside fr / en / he → en) with a voice of `gender` (anything but 'm' → 'f'). */
export declare function holdingPhrase(lang: string | null | undefined, gender: VoiceGender | null | undefined): string;
/**
 * The tools that are SLOW lookups (the holding sentence is said before them,
 * never before another tool). Names as the worker registers them.
 */
export declare const SLOW_TOOLS: readonly string[];
/**
 * The holding instruction line for `engine` (a "- " line of the voice
 * profile block). GPT-Live words it as its delegation policy.
 */
export declare function holdingLine(engine: RealtimeProvider, lang: string | null | undefined, gender: VoiceGender | null | undefined): string;
/** The fillers-off line when the holding line is emitted (without slow tools: today's line). */
export declare const FILLERS_OFF_WITH_HOLDING = "- No filler phrases in normal answers (\"let me check\", \"one moment\"): answer directly. Only exception: the one holding sentence before a slow lookup.";
/** Today's fillers-off line (v0.5.0), kept byte-identical without slow tools. */
export declare const FILLERS_OFF = "- Never use filler phrases (\"let me check\", \"one moment\"): answer directly.";
export {};
