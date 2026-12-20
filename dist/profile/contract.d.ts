import { GROK_REASONING, LANGUAGE_HINTS, OPENAI_EAGERNESS, OPENAI_NOISE, OPENAI_REASONING, OPENAI_TURN_MODES, PACES } from "./voice-profile.js";
export declare const VOICE_CONTRACT_VERSION: 1;
export { DEFAULT_VOICE_ID, DEFAULT_VOICE_STYLE, STYLE_SELECTOR_TENANT_VISIBLE, VOICE_GENDER, VOICE_IDS, VOICE_STYLES, type VoiceGender, type VoiceStyle, } from "./public.js";
import { type VoiceStyle } from "./public.js";
/**
 * Style presets, first tuning per engine. Applied by the engine mapping:
 * `instruction` is prepended to the speaking-style line of the voice profile
 * (the worker adds it to the prompt), `speedFactor` multiplies the base speed
 * (only OpenAI has a speed setting; Gemini/Grok get the pace in words).
 * "warm" is EMPTY on every engine: exactly today's behaviour.
 * To be tuned by ear before tenants can pick a style.
 */
export interface StylePreset {
    instruction: string;
    speedFactor: number;
}
type PresetEngine = "openai" | "gemini" | "xai";
export declare const VOICE_STYLE_PRESETS: Record<VoiceStyle, Record<PresetEngine, StylePreset>>;
export declare const VOICE_ENGINES: readonly ["auto", "openai", "gemini", "xai", "openai_live"];
export type VoiceEngine = (typeof VOICE_ENGINES)[number];
/** A full voice (what is stored). Written out; checked equal to the schema at compile time. */
export type Voice = {
    version: typeof VOICE_CONTRACT_VERSION;
    voiceId: string;
    style: VoiceStyle;
    pace: (typeof PACES)[number];
    /** = today's turnSensitivity: 1 waits longest, 5 answers soonest. */
    patience: number;
    bargeIn: boolean;
    keyTerms: string[];
    pronunciations: {
        term: string;
        sayAs: string;
    }[];
    /** Our noise filter strength, 1–10 (today's noise_reduction_level). */
    noiseReduction: number;
    languageLock: boolean;
    engine: VoiceEngine;
    advanced: {
        /** Custom speed kept EXACTLY from legacy data; null = the pace preset. */
        speed: number | null;
        /** Engine model id; null = the call type's default. */
        model: string | null;
        languageHint: (typeof LANGUAGE_HINTS)[number];
        voiceOverrides: {
            openai?: string | undefined;
            gemini?: string | undefined;
            xai?: string | undefined;
        };
        minInterruptionMs: number;
        idleHangupSec: number;
        maxDurationMin: number;
        fillers: boolean;
        speakingStyle: string;
        openaiTurnMode: (typeof OPENAI_TURN_MODES)[number];
        openaiEagerness: (typeof OPENAI_EAGERNESS)[number];
        openaiNoiseReduction: (typeof OPENAI_NOISE)[number];
        openaiReasoning: (typeof OPENAI_REASONING)[number];
        grokReasoning: (typeof GROK_REASONING)[number];
    };
};
export type VoiceAdvanced = Voice["advanced"];
/** Today's behaviour for a receptionist with no settings. */
export declare const DEFAULT_VOICE: Voice;
export type VoiceLevel = 1 | 2 | 3;
export declare const VOICE_FIELD_LEVEL: Record<Exclude<keyof Voice, "version">, VoiceLevel>;
/** Fields only an admin may change, whatever the account's developer mode. */
export declare const VOICE_ADMIN_ONLY_FIELDS: ReadonlyArray<keyof Voice>;
export type PaceMode = "preset" | "custom";
/** "custom" while a legacy custom speed is kept (it wins over the preset). */
export declare function paceMode(v: Pick<Voice, "advanced">): PaceMode;
export type VoiceParse = {
    ok: true;
    value: Voice;
} | {
    ok: false;
    error: string;
};
/** Strict check of a full voice (what we store). */
export declare function parseVoice(raw: unknown): VoiceParse;
/**
 * Applies a partial write (screen save) onto a stored voice; `advanced` is
 * merged key by key. Picking a pace clears the custom speed unless the same
 * write sets one.
 */
export declare function mergeVoice(stored: Voice, patch: unknown): VoiceParse;
export declare function voiceContractRules(): {
    version: 1;
    voiceGender: Record<string, import("./public.js").VoiceGender>;
    defaultVoiceId: string;
    styles: ("warm" | "professional" | "dynamic" | "calm")[];
    defaultStyle: "warm" | "professional" | "dynamic" | "calm";
    engines: ("auto" | "openai" | "gemini" | "xai" | "openai_live")[];
    fieldLevel: Record<"advanced" | "voiceId" | "style" | "pace" | "patience" | "bargeIn" | "keyTerms" | "pronunciations" | "noiseReduction" | "languageLock" | "engine", VoiceLevel>;
    defaultVoice: Voice;
    stylePresets: Record<"warm" | "professional" | "dynamic" | "calm", Record<PresetEngine, StylePreset>>;
};
