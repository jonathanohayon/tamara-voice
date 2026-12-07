// The package's `exports` map: every entry carries a "default" condition next
// to "import" (same ESM file), so a standard resolver that does not use the
// "import" condition (e.g. a CommonJS-style resolution, or a test runner's
// loader) finds each entry without a shim. Resolution is done by a plain
// `node` child process through the package's own name (self-reference), so it
// exercises Node's real exports resolver, not tsx's hooks.

import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const pkg = JSON.parse(readFileSync(resolve(root, "package.json"), "utf8")) as {
  name: string;
  exports: Record<string, unknown>;
};

type Entry = { types?: string; import?: string; default?: string };

test("every exports entry has a 'default' condition, equal to its 'import', in the order types, import, default", () => {
  const entries = Object.entries(pkg.exports);
  assert.ok(entries.length >= 8);
  for (const [key, value] of entries) {
    assert.equal(typeof value, "object", `${key}: a conditions object`);
    const e = value as Entry;
    assert.equal(typeof e.default, "string", `${key}: has "default"`);
    if (e.import !== undefined) assert.equal(e.default, e.import, `${key}: "default" is the same file as "import"`);
    const order = Object.keys(e);
    assert.deepEqual(order, ["types", "import", "default"].filter((c) => c in e), `${key}: condition order`);
    assert.equal(order.at(-1), "default", `${key}: "default" last`);
  }
});

test("every entry resolves via the 'import' condition and via the 'default' condition alone, to the same existing file", () => {
  const specifiers = Object.keys(pkg.exports).map((k) => (k === "." ? pkg.name : `${pkg.name}/${k.slice(2)}`));
  // import.meta.resolve uses the conditions ["node", "import"]; require.resolve
  // uses ["node", "require"]: no entry has "require", so only "default" can match.
  const script = `
    import { createRequire } from "node:module";
    import { fileURLToPath } from "node:url";
    const require = createRequire(${JSON.stringify(resolve(root, "package.json"))});
    const out = {};
    for (const s of ${JSON.stringify(specifiers)}) {
      let viaImport = null, viaDefault = null;
      try { viaImport = fileURLToPath(import.meta.resolve(s)); } catch (e) { viaImport = "ERR " + e.code; }
      try { viaDefault = require.resolve(s); } catch (e) { viaDefault = "ERR " + e.code; }
      out[s] = { viaImport, viaDefault };
    }
    process.stdout.write(JSON.stringify(out));
  `;
  const raw = execFileSync(process.execPath, ["--input-type=module", "-e", script], { cwd: root, encoding: "utf8", env: { ...process.env, NODE_OPTIONS: "" } });
  const got = JSON.parse(raw) as Record<string, { viaImport: string; viaDefault: string }>;
  assert.deepEqual(Object.keys(got), specifiers);
  for (const [key, value] of Object.entries(pkg.exports)) {
    const s = key === "." ? pkg.name : `${pkg.name}/${key.slice(2)}`;
    const want = resolve(root, (value as Entry).default!);
    assert.equal(got[s]!.viaImport, want, `${s} via import`);
    assert.equal(got[s]!.viaDefault, want, `${s} via default`);
    assert.ok(existsSync(want), `${s}: ${want} exists`);
  }
});
