import { VOICE_STYLE_PRESETS } from '../profile/contract.js';
import { parseVoiceV2, toVoiceV1 } from '../profile/contract-v2.js';
import { isPresetMode, STYLE_MIDDLE_STOP } from '../profile/style.js';
/**
 * The fixed sentence of each stop (English, about diction only). The middle
 * stop has none: absent = today's behaviour. Speed's sentences are used only
 * by engines without a native speed setting.
 */
export const STYLE_SENTENCES = {
    speed: {
        0: 'Speak slowly and unhurried, leaving a clear pause between sentences.',
        1: 'Speak a little slower than a normal conversation.',
        3: 'Speak a little faster than a normal conversation, while staying easy to follow.',
        4: 'Speak at a brisk, energetic pace, without rushing the words together.',
    },
    warmth: {
        0: 'Keep a neutral, matter-of-fact tone: polite, with no added friendliness.',
        1: 'Keep a calm, courteous tone with only light friendliness.',
        3: 'Sound warm and welcoming, like someone glad to help.',
        4: 'Sound very warm and caring, with a smile in the voice.',
    },
    emotion: {
        0: 'Keep the delivery even and restrained, with very little variation in pitch or emphasis.',
        1: 'Keep the delivery measured, with only slight emphasis on key words.',
        3: 'Let the voice be lively, with natural variation in pitch and emphasis.',
        4: 'Be clearly expressive: vary pitch, rhythm and emphasis to match what is being said.',
    },
};
/** Engines with a native speed setting: speed goes to the factor, never to the text. */
export const NATIVE_SPEED_ENGINES = new Set(['openai']);
/**
 * Native speed factor of each speed stop. Stops 1 / 2 / 3 = today's
 * PACE_FACTOR (slow / normal / fast); the two ends = the five-notch pace's
 * ends (PACE_SPEED very_slow / very_fast).
 */
export const SPEED_STOP_FACTOR = { 0: 0.8, 1: 0.9, 2: 1, 3: 1.15, 4: 1.3 };
const sentence = (setting, stop) => typeof stop === 'number' && stop !== STYLE_MIDDLE_STOP
    ? STYLE_SENTENCES[setting][stop]
    : undefined;
/**
 * The diction text for `engine`: one sentence per set setting, in the order
 * speed (engines without a native speed only), warmth, emotion, joined by a
 * space. In preset mode (an old preset, no warmth or emotion set) the warmth
 * and emotion part is the preset's text, byte-identical to today's. Nothing
 * set -> today's text ("" for the default style).
 */
export function styleInstructions(p, engine) {
    const parts = [];
    if (!NATIVE_SPEED_ENGINES.has(engine)) {
        const s = sentence('speed', p.style?.speed);
        if (s)
            parts.push(s);
    }
    if (isPresetMode(p)) {
        const text = VOICE_STYLE_PRESETS[p.sampleStyle]?.[engine]?.instruction ?? '';
        if (text)
            parts.push(text);
    }
    else {
        for (const setting of ['warmth', 'emotion']) {
            const s = sentence(setting, p.style?.[setting]);
            if (s)
                parts.push(s);
        }
    }
    return parts.join(' ');
}
/**
 * The factor the style applies to the engine's native speed (1 for an engine
 * without one, which gets the speed in words instead): the speed stop's
 * factor, times the preset's own factor while in preset mode (today's
 * VOICE_STYLE_PRESETS speedFactor). Rounded to 3 decimals.
 */
export function styleSpeedFactor(p, engine) {
    if (!NATIVE_SPEED_ENGINES.has(engine))
        return 1;
    const stop = p.style?.speed ?? STYLE_MIDDLE_STOP;
    const pace = SPEED_STOP_FACTOR[stop] ?? 1;
    const preset = isPresetMode(p) ? (VOICE_STYLE_PRESETS[p.sampleStyle]?.[engine]?.speedFactor ?? 1) : 1;
    const f = pace * preset;
    return f === 1 ? 1 : Math.round(f * 1000) / 1000;
}
/** English names of the call languages, for the instruction text. */
export const CALL_LANGUAGE_NAMES = {
    fr: 'French',
    en: 'English',
    he: 'Hebrew',
    es: 'Spanish',
    ar: 'Arabic',
    ru: 'Russian',
};
/**
 * The language rule as instruction text: with a preferred language, ONE
 * sentence (start the call in it and keep to it; switch to the caller's
 * language if the caller speaks another one). No preferred language ("auto")
 * -> "" (today). The admin's languageLock is the only thing that stops the
 * adaptation: when it is on -> "", and the admin's lock line (written by
 * today's profileInstructions) stays the only language rule. A stored
 * `language.adapt` (admin-only) has no effect on the text in v0.3.0.
 */
export function languageInstructions(p) {
    if (p.languageLock)
        return '';
    const preferred = p.language?.preferred;
    const name = preferred ? CALL_LANGUAGE_NAMES[preferred] : undefined;
    if (!name)
        return '';
    return `Start the call in ${name} and keep to it. If the caller speaks another language, switch to the caller's language.`;
}
/**
 * The style of a call from a STORED voice (v1 or v2), fail-open: an
 * unreadable voice gives today's default. A v1 voice keeps today's text,
 * factor and pace words (its pace is served as is); the v2 speed sentence
 * and factor apply to v2 voices only.
 */
export function callStyle(stored, engine) {
    const r = parseVoiceV2(stored);
    if (!r.ok)
        return { version: 0, instruction: '', speedFactor: 1, pace: 'normal' };
    if (stored.version === 1) {
        const v1 = toVoiceV1(r.value);
        const preset = VOICE_STYLE_PRESETS[v1.style][engine];
        return { version: 1, instruction: preset.instruction, speedFactor: preset.speedFactor, pace: v1.pace };
    }
    return {
        version: 2,
        instruction: styleInstructions(r.value, engine),
        speedFactor: styleSpeedFactor(r.value, engine),
        pace: 'normal',
    };
}
