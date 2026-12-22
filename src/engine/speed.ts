/**
 * Voice v2 (v0.6.0): the speaking SPEED of a call, per engine. ONE place for
 * the bands: every number below is a named constant read by the engine maps
 * (mapOpenAI, mapGrok) and by profileInstructions. Phase 3 may move them.
 *
 * The stop (0..4, the speed slider / the 5-value pace) is mapped per engine:
 * - Grok: a native `audio.output.speed`, no sentence (xAI: the prompt controls
 *   what the agent says, not the sound of the voice);
 * - OpenAI Realtime: a native speed in a narrow band + a pacing sentence
 *   (OpenAI: speed is post-processing; « add instructions » to sound faster);
 * - GPT-Live, Gemini: a pacing sentence only (no speed field).
 * The middle stop (2) sends NO sentence and the neutral speed: today's call.
 */
import type { RealtimeProvider } from '../catalogue/engines.js';
import { PACE_TO_SPEED_STOP, STYLE_MIDDLE_STOP, type StyleStop } from '../profile/style.js';

/** The languages the module writes v2 sentences in. Anything else reads as English. */
export const PROMPT_LANGUAGES = ['fr', 'en', 'he'] as const;
export type PromptLanguage = (typeof PROMPT_LANGUAGES)[number];

/** fr / en / he as is; any other value (es, '', null…) → 'en'. */
export function promptLanguage(lang: unknown): PromptLanguage {
  return typeof lang === 'string' && (PROMPT_LANGUAGES as readonly string[]).includes(lang) ? (lang as PromptLanguage) : 'en';
}

/** Grok native speed per stop. xAI documents 0.7–1.5; the extremes are avoided. Stops 3 and 4 widened in 0.7.1 (were 1.1 and 1.2), so that the choice is heard. */
export const GROK_SPEED_BY_STOP: Readonly<Record<StyleStop, number>> = Object.freeze({ 0: 0.85, 1: 0.93, 2: 1.0, 3: 1.15, 4: 1.35 });

/** OpenAI Realtime's speed band [min, max]: ±10 %, the pacing sentence does the rest. */
export const OPENAI_SPEED_BAND: readonly [number, number] = Object.freeze([0.9, 1.1]) as readonly [number, number];

/** OpenAI Realtime native speed per stop, inside OPENAI_SPEED_BAND. */
export const OPENAI_SPEED_BY_STOP: Readonly<Record<StyleStop, number>> = Object.freeze({ 0: 0.9, 1: 0.95, 2: 1.0, 3: 1.05, 4: 1.1 });

/** Native speed per engine and stop; null = the engine has no speed field (words only). */
export const SPEED_BY_ENGINE: Readonly<Record<RealtimeProvider, Readonly<Record<StyleStop, number>> | null>> = Object.freeze({
  openai: OPENAI_SPEED_BY_STOP,
  xai: GROK_SPEED_BY_STOP,
  gemini: null,
  openai_live: null,
});

/** The engines that get the pacing sentence (all but Grok). */
export const PACING_WORD_ENGINES: ReadonlySet<RealtimeProvider> = new Set<RealtimeProvider>(['openai', 'gemini', 'openai_live']);

/** The stops that carry a sentence: every stop but the middle one. */
export type PacingStop = Exclude<StyleStop, typeof STYLE_MIDDLE_STOP>;

/** Block A, as approved (stop 0 = the approved 2026-12-16 text). Stop 2 sends nothing. */
export const PACING_SENTENCES: Readonly<Record<PromptLanguage, Readonly<Record<PacingStop, string>>>> = Object.freeze({
  fr: Object.freeze({
    0: 'Parle lentement et posément : prends ton temps, articule chaque mot et marque de courtes pauses entre les idées, sans laisser de longs silences.',
    1: "Parle un peu plus lentement qu'une conversation normale, calmement, avec de courtes pauses naturelles entre les phrases.",
    3: "Parle un peu plus vite qu'une conversation normale, en gardant un débit clair et facile à suivre.",
    4: 'Parle vite, avec un rythme vif et fluide et peu de pauses, sans jamais précipiter ni avaler les mots.',
  }),
  en: Object.freeze({
    0: 'Speak slowly and deliberately: take your time, say every word clearly and leave short pauses between ideas, without long silences.',
    1: 'Speak a little slower than a normal conversation, calmly, with short natural pauses between sentences.',
    3: 'Speak a little faster than a normal conversation, while staying clear and easy to follow.',
    4: 'Speak fast, with a brisk, fluent rhythm and few pauses, but never rush or swallow words.',
  }),
  he: Object.freeze({
    0: 'יש לדבר לאט ובמתינות: בלי למהר, להגות כל מילה בבירור ולהשאיר הפסקות קצרות בין רעיון לרעיון, בלי שתיקות ארוכות.',
    1: 'יש לדבר מעט לאט יותר משיחה רגילה, ברוגע, עם הפסקות קצרות וטבעיות בין המשפטים.',
    3: 'יש לדבר מעט מהר יותר משיחה רגילה, ועדיין בצורה ברורה וקלה למעקב.',
    4: 'יש לדבר מהר, בקצב ער ושוטף ועם מעט הפסקות, אבל בלי למהר ובלי לבלוע מילים.',
  }),
});

const isStop = (s: unknown): s is StyleStop => s === 0 || s === 1 || s === 2 || s === 3 || s === 4;

/** A 5-value pace (or anything) → its stop; unknown → the middle stop. */
export function paceStop(pace: unknown): StyleStop {
  const s = typeof pace === 'string' ? (PACE_TO_SPEED_STOP as Record<string, StyleStop | undefined>)[pace] : undefined;
  return s ?? STYLE_MIDDLE_STOP;
}

/**
 * The speed of a call on `engine` at `stop`, for a call in `lang`:
 * - factor: the native speed (null on an engine without one);
 * - sentence: the pacing sentence in the call language ("" at stop 2, on Grok,
 *   and for an unknown engine).
 * `lang` outside fr / en / he → en. An unknown stop reads as the middle stop.
 */
export function speedFor(engine: RealtimeProvider, stop: StyleStop, lang: string | null | undefined): { factor: number | null; sentence: string } {
  const s = isStop(stop) ? stop : STYLE_MIDDLE_STOP;
  const table = (SPEED_BY_ENGINE as Record<string, Readonly<Record<StyleStop, number>> | null | undefined>)[engine];
  const factor = table ? table[s] : null;
  const sentence = s !== STYLE_MIDDLE_STOP && PACING_WORD_ENGINES.has(engine) ? PACING_SENTENCES[promptLanguage(lang)][s] : '';
  return { factor, sentence };
}

/** OpenAI's final speed: rounded to 2 decimals, clamped into OPENAI_SPEED_BAND (a legacy 1.3 → 1.1). */
export function clampOpenaiSpeed(s: number): number {
  const r = Math.round(s * 100) / 100;
  return Number.isFinite(r) ? Math.min(OPENAI_SPEED_BAND[1], Math.max(OPENAI_SPEED_BAND[0], r)) : 1;
}
