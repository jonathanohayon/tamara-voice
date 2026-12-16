// The approved v0.6.0 wording, copied by hand from the spec (voice v2,
// 2026-12-16: blocks A-C with the binding review decisions, and the approved later
// Hebrew lock sentence). Written out here, NOT imported from src/, so a typo
// in the module is caught. {CALL} / {LIST} are filled by the tests.

export const SPEC_PACING: Record<"fr" | "en" | "he", Record<0 | 1 | 3 | 4, string>> = {
  fr: {
    0: "Parle lentement et posément : prends ton temps, articule chaque mot et marque de courtes pauses entre les idées, sans laisser de longs silences.",
    1: "Parle un peu plus lentement qu'une conversation normale, calmement, avec de courtes pauses naturelles entre les phrases.",
    3: "Parle un peu plus vite qu'une conversation normale, en gardant un débit clair et facile à suivre.",
    4: "Parle vite, avec un rythme vif et fluide et peu de pauses, sans jamais précipiter ni avaler les mots.",
  },
  en: {
    0: "Speak slowly and deliberately: take your time, say every word clearly and leave short pauses between ideas, without long silences.",
    1: "Speak a little slower than a normal conversation, calmly, with short natural pauses between sentences.",
    3: "Speak a little faster than a normal conversation, while staying clear and easy to follow.",
    4: "Speak fast, with a brisk, fluent rhythm and few pauses, but never rush or swallow words.",
  },
  he: {
    0: "יש לדבר לאט ובמתינות: בלי למהר, להגות כל מילה בבירור ולהשאיר הפסקות קצרות בין רעיון לרעיון, בלי שתיקות ארוכות.",
    1: "יש לדבר מעט לאט יותר משיחה רגילה, ברוגע, עם הפסקות קצרות וטבעיות בין המשפטים.",
    3: "יש לדבר מעט מהר יותר משיחה רגילה, ועדיין בצורה ברורה וקלה למעקב.",
    4: "יש לדבר מהר, בקצב ער ושוטף ועם מעט הפסקות, אבל בלי למהר ובלי לבלוע מילים.",
  },
};

/** Block A's stop 0 as first drafted (replaced at review): must never be emitted. */
export const SPEC_REPLACED_STOP0 = {
  fr: "Parle lentement et posément : allonge un peu les syllabes et articule chaque mot, sans laisser de longs silences.",
  en: "Speak slowly and deliberately: stretch the syllables a little and say every word clearly, without leaving long silences.",
  he: "יש לדבר לאט ובמתינות: להאריך מעט את ההברות ולהגות כל מילה בבירור, בלי להשאיר שתיקות ארוכות.",
};

/** Block A's stop 2 (written for completeness, NOT sent). */
export const SPEC_STOP2 = {
  fr: "Parle à un rythme de conversation naturel.",
  en: "Speak at a natural conversational pace.",
  he: "יש לדבר בקצב שיחה טבעי.",
};

export const SPEC_NAMES = {
  fr: { fr: "français", en: "anglais", he: "hébreu" },
  en: { fr: "French", en: "English", he: "Hebrew" },
  he: { fr: "צרפתית", en: "אנגלית", he: "עברית" },
} as const;

/** Block B, switch allowed: the lines, {CALL} / {LIST} unfilled. */
export const SPEC_SWITCH = {
  fr: [
    "Langue : commence l'appel en {CALL}.",
    "- Ne change de langue que si ton interlocuteur dit une phrase complète dans une autre langue (une demande, une question ou une réponse entière) ou te demande de changer, et seulement vers : {LIST}.",
    "- Ne change jamais de langue à cause d'un prénom, d'un accent, d'un petit mot comme « ok » ou « euh », d'un mot isolé ou d'un nom de lieu.",
    "- Une fois que tu as changé, reste dans cette langue jusqu'à ce que ton interlocuteur dise de nouveau une phrase complète dans une autre de ces langues ou te demande de changer.",
    "- S'il parle une langue qui n'est pas dans cette liste, continue poliment dans la langue en cours.",
  ],
  en: [
    "Language: start the call in {CALL}.",
    "- Switch language only if the caller says a full sentence in another language (a complete request, question or answer) or asks you to switch, and only to: {LIST}.",
    '- Never switch because of a name, an accent, a filler like "ok" or "um", a single word or a place name.',
    "- Once you have switched, stay in that language until the caller again says a full sentence in another of these languages or asks you to switch.",
    "- If the caller speaks a language that is not on this list, politely continue in the current language.",
  ],
  he: [
    "שפה: יש לפתוח את השיחה ב{CALL}.",
    "- יש לעבור לשפה אחרת רק אם המתקשר/ת אומר/ת משפט שלם בשפה אחרת (בקשה, שאלה או תשובה שלמה) או מבקש/ת לעבור, ורק לאחת מהשפות: {LIST}.",
    "- אין לעבור שפה בגלל שם, מבטא, מילת מילוי כמו ״אוקיי״ או ״אממ״, מילה בודדת או שם של מקום.",
    "- אחרי מעבר, יש להישאר בשפה החדשה עד שהמתקשר/ת שוב אומר/ת משפט שלם באחת מהשפות האחרות ברשימה או מבקש/ת לעבור.",
    "- אם המתקשר/ת מדבר/ת בשפה שאינה ברשימה, יש להמשיך בנימוס בשפה הנוכחית.",
  ],
};

/** Block B, lock: the lock line, then the approved added sentence (as a "- " line). */
export const SPEC_LOCK = {
  fr: [
    "Langue : parle uniquement en {CALL} pendant tout l'appel, même si ton interlocuteur parle une autre langue ou te demande de changer.",
    "- Si ton interlocuteur parle une autre langue ou te demande de changer, dis-lui une seule fois, poliment, que tu ne peux répondre qu'en {CALL}, puis continue en {CALL}.",
  ],
  en: [
    "Language: speak only {CALL} for the whole call, even if the caller speaks another language or asks you to switch.",
    "- If the caller speaks another language or asks you to switch, tell them once, politely, that you can only answer in {CALL}, then continue in {CALL}.",
  ],
  he: [
    "שפה: יש לדבר רק ב{CALL} לאורך כל השיחה, גם אם המתקשר/ת מדבר/ת בשפה אחרת או מבקש/ת לעבור.",
    "- אם המתקשר/ת מדבר/ת בשפה אחרת או מבקש/ת לעבור שפה, יש לומר פעם אחת, בנימוס, שאפשר לענות רק ב{CALL}, ולהמשיך ב{CALL}.",
  ],
};

/** Gemini only, under the lock (Google's template, the English name in capitals). */
export const SPEC_GEMINI_LOCK = "RESPOND IN {CALL_EN}. YOU MUST RESPOND UNMISTAKABLY IN {CALL_EN}.";

/** Block C. */
export const SPEC_HOLD = {
  fr: "Un instant, je vérifie.",
  en: "One moment, let me check.",
  he: { f: "רגע אחד, אני בודקת.", m: "רגע אחד, אני בודק." },
};

export const fill = (t: string, call: string, list = ""): string => t.split("{CALL}").join(call).split("{LIST}").join(list);
