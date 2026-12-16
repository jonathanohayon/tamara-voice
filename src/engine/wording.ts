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
import { promptLanguage, PROMPT_LANGUAGES, type PromptLanguage } from './speed.js';

// ── Block B: the language rule ──────────────────────────────────────────

/** The supported languages' names, in each block language. */
export const LANGUAGE_NAMES: Readonly<Record<PromptLanguage, Readonly<Record<PromptLanguage, string>>>> = Object.freeze({
  fr: Object.freeze({ fr: 'français', en: 'anglais', he: 'hébreu' }),
  en: Object.freeze({ fr: 'French', en: 'English', he: 'Hebrew' }),
  he: Object.freeze({ fr: 'צרפתית', en: 'אנגלית', he: 'עברית' }),
});

/** The separator between the supported languages' names in {LIST}. */
export const LANGUAGE_LIST_SEPARATOR = ', ';

type Fill = (call: string, list: string) => string;

/** Block B, switch allowed, per block language. */
export const LANGUAGE_RULE_SWITCH: Readonly<Record<PromptLanguage, Fill>> = Object.freeze({
  fr: (call: string, list: string) =>
    [
      `Langue : commence l'appel en ${call}.`,
      `- Ne change de langue que si ton interlocuteur dit une phrase complète dans une autre langue (une demande, une question ou une réponse entière) ou te demande de changer, et seulement vers : ${list}.`,
      "- Ne change jamais de langue à cause d'un prénom, d'un accent, d'un petit mot comme « ok » ou « euh », d'un mot isolé ou d'un nom de lieu.",
      "- Une fois que tu as changé, reste dans cette langue jusqu'à ce que ton interlocuteur dise de nouveau une phrase complète dans une autre de ces langues ou te demande de changer.",
      "- S'il parle une langue qui n'est pas dans cette liste, continue poliment dans la langue en cours.",
    ].join('\n'),
  en: (call: string, list: string) =>
    [
      `Language: start the call in ${call}.`,
      `- Switch language only if the caller says a full sentence in another language (a complete request, question or answer) or asks you to switch, and only to: ${list}.`,
      '- Never switch because of a name, an accent, a filler like "ok" or "um", a single word or a place name.',
      '- Once you have switched, stay in that language until the caller again says a full sentence in another of these languages or asks you to switch.',
      '- If the caller speaks a language that is not on this list, politely continue in the current language.',
    ].join('\n'),
  he: (call: string, list: string) =>
    [
      `שפה: יש לפתוח את השיחה ב${call}.`,
      `- יש לעבור לשפה אחרת רק אם המתקשר/ת אומר/ת משפט שלם בשפה אחרת (בקשה, שאלה או תשובה שלמה) או מבקש/ת לעבור, ורק לאחת מהשפות: ${list}.`,
      '- אין לעבור שפה בגלל שם, מבטא, מילת מילוי כמו ״אוקיי״ או ״אממ״, מילה בודדת או שם של מקום.',
      '- אחרי מעבר, יש להישאר בשפה החדשה עד שהמתקשר/ת שוב אומר/ת משפט שלם באחת מהשפות האחרות ברשימה או מבקש/ת לעבור.',
      '- אם המתקשר/ת מדבר/ת בשפה שאינה ברשימה, יש להמשיך בנימוס בשפה הנוכחית.',
    ].join('\n'),
});

/** Block B, language lock (+ the approved added sentence), per block language. */
export const LANGUAGE_RULE_LOCK: Readonly<Record<PromptLanguage, (call: string) => string>> = Object.freeze({
  fr: (call: string) =>
    [
      `Langue : parle uniquement en ${call} pendant tout l'appel, même si ton interlocuteur parle une autre langue ou te demande de changer.`,
      `- Si ton interlocuteur parle une autre langue ou te demande de changer, dis-lui une seule fois, poliment, que tu ne peux répondre qu'en ${call}, puis continue en ${call}.`,
    ].join('\n'),
  en: (call: string) =>
    [
      `Language: speak only ${call} for the whole call, even if the caller speaks another language or asks you to switch.`,
      `- If the caller speaks another language or asks you to switch, tell them once, politely, that you can only answer in ${call}, then continue in ${call}.`,
    ].join('\n'),
  he: (call: string) =>
    [
      `שפה: יש לדבר רק ב${call} לאורך כל השיחה, גם אם המתקשר/ת מדבר/ת בשפה אחרת או מבקש/ת לעבור.`,
      `- אם המתקשר/ת מדבר/ת בשפה אחרת או מבקש/ת לעבור שפה, יש לומר פעם אחת, בנימוס, שאפשר לענות רק ב${call}, ולהמשיך ב${call}.`,
    ].join('\n'),
});

const isPromptLanguage = (l: unknown): l is PromptLanguage =>
  typeof l === 'string' && (PROMPT_LANGUAGES as readonly string[]).includes(l);

/**
 * The language block (block B), written in `lang` = the PROMPT's language
 * (decision Q10; outside fr / en / he → en):
 * - lock: the lock sentence + the approved « tell them once » sentence;
 * - else: start in `call`, switch only on a full sentence, only to `supported`.
 * `supported` is filtered to fr / en / he, de-duplicated, in the given order;
 * empty → the call language alone. A `call` outside fr / en / he → "" (no
 * rule rather than a wrong one). Multi-line: a header line, then "- " lines.
 */
export function languageRule(input: {
  call: string;
  supported: readonly string[];
  lock: boolean;
  lang: string;
}): string {
  const { call, supported, lock } = input;
  if (!isPromptLanguage(call)) return '';
  const lang = promptLanguage(input.lang);
  const names = LANGUAGE_NAMES[lang];
  if (lock) return LANGUAGE_RULE_LOCK[lang](names[call]);
  const list = [...new Set((Array.isArray(supported) ? supported : []).filter(isPromptLanguage))];
  return LANGUAGE_RULE_SWITCH[lang](names[call], (list.length ? list : [call]).map((l) => names[l]).join(LANGUAGE_LIST_SEPARATOR));
}

/**
 * Google's lock template (Gemini only, under the lock), the language name in
 * English capitals as Google writes it. A call outside fr / en / he → "".
 */
export function geminiLockLine(call: string): string {
  if (!isPromptLanguage(call)) return '';
  const name = LANGUAGE_NAMES.en[call].toUpperCase();
  return `RESPOND IN ${name}. YOU MUST RESPOND UNMISTAKABLY IN ${name}.`;
}

// ── Block C: the holding phrase ─────────────────────────────────────────

export type VoiceGender = 'f' | 'm';

/** Block C, by call language and voice gender (only Hebrew differs). Same words as the worker's STALL line. */
export const HOLDING_PHRASES: Readonly<Record<PromptLanguage, Readonly<Record<VoiceGender, string>>>> = Object.freeze({
  fr: Object.freeze({ f: 'Un instant, je vérifie.', m: 'Un instant, je vérifie.' }),
  en: Object.freeze({ f: 'One moment, let me check.', m: 'One moment, let me check.' }),
  he: Object.freeze({ f: 'רגע אחד, אני בודקת.', m: 'רגע אחד, אני בודק.' }),
});

/** The holding phrase for a call in `lang` (outside fr / en / he → en) with a voice of `gender` (anything but 'm' → 'f'). */
export function holdingPhrase(lang: string | null | undefined, gender: VoiceGender | null | undefined): string {
  return HOLDING_PHRASES[promptLanguage(lang)][gender === 'm' ? 'm' : 'f'];
}

/**
 * The tools that are SLOW lookups (the holding sentence is said before them,
 * never before another tool). Names as the worker registers them.
 */
export const SLOW_TOOLS: readonly string[] = Object.freeze([
  'list_available_dates',
  'check_availability',
  'book_appointment',
  'find_appointment',
  'cancel_appointment',
  'reschedule_appointment',
  'record_order',
]);

/** The approved rule (2026-12-16): once per lookup, never twice in a row, never before a fast tool. */
const ONCE = 'Say it only once per lookup, never twice in a row, and never before any other tool.';

/**
 * The holding instruction line for `engine` (a "- " line of the voice
 * profile block). GPT-Live words it as its delegation policy.
 */
export function holdingLine(engine: RealtimeProvider, lang: string | null | undefined, gender: VoiceGender | null | undefined): string {
  const hold = holdingPhrase(lang, gender);
  if (engine === 'openai_live') {
    return `- Delegation policy: before you delegate a calendar or order request, say one short sentence such as « ${hold} ». Say nothing else while you wait and never guess the result. ${ONCE}`;
  }
  return `- Before a slow lookup (dates, availability, booking, changing or cancelling an appointment, an order), say one short sentence such as « ${hold} », then call the tool right away. Say nothing else while you wait and never guess the result. ${ONCE}`;
}

/** The fillers-off line when the holding line is emitted (without slow tools: today's line). */
export const FILLERS_OFF_WITH_HOLDING =
  '- No filler phrases in normal answers ("let me check", "one moment"): answer directly. Only exception: the one holding sentence before a slow lookup.';

/** Today's fillers-off line (v0.5.0), kept byte-identical without slow tools. */
export const FILLERS_OFF = '- Never use filler phrases ("let me check", "one moment"): answer directly.';
