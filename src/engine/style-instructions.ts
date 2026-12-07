/**
 * Voice contract v2 -> the diction and language instruction text for each
 * engine. Pure. With no style and no language set, every function returns
 * today's value: the preset's text ("" for the default), a speed factor of
 * 1, and no language text.
 *
 * Where the text goes: styleInstructions() is the text today's style preset
 * holds (VOICE_STYLE_PRESETS[style][engine].instruction), i.e. what is
 * prepended to the speaking-style line of the voice profile.
 */
import type { RealtimeProvider } from '../catalogue/engines.js';
import { VOICE_STYLE_PRESETS } from '../profile/contract.js';
import type { VoiceV2 } from '../profile/contract-v2.js';
import { isPresetMode, STYLE_MIDDLE_STOP, type CallLanguage, type StyleSetting, type StyleStop } from '../profile/style.js';

type OffMiddleStop = Exclude<StyleStop, typeof STYLE_MIDDLE_STOP>;

/**
 * The fixed sentence of each stop (English, about diction only). The middle
 * stop has none: absent = today's behaviour. Speed's sentences are used only
 * by engines without a native speed setting.
 */
export const STYLE_SENTENCES: Record<StyleSetting, Record<OffMiddleStop, string>> = {
  speed: {
    0: 'Speak slowly and unhurried, leaving a clear pause between sentences.',
    1: 'Speak a little slower than a normal conversation.',
    3: 'Speak a little faster than a normal conversation, while staying easy to follow.',
    4: 'Speak at a brisk, energetic pace, without rushing the words together.',
  },
  warmth: {
    0: 'Keep a neutral, matter-of-fact tone: polite, with no added friendliness.',
    1: 'Keep a calm, courteous tone with only light friendliness.',
    3: 'Sound warm and welcoming, like someone glad to help.',
    4: 'Sound very warm and caring, with a smile in the voice.',
  },
  emotion: {
    0: 'Keep the delivery even and restrained, with very little variation in pitch or emphasis.',
    1: 'Keep the delivery measured, with only slight emphasis on key words.',
    3: 'Let the voice be lively, with natural variation in pitch and emphasis.',
    4: 'Be clearly expressive: vary pitch, rhythm and emphasis to match what is being said.',
  },
};

/** Engines with a native speed setting: speed goes to the factor, never to the text. */
export const NATIVE_SPEED_ENGINES: ReadonlySet<RealtimeProvider> = new Set(['openai']);

/**
 * Native speed factor of each speed stop. Stops 1 / 2 / 3 = today's
 * PACE_FACTOR (slow / normal / fast); the two ends = the five-notch pace's
 * ends (PACE_SPEED very_slow / very_fast).
 */
export const SPEED_STOP_FACTOR: Record<StyleStop, number> = { 0: 0.8, 1: 0.9, 2: 1, 3: 1.15, 4: 1.3 };

type StyleInput = Pick<VoiceV2, 'sampleStyle' | 'style'>;

const sentence = (setting: StyleSetting, stop: unknown): string | undefined =>
  typeof stop === 'number' && stop !== STYLE_MIDDLE_STOP
    ? STYLE_SENTENCES[setting][stop as OffMiddleStop]
    : undefined;

/**
 * The diction text for `engine`: one sentence per set setting, in the order
 * speed (engines without a native speed only), warmth, emotion, joined by a
 * space. In preset mode (an old preset, no warmth or emotion set) the warmth
 * and emotion part is the preset's text, byte-identical to today's. Nothing
 * set -> today's text ("" for the default style).
 */
export function styleInstructions(p: StyleInput, engine: RealtimeProvider): string {
  const parts: string[] = [];
  if (!NATIVE_SPEED_ENGINES.has(engine)) {
    const s = sentence('speed', p.style?.speed);
    if (s) parts.push(s);
  }
  if (isPresetMode(p)) {
    const text = VOICE_STYLE_PRESETS[p.sampleStyle]?.[engine]?.instruction ?? '';
    if (text) parts.push(text);
  } else {
    for (const setting of ['warmth', 'emotion'] as const) {
      const s = sentence(setting, p.style?.[setting]);
      if (s) parts.push(s);
    }
  }
  return parts.join(' ');
}

/**
 * The factor the style applies to the engine's native speed (1 for an engine
 * without one, which gets the speed in words instead): the speed stop's
 * factor, times the preset's own factor while in preset mode (today's
 * VOICE_STYLE_PRESETS speedFactor). Rounded to 3 decimals.
 */
export function styleSpeedFactor(p: StyleInput, engine: RealtimeProvider): number {
  if (!NATIVE_SPEED_ENGINES.has(engine)) return 1;
  const stop = p.style?.speed ?? STYLE_MIDDLE_STOP;
  const pace = SPEED_STOP_FACTOR[stop] ?? 1;
  const preset = isPresetMode(p) ? (VOICE_STYLE_PRESETS[p.sampleStyle]?.[engine]?.speedFactor ?? 1) : 1;
  const f = pace * preset;
  return f === 1 ? 1 : Math.round(f * 1000) / 1000;
}

/** English names of the call languages, for the instruction text. */
export const CALL_LANGUAGE_NAMES: Record<CallLanguage, string> = {
  fr: 'French',
  en: 'English',
  he: 'Hebrew',
  es: 'Spanish',
  ar: 'Arabic',
  ru: 'Russian',
};

type LanguageInput = Pick<VoiceV2, 'language' | 'languageLock'>;

/**
 * The language rule as instruction text (sentences joined by a space):
 *   - a preferred language: the greeting and the first turn are in it;
 *   - adapt on (default: !languageLock): when the caller speaks another
 *     language, answer in the caller's language; adapt off: keep to the
 *     preferred language.
 * No preferred language ("auto") -> "" (today). languageLock on (an admin
 * setting) -> "": the admin's lock line, which today's profileInstructions
 * already writes, governs the language and nothing may contradict it.
 */
export function languageInstructions(p: LanguageInput): string {
  if (p.languageLock) return '';
  const preferred = p.language?.preferred;
  const name = preferred ? CALL_LANGUAGE_NAMES[preferred] : undefined;
  if (!name) return '';
  const adapt = p.language?.adapt ?? !p.languageLock;
  return [
    `Say the greeting and your first turn in ${name}.`,
    adapt
      ? "If the caller speaks another language, answer in the caller's language."
      : `Keep answering in ${name}, even if the caller speaks another language.`,
  ].join(' ');
}
