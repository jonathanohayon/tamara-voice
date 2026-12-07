import { type VoicePace, type VoiceStyle } from "./presets.js";
import { type StyleSetting, type VoiceStyleStops } from "./style.js";
/**
 * The style keys of a stored v2 voice, in the contract's canonical form and
 * key order (a middle stop or an empty `style` dropped, a "normal" pace
 * dropped). Every other key of the voice is left out.
 */
export type StyleVoice = {
    sampleStyle: VoiceStyle;
    style?: VoiceStyleStops | undefined;
    pace?: Exclude<VoicePace, "normal"> | undefined;
    presetSpeed?: VoiceStyle | undefined;
    presetTone?: VoiceStyle | undefined;
};
export type StyleVoiceParse = {
    ok: true;
    value: StyleVoice;
} | {
    ok: false;
    error: string;
};
type Obj = Record<string, unknown>;
/** Only the keys off the middle stop; undefined when none is left. */
export declare function canonStyle(s: VoiceStyleStops | undefined): VoiceStyleStops | undefined;
/** The canonical style keys, in the contract's key order. */
export declare function buildStyleVoice(sampleStyle: VoiceStyle, style: VoiceStyleStops | undefined, pace: VoicePace | undefined, presetSpeed: VoiceStyle | undefined, presetTone: VoiceStyle | undefined): StyleVoice;
/**
 * The rules BETWEEN the style keys of a v2 voice (each key already of its
 * type): the error the contract gives, else null. The texts are the
 * contract's own (parseVoiceV2 returns them as is).
 */
export declare function styleVoiceError(v: {
    sampleStyle: VoiceStyle;
    style?: VoiceStyleStops | undefined;
    pace?: VoicePace | undefined;
    presetSpeed?: VoiceStyle | undefined;
    presetTone?: VoiceStyle | undefined;
}): string | null;
/**
 * Reads the STYLE keys of a stored voice (v1 or v2) with the contract's
 * checks for those keys: their types, and the rules between them
 * (styleVoiceError). A v1 voice reads as v2 does (sampleStyle = its style,
 * its pace kept, normal = absent). The other keys of the voice are NOT read:
 * the full read is the contract's parseVoiceV2, run by the server. Errors
 * name the key (`voice.<key>: invalid`), or are the contract's own texts for
 * the rules between keys. Never throws.
 */
export declare function readStyleVoice(raw: unknown): StyleVoiceParse;
/**
 * The style controls NOT shown on the screen an edit is made on.
 * `visibleControls` absent = all three shown (the rule as released in v0.3.0).
 */
export declare const hiddenStyleControls: (visibleControls: readonly StyleSetting[] | undefined) => ReadonlySet<StyleSetting>;
export type StyleEditResult = {
    ok: true;
    speedEdited: boolean;
} | {
    ok: false;
    error: string;
};
/**
 * Applies a write's `style` object (a plain object) onto `next`, the voice
 * being written (the stored voice with the write overlaid). Reads the stored
 * style keys from `stored`; sets or removes `style`, `sampleStyle`, `pace`,
 * `presetSpeed` and `presetTone` on `next`. `sampleStyleWritten`: the same
 * write names `sampleStyle` (an admin picking a preset), which turns the
 * preset rule off. `hidden`: hiddenStyleControls(visibleControls).
 *
 * The rules (as released): a value equal to what a slider shows is no edit;
 * an edit of a hidden control is refused; on an account still on an old
 * preset, the first edit writes all three stops and drops the preset, a
 * hidden control staying absent and the preset's own words for it kept
 * (`presetSpeed`, `presetTone`); a kept tone ends at the first warmth /
 * emotion edit; a speed edit removes a kept v1 pace and a kept preset speed.
 * The result is not canonical: the caller reads it back.
 */
export declare function applyStyleEdit(stored: StyleVoice, next: Obj, styleWrite: Obj, sampleStyleWritten: boolean, hidden: ReadonlySet<StyleSetting>): StyleEditResult;
export {};
