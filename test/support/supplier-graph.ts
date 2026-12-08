// The built-graph walker and the forbidden-text detector, shared by the
// supplier-free entry tests (ui-core-scale.test.ts, model-display.test.ts).
// Not a test file itself (the runner picks up *.test.ts only).

import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import * as engines from "../../src/catalogue/engines.js";
import { VOICE_IDS } from "../../src/profile/public.js";

export const root = resolve(dirname(fileURLToPath(import.meta.url)), "../..");

/** Supplier / engine words, matched anywhere, any case. */
export const SUPPLIER_WORDS = ["openai", "gemini", "xai", "grok", "gpt-", "realtime"];

/** Every string the catalogue's engine constants hold (voice ids, model ids), plus the voice table's ids. */
export function catalogueIds(): string[] {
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
export function forbiddenIn(text: string, ids: readonly string[], words: readonly string[] = SUPPLIER_WORDS): string[] {
  const hits: string[] = [];
  const lower = text.toLowerCase();
  for (const w of words) if (lower.includes(w)) hits.push(w);
  // Ids as whole words (any case): "eve" must not match "every".
  for (const id of ids) if (new RegExp(`(?<![A-Za-z0-9_-])${escape(id)}(?![A-Za-z0-9_-])`, "i").test(text)) hits.push(id);
  return hits;
}

/** The files reachable from an entry through relative imports / re-exports; bare specifiers listed apart. */
export function graph(entry: string, ext: ".js" | ".d.ts"): { files: string[]; bare: string[] } {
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
