import type { RealtimeProvider } from "../catalogue/engines.js";
import { type VoiceV2 } from "../profile/contract-v2.js";
import { type CallLanguage, type StyleSetting, type StyleStop } from "../profile/style.js";
/**
 * The engine a control set is drawn for: a RESOLVED engine, the one the calls
 * run on. "auto" is never resolved here: the caller resolves it. Every ui-core
 * function given "auto" (or an unknown value) shows nothing and writes nothing.
 */
export type StyleEngine = RealtimeProvider;
export type StyleViewer = "tenant" | "admin";
/** A style setting (speed / warmth / emotion). */
export type StyleKey = StyleSetting;
/** Per engine, the style settings opened to tenants after the by-ear test (empty today). */
export type OpenedStyles = Partial<Record<StyleEngine, readonly StyleKey[]>>;
export declare const VOICE_STYLE_MESSAGE_KEYS: readonly ["voiceStyle.speed", "voiceStyle.speedLow", "voiceStyle.speedHigh", "voiceStyle.warmth", "voiceStyle.warmthLow", "voiceStyle.warmthHigh", "voiceStyle.emotion", "voiceStyle.emotionLow", "voiceStyle.emotionHigh", "voiceStyle.default", "voiceStyle.inTest", "voiceStyle.language"];
export type VoiceStyleMessageKey = (typeof VOICE_STYLE_MESSAGE_KEYS)[number];
/** A scale's three keys: its name, its low end, its high end. */
export type StyleScaleKeys = {
    readonly label: VoiceStyleMessageKey;
    readonly low: VoiceStyleMessageKey;
    readonly high: VoiceStyleMessageKey;
};
export declare const STYLE_SCALE_KEYS: Readonly<Record<StyleKey, StyleScaleKeys>>;
export type StyleControl = {
    readonly key: StyleKey;
    readonly inTest: boolean;
    readonly messages: StyleScaleKeys;
};
/**
 * The style controls to draw, in the order speed, warmth, emotion.
 * - speed: only on an engine that honours it, for every viewer;
 * - warmth / emotion: a tenant sees one only once opened for that engine; an
 *   admin always sees them, `inTest` until opened.
 * A control the engine does not honour is ABSENT (never shown disabled). An
 * unknown engine or viewer shows nothing. Pass the engine the calls run on;
 * "auto" must be resolved by the caller ("auto" → nothing shown).
 */
export declare function styleControls(engine: unknown, viewer: unknown, opened?: OpenedStyles): readonly StyleControl[];
export type ScaleState = {
    /** The stop the scale shows, 0..4 (the contract's displayedStyle). */
    readonly stop: StyleStop;
    /** « par défaut »: the middle stop, stored absent, and no preset. */
    readonly isDefault: boolean;
    /**
     * The stop is an old preset's: the account is still on it, or the call
     * takes this setting from it through a kept marker (`presetSpeed` /
     * `presetTone`).
     */
    readonly fromPreset: boolean;
};
/**
 * What a scale shows for a STORED voice (v1 or v2): what the call does. A
 * preset account shows the preset's stops and is never « par défaut »; so is
 * a setting the call takes from a kept preset marker (the preset's stop,
 * `fromPreset`). A setting with its own stop shows it. Unreadable voice or
 * unknown key → null (show nothing).
 */
export declare function scaleState(stored: unknown, key: unknown): ScaleState | null;
/**
 * The voice stored after moving one scale. DELEGATES to the contract: a
 * tenant's edit is applyTenantVoiceEdit(stored, { style: { [key]: stop } }),
 * an admin's is mergeVoiceV2 (which, as v1's pace rule, also clears the
 * admin's custom speed on a speed edit). So the contract's rules hold as
 * released: the middle stop is stored absent; a value equal to what the
 * scale shows is no edit; on a preset account the first edit writes all
 * three stops and drops the preset. Both pass the controls this screen SHOWS
 * (styleControls(engine, viewer, opened)) as `visibleControls`: on an engine
 * that hides the speed (gemini / xai), a speed edit is refused and dropping a
 * preset leaves the speed absent (the preset's own speed is kept). `engine`
 * is REQUIRED: pass the engine the calls run on; "auto" must be resolved by
 * the caller ("auto", missing or unknown → null). Refused (unreadable voice,
 * unknown key, viewer or engine, stop outside 0..4, a hidden speed) → null:
 * nothing to write.
 */
export declare function editScale(stored: unknown, key: unknown, stop: unknown, viewer: StyleViewer, engine: StyleEngine, opened?: OpenedStyles): VoiceV2 | null;
/** Which languages each engine and each voice speaks (data from the site's catalogue). */
export type VoiceLanguageCatalogue = {
    readonly engines: Partial<Record<StyleEngine, readonly string[]>>;
    readonly voices: Readonly<Record<string, readonly string[]>>;
};
export type CallLanguageChoice = {
    /** The preferred languages offered, in CALL_LANGUAGES order, only CALL_START_LANGUAGES. No "auto". */
    readonly offered: readonly CallLanguage[];
    /** The account's language if offered, else the first offered; null when none is. */
    readonly defaultLanguage: CallLanguage | null;
};
/**
 * The preferred languages offered for an engine and a voice: those the
 * catalogue says BOTH speak (unknown = not spoken). Unknown engine or voice →
 * none offered. Pass the engine the calls run on; "auto" must be resolved by
 * the caller ("auto" → none offered). Only a language a call can start in
 * (CALL_START_LANGUAGES) is offered: the select never offers one the worker refuses.
 */
export declare function callLanguages(engine: unknown, voiceId: unknown, catalogue: VoiceLanguageCatalogue, accountLanguage?: unknown): CallLanguageChoice;
