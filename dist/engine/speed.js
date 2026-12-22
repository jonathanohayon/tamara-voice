import { PACE_TO_SPEED_STOP, STYLE_MIDDLE_STOP } from '../profile/style.js';
/** The languages the module writes v2 sentences in. Anything else reads as English. */
export const PROMPT_LANGUAGES = ['fr', 'en', 'he'];
/** fr / en / he as is; any other value (es, '', null…) → 'en'. */
export function promptLanguage(lang) {
    return typeof lang === 'string' && PROMPT_LANGUAGES.includes(lang) ? lang : 'en';
}
/** Grok native speed per stop. xAI documents 0.7–1.5; the extremes are avoided. Stops 3 and 4 widened in 0.7.1 (were 1.1 and 1.2), so that the choice is heard. */
export const GROK_SPEED_BY_STOP = Object.freeze({ 0: 0.85, 1: 0.93, 2: 1.0, 3: 1.15, 4: 1.35 });
/** OpenAI Realtime's speed band [min, max]: ±10 %, the pacing sentence does the rest. */
export const OPENAI_SPEED_BAND = Object.freeze([0.9, 1.1]);
/** OpenAI Realtime native speed per stop, inside OPENAI_SPEED_BAND. */
export const OPENAI_SPEED_BY_STOP = Object.freeze({ 0: 0.9, 1: 0.95, 2: 1.0, 3: 1.05, 4: 1.1 });
/** Native speed per engine and stop; null = the engine has no speed field (words only). */
export const SPEED_BY_ENGINE = Object.freeze({
    openai: OPENAI_SPEED_BY_STOP,
    xai: GROK_SPEED_BY_STOP,
    gemini: null,
    openai_live: null,
});
/** The engines that get the pacing sentence (all but Grok). */
export const PACING_WORD_ENGINES = new Set(['openai', 'gemini', 'openai_live']);
/** Block A, as approved (stop 0 = the approved 2026-12-16 text). Stop 2 sends nothing. */
export const PACING_SENTENCES = Object.freeze({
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
const isStop = (s) => s === 0 || s === 1 || s === 2 || s === 3 || s === 4;
/** A 5-value pace (or anything) → its stop; unknown → the middle stop. */
export function paceStop(pace) {
    const s = typeof pace === 'string' ? PACE_TO_SPEED_STOP[pace] : undefined;
    return s ?? STYLE_MIDDLE_STOP;
}
/**
 * The speed of a call on `engine` at `stop`, for a call in `lang`:
 * - factor: the native speed (null on an engine without one);
 * - sentence: the pacing sentence in the call language ("" at stop 2, on Grok,
 *   and for an unknown engine).
 * `lang` outside fr / en / he → en. An unknown stop reads as the middle stop.
 */
export function speedFor(engine, stop, lang) {
    const s = isStop(stop) ? stop : STYLE_MIDDLE_STOP;
    const table = SPEED_BY_ENGINE[engine];
    const factor = table ? table[s] : null;
    const sentence = s !== STYLE_MIDDLE_STOP && PACING_WORD_ENGINES.has(engine) ? PACING_SENTENCES[promptLanguage(lang)][s] : '';
    return { factor, sentence };
}
/** OpenAI's final speed: rounded to 2 decimals, clamped into OPENAI_SPEED_BAND (a legacy 1.3 → 1.1). */
export function clampOpenaiSpeed(s) {
    const r = Math.round(s * 100) / 100;
    return Number.isFinite(r) ? Math.min(OPENAI_SPEED_BAND[1], Math.max(OPENAI_SPEED_BAND[0], r)) : 1;
}
