import { type RealtimeProvider } from './engines.js';
export type ModelDisplay = {
    engine: RealtimeProvider;
    supplier: string;
    name: string;
    version: string;
};
/** Model id, exactly as the call sends it → its public name and version. */
export declare const MODEL_DISPLAY: Readonly<Record<string, Readonly<ModelDisplay>>>;
/**
 * The public label of a model id: `${supplier} ${name} ${version}` when the
 * id has an entry; otherwise the raw id ("" for a non-string), `known: false`.
 */
export declare function modelDisplay(modelId: unknown): {
    label: string;
    known: boolean;
};
/**
 * Per engine, the model ids offered to a developer, as a LIST (offering
 * another model is a data change: add its MODEL_DISPLAY row and set it
 * here). Gemini offers its validated Live model (VP / Jonathan 20/12: vox
 * shows the four engines).
 */
export declare const OFFERED_MODELS: Readonly<Record<RealtimeProvider, readonly string[]>>;
/** The model ids offered for an engine (a new array; [] for an unknown engine). */
export declare function offeredModels(engine: unknown): string[];
/**
 * The legacy default OpenAI model id. A stored value equal to this id means
 * 'the default' (it was the column default); it follows the offered latest.
 * Any other id is an explicit choice and is honoured.
 */
export declare const LEGACY_DEFAULT_OPENAI_MODEL = "gpt-realtime-2";
/**
 * True when a stored OpenAI model value means "the default": null, undefined,
 * an empty or whitespace-only string, or LEGACY_DEFAULT_OPENAI_MODEL. Any
 * other id (known or not) is an explicit choice: false.
 */
export declare function isDefaultOpenaiModel(id: string | null | undefined): boolean;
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
export declare function resolveOpenaiModel(id: string | null | undefined): string;
/**
 * resolveOpenaiModel against a given offered list. Internal: exported from
 * this file for the tests only, NOT from tamara-voice/catalogue (the entry
 * names this file's exports one by one).
 */
export declare function resolveOpenaiModelFrom(id: string | null | undefined, offered: readonly string[]): string;
