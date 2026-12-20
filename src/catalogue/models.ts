// The realtime models' public names and versions, and the models offered per
// engine. SERVER-SIDE ONLY: this names suppliers and model ids, so browser /
// tenant code never imports tamara-voice/catalogue (it reads the label the
// server computed).
//
// Rule: an id without an entry is shown as its RAW id (`known: false`), never
// under a guessed name.

import {
  DEFAULT_GEMINI_LIVE_MODEL,
  DEFAULT_GPT_LIVE_MODEL,
  DEFAULT_GROK_VOICE_MODEL,
  PREVIOUS_GEMINI_LIVE_MODEL,
  type RealtimeProvider,
} from './engines.js';

export type ModelDisplay = {
  engine: RealtimeProvider;
  supplier: string;
  name: string;
  version: string;
};

/** Model id, exactly as the call sends it → its public name and version. */
export const MODEL_DISPLAY: Readonly<Record<string, Readonly<ModelDisplay>>> = Object.freeze({
  // OpenAI. Sources: the web app's lib/realtime-provider.ts (REALTIME_PROVIDER_MODEL.openai,
  // ADMIN_ENGINE_OPTIONS: gpt-realtime-2, gpt-realtime-2.1) and the call
  // worker's src/pricing.ts rate rows (gpt-realtime-2, -2.1, -2.1-mini, -1.5, -mini).
  'gpt-realtime-2': Object.freeze({ engine: 'openai', supplier: 'OpenAI', name: 'GPT Realtime', version: '2' }),
  'gpt-realtime-2.1': Object.freeze({ engine: 'openai', supplier: 'OpenAI', name: 'GPT Realtime', version: '2.1' }),
  'gpt-realtime-2.1-mini': Object.freeze({ engine: 'openai', supplier: 'OpenAI', name: 'GPT Realtime', version: '2.1 mini' }),
  'gpt-realtime-1.5': Object.freeze({ engine: 'openai', supplier: 'OpenAI', name: 'GPT Realtime', version: '1.5' }),
  'gpt-realtime-mini': Object.freeze({ engine: 'openai', supplier: 'OpenAI', name: 'GPT Realtime', version: 'mini' }),
  // Google. Sources: this module's DEFAULT_GEMINI_LIVE_MODEL (engines.ts), the
  // web app's REALTIME_PROVIDER_MODEL.gemini, the worker's GEMINI_RATES row.
  [DEFAULT_GEMINI_LIVE_MODEL]: Object.freeze({ engine: 'gemini', supplier: 'Google', name: 'Gemini Live', version: '4' }),
  // The v0.5.0 default, kept so old logs still label.
  [PREVIOUS_GEMINI_LIVE_MODEL]: Object.freeze({ engine: 'gemini', supplier: 'Google', name: 'Gemini Live', version: '3.8' }),
  // xAI. Sources: this module's DEFAULT_GROK_VOICE_MODEL (engines.ts), the
  // web app's REALTIME_PROVIDER_MODEL.xai, the worker's per-minute rate comment.
  [DEFAULT_GROK_VOICE_MODEL]: Object.freeze({ engine: 'xai', supplier: 'xAI', name: 'Grok Voice', version: '3.0' }),
  // OpenAI GPT-Live (admin-only engine, #671). Source: OpenAI's models/gpt-live-1.1 page.
  [DEFAULT_GPT_LIVE_MODEL]: Object.freeze({ engine: 'openai_live', supplier: 'OpenAI', name: 'GPT-Live', version: '1.1' }),
});

/**
 * The public label of a model id: `${supplier} ${name} ${version}` when the
 * id has an entry; otherwise the raw id ("" for a non-string), `known: false`.
 */
export function modelDisplay(modelId: unknown): { label: string; known: boolean } {
  if (typeof modelId !== 'string') return { label: '', known: false };
  const d = Object.prototype.hasOwnProperty.call(MODEL_DISPLAY, modelId) ? MODEL_DISPLAY[modelId] : undefined;
  if (!d) return { label: modelId, known: false };
  return { label: `${d.supplier} ${d.name} ${d.version}`, known: true };
}

// Rule: one model per supplier: the supplier's latest model that we have
// validated on calls. Always an EXPLICIT id, never a 'latest' alias. Changed
// by a release, never by an env.
/**
 * Per engine, the model ids offered to a developer, as a LIST (offering
 * another model is a data change: add its MODEL_DISPLAY row and set it
 * here). Gemini offers its validated Live model (VP / Jonathan 20/12: vox
 * shows the four engines).
 */
export const OFFERED_MODELS: Readonly<Record<RealtimeProvider, readonly string[]>> = Object.freeze({
  openai: Object.freeze(['gpt-realtime-2.1']),
  gemini: Object.freeze([DEFAULT_GEMINI_LIVE_MODEL]),
  xai: Object.freeze([DEFAULT_GROK_VOICE_MODEL]),
  // GPT-Live is admin-only: offered to no developer.
  openai_live: Object.freeze([]),
});

/** The model ids offered for an engine (a new array; [] for an unknown engine). */
export function offeredModels(engine: unknown): string[] {
  if (typeof engine !== 'string' || !Object.prototype.hasOwnProperty.call(OFFERED_MODELS, engine)) return [];
  return [...OFFERED_MODELS[engine as RealtimeProvider]];
}

/**
 * The legacy default OpenAI model id. A stored value equal to this id means
 * 'the default' (it was the column default); it follows the offered latest.
 * Any other id is an explicit choice and is honoured.
 */
export const LEGACY_DEFAULT_OPENAI_MODEL = 'gpt-realtime-2';

/**
 * True when a stored OpenAI model value means "the default": null, undefined,
 * an empty or whitespace-only string, or LEGACY_DEFAULT_OPENAI_MODEL. Any
 * other id (known or not) is an explicit choice: false.
 */
export function isDefaultOpenaiModel(id: string | null | undefined): boolean {
  if (id === null || id === undefined) return true;
  return id.trim() === '' || id === LEGACY_DEFAULT_OPENAI_MODEL;
}

/**
 * The OpenAI model a call uses for a stored value: the offered latest
 * (offeredModels("openai")[0]) when the value means the default
 * (isDefaultOpenaiModel), otherwise the id itself, returned exactly as given
 * (not trimmed, not checked against MODEL_DISPLAY).
 *
 * THROWS when the default is asked for and no OpenAI model is offered: the
 * module never invents an id. Consumers that must not fail a call catch it
 * and fall back themselves (fail open).
 */
export function resolveOpenaiModel(id: string | null | undefined): string {
  return resolveOpenaiModelFrom(id, OFFERED_MODELS.openai);
}

/**
 * resolveOpenaiModel against a given offered list. Internal: exported from
 * this file for the tests only, NOT from tamara-voice/catalogue (the entry
 * names this file's exports one by one).
 */
export function resolveOpenaiModelFrom(id: string | null | undefined, offered: readonly string[]): string {
  if (!isDefaultOpenaiModel(id)) return id as string;
  const latest = offered[0];
  if (latest === undefined) throw new Error('resolveOpenaiModel: no OpenAI model is offered (OFFERED_MODELS.openai is empty)');
  return latest;
}
