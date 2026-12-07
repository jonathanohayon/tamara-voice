# tamara-voice

Tamara Voice: one voice-and-style module (catalogue, voice profile contract, engine mapping, headless UI logic) shared by the Tamara web app and call worker.

A versioned **library**, not a service: pure functions, plain TypeScript types and constants. No I/O, no network.

## What is in it today

- `src/profile/`: the **voice contract v1** (`VOICE_CONTRACT_VERSION = 1`), moved verbatim from the web app: the voice ids and genders, styles, paces, engines, `DEFAULT_VOICE`, `parseVoice`, `mergeVoice`, `paceMode`, `VOICE_STYLE_PRESETS`, `voiceContractRules()` and the `contract.json` it produces.
- `tamara-voice/public`: the tenant-safe subset (voice ids, genders, order, paces, styles), with no supplier name in it.
- `tamara-voice/contract.json`: the shared rules as plain JSON.

```ts
import { DEFAULT_VOICE, mergeVoice, parseVoice, type Voice } from "tamara-voice";

const r = parseVoice(stored);
if (r.ok) use(r.value);
else console.warn(r.error); // e.g. "voice.patience: Too big: expected number to be <=5"
```

## The contract version rule

- `version` in a stored voice is the contract's major version. Version 1 is frozen: no key ever changes meaning.
- A new capability is a new **optional** key in a later contract version; reading an older shape keeps today's behaviour.
- The golden fixture (`test/fixtures/golden.json`) pins v1's behaviour byte for byte. Changing it means changing the contract, which is a new version, never an edit to v1.

## zod

The module validates with **zod 4**, as its own `dependencies` entry (not a peer dependency). The public API exposes **no zod type**: the schema is internal, and consumers use `parseVoice` / `mergeVoice`, which return plain objects, and the plain `Voice` type (written out, and checked equal to the schema at compile time). So a consumer on zod 3, or on no zod at all, never touches a zod object. A test walks every `.d.ts` reachable from the package exports and fails if one mentions zod.

Validation error texts (`voice.<path>: <message>`) are zod's messages for the locked zod version.

## Consuming it

Install it as a git-tag dependency, pinned to an exact version:

```json
"dependencies": {
  "tamara-voice": "github:jonathanohayon/tamara-voice#v0.1.0"
}
```

The built `dist/` is committed, so consumers need no build step. CI proves the committed `dist/` equals a fresh build.

Tags (`vX.Y.Z`) are cut by the maintainer on `main` after a merge, never from a branch.

## Development

Node 22 or newer. Use npm 10.9.9 for installs and the lock file:

```sh
npx -y npm@10.9.9 ci
npx tsc --noEmit                  # the whole project, tests included
npm test                          # node:test, run through tsx
npm run build                     # clean dist/ from tsc + contract.json; commit the result
```

CI runs the type check, the tests under `TZ=Asia/Jerusalem` and `TZ=UTC`, and the dist check (a fresh build must equal the committed `dist/`).

The golden fixture is captured from the web app's own code with `scripts/capture-golden.mjs` (see its header). All data in this repository is mock data.

## License

No license file for now.
