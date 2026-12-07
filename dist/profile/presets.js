// The pace and style-preset word lists, with NO import: the leaf every style
// module reads. Kept apart from ./public.ts (which also holds the voice table)
// so the browser entry tamara-voice/ui-core/scale can read the presets without
// pulling the voice ids. ./public.ts re-exports every name here, unchanged.
export const VOICE_PACES = ["very_slow", "slow", "normal", "fast", "very_fast"];
export const VOICE_STYLES = ["warm", "professional", "dynamic", "calm"];
/** "warm" = today's behaviour, exactly. */
export const DEFAULT_VOICE_STYLE = "warm";
