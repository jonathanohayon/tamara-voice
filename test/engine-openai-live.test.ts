// « openai_live » (OpenAI GPT-Live) is a voice engine (0.7.0): a stored voice may
// name it, the tenant edit accepts it, and its call languages are fr / en only.
// Whether it is OFFERED or SERVED stays the consumers' decision (the web gate).
import { test } from "node:test";
import assert from "node:assert/strict";

import { DEFAULT_VOICE, parseVoice, VOICE_ENGINES } from "../src/profile/contract.js";
import { applyTenantVoiceEdit } from "../src/profile/contract-v2.js";
import * as catalogue from "../src/catalogue/index.js";

test("VOICE_ENGINES includes openai_live, after the four existing values (order kept)", () => {
  assert.deepEqual([...VOICE_ENGINES], ["auto", "openai", "gemini", "xai", "openai_live"]);
});

test("parseVoice: a stored voice on openai_live is valid; an unknown engine is still refused", () => {
  const ok = parseVoice({ ...DEFAULT_VOICE, engine: "openai_live" });
  assert.equal(ok.ok, true);
  const bad = parseVoice({ ...DEFAULT_VOICE, engine: "openai_live2" });
  assert.equal(bad.ok, false, "presence: the enum still refuses");
});

test("the tenant edit accepts engine openai_live (no « not an engine »)", () => {
  const ok = applyTenantVoiceEdit(DEFAULT_VOICE, { engine: "openai_live" }) as unknown as { ok: boolean; error?: string };
  assert.equal(ok.ok, true, `accepted (${ok.error ?? ""})`);
  const bad = applyTenantVoiceEdit(DEFAULT_VOICE, { engine: "nope" }) as unknown as { ok: boolean; error?: string };
  assert.equal(bad.ok, false, "presence: an unknown engine is still refused");
  assert.match(String(bad.error), /not an engine/);
});

test("openai_live's call languages stay fr / en; it is still offered to no developer here", () => {
  const langs = (catalogue as unknown as { ENGINE_LANGUAGES?: Record<string, Record<string, string[]>> }).ENGINE_LANGUAGES;
  if (langs) for (const list of Object.values(langs["openai_live"] ?? {})) assert.deepEqual([...list].sort(), ["en", "fr"]);
  assert.deepEqual(catalogue.offeredModels("openai_live"), [], "offering is the web's gate, not the library's");
});
