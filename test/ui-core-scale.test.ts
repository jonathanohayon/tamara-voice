// The browser entry tamara-voice/ui-core/scale (src/ui-core/scale.ts):
// 1. its BUILT import graph names no supplier, engine, model or voice id
//    (the list derived from the catalogue itself, so it cannot go stale);
// 2. it resolves by name in a plain node process, with the expected names;
// 3. equivalence: for a large table of stored voices × key × stop × visible
//    controls, its scaleState / editScale equal ui-core/voice-style's (the
//    full contract path), byte for byte, on the style keys.
// Reads the committed dist/, which CI proves equal to a fresh build. Mock data only.

import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { test } from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";

import * as engines from "../src/catalogue/engines.js";
import { DEFAULT_VOICE } from "../src/profile/contract.js";
import { DEFAULT_VOICE_V2, applyTenantVoiceEdit, mergeVoiceV2, parseVoiceV2, type VoiceV2 } from "../src/profile/contract-v2.js";
import { VOICE_IDS, VOICE_PACES, VOICE_STYLES } from "../src/profile/public.js";
import * as src from "../src/ui-core/scale.js";
import { editScale as fullEditScale, scaleState as fullScaleState, styleControls, type OpenedStyles, type StyleKey } from "../src/ui-core/voice-style.js";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const ENTRY_JS = resolve(root, "dist/ui-core/scale.js");
const ENTRY_DTS = resolve(root, "dist/ui-core/scale.d.ts");
const KEYS: StyleKey[] = ["speed", "warmth", "emotion"];
const STOPS = [0, 1, 2, 3, 4] as const;

// ── 1. The built import graph ────────────────────────────────────────────

/** Supplier / engine words, matched anywhere, any case. */
const SUPPLIER_WORDS = ["openai", "gemini", "xai", "grok", "gpt-", "realtime"];

/** Every string the catalogue's engine constants hold (voice ids, model ids), plus the voice table's ids. */
function catalogueIds(): string[] {
  const out = new Set<string>();
  const add = (x: unknown): void => {
    if (typeof x === "string") out.add(x);
    else if (x instanceof Set) for (const v of x) add(v);
    else if (x && typeof x === "object") for (const [k, v] of Object.entries(x)) (add(k), add(v));
  };
  for (const value of Object.values(engines)) add(value);
  for (const id of VOICE_IDS) add(id);
  return [...out];
}

const escape = (s: string): string => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** The forbidden texts found in a file's content (empty = clean). */
function forbiddenIn(text: string, ids: readonly string[]): string[] {
  const hits: string[] = [];
  const lower = text.toLowerCase();
  for (const w of SUPPLIER_WORDS) if (lower.includes(w)) hits.push(w);
  // Ids as whole words (any case): "eve" must not match "every".
  for (const id of ids) if (new RegExp(`(?<![A-Za-z0-9_-])${escape(id)}(?![A-Za-z0-9_-])`, "i").test(text)) hits.push(id);
  return hits;
}

/** The files reachable from an entry through relative imports / re-exports; bare specifiers listed apart. */
function graph(entry: string, ext: ".js" | ".d.ts"): { files: string[]; bare: string[] } {
  const seen = new Set<string>();
  const bare = new Set<string>();
  const queue = [entry];
  while (queue.length) {
    const file = queue.pop()!;
    if (seen.has(file)) continue;
    seen.add(file);
    const text = readFileSync(file, "utf8");
    const specs = [
      ...text.matchAll(/\bfrom\s+["']([^"']+)["']/g),
      ...text.matchAll(/\bimport\(\s*["']([^"']+)["']\s*\)/g),
      ...text.matchAll(/^\s*import\s+["']([^"']+)["']/gm),
    ].map((m) => m[1]!);
    for (const spec of specs) {
      if (!spec.startsWith(".")) {
        bare.add(spec);
        continue;
      }
      const target = resolve(dirname(file), ext === ".js" ? spec : spec.replace(/\.js$/, ".d.ts"));
      assert.ok(existsSync(target), `${file} imports a missing file ${spec}`);
      queue.push(target);
    }
  }
  return { files: [...seen].sort(), bare: [...bare].sort() };
}

test("the forbidden list is derived from the catalogue and is not empty", () => {
  const ids = catalogueIds();
  // The engine module's constants: models, default voices, voice sets, the voice maps (both sides).
  for (const id of [engines.DEFAULT_GEMINI_LIVE_MODEL, engines.DEFAULT_GROK_VOICE_MODEL, engines.DEFAULT_GEMINI_VOICE, ...engines.GROK_VOICES, ...VOICE_IDS]) {
    assert.ok(ids.includes(id), `${id} is in the list`);
  }
  assert.ok(ids.length > 60, `${ids.length} ids`);
});

test("the detector catches a supplier word, a model id and a voice id, and not a word that only contains one", () => {
  const ids = catalogueIds();
  assert.deepEqual(forbiddenIn('const e = "OpenAI";', []), ["openai"]);
  assert.ok(forbiddenIn(`const m = "${engines.DEFAULT_GROK_VOICE_MODEL}";`, ids).length > 0);
  assert.ok(forbiddenIn(`const v = "${VOICE_IDS[0]}";`, ids).includes(VOICE_IDS[0]!));
  assert.deepEqual(forbiddenIn("every value is separate; a flash of tone", ids), []);
  // The full style module names engines: the walk finds them there.
  const full = graph(resolve(root, "dist/ui-core/voice-style.js"), ".js");
  assert.ok(full.files.some((f) => forbiddenIn(readFileSync(f, "utf8"), ids).length > 0), "voice-style's graph is caught");
});

test("no file reachable from dist/ui-core/scale.js (and its .d.ts) names a supplier, model or voice id; no package import", () => {
  const ids = catalogueIds();
  for (const [entry, ext] of [[ENTRY_JS, ".js"], [ENTRY_DTS, ".d.ts"]] as const) {
    assert.ok(existsSync(entry), `${entry} exists (run npm run build)`);
    const { files, bare } = graph(entry, ext);
    // The entry, the style rule, the stops and the preset words: nothing else.
    assert.deepEqual(
      files.map((f) => f.slice(root.length + 1)),
      ["profile/presets", "profile/style-edit", "profile/style", "ui-core/scale"].map((f) => `dist/${f}${ext}`),
    );
    assert.deepEqual(bare, [], `${entry}: no package import (no zod)`);
    for (const f of files) assert.deepEqual(forbiddenIn(readFileSync(f, "utf8"), ids), [], `${f} names a supplier`);
  }
});

// ── 2. Resolution by name ────────────────────────────────────────────────

const EXPORTED = [
  "DEFAULT_VOICE_STYLE",
  "STYLE_MIDDLE_STOP",
  "STYLE_PRESET_STOPS",
  "STYLE_SCALE_KEYS",
  "STYLE_SETTINGS",
  "STYLE_STOPS",
  "VOICE_STYLES",
  "VOICE_STYLE_MESSAGE_KEYS",
  "displayedStyle",
  "editScale",
  "isPresetMode",
  "isStyleKey",
  "readStyleVoice",
  "scaleState",
  "scaleStateOf",
];

test("tamara-voice/ui-core/scale resolves by name in a plain node process (import and default conditions) and exports the scale names", () => {
  const script = `
    import { createRequire } from "node:module";
    import { fileURLToPath } from "node:url";
    const require = createRequire(${JSON.stringify(resolve(root, "package.json"))});
    const s = "tamara-voice/ui-core/scale";
    const viaImport = fileURLToPath(import.meta.resolve(s));
    const viaDefault = require.resolve(s);
    const names = Object.keys(await import(s)).sort();
    process.stdout.write(JSON.stringify({ viaImport, viaDefault, names }));
  `;
  const raw = execFileSync(process.execPath, ["--input-type=module", "-e", script], { cwd: root, encoding: "utf8", env: { ...process.env, NODE_OPTIONS: "" } });
  const got = JSON.parse(raw) as { viaImport: string; viaDefault: string; names: string[] };
  assert.equal(got.viaImport, ENTRY_JS);
  assert.equal(got.viaDefault, ENTRY_JS);
  assert.deepEqual(got.names, EXPORTED);
  assert.deepEqual(Object.keys(src).sort(), EXPORTED);
});

// ── 3. Equivalence with the full contract path ───────────────────────────

/** The style keys of a full voice, in the contract's key order. */
function styleKeysOf(v: VoiceV2 | null): unknown {
  if (!v) return null;
  const { sampleStyle, style, pace, presetSpeed, presetTone } = v;
  return {
    sampleStyle,
    ...(style !== undefined ? { style } : {}),
    ...(pace !== undefined ? { pace } : {}),
    ...(presetSpeed !== undefined ? { presetSpeed } : {}),
    ...(presetTone !== undefined ? { presetTone } : {}),
  };
}

/** Stored voices: every v1 style × pace, and a grid of v2 style keys (valid and refused combinations). */
function storedVoices(): unknown[] {
  const out: unknown[] = [];
  for (const style of VOICE_STYLES) for (const pace of VOICE_PACES) out.push({ ...DEFAULT_VOICE, style, pace });
  const opt = <T>(xs: readonly T[]): (T | undefined)[] => [undefined, ...xs];
  for (const sampleStyle of VOICE_STYLES)
    for (const speed of opt([0, 2, 3] as const))
      for (const warmth of opt([1, 4] as const))
        for (const emotion of opt([2, 3] as const))
          for (const pace of opt(["normal", "slow", "very_fast"] as const))
            for (const presetSpeed of opt(["dynamic", "calm", "professional"] as const))
              for (const presetTone of opt(["calm", "professional", "warm"] as const)) {
                const style = { ...(speed !== undefined ? { speed } : {}), ...(warmth !== undefined ? { warmth } : {}), ...(emotion !== undefined ? { emotion } : {}) };
                out.push({
                  ...DEFAULT_VOICE_V2,
                  sampleStyle,
                  ...(Object.keys(style).length ? { style } : {}),
                  ...(pace ? { pace } : {}),
                  ...(presetSpeed ? { presetSpeed } : {}),
                  ...(presetTone ? { presetTone } : {}),
                });
              }
  // Refused style keys (both paths refuse).
  for (const bad of [
    { style: { speed: 5 } },
    { style: { speed: 1.5 } },
    { style: { tempo: 1 } },
    { style: [] },
    { style: null },
    { sampleStyle: "loud" },
    { pace: "brisk" },
    { pace: null },
    { presetSpeed: "loud" },
    { presetTone: 1 },
    { version: 3 },
  ]) out.push({ ...DEFAULT_VOICE_V2, ...bad });
  out.push({ ...DEFAULT_VOICE, style: "loud" }, { ...DEFAULT_VOICE, pace: "brisk" }, null, "voice", 2, [], {});
  return out;
}

const OPENED: OpenedStyles[] = [{}, { openai: ["warmth"], gemini: ["warmth"], xai: ["warmth"] }, { openai: ["warmth", "emotion"], gemini: ["emotion"], xai: ["warmth", "emotion"] }];
const CONTEXTS = (["openai", "gemini", "xai"] as const).flatMap((engine) =>
  (["tenant", "admin"] as const).flatMap((viewer) => OPENED.map((opened) => ({ engine, viewer, opened, visible: styleControls(engine, viewer, opened).map((c) => c.key) }))),
);

test("equivalence: scaleState and editScale equal ui-core/voice-style's, byte for byte on the style keys, over the whole table", async () => {
  const dist = (await import(pathToFileURL(ENTRY_JS).href)) as typeof src;
  const voices = storedVoices();
  const readable = voices.filter((v) => parseVoiceV2(v).ok);
  assert.ok(readable.length > 300, `${readable.length} readable voices`);
  assert.ok(voices.length - readable.length > 1000, "refused combinations are in the table");
  let compared = 0;
  let edits = 0;
  for (const stored of voices) {
    // A voice the contract refuses: both refuse whatever the context, so two contexts are enough.
    const contexts = parseVoiceV2(stored).ok ? CONTEXTS : CONTEXTS.slice(0, 2);
    for (const key of [...KEYS, "tempo"]) {
      const want = JSON.stringify(fullScaleState(stored, key));
      assert.equal(JSON.stringify(dist.scaleState(stored, key)), want, `scaleState ${JSON.stringify(stored)} ${key}`);
      for (const stop of [...STOPS, 5]) {
        for (const c of contexts) {
          const full = JSON.stringify(styleKeysOf(fullEditScale(stored, key, stop, c.viewer, c.engine, c.opened)));
          const got = JSON.stringify(dist.editScale(stored, key, stop, c.visible));
          assert.equal(got, full, `editScale ${JSON.stringify(stored)} ${key}=${stop} ${c.viewer}/${c.engine}/${JSON.stringify(c.opened)}`);
          compared++;
          if (got !== "null") edits++;
        }
      }
    }
  }
  assert.ok(compared > 200_000, `${compared} edits compared`);
  assert.ok(edits > 50_000, `${edits} accepted edits compared`);
});

test("equivalence for every subset of visible controls, against the contract's own writes (tenant and admin)", () => {
  const subsets: StyleKey[][] = [[], ["speed"], ["warmth"], ["emotion"], ["speed", "warmth"], ["speed", "emotion"], ["warmth", "emotion"], ["speed", "warmth", "emotion"]];
  let n = 0;
  for (const stored of storedVoices()) {
    const s = parseVoiceV2(stored);
    for (const key of KEYS)
      for (const stop of STOPS)
        for (const visibleControls of subsets) {
          const got = JSON.stringify(src.editScale(stored, key, stop, visibleControls));
          const patch = { style: { [key]: stop } };
          const tenant = applyTenantVoiceEdit(stored, patch, { visibleControls });
          assert.equal(got, JSON.stringify(styleKeysOf(tenant.ok ? tenant.value : null)), `tenant ${JSON.stringify(stored)} ${key}=${stop} ${visibleControls}`);
          const admin = s.ok ? mergeVoiceV2(s.value, patch, { visibleControls }) : null;
          assert.equal(got, JSON.stringify(styleKeysOf(admin?.ok ? admin.value : null)), `admin ${JSON.stringify(stored)} ${key}=${stop} ${visibleControls}`);
          n++;
        }
  }
  assert.ok(n > 100_000, `${n} cases`);
});

test("readStyleVoice accepts and refuses exactly as parseVoiceV2 on the table, and returns its style keys", () => {
  for (const stored of storedVoices()) {
    const full = parseVoiceV2(stored);
    const mine = src.readStyleVoice(stored);
    assert.equal(mine.ok, full.ok, JSON.stringify(stored));
    if (mine.ok && full.ok) assert.equal(JSON.stringify(mine.value), JSON.stringify(styleKeysOf(full.value)));
  }
});

test("editScale requires the visible controls: a missing or non-array list writes nothing", () => {
  const preset = { ...DEFAULT_VOICE_V2, sampleStyle: "dynamic" };
  assert.equal(src.editScale(preset, "warmth", 4, undefined as never), null);
  assert.equal(src.editScale(preset, "warmth", 4, "warmth" as never), null);
  assert.deepEqual(src.editScale(preset, "warmth", 4, ["warmth", "emotion"]), { sampleStyle: "warm", style: { warmth: 4, emotion: 3 }, presetSpeed: "dynamic" });
});

test("by design the entry reads the style keys only: a voice refused for another key still shows its scales (the server's full read refuses it)", () => {
  const otherwiseBad = { ...DEFAULT_VOICE_V2, engine: "unknown-engine", style: { speed: 3 } };
  assert.equal(parseVoiceV2(otherwiseBad).ok, false);
  assert.equal(fullScaleState(otherwiseBad, "speed"), null);
  assert.deepEqual(src.scaleState(otherwiseBad, "speed"), { stop: 3, isDefault: false, fromPreset: false });
});

test("the shared constants are the same objects in both entries (one source)", async () => {
  const full = await import("../src/ui-core/voice-style.js");
  assert.equal(full.STYLE_SCALE_KEYS, src.STYLE_SCALE_KEYS);
  assert.equal(full.VOICE_STYLE_MESSAGE_KEYS, src.VOICE_STYLE_MESSAGE_KEYS);
});
