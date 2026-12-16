/**
 * Voice profile -> per-engine options. Moved verbatim from the call worker's
 * src/voice-profile.ts (no behaviour change; the Gemini enums come from
 * ./gemini-enums.ts instead of @google/genai, with the same string values).
 *
 * The web sends the tenant's full effective profile (defaults = today's exact
 * behaviour, web lib/voice-profile.ts). The mapping is pure: with the
 * default profile it returns exactly the options the worker used before the
 * voice profile existed, for every engine (test/voice-profile.test.ts).
 *
 * `VoiceProfile` here is the WORKER's view: `pace` has three values (the web
 * folds its two extra ends into fields the worker reads before serving).
 */
import { ActivityHandling, EndSensitivity, StartSensitivity } from './gemini-enums.js';
import { MAX_MODULE_STYLE_LENGTH } from './style-instructions.js';
/** Mirror of the web DEFAULT_VOICE_PROFILE (2026-11-03 behaviour). */
export const DEFAULT_VOICE_PROFILE = {
    turnSensitivity: 3,
    bargeIn: true,
    keyTerms: [],
    languageHint: 'auto',
    voiceOverrides: {},
    minInterruptionMs: 500,
    idleHangupSec: 30,
    maxDurationMin: 30,
    pace: 'normal',
    pronunciations: [],
    fillers: true,
    speakingStyle: '',
    languageLock: false,
    openaiTurnMode: 'server_vad',
    openaiEagerness: 'auto',
    openaiNoiseReduction: 'off',
    openaiReasoning: 'default',
    grokReasoning: 'high',
};
/**
 * The cap on the ADMIN's own free text in the speaking style (the web caps
 * it before serving; equal to the v1 contract's advanced.speakingStyle limit).
 */
export const ADMIN_STYLE_MAX = 300;
/**
 * The cap resolveVoiceProfile applies to the SERVED speakingStyle. The web
 * serves [styleInstructions, languageInstructions, the admin's text] joined
 * by a space; only the admin's part is capped (ADMIN_STYLE_MAX), so the cap
 * here is the admin's cap + 1 + the module's own longest text
 * (MAX_MODULE_STYLE_LENGTH, computed): the module's sentences are never cut.
 */
export const SPEAKING_STYLE_MAX = ADMIN_STYLE_MAX + 1 + MAX_MODULE_STYLE_LENGTH;
/** Profile from the agent config; anything missing or invalid -> default. */
export function resolveVoiceProfile(raw) {
    const r = (raw && typeof raw === 'object' ? raw : {});
    const d = DEFAULT_VOICE_PROFILE;
    const int = (v, min, max, def) => typeof v === 'number' && Number.isInteger(v) && v >= min && v <= max ? v : def;
    const pick = (v, opts, def) => typeof v === 'string' && opts.includes(v) ? v : def;
    const strings = (v) => Array.isArray(v) ? v.filter((s) => typeof s === 'string' && s.trim() !== '').slice(0, 50) : [];
    const overrides = {};
    const vo = (r['voiceOverrides'] ?? {});
    for (const p of ['openai', 'gemini', 'xai', 'openai_live']) {
        const v = vo[p];
        if (typeof v === 'string' && v.trim())
            overrides[p] = v.trim();
    }
    return {
        turnSensitivity: int(r['turnSensitivity'], 1, 5, d.turnSensitivity),
        bargeIn: typeof r['bargeIn'] === 'boolean' ? r['bargeIn'] : d.bargeIn,
        keyTerms: strings(r['keyTerms']),
        languageHint: pick(r['languageHint'], ['auto', 'fr', 'he', 'en'], d.languageHint),
        voiceOverrides: overrides,
        minInterruptionMs: int(r['minInterruptionMs'], 0, 2000, d.minInterruptionMs),
        idleHangupSec: int(r['idleHangupSec'], 10, 120, d.idleHangupSec),
        maxDurationMin: int(r['maxDurationMin'], 1, 60, d.maxDurationMin),
        pace: pick(r['pace'], ['slow', 'normal', 'fast'], d.pace),
        pronunciations: Array.isArray(r['pronunciations'])
            ? r['pronunciations']
                .filter((p) => typeof p?.['term'] === 'string' && typeof p?.['sayAs'] === 'string')
                .map((p) => ({ term: String(p['term']), sayAs: String(p['sayAs']) }))
                .slice(0, 50)
            : [],
        fillers: typeof r['fillers'] === 'boolean' ? r['fillers'] : d.fillers,
        speakingStyle: typeof r['speakingStyle'] === 'string' ? r['speakingStyle'].slice(0, SPEAKING_STYLE_MAX) : '',
        languageLock: typeof r['languageLock'] === 'boolean' ? r['languageLock'] : d.languageLock,
        openaiTurnMode: pick(r['openaiTurnMode'], ['server_vad', 'semantic_vad'], d.openaiTurnMode),
        openaiEagerness: pick(r['openaiEagerness'], ['auto', 'low', 'medium', 'high'], d.openaiEagerness),
        openaiNoiseReduction: pick(r['openaiNoiseReduction'], ['off', 'near_field', 'far_field'], d.openaiNoiseReduction),
        openaiReasoning: pick(r['openaiReasoning'], ['default', 'none', 'low', 'medium', 'high'], d.openaiReasoning),
        grokReasoning: pick(r['grokReasoning'], ['high', 'none'], d.grokReasoning),
    };
}
/**
 * Turn sensitivity 1..5 -> server VAD. 3 is today's tuning (threshold 0.75,
 * 350 ms of silence). Lower = waits longer before answering (fewer cut-offs);
 * higher = answers sooner after a pause.
 */
// Threshold and silence: patient (1) = higher threshold (less triggered by
// noise) and longer silence. Prefix padding per the tuning table.
export const VAD_BY_LEVEL = {
    1: { threshold: 0.85, silenceMs: 800, prefixMs: 300 },
    2: { threshold: 0.8, silenceMs: 550, prefixMs: 200 },
    3: { threshold: 0.75, silenceMs: 350, prefixMs: 150 },
    4: { threshold: 0.7, silenceMs: 250, prefixMs: 120 },
    5: { threshold: 0.6, silenceMs: 180, prefixMs: 100 },
};
export const PACE_FACTOR = { slow: 0.9, normal: 1, fast: 1.15 };
export function mapOpenAI(p, ctx) {
    const level = VAD_BY_LEVEL[p.turnSensitivity] ?? VAD_BY_LEVEL[3];
    const turnDetection = p.openaiTurnMode === 'semantic_vad'
        ? { type: 'semantic_vad', eagerness: p.openaiEagerness, create_response: !ctx.webhookMode }
        : {
            type: 'server_vad',
            threshold: level.threshold,
            prefix_padding_ms: level.prefixMs,
            silence_duration_ms: level.silenceMs,
            create_response: !ctx.webhookMode,
        };
    // Only sent when barge-in is turned off: the default payload stays exactly
    // as before.
    if (!p.bargeIn)
        turnDetection['interrupt_response'] = false;
    const speed = clampSpeed(ctx.speed * PACE_FACTOR[p.pace]);
    const reasoning = p.openaiReasoning === 'default'
        ? ctx.model.startsWith('gpt-realtime-2.1')
            ? { effort: 'low' }
            : undefined
        : p.openaiReasoning === 'none'
            ? undefined
            : { effort: p.openaiReasoning };
    return {
        turnDetection,
        speed,
        ...(p.openaiNoiseReduction !== 'off' ? { noiseReduction: { type: p.openaiNoiseReduction } } : {}),
        ...(reasoning ? { reasoning } : {}),
        transcriptionLanguage: language(p, ctx),
    };
}
export function mapGemini(p, ctx) {
    const level = VAD_BY_LEVEL[p.turnSensitivity] ?? VAD_BY_LEVEL[3];
    return {
        automaticActivityDetection: {
            // Tuning table: start HIGH only at 5 (most eager); end HIGH from 3.
            startOfSpeechSensitivity: p.turnSensitivity >= 5 ? StartSensitivity.START_SENSITIVITY_HIGH : StartSensitivity.START_SENSITIVITY_LOW,
            endOfSpeechSensitivity: p.turnSensitivity >= 3 ? EndSensitivity.END_SENSITIVITY_HIGH : EndSensitivity.END_SENSITIVITY_LOW,
            prefixPaddingMs: level.prefixMs,
            silenceDurationMs: level.silenceMs,
        },
        ...(!p.bargeIn ? { activityHandling: ActivityHandling.NO_INTERRUPTION } : {}),
        // Gemini Live takes a BCP-47 code (as in geminiLiveOptions).
        language: BCP47[language(p, ctx)] ?? 'fr-FR',
    };
}
const BCP47 = { he: 'he-IL', fr: 'fr-FR', en: 'en-US' };
export function mapGrok(p, ctx) {
    const changed = p.turnSensitivity !== 3 || !p.bargeIn;
    const level = VAD_BY_LEVEL[p.turnSensitivity] ?? VAD_BY_LEVEL[3];
    return {
        ...(changed
            ? {
                turnDetection: {
                    type: 'server_vad',
                    threshold: level.threshold,
                    prefix_padding_ms: level.prefixMs,
                    silence_duration_ms: level.silenceMs,
                    create_response: !ctx.webhookMode,
                    ...(!p.bargeIn ? { interrupt_response: false } : {}),
                },
            }
            : {}),
        ...(p.grokReasoning === 'none' ? { reasoningEffort: 'none' } : {}),
    };
}
export function mapSession(p) {
    const isDefault = p.bargeIn && p.minInterruptionMs === DEFAULT_VOICE_PROFILE.minInterruptionMs;
    return {
        ...(isDefault ? {} : { interruption: { enabled: p.bargeIn, minDuration: p.minInterruptionMs } }),
        idleHangupMs: p.idleHangupSec * 1000,
        maxDurationMs: p.maxDurationMin * 60_000,
    };
}
/**
 * Instructions block from our layer (pace on non-OpenAI engines, fillers,
 * style, pronunciations, key terms, language lock). Empty for the default
 * profile, so the prompt is unchanged.
 */
export function profileInstructions(p, provider, ctx) {
    const lines = [];
    if (provider !== 'openai' && p.pace !== 'normal') {
        lines.push(p.pace === 'slow' ? '- Speak slowly and clearly.' : '- Speak at a brisk, efficient pace.');
    }
    if (!p.fillers)
        lines.push('- Never use filler phrases ("let me check", "one moment"): answer directly.');
    if (p.speakingStyle.trim())
        lines.push(`- Style: ${p.speakingStyle.trim()}`);
    if (p.languageLock) {
        lines.push(`- Always answer in ${LANG_NAME[language(p, ctx)] ?? language(p, ctx)}, even if the caller switches language.`);
    }
    if (p.keyTerms.length)
        lines.push(`- Key terms (recognise and spell exactly): ${p.keyTerms.join(', ')}`);
    if (p.pronunciations.length) {
        lines.push('- Pronunciation:');
        for (const x of p.pronunciations)
            lines.push(`  - "${x.term}" is pronounced "${x.sayAs}"`);
    }
    return lines.length ? `### Voice profile\n${lines.join('\n')}` : '';
}
const LANG_NAME = { fr: 'French', he: 'Hebrew', en: 'English' };
function language(p, ctx) {
    return p.languageHint !== 'auto' ? p.languageHint : ctx.primaryLanguage || 'fr';
}
export function clampSpeed(s) {
    return Math.min(1.5, Math.max(0.5, Math.round(s * 100) / 100));
}
