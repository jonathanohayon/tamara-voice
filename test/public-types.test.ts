// The public API exposes no zod type: every .d.ts reachable from the package
// exports (following its imports and re-exports) must not mention zod. Reads
// the committed dist/, which CI proves equal to a fresh build.

import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const pkg = JSON.parse(readFileSync(resolve(root, "package.json"), "utf8")) as {
  exports: Record<string, string | { types?: string }>;
};

function entryDeclarations(): string[] {
  const out: string[] = [];
  for (const target of Object.values(pkg.exports)) {
    if (typeof target === "object" && target.types) out.push(resolve(root, target.types));
  }
  return out;
}

function reachable(entries: string[]): Set<string> {
  const seen = new Set<string>();
  const queue = [...entries];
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
      if (!spec.startsWith(".")) continue; // a package: checked by name below
      const target = resolve(dirname(file), spec.replace(/\.js$/, ".d.ts"));
      assert.ok(existsSync(target), `${file} references a missing declaration ${spec}`);
      queue.push(target);
    }
  }
  return seen;
}

const ZOD = /\bzod\b|\bZod[A-Z]?\w*|\bz\.(infer|input|output)\b/;

test("the package exports point at existing declarations", () => {
  const entries = entryDeclarations();
  assert.ok(entries.length >= 2, "at least the root and ./public entries");
  for (const e of entries) assert.ok(existsSync(e), `${e} exists (run npm run build)`);
});

test("no declaration reachable from the package exports mentions zod", () => {
  const files = reachable(entryDeclarations());
  assert.ok(files.size >= 4, "index, contract, public and voice-profile declarations are walked");
  for (const file of files) {
    const text = readFileSync(file, "utf8");
    assert.doesNotMatch(text, ZOD, `${file} leaks a zod type into the public API`);
  }
});

test("the zod detector catches a leak", () => {
  assert.match('import { z } from "zod";', ZOD);
  assert.match('export declare const s: import("zod").ZodObject<{}>;', ZOD);
  assert.match("export type V = z.infer<typeof s>;", ZOD);
  assert.doesNotMatch("export type Voice = { voiceId: string };", ZOD);
});
