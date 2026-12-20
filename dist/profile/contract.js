// The Voice contract (v1): ONE structure, `voice`, describing how an agent
// sounds and listens, for every agent type (receptionist, outbound agents,
// third-party agent). CLIENT-SAFE: pure, no I/O — a dashboard screen can
// import it for defaults, levels and validation. Moved verbatim from the web
// app's lib/voice/contract.ts; only the import paths changed, plus the
// public-API rule below.
//
// Public API rule: no zod type is exported. The schema is internal; callers
// use parseVoice / mergeVoice and the plain `Voice` type, which is written
// out and checked against the schema at compile time.
//
// Rules:
//   - Every default equals TODAY's behaviour, so a voice built from legacy
//     data sends the engine exactly the same settings (proven in the web
//     app's voice contract tests).
//   - Customers never see a provider name. `engine` is level 3 and its
//     choice stays admin-only.
//   - "warm" is today's behaviour. The style selector is hidden from
//     tenants (STYLE_SELECTOR_TENANT_VISIBLE) until the styles are tuned and
//     heard.
import { z } from "zod";
import { DEFAULT_VOICE_PROFILE, GROK_REASONING, LANGUAGE_HINTS, OPENAI_EAGERNESS, OPENAI_NOISE, OPENAI_REASONING, OPENAI_TURN_MODES, PACES, } from "./voice-profile.js";
export const VOICE_CONTRACT_VERSION = 1;
// ── Voices ──────────────────────────────────────────────────────────────
// Voices are identified by their OpenAI id; the worker maps them to Gemini
// and Grok voices by gender. Shown to customers as "Voice 1, Voice 2…".
// Voices, styles and the tenant gate live in ./public.ts (tenant-safe,
// no supplier words) and are re-exported here.
export { DEFAULT_VOICE_ID, DEFAULT_VOICE_STYLE, STYLE_SELECTOR_TENANT_VISIBLE, VOICE_GENDER, VOICE_IDS, VOICE_STYLES, } from "./public.js";
import { DEFAULT_VOICE_ID, DEFAULT_VOICE_STYLE, VOICE_GENDER, VOICE_STYLES, } from "./public.js";
const PRO = "Sound composed and businesslike: clear, courteous and to the point, with little small talk.";
const DYN = "Sound upbeat and energetic, with a lively, smiling tone and short sentences.";
const CALM = "Sound calm, soft and reassuring; leave short pauses and never rush.";
export const VOICE_STYLE_PRESETS = {
    warm: {
        openai: { instruction: "", speedFactor: 1 },
        gemini: { instruction: "", speedFactor: 1 },
        xai: { instruction: "", speedFactor: 1 },
    },
    professional: {
        openai: { instruction: PRO, speedFactor: 1 },
        gemini: { instruction: PRO, speedFactor: 1 },
        xai: { instruction: PRO, speedFactor: 1 },
    },
    dynamic: {
        openai: { instruction: DYN, speedFactor: 1.08 },
        gemini: { instruction: `${DYN} Speak at a brisk pace.`, speedFactor: 1 },
        xai: { instruction: `${DYN} Speak at a brisk pace.`, speedFactor: 1 },
    },
    calm: {
        openai: { instruction: CALM, speedFactor: 0.92 },
        gemini: { instruction: `${CALM} Speak slowly.`, speedFactor: 1 },
        xai: { instruction: `${CALM} Speak slowly.`, speedFactor: 1 },
    },
};
// ── Engine ──────────────────────────────────────────────────────────────
export const VOICE_ENGINES = ["auto", "openai", "gemini", "xai", "openai_live"];
// ── Limits ──────────────────────────────────────────────────────────────
const L = {
    voiceId: 40,
    keyTerms: { items: 50, length: 40 },
    pronunciations: { items: 50, term: 40, sayAs: 80 },
    speakingStyle: 300,
    model: 80,
};
// ── Schema ──────────────────────────────────────────────────────────────
const advancedSchema = z
    .object({
    /**
     * Custom speed kept EXACTLY from legacy data (e.g. 1.13). While set, it
     * wins over the pace preset as the base speed; the screen shows "custom".
     * Picking a pace clears it.
     */
    // Wide range on purpose: any legacy value is kept as is (the worker clamps).
    speed: z.number().min(0.25).max(4).nullable(),
    /** Engine model id (e.g. gpt-realtime-2); null = the call type's default. */
    model: z.string().trim().min(1).max(L.model).nullable(),
    languageHint: z.enum(LANGUAGE_HINTS),
    voiceOverrides: z
        .object({
        openai: z.string().trim().max(L.voiceId).optional(),
        gemini: z.string().trim().max(L.voiceId).optional(),
        xai: z.string().trim().max(L.voiceId).optional(),
    })
        .strict(),
    minInterruptionMs: z.number().int().min(0).max(2000),
    idleHangupSec: z.number().int().min(10).max(120),
    maxDurationMin: z.number().int().min(1).max(60),
    fillers: z.boolean(),
    speakingStyle: z.string().max(L.speakingStyle),
    openaiTurnMode: z.enum(OPENAI_TURN_MODES),
    openaiEagerness: z.enum(OPENAI_EAGERNESS),
    openaiNoiseReduction: z.enum(OPENAI_NOISE),
    openaiReasoning: z.enum(OPENAI_REASONING),
    grokReasoning: z.enum(GROK_REASONING),
})
    .strict();
const voiceSchema = z
    .object({
    version: z.literal(VOICE_CONTRACT_VERSION),
    voiceId: z.string().trim().min(1).max(L.voiceId),
    style: z.enum(VOICE_STYLES),
    pace: z.enum(PACES),
    /** = today's turnSensitivity: 1 waits longest, 5 answers soonest. */
    patience: z.number().int().min(1).max(5),
    bargeIn: z.boolean(),
    keyTerms: z.array(z.string().trim().min(1).max(L.keyTerms.length)).max(L.keyTerms.items),
    pronunciations: z
        .array(z
        .object({
        term: z.string().trim().min(1).max(L.pronunciations.term),
        sayAs: z.string().trim().min(1).max(L.pronunciations.sayAs),
    })
        .strict())
        .max(L.pronunciations.items),
    /** Our noise filter strength, 1–10 (today's noise_reduction_level). */
    noiseReduction: z.number().int().min(1).max(10),
    languageLock: z.boolean(),
    engine: z.enum(VOICE_ENGINES),
    advanced: advancedSchema,
})
    .strict();
const P = DEFAULT_VOICE_PROFILE;
/** Today's behaviour for a receptionist with no settings. */
export const DEFAULT_VOICE = {
    version: VOICE_CONTRACT_VERSION,
    voiceId: DEFAULT_VOICE_ID,
    style: DEFAULT_VOICE_STYLE,
    pace: P.pace,
    patience: P.turnSensitivity,
    bargeIn: P.bargeIn,
    keyTerms: [],
    pronunciations: [],
    noiseReduction: 8,
    languageLock: P.languageLock,
    engine: "auto",
    advanced: {
        speed: null,
        model: null,
        languageHint: P.languageHint,
        voiceOverrides: {},
        minInterruptionMs: P.minInterruptionMs,
        idleHangupSec: P.idleHangupSec,
        maxDurationMin: P.maxDurationMin,
        fillers: P.fillers,
        speakingStyle: P.speakingStyle,
        openaiTurnMode: P.openaiTurnMode,
        openaiEagerness: P.openaiEagerness,
        openaiNoiseReduction: P.openaiNoiseReduction,
        openaiReasoning: P.openaiReasoning,
        grokReasoning: P.grokReasoning,
    },
};
export const VOICE_FIELD_LEVEL = {
    voiceId: 1,
    style: 1,
    pace: 2,
    patience: 2,
    bargeIn: 2,
    keyTerms: 2,
    pronunciations: 2,
    noiseReduction: 2,
    languageLock: 2,
    engine: 3,
    advanced: 3,
};
/** Fields only an admin may change, whatever the account's developer mode. */
export const VOICE_ADMIN_ONLY_FIELDS = ["engine"];
/** "custom" while a legacy custom speed is kept (it wins over the preset). */
export function paceMode(v) {
    return v.advanced.speed === null ? "preset" : "custom";
}
/** Strict check of a full voice (what we store). */
export function parseVoice(raw) {
    const r = voiceSchema.safeParse(raw);
    if (r.success)
        return { ok: true, value: r.data };
    const issue = r.error.issues[0];
    return { ok: false, error: `voice.${issue?.path.join(".") ?? ""}: ${issue?.message ?? "invalid"}` };
}
/**
 * Applies a partial write (screen save) onto a stored voice; `advanced` is
 * merged key by key. Picking a pace clears the custom speed unless the same
 * write sets one.
 */
export function mergeVoice(stored, patch) {
    if (!patch || typeof patch !== "object")
        return { ok: false, error: "voice: invalid" };
    const p = patch;
    const advancedPatch = p.advanced && typeof p.advanced === "object" ? p.advanced : {};
    const next = {
        ...stored,
        ...p,
        version: VOICE_CONTRACT_VERSION,
        advanced: { ...stored.advanced, ...advancedPatch },
    };
    if ("pace" in p && !("speed" in advancedPatch)) {
        next.advanced.speed = null;
    }
    return parseVoice(next);
}
// ── Shared rules (web ↔ worker) ────────────────────────────────────────
// The data the worker must agree on, as plain JSON. Shipped as
// contract.json (the web app's lib/voice/contract.json, verbatim, including
// its worked engine examples); a test fails as soon as the TS and the JSON
// differ.
export function voiceContractRules() {
    return {
        version: VOICE_CONTRACT_VERSION,
        voiceGender: VOICE_GENDER,
        defaultVoiceId: DEFAULT_VOICE_ID,
        styles: [...VOICE_STYLES],
        defaultStyle: DEFAULT_VOICE_STYLE,
        engines: [...VOICE_ENGINES],
        fieldLevel: VOICE_FIELD_LEVEL,
        defaultVoice: DEFAULT_VOICE,
        stylePresets: VOICE_STYLE_PRESETS,
    };
}
