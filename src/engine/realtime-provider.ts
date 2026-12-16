/**
 * Which speech-to-speech model answers the phone, and its options. The pure
 * parts of the call worker's src/realtime-provider.ts, moved verbatim.
 *
 * Per tenant: `realtimeProvider` from the agent config (admin-only setting,
 * 'openai' when unset). REALTIME_PROVIDER in the env overrides it, for
 * worker-staging only. If the chosen provider's API key is missing, the call
 * falls back to OpenAI (the caller logs it loudly).
 *
 * ENV IS A REQUIRED PARAMETER here. In the worker, `env` defaults to
 * `process.env`; this module never reads process.env, so a consumer passes
 * `process.env` explicitly at its call site (same behaviour as the default).
 */
import {
  DEFAULT_GEMINI_LIVE_MODEL,
  DEFAULT_GEMINI_MALE_VOICE,
  DEFAULT_GEMINI_VOICE,
  DEFAULT_GPT_LIVE_MALE_VOICE,
  DEFAULT_GPT_LIVE_MODEL,
  DEFAULT_GPT_LIVE_VOICE,
  DEFAULT_GROK_VOICE_MODEL,
  GEMINI_VOICES,
  GPT_LIVE_VOICES,
  GROK_VOICES,
  OPENAI_MALE_VOICES,
  OPENAI_TO_GEMINI_VOICE,
  OPENAI_TO_GPT_LIVE_VOICE,
  OPENAI_TO_GROK_VOICE,
  type RealtimeProvider,
} from '../catalogue/engines.js';
import { EndSensitivity, StartSensitivity } from './gemini-enums.js';

export type Env = Record<string, string | undefined>;

function asProvider(v: string | null | undefined): RealtimeProvider | null {
  const p = v?.trim().toLowerCase();
  return p === 'openai' || p === 'gemini' || p === 'xai' || p === 'openai_live' ? p : null;
}

/** Env override (staging) wins over the tenant setting; default OpenAI. */
export function resolveRealtimeProvider(
  configProvider: string | null | undefined,
  env: Env,
): RealtimeProvider {
  return asProvider(env['REALTIME_PROVIDER']) ?? asProvider(configProvider) ?? 'openai';
}

const KEY_ENV: Record<RealtimeProvider, string> = {
  openai: 'OPENAI_API_KEY',
  gemini: 'GOOGLE_API_KEY',
  xai: 'XAI_API_KEY',
  // GPT-Live bills on the same OpenAI account.
  openai_live: 'OPENAI_API_KEY',
};

/**
 * A provider whose key is not configured can't take the call: fall back to
 * OpenAI rather than leave the caller in silence. `missingKey` names the
 * variable (never its value) for the loud log.
 */
export function withKeyFallback(
  provider: RealtimeProvider,
  env: Env,
): { provider: RealtimeProvider; missingKey: string | null } {
  if (provider === 'openai') return { provider, missingKey: null };
  const key = KEY_ENV[provider];
  return env[key]?.trim() ? { provider, missingKey: null } : { provider: 'openai', missingKey: key };
}

/**
 * Reasoning effort for OpenAI Realtime: 'low' (latency first) on
 * gpt-realtime-2.1*, an admin-only model. Nothing on gpt-realtime-2, so the
 * default tenants keep their exact current behaviour.
 */
export function openaiReasoning(model: string): { effort: 'low' } | undefined {
  return model.startsWith('gpt-realtime-2.1') ? { effort: 'low' } : undefined;
}

const BCP47: Record<string, string> = { he: 'he-IL', fr: 'fr-FR', en: 'en-US' };

export interface GeminiLiveOptions {
  model: string;
  voice: string;
  language: string;
  apiKey?: string;
  instructions?: string;
  inputAudioTranscription: Record<string, never>;
  outputAudioTranscription: Record<string, never>;
  realtimeInputConfig: {
    automaticActivityDetection: {
      startOfSpeechSensitivity: StartSensitivity;
      endOfSpeechSensitivity: EndSensitivity;
      prefixPaddingMs: number;
      silenceDurationMs: number;
    };
  };
}

/**
 * Maps the tenant config to Gemini Live options.
 * - voice: tenant voices are OpenAI names (marin, cedar…), which Gemini does
 *   not have. A Gemini voice name is kept; GEMINI_VOICE overrides; otherwise
 *   OPENAI_TO_GEMINI_VOICE, then Kore (female) / Charon (male).
 * - language: BCP-47 hint from primaryLanguage. It only seeds the session:
 *   the prompt still tells the model to follow the caller's language.
 * - turn detection: closest to our OpenAI server_vad tuning (threshold 0.75,
 *   prefix 150 ms, silence 350 ms): low start sensitivity ignores short
 *   noises, high end sensitivity ends the turn sooner.
 * - no temperature (we don't send one to OpenAI either), no speed (Gemini
 *   Live has no speaking-rate setting).
 */
export function geminiLiveOptions(
  cfg: { voice?: string | null; primaryLanguage?: string | null },
  env: Env,
): GeminiLiveOptions {
  const tenantVoice = cfg.voice?.trim() ?? '';
  const override = env['GEMINI_VOICE']?.trim();
  const voice = GEMINI_VOICES.has(tenantVoice)
    ? tenantVoice
    : override
      ? override
      : OPENAI_TO_GEMINI_VOICE[tenantVoice] ??
        (OPENAI_MALE_VOICES.has(tenantVoice) ? DEFAULT_GEMINI_MALE_VOICE : DEFAULT_GEMINI_VOICE);
  const apiKey = env['GOOGLE_API_KEY']?.trim();
  return {
    model: env['GEMINI_LIVE_MODEL']?.trim() || DEFAULT_GEMINI_LIVE_MODEL,
    voice,
    language: BCP47[cfg.primaryLanguage ?? ''] ?? 'fr-FR',
    ...(apiKey ? { apiKey } : {}),
    inputAudioTranscription: {},
    outputAudioTranscription: {},
    realtimeInputConfig: {
      automaticActivityDetection: {
        startOfSpeechSensitivity: StartSensitivity.START_SENSITIVITY_LOW,
        endOfSpeechSensitivity: EndSensitivity.END_SENSITIVITY_HIGH,
        prefixPaddingMs: 150,
        silenceDurationMs: 350,
      },
    },
  };
}

export function grokOptions(
  cfg: { voice?: string | null },
  env: Env,
): { model: string; voice: string; apiKey?: string } {
  const tenantVoice = cfg.voice?.trim().toLowerCase() ?? '';
  const override = env['GROK_VOICE']?.trim();
  const voice = GROK_VOICES.has(tenantVoice)
    ? tenantVoice
    : override
      ? override
      : OPENAI_TO_GROK_VOICE[tenantVoice] ?? (OPENAI_MALE_VOICES.has(tenantVoice) ? 'rex' : 'eve');
  const apiKey = env['XAI_API_KEY']?.trim();
  return {
    model: env['GROK_VOICE_MODEL']?.trim() || DEFAULT_GROK_VOICE_MODEL,
    voice,
    ...(apiKey ? { apiKey } : {}),
  };
}

/**
 * GPT-Live's session options (#671): the model and a voice. Nothing else is
 * tunable: no turn detection, no speed, no temperature (full duplex; speed and
 * style go in the instructions, as on Gemini / Grok).
 * - voice: a GPT-Live voice name is kept; GPT_LIVE_VOICE overrides; otherwise
 *   OPENAI_TO_GPT_LIVE_VOICE, then marin (female) / cedar (male).
 */
export function gptLiveOptions(
  cfg: { voice?: string | null },
  env: Env,
): { model: string; voice: string; apiKey?: string } {
  const tenantVoice = cfg.voice?.trim().toLowerCase() ?? '';
  const override = env['GPT_LIVE_VOICE']?.trim();
  const voice = GPT_LIVE_VOICES.has(tenantVoice)
    ? tenantVoice
    : override
      ? override
      : OPENAI_TO_GPT_LIVE_VOICE[tenantVoice] ??
        (OPENAI_MALE_VOICES.has(tenantVoice) ? DEFAULT_GPT_LIVE_MALE_VOICE : DEFAULT_GPT_LIVE_VOICE);
  const apiKey = env['OPENAI_API_KEY']?.trim();
  return {
    model: env['GPT_LIVE_MODEL']?.trim() || DEFAULT_GPT_LIVE_MODEL,
    voice,
    ...(apiKey ? { apiKey } : {}),
  };
}

/** xAI's voice agent doesn't list Hebrew (doc above): worth a warning. GPT-Live: OpenAI does not state Hebrew. */
export function providerLanguageWarning(provider: RealtimeProvider, primaryLanguage?: string | null): string | null {
  if (provider === 'xai' && primaryLanguage === 'he') {
    return 'Grok Voice does not list Hebrew as a supported language; quality may be poor';
  }
  if (provider === 'openai_live' && primaryLanguage === 'he') {
    return 'GPT-Live does not state Hebrew as a supported language; this engine is not offered for Hebrew';
  }
  return null;
}
