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
 * another model is a data change: add its MODEL_DISPLAY row and append it
 * here). Gemini offers none while it is experimental.
 */
export declare const OFFERED_MODELS: Readonly<Record<RealtimeProvider, readonly string[]>>;
/** The model ids offered for an engine (a new array; [] for an unknown engine). */
export declare function offeredModels(engine: unknown): string[];
