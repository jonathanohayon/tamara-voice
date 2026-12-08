// tamara-voice/catalogue: the engines' voices, default models, default
// languages and the models' public names, as plain constants. Server-side only.

export * from './engines.js';
export * from './engine-languages.js';
export * from './call-start-languages.js';
// models.js is listed name by name: it also holds an internal helper
// (resolveOpenaiModelFrom) that is not part of this entry.
export {
  LEGACY_DEFAULT_OPENAI_MODEL,
  MODEL_DISPLAY,
  OFFERED_MODELS,
  isDefaultOpenaiModel,
  modelDisplay,
  offeredModels,
  resolveOpenaiModel,
  type ModelDisplay,
} from './models.js';
