// Voice contract v1: the contract parts of the web app's voice contract tests
// (scripts/tests/voice-contract.test.ts), ported with their assertions
// unchanged. The parts that prove the web's column adapters and engine
// mapping stay in the web app: they are not in this module yet.
// Mock data only.

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

import {
  DEFAULT_VOICE,
  DEFAULT_VOICE_PROFILE,
  mergeVoice,
  paceMode,
  parseVoice,
  STYLE_SELECTOR_TENANT_VISIBLE,
  VOICE_FIELD_LEVEL,
  VOICE_IDS,
  VOICE_STYLES,
  voiceContractRules,
  type Voice,
} from "../src/index.js";

// The web builds this voice from its columns (a custom legacy speed); written
// out here as the contract value it produces.
const custom: Voice = { ...DEFAULT_VOICE, voiceId: "cedar", pace: "fast", advanced: { ...DEFAULT_VOICE.advanced, speed: 1.13 } };

test("pace: preset vs custom", () => {
  assert.equal(paceMode(DEFAULT_VOICE), "preset");
  assert.equal(paceMode(custom), "custom");
  assert.equal(custom.advanced.speed, 1.13, "custom speed kept exactly");
  // picking a pace clears the custom speed…
  const r = mergeVoice(custom, { pace: "normal" });
  assert.ok(r.ok && r.value.advanced.speed === null && paceMode(r.value) === "preset");
  // …unless the same write sets one; other writes keep it
  const r2 = mergeVoice(custom, { pace: "slow", advanced: { speed: 1.2 } });
  assert.ok(r2.ok && r2.value.advanced.speed === 1.2);
  const r3 = mergeVoice(custom, { bargeIn: true });
  assert.ok(r3.ok && r3.value.advanced.speed === 1.13);
});

test("validation", () => {
  assert.equal(parseVoice(DEFAULT_VOICE).ok, true);
  assert.equal(parseVoice({ ...DEFAULT_VOICE, patience: 6 }).ok, false);
  assert.equal(parseVoice({ ...DEFAULT_VOICE, style: "loud" }).ok, false);
  assert.equal(parseVoice({ ...DEFAULT_VOICE, engine: "gpt" }).ok, false);
  assert.equal(parseVoice({ ...DEFAULT_VOICE, version: 2 }).ok, false);
  assert.equal(parseVoice({ ...DEFAULT_VOICE, extra: 1 }).ok, false, "strict: unknown key");
  assert.equal(parseVoice({ ...DEFAULT_VOICE, noiseReduction: 0 }).ok, false);
  assert.match((parseVoice({ ...DEFAULT_VOICE, patience: 0 }) as { error: string }).error, /^voice\.patience:/);
  const merged = mergeVoice(DEFAULT_VOICE, { advanced: { idleHangupSec: 60 } });
  assert.ok(merged.ok && merged.value.advanced.idleHangupSec === 60 && merged.value.advanced.fillers === true, "advanced merges key by key");
  assert.equal(mergeVoice(DEFAULT_VOICE, { advanced: { idleHangupSec: 5 } }).ok, false);
});

test("defaults equal today's voice profile", () => {
  const P = DEFAULT_VOICE_PROFILE;
  assert.equal(DEFAULT_VOICE.pace, P.pace);
  assert.equal(DEFAULT_VOICE.patience, P.turnSensitivity);
  assert.equal(DEFAULT_VOICE.bargeIn, P.bargeIn);
  assert.equal(DEFAULT_VOICE.languageLock, P.languageLock);
  assert.equal(DEFAULT_VOICE.advanced.languageHint, P.languageHint);
  assert.equal(DEFAULT_VOICE.advanced.speakingStyle, P.speakingStyle);
});

test("tables", () => {
  assert.deepEqual([...VOICE_STYLES], ["warm", "professional", "dynamic", "calm"]);
  assert.equal(DEFAULT_VOICE.style, "warm");
  assert.equal(STYLE_SELECTOR_TENANT_VISIBLE, false, "styles stay hidden from tenants until they are heard");
  assert.equal(VOICE_IDS.length, 13);
  assert.deepEqual(Object.keys(VOICE_FIELD_LEVEL).sort(), Object.keys(DEFAULT_VOICE).filter((k) => k !== "version").sort());
  assert.equal(VOICE_FIELD_LEVEL.voiceId, 1);
  assert.equal(VOICE_FIELD_LEVEL.patience, 2);
  assert.equal(VOICE_FIELD_LEVEL.engine, 3);
});

test("shared rules: the shipped contract.json equals the TS", () => {
  const committed = JSON.parse(readFileSync(new URL("../src/profile/contract.json", import.meta.url), "utf8"));
  const { examples, ...rules } = committed;
  assert.deepEqual(rules, JSON.parse(JSON.stringify(voiceContractRules())), "src/profile/contract.json is stale");
  assert.ok(Array.isArray(examples) && examples.length >= 4);
  for (const ex of examples) assert.equal(parseVoice(ex.voice).ok, true, "example voice is valid");
});
