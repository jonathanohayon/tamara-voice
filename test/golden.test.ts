// The "verbatim" proof: test/fixtures/golden.json was captured by running the
// web app's own contract code (scripts/capture-golden.mjs); this module must
// produce byte-identical JSON for every captured output.

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

import * as voice from "../src/index.js";

type Golden = {
  capturedFrom: string;
  constants: Record<string, unknown>;
  DEFAULT_VOICE: unknown;
  voiceContractRules: unknown;
  paceMode: { input: unknown; output: unknown }[];
  parseVoice: { name: string; input: unknown; output: unknown }[];
  mergeVoice: { name: string; stored: unknown; patch: unknown; output: unknown }[];
};

const golden = JSON.parse(readFileSync(new URL("./fixtures/golden.json", import.meta.url), "utf8")) as Golden;
const same = (actual: unknown, expected: unknown, what: string) =>
  assert.equal(JSON.stringify(actual, null, 2), JSON.stringify(expected, null, 2), `${what}: not byte-identical to the web`);

test("golden: constants", () => {
  const mod = voice as unknown as Record<string, unknown>;
  for (const [name, expected] of Object.entries(golden.constants)) {
    assert.ok(name in mod, `${name} is exported`);
    same(mod[name], expected, name);
  }
});

test("golden: DEFAULT_VOICE and voiceContractRules()", () => {
  same(voice.DEFAULT_VOICE, golden.DEFAULT_VOICE, "DEFAULT_VOICE");
  same(voice.voiceContractRules(), golden.voiceContractRules, "voiceContractRules()");
});

test("golden: paceMode", () => {
  for (const c of golden.paceMode) same(voice.paceMode(c.input as voice.Voice), c.output, "paceMode");
});

test("golden: parseVoice on every captured shape", () => {
  assert.ok(golden.parseVoice.length >= 20);
  for (const c of golden.parseVoice) same(voice.parseVoice(c.input), c.output, `parseVoice(${c.name})`);
});

test("golden: mergeVoice on every captured shape", () => {
  assert.ok(golden.mergeVoice.length >= 10);
  for (const c of golden.mergeVoice) same(voice.mergeVoice(c.stored as voice.Voice, c.patch), c.output, `mergeVoice(${c.name})`);
});

test("golden: the whole fixture re-serialises byte-identically", () => {
  const raw = readFileSync(new URL("./fixtures/golden.json", import.meta.url), "utf8");
  const rebuilt = {
    capturedFrom: golden.capturedFrom,
    constants: Object.fromEntries(Object.keys(golden.constants).map((k) => [k, (voice as unknown as Record<string, unknown>)[k]])),
    DEFAULT_VOICE: voice.DEFAULT_VOICE,
    voiceContractRules: voice.voiceContractRules(),
    paceMode: golden.paceMode.map((c) => ({ input: c.input, output: voice.paceMode(c.input as voice.Voice) })),
    parseVoice: golden.parseVoice.map((c) => ({ name: c.name, input: c.input, output: voice.parseVoice(c.input) })),
    mergeVoice: golden.mergeVoice.map((c) => ({ name: c.name, stored: c.stored, patch: c.patch, output: voice.mergeVoice(c.stored as voice.Voice, c.patch) })),
  };
  assert.equal(JSON.stringify(rebuilt, null, 2) + "\n", raw);
});
