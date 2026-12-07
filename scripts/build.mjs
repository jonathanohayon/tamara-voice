// `npm run build`: a clean dist/ from tsc (tsconfig.build.json) plus the
// shipped contract.json. CI rebuilds and fails if the committed dist/ differs.
import { execFileSync } from "node:child_process";
import { copyFileSync, rmSync } from "node:fs";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
rmSync("dist", { recursive: true, force: true });
execFileSync(process.execPath, [require.resolve("typescript/bin/tsc"), "-p", "tsconfig.build.json"], { stdio: "inherit" });
copyFileSync("src/profile/contract.json", "dist/profile/contract.json");
console.log("dist built");
