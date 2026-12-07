import { type RealtimeProvider } from "../catalogue/engines.js";
import { type Voice, type VoiceEngine } from "./contract.js";
import { type VoicePace, type VoiceStyle } from "./public.js";
import { type StyleSetting, type VoiceLanguage, type VoiceStyleStops } from "./style.js";
export declare const VOICE_CONTRACT_VERSION_V2: 2;
/** A full v2 voice (what is stored). Key order is the canonical order. */
export type VoiceV2 = {
    version: typeof VOICE_CONTRACT_VERSION_V2;
    voiceId: string;
    /** v1's `style` preset, renamed. Read-only for tenants. */
    sampleStyle: VoiceStyle;
    /** Absent, or only the keys off the middle stop. */
    style?: VoiceStyleStops | undefined;
    /**
     * A v1 pace kept from a v1 voice (never "normal"), until the speed slider
     * is edited: the call keeps today's pace words and factor. Never stored
     * with style.speed. Read-only: no write names it.
     */
    pace?: Exclude<VoicePace, "normal"> | undefined;
    /**
     * An old preset whose SPEED is kept (dynamic or calm only; sampleStyle is
     * then "warm"): written when the preset was dropped by an edit of another
     * slider on an engine that hides the speed control. The call keeps that
     * preset's own speed (its words on gemini / xai, its factor on openai)
     * until the speed slider itself is edited. Read-only: no write names it.
     */
    presetSpeed?: VoiceStyle | undefined;
    /**
     * An old preset whose TONE (its warmth / emotion words, one text) is kept
     * (professional, dynamic or calm; sampleStyle is then "warm", and warmth /
     * emotion are not stored): written when the preset was dropped by a speed
     * edit while the warmth / emotion controls were hidden. The call keeps that
     * preset's tone text until the warmth or emotion slider is edited.
     * Read-only: no write names it.
     */
    presetTone?: VoiceStyle | undefined;
    /** Absent, or only the keys set. */
    language?: VoiceLanguage | undefined;
    patience: number;
    bargeIn: boolean;
    keyTerms: string[];
    pronunciations: {
        term: string;
        sayAs: string;
    }[];
    noiseReduction: number;
    languageLock: boolean;
    engine: VoiceEngine;
    advanced: Voice["advanced"];
};
export type VoiceV2Parse = {
    ok: true;
    value: VoiceV2;
} | {
    ok: false;
    error: string;
};
/**
 * The v1 -> v2 reading: a v1 voice reads as v2 with sampleStyle = its style,
 * its pace KEPT as `pace` (normal = absent; the speed slider shows its stop,
 * PACE_TO_SPEED_STOP), and no style stop, no language. Every other key is
 * kept as is. Nothing a caller hears changes.
 */
export declare function voiceV1ToV2(v1: Voice): VoiceV2;
/**
 * The v1-compatible reading (for a consumer that knows only v1, e.g. the
 * worker before it reads v2): style = sampleStyle, pace = the kept v1 pace,
 * else the speed stop's pace (a kept preset speed reads as its stop's pace).
 * warmth, emotion, a kept preset tone and language have no v1 form and are left out: they
 * reach a call only through the instruction builder (tamara-voice/engine).
 * toVoiceV1(voiceV1ToV2(v)) equals v for every v1 voice.
 */
export declare function toVoiceV1(v: VoiceV2): Voice;
/** Today's behaviour for a receptionist with no settings (= DEFAULT_VOICE read as v2). */
export declare const DEFAULT_VOICE_V2: VoiceV2;
/**
 * Strict read of a stored voice, v1 or v2, as v2. A v1 shape is checked by
 * parseVoice and read with voiceV1ToV2. A v2 shape: unknown keys refused, the
 * keys v2 adds checked here, every v1 key checked by parseVoice. The result
 * is canonical: a middle stop or an empty object is dropped.
 */
export declare function parseVoiceV2(raw: unknown): VoiceV2Parse;
/**
 * Applies a partial write (an ADMIN screen save) onto a stored v2 voice.
 * `style`, `language` and `advanced` merge key by key; a style stop of 2
 * removes its key; `language.preferred: "auto"` removes the preferred
 * language. Unknown keys are refused; every key the write does not name is
 * kept. Writing style.speed clears advanced.speed unless the same write sets
 * one (v1's pace rule).
 */
export declare function mergeVoiceV2(stored: VoiceV2, patch: unknown, options?: StyleEditOptions): VoiceV2Parse;
/**
 * The only keys a tenant body may carry. `model` is the engine model
 * (advanced.model). Under `language`, only `preferred`: `adapt` is admin-only.
 */
export declare const TENANT_VOICE_KEYS: readonly ["voiceId", "style", "language", "engine", "model"];
/**
 * The admin keys: never taken from a tenant body, always from the stored
 * voice (paths into VoiceV2). sampleStyle is read-only for tenants, but the
 * preset rule resets it on the first slider edit.
 */
export declare const VOICE_V2_ADMIN_KEYS: readonly ["patience", "bargeIn", "keyTerms", "pronunciations", "noiseReduction", "languageLock", "advanced.speed", "advanced.languageHint", "advanced.voiceOverrides", "advanced.minInterruptionMs", "advanced.idleHangupSec", "advanced.maxDurationMin", "advanced.fillers", "advanced.speakingStyle", "advanced.openaiTurnMode", "advanced.openaiEagerness", "advanced.openaiNoiseReduction", "advanced.openaiReasoning", "advanced.grokReasoning"];
/**
 * Which style controls the editing screen SHOWS on the engine the edit is made
 * on. A control the customer cannot see was not edited by them.
 */
export interface StyleEditOptions {
    /**
     * The style controls shown on the edit's engine: pass the keys of
     * ui-core's styleControls(engine, viewer, opened) (the one per-engine
     * source: an engine without a native speed hides the speed; the rollout
     * gate hides warmth / emotion until opened). Absent = all three shown (the
     * rule as released in v0.3.0). An edit of a hidden control is refused. An
     * edit that drops a preset leaves every hidden stop absent and keeps the
     * preset's own words for it: `presetSpeed` for a hidden speed,
     * `presetTone` for a hidden warmth / emotion.
     */
    visibleControls?: readonly StyleSetting[] | undefined;
}
export interface TenantVoiceEditOptions extends StyleEditOptions {
    /**
     * Engine models the site offers its tenants, per engine. A model in a
     * tenant body must be in this list (or be the engine's catalogue default)
     * for the effective engine; null always means "the default model".
     */
    models?: Partial<Record<RealtimeProvider, readonly string[]>>;
}
/**
 * A tenant's save. The server re-reads `stored` (v1 or v2) and OVERLAYS only
 * the tenant keys: voiceId, style (speed / warmth / emotion),
 * language.preferred, engine, model. Every admin key comes from `stored`.
 *
 * A body carrying ANY other key (an admin key, language.adapt, sampleStyle,
 * version, an unknown key), even with the stored value, is REFUSED as a whole: nothing is
 * written, so the stored value stands. The same for a voice id outside the
 * voice table and a model outside the offered list: a tenant's free text is
 * never accepted. Changing the engine without naming a model resets the model
 * to the new engine's default. The preset rule applies (see mergeVoiceV2).
 * `options.visibleControls`: the controls the tenant's screen shows on the
 * edit's engine; a hidden control is never written by this edit (see
 * StyleEditOptions).
 */
export declare function applyTenantVoiceEdit(stored: unknown, tenantBody: unknown, options?: TenantVoiceEditOptions): VoiceV2Parse;
