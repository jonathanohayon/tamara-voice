// CALL_START_LANGUAGES: the one set of languages a call can start in, shared
// by the web app and the call worker. The language select (ui-core's
// callLanguages) never offers a language outside it; the v2 contract still
// reads any CALL_LANGUAGES value (only the offer changes). Mock data only.

import assert from "node:assert/strict";
import { test } from "node:test";

import { CALL_START_LANGUAGES, DEFAULT_ENGINE_LANGUAGES, ANY_MODEL, GEMINI_VOICES, GROK_VOICES, isCallStartLanguage } from "../src/catalogue/index.js";
import type { RealtimeProvider } from "../src/catalogue/engines.js";
import { DEFAULT_VOICE_V2, parseVoiceV2 } from "../src/profile/contract-v2.js";
import * as pub from "../src/profile/public.js";
import { CALL_LANGUAGES, VOICE_IDS } from "../src/profile/public.js";
import { callLanguages, type VoiceLanguageCatalogue } from "../src/ui-core/voice-style.js";

test("CALL_START_LANGUAGES is fr / he / en, and every one is a CALL_LANGUAGES value", () => {
  assert.deepEqual([...CALL_START_LANGUAGES], ["fr", "he", "en"]);
  for (const l of CALL_START_LANGUAGES) assert.ok((CALL_LANGUAGES as readonly string[]).includes(l), l);
});

test("isCallStartLanguage is true only for the three", () => {
  for (const l of CALL_START_LANGUAGES) assert.equal(isCallStartLanguage(l), true, l);
  for (const x of ["es", "ar", "ru", "auto", "FR", " fr", "", "xx", null, undefined, 1, {}, ["fr"]]) assert.equal(isCallStartLanguage(x), false, JSON.stringify(x));
});

test("the tenant-safe entry re-exports the same constant and guard", () => {
  assert.equal(pub.CALL_START_LANGUAGES, CALL_START_LANGUAGES);
  assert.equal(pub.isCallStartLanguage, isCallStartLanguage);
});

test("callLanguages never offers a language outside CALL_START_LANGUAGES: every engine × voice × account language", () => {
  const engines = Object.keys(DEFAULT_ENGINE_LANGUAGES) as RealtimeProvider[];
  const voiceIds = [...new Set([...VOICE_IDS, ...GEMINI_VOICES, ...GROK_VOICES])];
  assert.ok(engines.length >= 3 && voiceIds.length >= 13);
  // Two catalogues: the default engine languages, and a worst case where every
  // engine and every voice speaks every CALL_LANGUAGES value (plus junk).
  const every = [...CALL_LANGUAGES, "xx", "auto"];
  const catalogues: VoiceLanguageCatalogue[] = [
    {
      engines: Object.fromEntries(engines.map((e) => [e, DEFAULT_ENGINE_LANGUAGES[e][ANY_MODEL]!])),
      voices: Object.fromEntries(voiceIds.map((v) => [v, every])),
    },
    {
      engines: Object.fromEntries(engines.map((e) => [e, every])),
      voices: Object.fromEntries(voiceIds.map((v) => [v, [...every].reverse()])),
    },
  ];
  const accounts: unknown[] = [...CALL_LANGUAGES, "auto", "xx", undefined, null];
  let checked = 0;
  for (const cat of catalogues)
    for (const e of engines)
      for (const v of voiceIds)
        for (const a of accounts) {
          const { offered, defaultLanguage } = callLanguages(e, v, cat, a);
          const where = `${e} ${v} ${String(a)}`;
          for (const l of offered) assert.ok(isCallStartLanguage(l), `${where}: offers ${l}`);
          // CALL_LANGUAGES order kept.
          assert.deepEqual(offered, CALL_LANGUAGES.filter((l) => offered.includes(l)), `${where}: order`);
          if (defaultLanguage === null) assert.equal(offered.length, 0, `${where}: null only when none offered`);
          else assert.ok(offered.includes(defaultLanguage), `${where}: default is offered`);
          if (offered.includes(a as never)) assert.equal(defaultLanguage, a, `${where}: the account's language when offered`);
          checked++;
        }
  assert.ok(checked > 0);
  // The worst case offers exactly the three, in CALL_LANGUAGES order.
  assert.deepEqual(callLanguages("openai", "marin", catalogues[1]!, "es"), { offered: ["fr", "en", "he"], defaultLanguage: "fr" });
});

test("a stored v2 voice whose preferred language no call starts in still parses (no data refusal)", () => {
  for (const preferred of ["es", "ar", "ru"] as const) {
    const r = parseVoiceV2({ ...DEFAULT_VOICE_V2, language: { preferred } });
    assert.ok(r.ok, JSON.stringify(r));
    assert.equal(r.value.language?.preferred, preferred);
  }
});
