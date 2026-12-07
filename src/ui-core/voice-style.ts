// The « Voix et style » block's headless logic (design 07/12): which style
// controls show, what a scale displays, what an edit stores, which call
// languages are offered. Pure: no DOM, no I/O, never throws; message KEYS
// only (each site words them).
//
// The contract v2 is the ONE authority on what is stored and displayed: a
// read goes through parseVoiceV2 + displayedStyle, an edit goes through the
// contract's own write (applyTenantVoiceEdit for a tenant, mergeVoiceV2 for
// an admin). Nothing here re-implements the preset rule.

import { isCallStartLanguage } from "../catalogue/call-start-languages.js";
import type { RealtimeProvider } from "../catalogue/engines.js";
import { applyTenantVoiceEdit, mergeVoiceV2, parseVoiceV2, type VoiceV2 } from "../profile/contract-v2.js";
import {
  CALL_LANGUAGES,
  displayedStyle,
  isPresetMode,
  STYLE_MIDDLE_STOP,
  STYLE_SETTINGS,
  STYLE_STOPS,
  type CallLanguage,
  type StyleSetting,
  type StyleStop,
} from "../profile/style.js";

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

// ── Message keys ─────────────────────────────────────────────────────────

export const VOICE_STYLE_MESSAGE_KEYS = [
  "voiceStyle.speed",
  "voiceStyle.speedLow",
  "voiceStyle.speedHigh",
  "voiceStyle.warmth",
  "voiceStyle.warmthLow",
  "voiceStyle.warmthHigh",
  "voiceStyle.emotion",
  "voiceStyle.emotionLow",
  "voiceStyle.emotionHigh",
  "voiceStyle.default",
  "voiceStyle.inTest",
  "voiceStyle.language",
] as const;
export type VoiceStyleMessageKey = (typeof VOICE_STYLE_MESSAGE_KEYS)[number];

/** A scale's three keys: its name, its low end, its high end. */
export type StyleScaleKeys = { readonly label: VoiceStyleMessageKey; readonly low: VoiceStyleMessageKey; readonly high: VoiceStyleMessageKey };

export const STYLE_SCALE_KEYS: Readonly<Record<StyleKey, StyleScaleKeys>> = {
  speed: { label: "voiceStyle.speed", low: "voiceStyle.speedLow", high: "voiceStyle.speedHigh" },
  warmth: { label: "voiceStyle.warmth", low: "voiceStyle.warmthLow", high: "voiceStyle.warmthHigh" },
  emotion: { label: "voiceStyle.emotion", low: "voiceStyle.emotionLow", high: "voiceStyle.emotionHigh" },
};

// ── Which controls show ──────────────────────────────────────────────────

/** Engines with a native speed setting (the speed scale is honoured). Today: one. */
const SPEED_ENGINES: readonly StyleEngine[] = ["openai"];
const ENGINES: readonly StyleEngine[] = ["openai", "gemini", "xai"];
/** Settings gated by the by-ear test (hidden from tenants until opened). */
const GATED: readonly StyleKey[] = ["warmth", "emotion"];

const own = (o: object, k: string): boolean => Object.prototype.hasOwnProperty.call(o, k);

/** A resolved engine, else null. Strict: "auto" is NOT mapped to a default engine (the caller resolves it). */
function readEngine(engine: unknown): StyleEngine | null {
  return typeof engine === "string" && (ENGINES as readonly string[]).includes(engine) ? (engine as StyleEngine) : null;
}

function isStyleKey(key: unknown): key is StyleKey {
  return typeof key === "string" && (STYLE_SETTINGS as readonly string[]).includes(key);
}

function isOpened(opened: unknown, engine: StyleEngine, key: StyleKey): boolean {
  if (!opened || typeof opened !== "object" || !own(opened, engine)) return false;
  const list = (opened as Record<string, unknown>)[engine];
  return Array.isArray(list) && list.includes(key);
}

export type StyleControl = { readonly key: StyleKey; readonly inTest: boolean; readonly messages: StyleScaleKeys };

/**
 * The style controls to draw, in the order speed, warmth, emotion.
 * - speed: only on an engine that honours it, for every viewer;
 * - warmth / emotion: a tenant sees one only once opened for that engine; an
 *   admin always sees them, `inTest` until opened.
 * A control the engine does not honour is ABSENT (never shown disabled). An
 * unknown engine or viewer shows nothing. Pass the engine the calls run on;
 * "auto" must be resolved by the caller ("auto" → nothing shown).
 */
export function styleControls(engine: unknown, viewer: unknown, opened: OpenedStyles = {}): readonly StyleControl[] {
  const e = readEngine(engine);
  if (!e || (viewer !== "tenant" && viewer !== "admin")) return [];
  const out: StyleControl[] = [];
  for (const key of STYLE_SETTINGS) {
    if (key === "speed") {
      if (SPEED_ENGINES.includes(e)) out.push({ key, inTest: false, messages: STYLE_SCALE_KEYS[key] });
      continue;
    }
    const open = !GATED.includes(key) || isOpened(opened, e, key);
    if (open) out.push({ key, inTest: false, messages: STYLE_SCALE_KEYS[key] });
    else if (viewer === "admin") out.push({ key, inTest: true, messages: STYLE_SCALE_KEYS[key] });
  }
  return out;
}

// ── A scale's state ──────────────────────────────────────────────────────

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
 * Whether the CALL takes this setting from a kept preset marker: the setting
 * itself absent, and `presetSpeed` (for speed) or `presetTone` (for warmth /
 * emotion) carrying the preset's words. A kept v1 pace is the speed the call
 * keeps before any marker, so the speed is then not the marker's.
 */
function fromMarker(v: VoiceV2, key: StyleKey): boolean {
  if (v.style?.[key] !== undefined) return false;
  if (key === "speed") return v.presetSpeed !== undefined && v.pace === undefined;
  return v.presetTone !== undefined;
}

/**
 * What a scale shows for a STORED voice (v1 or v2): what the call does. A
 * preset account shows the preset's stops and is never « par défaut »; so is
 * a setting the call takes from a kept preset marker (the preset's stop,
 * `fromPreset`). A setting with its own stop shows it. Unreadable voice or
 * unknown key → null (show nothing).
 */
export function scaleState(stored: unknown, key: unknown): ScaleState | null {
  if (!isStyleKey(key)) return null;
  const r = parseVoiceV2(stored);
  if (!r.ok) return null;
  const preset = isPresetMode(r.value);
  const stop = displayedStyle(r.value)[key];
  if (!preset && fromMarker(r.value, key)) return { stop, isDefault: false, fromPreset: true };
  return { stop, isDefault: !preset && stop === STYLE_MIDDLE_STOP, fromPreset: preset };
}

// ── An edit ──────────────────────────────────────────────────────────────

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
export function editScale(
  stored: unknown,
  key: unknown,
  stop: unknown,
  viewer: StyleViewer,
  engine: StyleEngine,
  opened: OpenedStyles = {},
): VoiceV2 | null {
  if (!isStyleKey(key) || !(STYLE_STOPS as readonly unknown[]).includes(stop)) return null;
  if (viewer !== "tenant" && viewer !== "admin") return null;
  const s = parseVoiceV2(stored);
  if (!s.ok) return null;
  const e = readEngine(engine);
  if (!e) return null;
  const visibleControls = styleControls(e, viewer, opened).map((c) => c.key);
  const patch = { style: { [key]: stop } };
  const r = viewer === "tenant" ? applyTenantVoiceEdit(stored, patch, { visibleControls }) : mergeVoiceV2(s.value, patch, { visibleControls });
  return r.ok ? r.value : null;
}

// ── The call languages ───────────────────────────────────────────────────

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

function listFor(table: unknown, k: string): readonly unknown[] {
  if (!table || typeof table !== "object" || !own(table, k)) return [];
  const v = (table as Record<string, unknown>)[k];
  return Array.isArray(v) ? v : [];
}

/**
 * The preferred languages offered for an engine and a voice: those the
 * catalogue says BOTH speak (unknown = not spoken). Unknown engine or voice →
 * none offered. Pass the engine the calls run on; "auto" must be resolved by
 * the caller ("auto" → none offered). Only a language a call can start in
 * (CALL_START_LANGUAGES) is offered: the select never offers one the worker refuses.
 */
export function callLanguages(engine: unknown, voiceId: unknown, catalogue: VoiceLanguageCatalogue, accountLanguage?: unknown): CallLanguageChoice {
  const e = readEngine(engine);
  if (!e || typeof voiceId !== "string" || !catalogue || typeof catalogue !== "object") return { offered: [], defaultLanguage: null };
  const byEngine = listFor(catalogue.engines, e);
  const byVoice = listFor(catalogue.voices, voiceId);
  const offered = CALL_LANGUAGES.filter((l) => isCallStartLanguage(l) && byEngine.includes(l) && byVoice.includes(l));
  const account = offered.find((l) => l === accountLanguage);
  return { offered, defaultLanguage: account ?? offered[0] ?? null };
}
