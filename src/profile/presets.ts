// The pace and style-preset word lists, with NO import: the leaf every style
// module reads. Kept apart from ./public.ts (which also holds the voice table)
// so the browser entry tamara-voice/ui-core/scale can read the presets without
// pulling the voice ids. ./public.ts re-exports every name here, unchanged.

export const VOICE_PACES = ["very_slow", "slow", "normal", "fast", "very_fast"] as const;
export type VoicePace = (typeof VOICE_PACES)[number];

export const VOICE_STYLES = ["warm", "professional", "dynamic", "calm"] as const;
export type VoiceStyle = (typeof VOICE_STYLES)[number];
/** "warm" = today's behaviour, exactly. */
export const DEFAULT_VOICE_STYLE: VoiceStyle = "warm";
