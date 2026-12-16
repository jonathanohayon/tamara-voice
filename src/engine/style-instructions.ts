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
import { parseVoiceV2, type VoiceV2 } from '../profile/contract-v2.js';
import { VOICE_STYLES, type VoicePace, type VoiceStyle } from '../profile/public.js';
import {
  CALL_LANGUAGES,
  isPresetMode,
  STYLE_MIDDLE_STOP,
  type CallLanguage,
  type StyleSetting,
  type StyleStop,
} from '../profile/style.js';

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

type StyleInput = Pick<VoiceV2, 'sampleStyle' | 'style'> & Pick<Partial<VoiceV2>, 'presetSpeed' | 'presetTone'>;

/**
 * The VOICE_STYLE_PRESETS column an engine reads. The presets belong to the
 * voice contract (one column per tenant-facing engine); GPT-Live (#671), with
 * no native speed, reads the column of the other speed-in-words engines
 * (gemini and xai hold the same words), so the contract is unchanged.
 */
export function presetColumn(engine: RealtimeProvider): 'openai' | 'gemini' | 'xai' {
  return engine === 'openai_live' ? 'xai' : engine;
}

/**
 * An old preset's own speed WORDS on `engine`: what its instruction holds
 * beyond the native-speed engine's (openai) instruction, e.g. dynamic's
 * "Speak at a brisk pace." on gemini / xai. "" on a native-speed engine (the
 * preset's speed is its factor there) and for a preset without a speed.
 * Derived from VOICE_STYLE_PRESETS: no second table.
 */
export function presetSpeedWords(preset: VoiceStyle, engine: RealtimeProvider): string {
  if (NATIVE_SPEED_ENGINES.has(engine)) return '';
  const full = VOICE_STYLE_PRESETS[preset]?.[presetColumn(engine)]?.instruction ?? '';
  const base = VOICE_STYLE_PRESETS[preset]?.openai.instruction ?? '';
  return full.startsWith(base) ? full.slice(base.length).trim() : '';
}

/**
 * An old preset's TONE words on `engine` (its warmth / emotion text, one
 * text): its instruction without its speed words (presetSpeedWords), e.g.
 * dynamic's "Sound upbeat and energetic, ...". Derived from
 * VOICE_STYLE_PRESETS: no second table.
 */
export function presetToneWords(preset: VoiceStyle, engine: RealtimeProvider): string {
  const full = VOICE_STYLE_PRESETS[preset]?.[presetColumn(engine)]?.instruction ?? '';
  const speed = presetSpeedWords(preset, engine);
  return (speed && full.endsWith(speed) ? full.slice(0, full.length - speed.length) : full).trim();
}

const sentence = (setting: StyleSetting, stop: unknown): string | undefined =>
  typeof stop === 'number' && stop !== STYLE_MIDDLE_STOP
    ? STYLE_SENTENCES[setting][stop as OffMiddleStop]
    : undefined;

/**
 * The diction text for `engine`: one sentence per set setting, in the order
 * speed (engines without a native speed only), warmth, emotion, joined by a
 * space. In preset mode (an old preset, no warmth or emotion set) the warmth
 * and emotion part is the preset's text, byte-identical to today's. A kept
 * preset speed (`presetSpeed`: the preset was dropped on an engine hiding the
 * speed control) adds that preset's own speed words to the speed part; a
 * kept preset tone (`presetTone`) is that preset's tone words in place of
 * the warmth / emotion sentences. Nothing set -> today's text ("" for the default style).
 */
export function styleInstructions(p: StyleInput, engine: RealtimeProvider): string {
  const parts: string[] = [];
  if (!NATIVE_SPEED_ENGINES.has(engine)) {
    const s = sentence('speed', p.style?.speed);
    if (s) parts.push(s);
    const kept = p.presetSpeed ? presetSpeedWords(p.presetSpeed, engine) : '';
    if (kept) parts.push(kept);
  }
  if (isPresetMode(p)) {
    const text = VOICE_STYLE_PRESETS[p.sampleStyle]?.[presetColumn(engine)]?.instruction ?? '';
    if (text) parts.push(text);
  } else if (p.presetTone) {
    const text = presetToneWords(p.presetTone, engine);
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
 * VOICE_STYLE_PRESETS speedFactor) or of a kept preset speed (`presetSpeed`).
 * Rounded to 3 decimals.
 */
export function styleSpeedFactor(p: StyleInput, engine: RealtimeProvider): number {
  if (!NATIVE_SPEED_ENGINES.has(engine)) return 1;
  const stop = p.style?.speed ?? STYLE_MIDDLE_STOP;
  const pace = SPEED_STOP_FACTOR[stop] ?? 1;
  const from = isPresetMode(p) ? p.sampleStyle : p.presetSpeed;
  const preset = from ? (VOICE_STYLE_PRESETS[from]?.[presetColumn(engine)]?.speedFactor ?? 1) : 1;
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
 * The language rule as instruction text: with a preferred language, ONE
 * sentence (start the call in it and keep to it; switch to the caller's
 * language if the caller speaks another one). No preferred language ("auto")
 * -> "" (today). The admin's languageLock is the only thing that stops the
 * adaptation: when it is on -> "", and the admin's lock line (written by
 * today's profileInstructions) stays the only language rule. A stored
 * `language.adapt` (admin-only) has no effect on the text in v0.3.0.
 */
export function languageInstructions(p: LanguageInput): string {
  if (p.languageLock) return '';
  const preferred = p.language?.preferred;
  const name = preferred ? CALL_LANGUAGE_NAMES[preferred] : undefined;
  if (!name) return '';
  return `Start the call in ${name} and keep to it. If the caller speaks another language, switch to the caller's language.`;
}

// ── Longest module text (computed, never typed by hand) ────────────────

/** The engines the module writes style text for. */
export const STYLE_ENGINES: readonly RealtimeProvider[] = ['openai', 'gemini', 'xai', 'openai_live'];

const longest = (texts: readonly string[]): number => texts.reduce((m, t) => Math.max(m, t.length), 0);
/** Length of the non-empty parts joined by one space (styleInstructions' join). */
const joinedLength = (lengths: readonly number[]): number => {
  const parts = lengths.filter((n) => n > 0);
  return parts.length === 0 ? 0 : parts.reduce((a, b) => a + b, 0) + parts.length - 1;
};

/**
 * The longest text styleInstructions() can return on `engine`, computed from
 * the module's own data (STYLE_SENTENCES, VOICE_STYLE_PRESETS): its speed
 * part (the longest speed sentence + the longest kept preset speed words, on
 * engines without a native speed) and its tone part (the longest of: a
 * preset's text, a kept preset's tone words, the longest warmth + emotion
 * sentences). A new or longer sentence raises it automatically; a test
 * brute-forces every input combination and checks none exceeds it.
 */
export function maxStyleInstructionsLength(engine: RealtimeProvider): number {
  const parts: number[] = [];
  if (!NATIVE_SPEED_ENGINES.has(engine)) {
    parts.push(longest(Object.values(STYLE_SENTENCES.speed)));
    parts.push(longest(VOICE_STYLES.map((s) => presetSpeedWords(s, engine))));
  }
  parts.push(
    Math.max(
      longest(VOICE_STYLES.map((s) => VOICE_STYLE_PRESETS[s]?.[presetColumn(engine)]?.instruction ?? '')),
      longest(VOICE_STYLES.map((s) => presetToneWords(s, engine))),
      joinedLength([longest(Object.values(STYLE_SENTENCES.warmth)), longest(Object.values(STYLE_SENTENCES.emotion))]),
    ),
  );
  return joinedLength(parts);
}

/** The longest text languageInstructions() can return (over CALL_LANGUAGES). */
export const MAX_LANGUAGE_INSTRUCTIONS_LENGTH: number = longest(
  CALL_LANGUAGES.map((l) => languageInstructions({ language: { preferred: l }, languageLock: false })),
);

/**
 * The longest text the module itself puts in the served speakingStyle: the
 * longest styleInstructions() over every engine, a space, the longest
 * languageInstructions(). Computed, so a new sentence is never cut silently.
 */
export const MAX_MODULE_STYLE_LENGTH: number =
  Math.max(...STYLE_ENGINES.map(maxStyleInstructionsLength)) + 1 + MAX_LANGUAGE_INSTRUCTIONS_LENGTH;

/** The style of a call, for one engine: one speed form only (see callStyle). */
export interface CallStyle {
  /** The stored contract version the style was read from (0 = unreadable: today's default). */
  version: 0 | 1 | 2;
  /** The diction text (what today's preset instruction holds). */
  instruction: string;
  /** Factor on the engine's native speed (1 on an engine without one). */
  speedFactor: number;
  /**
   * The pace to serve in the worker's voice profile: a v1 pace (a v1 voice's,
   * or the one a v2 voice kept), so today's pace words and factor apply
   * exactly as today; "normal" once the speed slider was edited, since that
   * speed is then in `instruction` (gemini / xai) or `speedFactor` (openai).
   * So the two speed forms never meet.
   */
  pace: VoicePace;
}

/**
 * The style of a call from a STORED voice (v1 or v2), fail-open: an
 * unreadable voice gives today's default. A v1 voice, and a v2 voice that
 * still keeps its v1 pace, keep today's pace words and factor; the v2 speed
 * sentence and factor apply only once the speed slider was edited.
 */
export function callStyle(stored: unknown, engine: RealtimeProvider): CallStyle {
  const r = parseVoiceV2(stored);
  if (!r.ok) return { version: 0, instruction: '', speedFactor: 1, pace: 'normal' };
  const v = r.value;
  return {
    version: (stored as { version?: unknown }).version === 1 ? 1 : 2,
    instruction: styleInstructions(v, engine),
    speedFactor: styleSpeedFactor(v, engine),
    pace: v.pace ?? 'normal',
  };
}
