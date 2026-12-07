# tamara-voice

Tamara Voice: one voice-and-style module (catalogue, voice profile contract, engine mapping, headless UI logic) shared by the Tamara web app and call worker.

A versioned **library**, not a service: pure functions, plain TypeScript types and constants. No I/O, no network.

## What is in it today

- `src/profile/`: the **voice contract v1** (`VOICE_CONTRACT_VERSION = 1`), moved verbatim from the web app: the voice ids and genders, styles, paces, engines, `DEFAULT_VOICE`, `parseVoice`, `mergeVoice`, `paceMode`, `VOICE_STYLE_PRESETS`, `voiceContractRules()` and the `contract.json` it produces.
- `tamara-voice/public`: the tenant-safe subset (voice ids, genders, order, paces, styles), with no supplier name in it.
- `tamara-voice/contract.json`: the shared rules as plain JSON.
- `tamara-voice/catalogue` (`src/catalogue/`): the engines' voice and model constants, moved verbatim from the call worker (`DEFAULT_GEMINI_LIVE_MODEL`, `DEFAULT_GEMINI_VOICE`, `DEFAULT_GEMINI_MALE_VOICE`, `GEMINI_VOICES`, `OPENAI_TO_GEMINI_VOICE`, `OPENAI_MALE_VOICES`, `DEFAULT_GROK_VOICE_MODEL`, `OPENAI_TO_GROK_VOICE`, `GROK_VOICES`, the `RealtimeProvider` type), and the web app's default engine languages as data (`ANY_MODEL`, `DEFAULT_ENGINE_LANGUAGES`). Server / admin side: it holds the engines' real voice names, so tenant-facing code imports `tamara-voice/public` instead.
- `tamara-voice/engine` (`src/engine/`): the call worker's pure engine maps, moved verbatim: `resolveVoiceProfile`, `mapOpenAI`, `mapGemini`, `mapGrok`, `mapSession`, `profileInstructions` (incl. the `- Style: …` line), `VAD_BY_LEVEL`, `PACE_FACTOR`, `clampSpeed`, the worker's `VoiceProfile` and `DEFAULT_VOICE_PROFILE` mirror, and `resolveRealtimeProvider`, `withKeyFallback`, `openaiReasoning`, `geminiLiveOptions`, `grokOptions`, `providerLanguageWarning`.

- `tamara-voice/ui-core` (`src/ui-core/`): headless logic for the sites' screens. Today the **test microphone's state machine**: `createMicState`, `micReduce(state, event)` (pure, never throws; an event out of place returns the same state), the phases idle → asking → connecting → live (a level 0..1, elapsed / limit) → ended, the errors `refused` / `no_microphone` / `connection_lost` / `limit`, the **2-minute auto-end** (`MIC_SESSION_LIMIT_MS`), `micMessage(state)` → a message **key** + numbers (never a text: each site words the keys, so no supplier name can appear), `micClock(ms)` ("0:42"), `micSessionOpen`, `micCanStart`. No DOM, no SDK, no timer, no clock: the caller passes `now`.

```ts
import { geminiLiveOptions, mapOpenAI, resolveVoiceProfile } from "tamara-voice/engine";

const profile = resolveVoiceProfile(config.voiceProfile); // anything invalid -> today's default
const openai = mapOpenAI(profile, { model, speed, primaryLanguage, webhookMode: false });
const gemini = geminiLiveOptions({ voice, primaryLanguage }, process.env); // env is required
```

### The engine module never reads the environment

In the worker, `resolveRealtimeProvider`, `withKeyFallback`, `geminiLiveOptions` and `grokOptions` take `env` with a default of `process.env`. Here `env` is a **required** parameter: the module reads no `process.env`, does no I/O and logs nothing. A consumer passes `process.env` at its call site, which is exactly the old default.

### Gemini enums without the Gemini SDK

The worker takes `StartSensitivity`, `EndSensitivity` and `ActivityHandling` from `@google/genai`. Those enums are string-valued; `src/engine/gemini-enums.ts` holds the same members as plain constants (the golden fixture captures the SDK's values and a test compares), so the module does not depend on the SDK. The emitted values are identical; a consumer passing them to the SDK's typed options may need a cast to the SDK enum type.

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
  "tamara-voice": "github:jonathanohayon/tamara-voice#v0.2.0"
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

The golden fixtures are captured from the apps' own code: `test/fixtures/golden.json` from the web app with `scripts/capture-golden.mjs`, `test/fixtures/engine-golden.json` from the call worker (and the web app's default engine languages) with `scripts/capture-engine-golden.mjs` (see their headers). The engine capture also checks that the voice lists the worker mirrors agree with the web app's voice catalogue. All data in this repository is mock data.

## License

No license file for now.
