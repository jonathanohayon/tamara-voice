// LEGACY_DEFAULT_OPENAI_MODEL / isDefaultOpenaiModel / resolveOpenaiModel
// (src/catalogue/models.ts), exported by tamara-voice/catalogue only:
// (a) null, undefined, "", whitespace and the legacy id mean "the default"
//     and resolve to the offered latest (read from offeredModels, never typed);
// (b) any other id is an explicit choice, returned exactly as given;
// (c) an empty offered list throws (through the internal helper, which the
//     public entry does not export).
// Mock data only.

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { test } from "node:test";
import { pathToFileURL } from "node:url";

import * as catalogue from "../src/catalogue/index.js";
import {
  LEGACY_DEFAULT_OPENAI_MODEL,
  isDefaultOpenaiModel,
  offeredModels,
  resolveOpenaiModel,
  resolveOpenaiModelFrom,
} from "../src/catalogue/models.js";
import { root } from "./support/supplier-graph.js";

const DEFAULT_VALUES: (string | null | undefined)[] = [null, undefined, "", "  ", "\t\n", LEGACY_DEFAULT_OPENAI_MODEL];
const EXPLICIT_IDS = ["gpt-realtime-2.1", "gpt-realtime-mini", "gpt-realtime-1.5", "some-future-model"];

test("LEGACY_DEFAULT_OPENAI_MODEL is the old column default id", () => {
  assert.equal(LEGACY_DEFAULT_OPENAI_MODEL, "gpt-realtime-2");
});

test("null / undefined / empty / whitespace / the legacy id mean the default and resolve to the offered latest", () => {
  const latest = offeredModels("openai")[0];
  assert.equal(typeof latest, "string");
  for (const v of DEFAULT_VALUES) {
    assert.equal(isDefaultOpenaiModel(v), true, JSON.stringify(v));
    assert.equal(resolveOpenaiModel(v), latest, JSON.stringify(v));
  }
});

test("any other id is an explicit choice: kept exactly as given (known or not)", () => {
  for (const id of EXPLICIT_IDS) {
    assert.equal(isDefaultOpenaiModel(id), false, id);
    assert.equal(resolveOpenaiModel(id), id, id);
  }
  // Returned as is, never trimmed.
  assert.equal(isDefaultOpenaiModel(" gpt-realtime-2.1 "), false);
  assert.equal(resolveOpenaiModel(" gpt-realtime-2.1 "), " gpt-realtime-2.1 ");
});

test("the offered latest itself resolves to itself", () => {
  const latest = offeredModels("openai")[0]!;
  assert.equal(resolveOpenaiModel(latest), latest);
});

test("an empty offered list throws when the default is asked for; explicit ids still pass through", () => {
  for (const v of DEFAULT_VALUES) {
    assert.throws(() => resolveOpenaiModelFrom(v, []), /no OpenAI model is offered/, JSON.stringify(v));
  }
  for (const id of EXPLICIT_IDS) assert.equal(resolveOpenaiModelFrom(id, []), id);
  assert.equal(resolveOpenaiModelFrom(null, ["model-a", "model-b"]), "model-a", "the first offered id");
});

test("tamara-voice/catalogue exports the three names (source and dist), not the internal helper", async () => {
  const PUBLIC = ["LEGACY_DEFAULT_OPENAI_MODEL", "isDefaultOpenaiModel", "resolveOpenaiModel"];
  const built = (await import(pathToFileURL(resolve(root, "dist/catalogue/index.js")).href)) as Record<string, unknown>;
  for (const mod of [catalogue as Record<string, unknown>, built]) {
    for (const n of PUBLIC) assert.ok(n in mod, `exports ${n}`);
    assert.ok(!("resolveOpenaiModelFrom" in mod), "does not export resolveOpenaiModelFrom");
  }
  const pkg = JSON.parse(readFileSync(resolve(root, "package.json"), "utf8")) as { exports: Record<string, { import?: string }> };
  for (const [key, value] of Object.entries(pkg.exports)) {
    if (!value.import) continue;
    const mod = (await import(pathToFileURL(resolve(root, value.import)).href)) as Record<string, unknown>;
    assert.ok(!("resolveOpenaiModelFrom" in mod), `${key} does not export resolveOpenaiModelFrom`);
  }
});
