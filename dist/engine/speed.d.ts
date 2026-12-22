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
import { STYLE_MIDDLE_STOP, type StyleStop } from '../profile/style.js';
/** The languages the module writes v2 sentences in. Anything else reads as English. */
export declare const PROMPT_LANGUAGES: readonly ["fr", "en", "he"];
export type PromptLanguage = (typeof PROMPT_LANGUAGES)[number];
/** fr / en / he as is; any other value (es, '', null…) → 'en'. */
export declare function promptLanguage(lang: unknown): PromptLanguage;
/** Grok native speed per stop. xAI documents 0.7–1.5; the extremes are avoided. Stops 3 and 4 widened in 0.7.1 (were 1.1 and 1.2), so that the choice is heard. */
export declare const GROK_SPEED_BY_STOP: Readonly<Record<StyleStop, number>>;
/** OpenAI Realtime's speed band [min, max]: ±10 %, the pacing sentence does the rest. */
export declare const OPENAI_SPEED_BAND: readonly [number, number];
/** OpenAI Realtime native speed per stop, inside OPENAI_SPEED_BAND. */
export declare const OPENAI_SPEED_BY_STOP: Readonly<Record<StyleStop, number>>;
/** Native speed per engine and stop; null = the engine has no speed field (words only). */
export declare const SPEED_BY_ENGINE: Readonly<Record<RealtimeProvider, Readonly<Record<StyleStop, number>> | null>>;
/** The engines that get the pacing sentence (all but Grok). */
export declare const PACING_WORD_ENGINES: ReadonlySet<RealtimeProvider>;
/** The stops that carry a sentence: every stop but the middle one. */
export type PacingStop = Exclude<StyleStop, typeof STYLE_MIDDLE_STOP>;
/** Block A, as approved (stop 0 = the approved 2026-12-16 text). Stop 2 sends nothing. */
export declare const PACING_SENTENCES: Readonly<Record<PromptLanguage, Readonly<Record<PacingStop, string>>>>;
/** A 5-value pace (or anything) → its stop; unknown → the middle stop. */
export declare function paceStop(pace: unknown): StyleStop;
/**
 * The speed of a call on `engine` at `stop`, for a call in `lang`:
 * - factor: the native speed (null on an engine without one);
 * - sentence: the pacing sentence in the call language ("" at stop 2, on Grok,
 *   and for an unknown engine).
 * `lang` outside fr / en / he → en. An unknown stop reads as the middle stop.
 */
export declare function speedFor(engine: RealtimeProvider, stop: StyleStop, lang: string | null | undefined): {
    factor: number | null;
    sentence: string;
};
/** OpenAI's final speed: rounded to 2 decimals, clamped into OPENAI_SPEED_BAND (a legacy 1.3 → 1.1). */
export declare function clampOpenaiSpeed(s: number): number;
