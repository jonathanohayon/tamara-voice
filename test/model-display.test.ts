// MODEL_DISPLAY / modelDisplay and OFFERED_MODELS / offeredModels
// (src/catalogue/models.ts), exported by tamara-voice/catalogue only:
// (a) coverage: every model id in the module's own data and every id the
//     apps serve (fixture below) has an entry;
// (b) modelDisplay: known → the label; unknown → the raw id; non-string → "";
// (c) every entry: a valid engine, non-empty parts and label;
// (d) the supplier-free entries' BUILT graphs still name no supplier, model
//     id or display name, and none of them exports the table.
// Mock data only.

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { test } from "node:test";
import { pathToFileURL } from "node:url";

import * as catalogue from "../src/catalogue/index.js";
import { ANY_MODEL, DEFAULT_ENGINE_LANGUAGES } from "../src/catalogue/engine-languages.js";
import { DEFAULT_GEMINI_LIVE_MODEL, DEFAULT_GROK_VOICE_MODEL, type RealtimeProvider } from "../src/catalogue/engines.js";
import { MODEL_DISPLAY, OFFERED_MODELS, modelDisplay, offeredModels } from "../src/catalogue/models.js";
import { SUPPLIER_WORDS, catalogueIds, forbiddenIn, graph, root } from "./support/supplier-graph.js";

const ENGINES: RealtimeProvider[] = ["openai", "gemini", "xai", "openai_live"];

/**
 * The model ids the apps serve, read from their main branches (read-only).
 * Web app:  lib/realtime-provider.ts:14 / :16 / :19 (REALTIME_PROVIDER_MODEL),
 *           :85 / :86 (ADMIN_ENGINE_OPTIONS models).
 * Worker:   src/pricing.ts:28 / :31 / :35 / :36 / :37 (RATES rows),
 *           :80 (GEMINI_RATES row); grok-voice-3.0 is billed per minute (:86).
 */
const APP_MODEL_IDS: ReadonlyArray<{ id: string; engine: RealtimeProvider; source: string }> = [
  { id: "gpt-realtime-2", engine: "openai", source: "web lib/realtime-provider.ts:14,85; worker src/pricing.ts:28" },
  { id: "gemini-3.8-live", engine: "gemini", source: "web lib/realtime-provider.ts:16; worker src/pricing.ts:80" },
  { id: "grok-voice-3.0", engine: "xai", source: "web lib/realtime-provider.ts:19; worker src/pricing.ts:86" },
  { id: "gpt-realtime-2.1", engine: "openai", source: "web lib/realtime-provider.ts:86; worker src/pricing.ts:31" },
  { id: "gpt-realtime-2.1-mini", engine: "openai", source: "worker src/pricing.ts:35" },
  { id: "gpt-realtime-1.5", engine: "openai", source: "worker src/pricing.ts:36" },
  { id: "gpt-realtime-mini", engine: "openai", source: "worker src/pricing.ts:37" },
  // v0.6.0 (declared edit): the new Gemini default; the web / worker add it with their v0.6.0 pin bump.
  { id: "gemini-4-live", engine: "gemini", source: "tamara-voice src/catalogue/engines.ts DEFAULT_GEMINI_LIVE_MODEL (Google's Gemini 4 Live page)" },
  // Admin-only engine (#671): this module's DEFAULT_GPT_LIVE_MODEL; the web / worker serve it from their #671 changes.
  { id: "gpt-live-1.1", engine: "openai_live", source: "tamara-voice src/catalogue/engines.ts DEFAULT_GPT_LIVE_MODEL (OpenAI models/gpt-live-1.1)" },
];

// ── (a) coverage ─────────────────────────────────────────────────────────

test("every model id in the module's own data has an entry for its engine", () => {
  const own: Array<[string, RealtimeProvider]> = [
    [DEFAULT_GEMINI_LIVE_MODEL, "gemini"],
    [DEFAULT_GROK_VOICE_MODEL, "xai"],
  ];
  for (const engine of ENGINES)
    for (const model of Object.keys(DEFAULT_ENGINE_LANGUAGES[engine])) if (model !== ANY_MODEL) own.push([model, engine]);
  for (const [id, engine] of own) {
    assert.ok(Object.hasOwn(MODEL_DISPLAY, id), `${id} has an entry`);
    assert.equal(MODEL_DISPLAY[id]!.engine, engine, `${id} engine`);
  }
});

test("every model id the web app and the worker serve has an entry for its engine", () => {
  for (const { id, engine, source } of APP_MODEL_IDS) {
    assert.ok(Object.hasOwn(MODEL_DISPLAY, id), `${id} (${source}) has an entry`);
    assert.equal(MODEL_DISPLAY[id]!.engine, engine, `${id} engine`);
  }
  // No entry without a source: the table is exactly the ids found.
  assert.deepEqual(Object.keys(MODEL_DISPLAY).sort(), APP_MODEL_IDS.map((m) => m.id).sort());
});

// ── (b) modelDisplay ─────────────────────────────────────────────────────

test("modelDisplay: a known id gives supplier, name and version", () => {
  const want: Record<string, string> = {
    "gpt-realtime-2": "OpenAI GPT Realtime 2",
    "gpt-realtime-2.1": "OpenAI GPT Realtime 2.1",
    "gpt-realtime-2.1-mini": "OpenAI GPT Realtime 2.1 mini",
    "gpt-realtime-1.5": "OpenAI GPT Realtime 1.5",
    "gpt-realtime-mini": "OpenAI GPT Realtime mini",
    "gemini-3.8-live": "Google Gemini Live 3.8",
    "gemini-4-live": "Google Gemini Live 4", // v0.6.0 (declared edit)
    "grok-voice-3.0": "xAI Grok Voice 3.0",
    "gpt-live-1.1": "OpenAI GPT-Live 1.1",
  };
  for (const [id, label] of Object.entries(want)) assert.deepEqual(modelDisplay(id), { label, known: true }, id);
  for (const [id, d] of Object.entries(MODEL_DISPLAY)) assert.equal(modelDisplay(id).label, `${d.supplier} ${d.name} ${d.version}`);
});

test("modelDisplay: an unknown string is shown raw, never under a guessed name", () => {
  for (const id of ["gpt-realtime", "gpt-realtime-9", "GPT-REALTIME-2", " gpt-realtime-2", "grok-voice-latest", "", "toString", "__proto__", "constructor", "*"]) {
    assert.deepEqual(modelDisplay(id), { label: id, known: false }, JSON.stringify(id));
  }
});

test("modelDisplay: a non-string gives an empty label", () => {
  for (const x of [undefined, null, 2, true, {}, [], ["gpt-realtime-2"], { toString: () => "gpt-realtime-2" }]) {
    assert.deepEqual(modelDisplay(x), { label: "", known: false }, String(x));
  }
});

// ── (c) every entry ──────────────────────────────────────────────────────

test("every entry has a valid engine, non-empty parts and a non-empty label; the table is frozen", () => {
  assert.ok(Object.keys(MODEL_DISPLAY).length >= 7);
  for (const [id, d] of Object.entries(MODEL_DISPLAY)) {
    assert.ok(ENGINES.includes(d.engine), `${id}: engine ${d.engine}`);
    for (const part of [d.supplier, d.name, d.version]) assert.ok(typeof part === "string" && part.trim() === part && part.length > 0, `${id}: part ${part}`);
    assert.deepEqual(Object.keys(d).sort(), ["engine", "name", "supplier", "version"]);
    assert.ok(modelDisplay(id).label.length > 0);
    assert.ok(Object.isFrozen(d), `${id} frozen`);
  }
  assert.ok(Object.isFrozen(MODEL_DISPLAY));
  // One supplier per engine.
  for (const engine of ENGINES) {
    const suppliers = new Set(Object.values(MODEL_DISPLAY).filter((d) => d.engine === engine).map((d) => d.supplier));
    assert.equal(suppliers.size, 1, `${engine}: ${[...suppliers]}`);
  }
});

// ── OFFERED_MODELS ───────────────────────────────────────────────────────

test("OFFERED_MODELS: a list per engine, each offered id has an entry for the same engine, no duplicates", () => {
  assert.deepEqual(Object.keys(OFFERED_MODELS).sort(), [...ENGINES].sort());
  for (const engine of ENGINES) {
    const list = OFFERED_MODELS[engine];
    assert.ok(Array.isArray(list), `${engine}: an array`);
    assert.equal(new Set(list).size, list.length, `${engine}: no duplicate`);
    for (const id of list) {
      assert.ok(Object.hasOwn(MODEL_DISPLAY, id), `${engine}: ${id} has an entry`);
      assert.equal(MODEL_DISPLAY[id]!.engine, engine, `${engine}: ${id} is the same engine`);
    }
  }
  // GPT-Live (#671) is admin-only: offered to no developer.
  assert.deepEqual(OFFERED_MODELS, { openai: ["gpt-realtime-2.1"], gemini: ["gemini-4-live"], xai: ["grok-voice-3.0"], openai_live: [] });
});

test("offeredModels(\"openai\") is the supplier's latest validated model, an explicit id", () => {
  assert.deepEqual(offeredModels("openai"), ["gpt-realtime-2.1"]);
});

test("OFFERED_MODELS rule: at most one id per supplier, every id known, never a 'latest' alias", () => {
  const perSupplier = new Map<string, string[]>();
  for (const engine of ENGINES) {
    for (const id of OFFERED_MODELS[engine]) {
      assert.equal(modelDisplay(id).known, true, `${engine}: ${id} has a MODEL_DISPLAY row`);
      assert.doesNotMatch(id, /latest/i, `${engine}: ${id} is an explicit id, not an alias`);
      const supplier = MODEL_DISPLAY[id]!.supplier;
      perSupplier.set(supplier, [...(perSupplier.get(supplier) ?? []), id]);
    }
    assert.ok(OFFERED_MODELS[engine].length <= 1, `${engine}: at most one offered id`);
  }
  for (const [supplier, ids] of perSupplier) assert.ok(ids.length <= 1, `${supplier}: at most one offered id, got ${ids.join(", ")}`);
});

test("offeredModels returns the list as a fresh array; [] for an unknown engine", () => {
  for (const engine of ENGINES) {
    const got = offeredModels(engine);
    assert.ok(Array.isArray(got));
    assert.deepEqual(got, [...OFFERED_MODELS[engine]]);
    assert.notEqual(got, OFFERED_MODELS[engine]);
    got.push("x");
    assert.deepEqual(offeredModels(engine), [...OFFERED_MODELS[engine]], "a caller's push does not change the data");
  }
  for (const x of ["auto", "OpenAI", "", "toString", "__proto__", undefined, null, 1, {}]) assert.deepEqual(offeredModels(x), [], String(x));
});

// ── (d) the supplier-free entries ────────────────────────────────────────

/** The display table's own texts: ids, suppliers, names, full labels. */
function displayTexts(): string[] {
  const out = new Set<string>();
  for (const [id, d] of Object.entries(MODEL_DISPLAY)) {
    out.add(id);
    out.add(d.supplier);
    out.add(d.name);
    out.add(modelDisplay(id).label);
  }
  return [...out];
}
const DISPLAY_WORDS = [...SUPPLIER_WORDS, "google", "model_display", "modeldisplay", "offered_models", "offeredmodels"];

test("the detector catches the display table's texts", () => {
  assert.deepEqual(forbiddenIn('const s = "Google";', []), [], "not in the base list");
  assert.deepEqual(forbiddenIn('const s = "Google";', [], DISPLAY_WORDS), ["google"]);
  assert.ok(forbiddenIn('label: "Grok Voice"', displayTexts(), []).includes("Grok Voice"));
  assert.ok(forbiddenIn("x(MODEL_DISPLAY)", [], DISPLAY_WORDS).includes("model_display"));
  // The catalogue entry itself is caught.
  const cat = graph(resolve(root, "dist/catalogue/index.js"), ".js");
  assert.ok(cat.files.some((f) => forbiddenIn(readFileSync(f, "utf8"), displayTexts(), DISPLAY_WORDS).length > 0));
});

// public may hold the voice table's ids (tenant-safe by design); the two
// ui-core entries hold no id of the catalogue at all.
const SUPPLIER_FREE: ReadonlyArray<{ entry: string; voiceIdsAllowed: boolean }> = [
  { entry: "dist/profile/public", voiceIdsAllowed: true },
  { entry: "dist/ui-core/index", voiceIdsAllowed: false },
  { entry: "dist/ui-core/scale", voiceIdsAllowed: false },
];

test("the supplier-free entries' built graphs (.js and .d.ts) name no supplier, model id or display name", () => {
  for (const { entry, voiceIdsAllowed } of SUPPLIER_FREE) {
    const ids = [...displayTexts(), ...(voiceIdsAllowed ? [] : catalogueIds())];
    for (const ext of [".js", ".d.ts"] as const) {
      const { files } = graph(resolve(root, `${entry}${ext}`), ext);
      assert.ok(!files.some((f) => f.includes("/catalogue/models")), `${entry}${ext} does not reach models`);
      for (const f of files) assert.deepEqual(forbiddenIn(readFileSync(f, "utf8"), ids, DISPLAY_WORDS), [], `${f}`);
    }
  }
});

test("MODEL_DISPLAY, modelDisplay, OFFERED_MODELS, offeredModels and the default-model helpers: exported by tamara-voice/catalogue, by no other entry", async () => {
  const NAMES = ["MODEL_DISPLAY", "OFFERED_MODELS", "modelDisplay", "offeredModels", "LEGACY_DEFAULT_OPENAI_MODEL", "isDefaultOpenaiModel", "resolveOpenaiModel"];
  for (const n of NAMES) assert.ok(n in catalogue, `catalogue exports ${n}`);
  const built = (await import(pathToFileURL(resolve(root, "dist/catalogue/index.js")).href)) as Record<string, unknown>;
  for (const n of NAMES) assert.ok(n in built, `dist catalogue exports ${n}`);
  const pkg = JSON.parse(readFileSync(resolve(root, "package.json"), "utf8")) as { exports: Record<string, { import?: string }> };
  for (const [key, value] of Object.entries(pkg.exports)) {
    if (key === "./catalogue" || !value.import) continue;
    const mod = (await import(pathToFileURL(resolve(root, value.import)).href)) as Record<string, unknown>;
    for (const n of NAMES) assert.ok(!(n in mod), `${key} does not export ${n}`);
  }
});
