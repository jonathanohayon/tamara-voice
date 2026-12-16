// v0.5.0's speed words, written out here (not imported) so the v0.6.0 diff
// tests compare against the released text, not against the code under test.
//   - STYLE_SENTENCES.speed (v0.5.0 src/engine/style-instructions.ts:32-37);
//   - the presets' gemini / xai speed words (VOICE_STYLE_PRESETS, beyond the openai column).

export const PACE_SPEED_WORDS_V050: readonly string[] = [
  "Speak slowly and unhurried, leaving a clear pause between sentences.",
  "Speak a little slower than a normal conversation.",
  "Speak a little faster than a normal conversation, while staying easy to follow.",
  "Speak at a brisk, energetic pace, without rushing the words together.",
  "Speak at a brisk pace.",
  "Speak slowly.",
];

/** The text without any v0.5.0 speed words, spaces re-joined as styleInstructions joins its parts. */
export function stripV050SpeedWords(text: string): string {
  let t = text;
  for (const w of PACE_SPEED_WORDS_V050) t = t.split(w).join("");
  return t.replace(/\s+/g, " ").trim();
}
