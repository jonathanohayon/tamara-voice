/**
 * Voice profile -> per-engine options. Moved verbatim from the call worker's
 * src/voice-profile.ts (no behaviour change; the Gemini enums come from
 * ./gemini-enums.ts instead of @google/genai, with the same string values).
 *
 * The web sends the tenant's full effective profile (defaults = today's exact
 * behaviour, web lib/voice-profile.ts). The mapping is pure: with the
 * default profile it returns exactly the options the worker used before the
 * voice profile existed, for every engine (test/voice-profile.test.ts).
 *
 * `VoiceProfile` here is the WORKER's view. v0.6.0 (voice v2): `pace` has the
 * five values (very_slow … very_fast = speed stops 0..4), mapped per engine by
 * speedFor() (./speed.ts): a native speed and / or a pacing sentence.
 */
import { ActivityHandling, EndSensitivity, StartSensitivity } from './gemini-enums.js';

import type { RealtimeProvider } from '../catalogue/engines.js';
import type { VoicePace } from '../profile/public.js';
import { STYLE_MIDDLE_STOP } from '../profile/style.js';
import { clampOpenaiSpeed, paceStop, SPEED_BY_ENGINE, speedFor, type PromptLanguage } from './speed.js';
import { MAX_MODULE_STYLE_LENGTH } from './style-instructions.js';
import {
  FILLERS_OFF,
  FILLERS_OFF_WITH_HOLDING,
  geminiLockLine,
  holdingLine,
  languageRule,
  type VoiceGender,
} from './wording.js';

export interface VoiceProfile {
  turnSensitivity: number; // 1..5, 3 = today
  bargeIn: boolean;
  keyTerms: string[];
  languageHint: 'auto' | 'fr' | 'he' | 'en';
  voiceOverrides: Partial<Record<RealtimeProvider, string>>;
  minInterruptionMs: number;
  idleHangupSec: number;
  maxDurationMin: number;
  pace: VoicePace;
  pronunciations: Array<{ term: string; sayAs: string }>;
  fillers: boolean;
  speakingStyle: string;
  languageLock: boolean;
  openaiTurnMode: 'server_vad' | 'semantic_vad';
  openaiEagerness: 'auto' | 'low' | 'medium' | 'high';
  openaiNoiseReduction: 'off' | 'near_field' | 'far_field';
  openaiReasoning: 'default' | 'none' | 'low' | 'medium' | 'high';
  grokReasoning: 'high' | 'none';
}

/** Mirror of the web DEFAULT_VOICE_PROFILE (2026-11-03 behaviour). */
export const DEFAULT_VOICE_PROFILE: VoiceProfile = {
  turnSensitivity: 3,
  bargeIn: true,
  keyTerms: [],
  languageHint: 'auto',
  voiceOverrides: {},
  minInterruptionMs: 500,
  idleHangupSec: 30,
  maxDurationMin: 30,
  pace: 'normal',
  pronunciations: [],
  fillers: true,
  speakingStyle: '',
  languageLock: false,
  openaiTurnMode: 'server_vad',
  openaiEagerness: 'auto',
  openaiNoiseReduction: 'off',
  openaiReasoning: 'default',
  grokReasoning: 'high',
};

/**
 * The cap on the ADMIN's own free text in the speaking style (the web caps
 * it before serving; equal to the v1 contract's advanced.speakingStyle limit).
 */
export const ADMIN_STYLE_MAX = 300;

/**
 * The cap resolveVoiceProfile applies to the SERVED speakingStyle. The web
 * serves [styleInstructions, languageInstructions, the admin's text] joined
 * by a space; only the admin's part is capped (ADMIN_STYLE_MAX), so the cap
 * here is the admin's cap + 1 + the module's own longest text
 * (MAX_MODULE_STYLE_LENGTH, computed): the module's sentences are never cut.
 */
/** v0.5.0's SPEAKING_STYLE_MAX: the cap never shrinks (an old web + a new worker never cut text). */
export const V050_SPEAKING_STYLE_MAX = 678;
export const SPEAKING_STYLE_MAX: number = Math.max(ADMIN_STYLE_MAX + 1 + MAX_MODULE_STYLE_LENGTH, V050_SPEAKING_STYLE_MAX);

/** Profile from the agent config; anything missing or invalid -> default. */
export function resolveVoiceProfile(raw: unknown): VoiceProfile {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const d = DEFAULT_VOICE_PROFILE;
  const int = (v: unknown, min: number, max: number, def: number) =>
    typeof v === 'number' && Number.isInteger(v) && v >= min && v <= max ? v : def;
  const pick = <T extends string>(v: unknown, opts: readonly T[], def: T): T =>
    typeof v === 'string' && (opts as readonly string[]).includes(v) ? (v as T) : def;
  const strings = (v: unknown) =>
    Array.isArray(v) ? v.filter((s): s is string => typeof s === 'string' && s.trim() !== '').slice(0, 50) : [];
  const overrides: Partial<Record<RealtimeProvider, string>> = {};
  const vo = (r['voiceOverrides'] ?? {}) as Record<string, unknown>;
  for (const p of ['openai', 'gemini', 'xai', 'openai_live'] as const) {
    const v = vo[p];
    if (typeof v === 'string' && v.trim()) overrides[p] = v.trim();
  }
  return {
    turnSensitivity: int(r['turnSensitivity'], 1, 5, d.turnSensitivity),
    bargeIn: typeof r['bargeIn'] === 'boolean' ? r['bargeIn'] : d.bargeIn,
    keyTerms: strings(r['keyTerms']),
    languageHint: pick(r['languageHint'], ['auto', 'fr', 'he', 'en'] as const, d.languageHint),
    voiceOverrides: overrides,
    minInterruptionMs: int(r['minInterruptionMs'], 0, 2000, d.minInterruptionMs),
    idleHangupSec: int(r['idleHangupSec'], 10, 120, d.idleHangupSec),
    maxDurationMin: int(r['maxDurationMin'], 1, 60, d.maxDurationMin),
    pace: pick(r['pace'], ['very_slow', 'slow', 'normal', 'fast', 'very_fast'] as const, d.pace),
    pronunciations: Array.isArray(r['pronunciations'])
      ? (r['pronunciations'] as Array<Record<string, unknown>>)
          .filter((p) => typeof p?.['term'] === 'string' && typeof p?.['sayAs'] === 'string')
          .map((p) => ({ term: String(p['term']), sayAs: String(p['sayAs']) }))
          .slice(0, 50)
      : [],
    fillers: typeof r['fillers'] === 'boolean' ? r['fillers'] : d.fillers,
    speakingStyle: typeof r['speakingStyle'] === 'string' ? r['speakingStyle'].slice(0, SPEAKING_STYLE_MAX) : '',
    languageLock: typeof r['languageLock'] === 'boolean' ? r['languageLock'] : d.languageLock,
    openaiTurnMode: pick(r['openaiTurnMode'], ['server_vad', 'semantic_vad'] as const, d.openaiTurnMode),
    openaiEagerness: pick(r['openaiEagerness'], ['auto', 'low', 'medium', 'high'] as const, d.openaiEagerness),
    openaiNoiseReduction: pick(r['openaiNoiseReduction'], ['off', 'near_field', 'far_field'] as const, d.openaiNoiseReduction),
    openaiReasoning: pick(r['openaiReasoning'], ['default', 'none', 'low', 'medium', 'high'] as const, d.openaiReasoning),
    grokReasoning: pick(r['grokReasoning'], ['high', 'none'] as const, d.grokReasoning),
  };
}

/**
 * Turn sensitivity (patience) 1..5 -> server VAD. 3 is the default (threshold
 * 0.75, 350 ms of silence). Lower = waits longer before answering (fewer
 * cut-offs); higher = answers sooner after a pause.
 *
 * LEGACY_VAD_BY_LEVEL: the v0.5.0 table, unchanged. Grok reads it (its calls
 * stay byte-identical), and Gemini reads its prefix padding.
 */
export const LEGACY_VAD_BY_LEVEL: Record<number, { threshold: number; silenceMs: number; prefixMs: number }> = {
  1: { threshold: 0.85, silenceMs: 800, prefixMs: 300 },
  2: { threshold: 0.8, silenceMs: 550, prefixMs: 200 },
  3: { threshold: 0.75, silenceMs: 350, prefixMs: 150 },
  4: { threshold: 0.7, silenceMs: 250, prefixMs: 120 },
  5: { threshold: 0.6, silenceMs: 180, prefixMs: 100 },
};

/** @deprecated v0.5.0 name of LEGACY_VAD_BY_LEVEL (kept for consumers). */
export const VAD_BY_LEVEL = LEGACY_VAD_BY_LEVEL;

/** OpenAI's prefix padding at EVERY patience level (OpenAI's schema default; decision Q1). */
export const OPENAI_PREFIX_PADDING_MS = 300;

/** OpenAI server VAD per level: v0.5.0's thresholds and silences, the prefix 300 everywhere. */
export const OPENAI_VAD_BY_LEVEL: Record<number, { threshold: number; silenceMs: number; prefixMs: number }> = {
  1: { threshold: 0.85, silenceMs: 800, prefixMs: OPENAI_PREFIX_PADDING_MS },
  2: { threshold: 0.8, silenceMs: 550, prefixMs: OPENAI_PREFIX_PADDING_MS },
  3: { threshold: 0.75, silenceMs: 350, prefixMs: OPENAI_PREFIX_PADDING_MS },
  4: { threshold: 0.7, silenceMs: 250, prefixMs: OPENAI_PREFIX_PADDING_MS },
  5: { threshold: 0.6, silenceMs: 180, prefixMs: OPENAI_PREFIX_PADDING_MS },
};

/**
 * Gemini's own silence curve (Google: « Recommended (500ms–800ms) », its
 * internal default ≈ 800 ms); the prefix padding stays v0.5.0's.
 */
export const GEMINI_VAD_BY_LEVEL: Record<number, { silenceMs: number; prefixMs: number }> = {
  1: { silenceMs: 800, prefixMs: 300 },
  2: { silenceMs: 700, prefixMs: 200 },
  3: { silenceMs: 600, prefixMs: 150 },
  4: { silenceMs: 550, prefixMs: 120 },
  5: { silenceMs: 500, prefixMs: 100 },
};

/** @deprecated v0.5.0's pace factor; the OpenAI speed now comes from SPEED_BY_ENGINE.openai. */
export const PACE_FACTOR = { slow: 0.9, normal: 1, fast: 1.15 } as const;

export interface MapContext {
  /** OpenAI model of the tenant (cfg.model). */
  model: string;
  /** Tenant speed setting (cfg.speed), OpenAI only. */
  speed: number;
  primaryLanguage: string | null | undefined;
  /** BYO external brain: the model must not answer on its own. */
  webhookMode: boolean;
  /**
   * v0.6.0: the slow lookup tools are registered (calendar or orders): the
   * holding sentence is added. Absent = false (no line: today's prompt).
   */
  slowTools?: boolean;
  /** v0.6.0: the served voice's gender (the Hebrew holding phrase). Absent = 'f'. */
  voiceGender?: VoiceGender;
  /**
   * v0.6.0: the language the lock line is written in (decision Q10: the prompt's
   * language). Absent = the call language.
   */
  promptLanguage?: PromptLanguage;
}

export interface OpenAIMapped {
  turnDetection: Record<string, unknown>;
  speed: number;
  noiseReduction?: { type: 'near_field' | 'far_field' };
  reasoning?: { effort: 'low' | 'medium' | 'high' };
  transcriptionLanguage: string;
}

export function mapOpenAI(p: VoiceProfile, ctx: MapContext): OpenAIMapped {
  const level = OPENAI_VAD_BY_LEVEL[p.turnSensitivity] ?? OPENAI_VAD_BY_LEVEL[3]!;
  const turnDetection: Record<string, unknown> =
    p.openaiTurnMode === 'semantic_vad'
      ? { type: 'semantic_vad', eagerness: p.openaiEagerness, create_response: !ctx.webhookMode }
      : {
          type: 'server_vad',
          threshold: level.threshold,
          prefix_padding_ms: level.prefixMs,
          silence_duration_ms: level.silenceMs,
          create_response: !ctx.webhookMode,
        };
  // Only sent when barge-in is turned off: the default payload stays exactly
  // as before.
  if (!p.bargeIn) turnDetection['interrupt_response'] = false;
  // The base (a legacy admin custom speed, else 1) × the stop's speed, clamped
  // into OPENAI_SPEED_BAND (the stored base is kept; only the served number is clamped).
  const speed = clampOpenaiSpeed(ctx.speed * SPEED_BY_ENGINE.openai![paceStop(p.pace)]);
  const reasoning =
    p.openaiReasoning === 'default'
      ? ctx.model.startsWith('gpt-realtime-2.1')
        ? { effort: 'low' as const }
        : undefined
      : p.openaiReasoning === 'none'
        ? undefined
        : { effort: p.openaiReasoning };
  return {
    turnDetection,
    speed,
    ...(p.openaiNoiseReduction !== 'off' ? { noiseReduction: { type: p.openaiNoiseReduction } } : {}),
    ...(reasoning ? { reasoning } : {}),
    transcriptionLanguage: language(p, ctx),
  };
}

export interface GeminiMapped {
  automaticActivityDetection: {
    startOfSpeechSensitivity: StartSensitivity;
    endOfSpeechSensitivity: EndSensitivity;
    prefixPaddingMs: number;
    silenceDurationMs: number;
  };
  /** Only set when barge-in is off (default: Gemini's own, i.e. interrupts). */
  activityHandling?: ActivityHandling;
  language: string;
}

export function mapGemini(p: VoiceProfile, ctx: MapContext): GeminiMapped {
  const level = GEMINI_VAD_BY_LEVEL[p.turnSensitivity] ?? GEMINI_VAD_BY_LEVEL[3]!;
  return {
    automaticActivityDetection: {
      // Tuning table: start HIGH only at 5 (most eager); end HIGH from 3.
      startOfSpeechSensitivity:
        p.turnSensitivity >= 5 ? StartSensitivity.START_SENSITIVITY_HIGH : StartSensitivity.START_SENSITIVITY_LOW,
      endOfSpeechSensitivity:
        p.turnSensitivity >= 3 ? EndSensitivity.END_SENSITIVITY_HIGH : EndSensitivity.END_SENSITIVITY_LOW,
      prefixPaddingMs: level.prefixMs,
      silenceDurationMs: level.silenceMs,
    },
    ...(!p.bargeIn ? { activityHandling: ActivityHandling.NO_INTERRUPTION } : {}),
    // Gemini Live takes a BCP-47 code (as in geminiLiveOptions).
    language: BCP47[language(p, ctx)] ?? 'fr-FR',
  };
}

const BCP47: Record<string, string> = { he: 'he-IL', fr: 'fr-FR', en: 'en-US' };

export interface GrokMapped {
  /** undefined = keep the plugin's xAI-tuned default (today). */
  turnDetection?: Record<string, unknown>;
  /** undefined = xAI default ("high"), nothing sent (today). */
  reasoningEffort?: 'none';
  /**
   * v0.6.0: the native `audio.output.speed`, sent at stops 0 / 1 / 3 / 4 only.
   * Absent at the middle stop: the payload stays byte-identical to v0.5.0
   * (xAI's default, 1.0, applies).
   */
  speed?: number;
}

export function mapGrok(p: VoiceProfile, ctx: MapContext): GrokMapped {
  const changed = p.turnSensitivity !== 3 || !p.bargeIn;
  const level = LEGACY_VAD_BY_LEVEL[p.turnSensitivity] ?? LEGACY_VAD_BY_LEVEL[3]!;
  return {
    ...(changed
      ? {
          turnDetection: {
            type: 'server_vad',
            threshold: level.threshold,
            prefix_padding_ms: level.prefixMs,
            silence_duration_ms: level.silenceMs,
            create_response: !ctx.webhookMode,
            ...(!p.bargeIn ? { interrupt_response: false } : {}),
          },
        }
      : {}),
    ...(p.grokReasoning === 'none' ? { reasoningEffort: 'none' as const } : {}),
    // Not multiplied by ctx.speed: a legacy custom speed was dead on Grok and stays dead.
    // Omitted at the middle stop (byte-identical to v0.5.0).
    ...(paceStop(p.pace) !== STYLE_MIDDLE_STOP ? { speed: SPEED_BY_ENGINE.xai![paceStop(p.pace)] } : {}),
  };
}

/** Session-level settings, same for every engine. */
export interface SessionMapped {
  /** undefined = the SDK defaults (today): interruptions on, 500 ms. */
  interruption?: { enabled: boolean; minDuration: number };
  idleHangupMs: number;
  maxDurationMs: number;
}

export function mapSession(p: VoiceProfile): SessionMapped {
  const isDefault = p.bargeIn && p.minInterruptionMs === DEFAULT_VOICE_PROFILE.minInterruptionMs;
  return {
    ...(isDefault ? {} : { interruption: { enabled: p.bargeIn, minDuration: p.minInterruptionMs } }),
    idleHangupMs: p.idleHangupSec * 1000,
    maxDurationMs: p.maxDurationMin * 60_000,
  };
}

/**
 * Instructions block from our layer (pace, holding sentence, fillers, style,
 * language lock, key terms, pronunciations). Empty for the default profile
 * without slow tools, so the prompt is unchanged.
 * - pace: speedFor(provider, stop, call language).sentence (none on Grok,
 *   none at the middle stop);
 * - holding sentence: only with ctx.slowTools (block C, the voice's gender);
 * - lock: block B's lock text in ctx.promptLanguage ?? the call language,
 *   plus Google's capitals line on Gemini;
 * - Grok: only the pronunciations grokNative() could not send natively.
 */
export function profileInstructions(p: VoiceProfile, provider: RealtimeProvider, ctx: MapContext): string {
  const lines: string[] = [];
  const lang = language(p, ctx);
  const pace = speedFor(provider, paceStop(p.pace), lang).sentence;
  if (pace) lines.push(`- ${pace}`);
  const holding = ctx.slowTools === true;
  if (holding) lines.push(holdingLine(provider, lang, ctx.voiceGender));
  if (!p.fillers) lines.push(holding ? FILLERS_OFF_WITH_HOLDING : FILLERS_OFF);
  if (p.speakingStyle.trim()) lines.push(`- Style: ${p.speakingStyle.trim()}`);
  if (p.languageLock) {
    const rule = languageRule({ call: lang, supported: [lang], lock: true, lang: ctx.promptLanguage ?? lang });
    if (rule) {
      rule.split('\n').forEach((l, i) => lines.push(i === 0 ? `- ${l}` : `  ${l}`));
      if (provider === 'gemini') lines.push(`- ${geminiLockLine(lang)}`);
    } else {
      // A call language outside fr / en / he: v0.5.0's line.
      lines.push(`- Always answer in ${LANG_NAME[lang] ?? lang}, even if the caller switches language.`);
    }
  }
  if (p.keyTerms.length) lines.push(`- Key terms (recognise and spell exactly): ${p.keyTerms.join(', ')}`);
  const pron = provider === 'xai' ? grokNative(p, ctx).promptPronunciations : p.pronunciations;
  if (pron.length) {
    lines.push('- Pronunciation:');
    for (const x of pron) lines.push(`  - "${x.term}" is pronounced "${x.sayAs}"`);
  }
  return lines.length ? `### Voice profile\n${lines.join('\n')}` : '';
}

// ── Grok native settings (v0.6.0) ───────────────────────────────────────

/** xAI `session.replace` limits (ours; xAI's key rule: letters, digits, apostrophes, spaces). */
export const GROK_REPLACE_MAX_ENTRIES = 200;
export const GROK_REPLACE_TERM_MAX = 100;
export const GROK_REPLACE_SAY_AS_MAX = 128;
export const GROK_REPLACE_KEY = /^[\p{L}\p{N}' ]+$/u;
/** xAI `keyterms`: « Max 100 terms, each up to 50 characters ». */
export const GROK_KEYTERMS_MAX = 100;
export const GROK_KEYTERM_MAX_LENGTH = 50;
/** The call languages xAI's language_hint gets (never Hebrew: not supported). */
export const GROK_LANGUAGE_HINTS: readonly string[] = ['fr', 'en'];

export interface GrokNative {
  /** `session.replace`: phrase → spoken substitution. Absent when there is none. */
  replace?: Record<string, string>;
  /** `audio.input.transcription` (replaces the plugin's inherited OpenAI transcription model). */
  transcription: { language_hint?: string; keyterms?: string[] };
  /** The pronunciations xAI cannot take natively: they stay as prompt lines. */
  promptPronunciations: Array<{ term: string; sayAs: string }>;
}

/**
 * The Grok-native payload of a profile. A pronunciation goes to `replace`
 * when its term fits GROK_REPLACE_KEY and the length limits, up to
 * GROK_REPLACE_MAX_ENTRIES (a repeated term, case-insensitive, is kept once);
 * every other one stays a prompt line. Key terms ≤ 50 characters go to
 * `keyterms` (the prompt's key-term line is kept). language_hint: fr / en only.
 */
export function grokNative(p: VoiceProfile, ctx: MapContext): GrokNative {
  const replace: Record<string, string> = {};
  const seen = new Set<string>();
  const promptPronunciations: Array<{ term: string; sayAs: string }> = [];
  for (const x of p.pronunciations) {
    const ok =
      x.term.length <= GROK_REPLACE_TERM_MAX &&
      x.sayAs.length <= GROK_REPLACE_SAY_AS_MAX &&
      x.sayAs.trim() !== '' &&
      GROK_REPLACE_KEY.test(x.term) &&
      x.term.trim() !== '' &&
      !seen.has(x.term.toLowerCase()) &&
      seen.size < GROK_REPLACE_MAX_ENTRIES;
    if (ok) {
      seen.add(x.term.toLowerCase());
      replace[x.term] = x.sayAs;
    } else promptPronunciations.push(x);
  }
  const keyterms = p.keyTerms.filter((t) => t.length <= GROK_KEYTERM_MAX_LENGTH).slice(0, GROK_KEYTERMS_MAX);
  const lang = language(p, ctx);
  return {
    ...(seen.size ? { replace } : {}),
    transcription: {
      ...(GROK_LANGUAGE_HINTS.includes(lang) ? { language_hint: lang } : {}),
      ...(keyterms.length ? { keyterms } : {}),
    },
    promptPronunciations,
  };
}

const LANG_NAME: Record<string, string> = { fr: 'French', he: 'Hebrew', en: 'English' };

function language(p: VoiceProfile, ctx: MapContext): string {
  return p.languageHint !== 'auto' ? p.languageHint : ctx.primaryLanguage || 'fr';
}

/** @deprecated v0.5.0's [0.5, 1.5] clamp; mapOpenAI now uses clampOpenaiSpeed (OPENAI_SPEED_BAND). */
export function clampSpeed(s: number): number {
  return Math.min(1.5, Math.max(0.5, Math.round(s * 100) / 100));
}
