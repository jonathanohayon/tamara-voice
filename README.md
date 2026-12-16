# tamara-voice

Tamara Voice: one voice-and-style module (catalogue, voice profile contract, engine mapping, headless UI logic) shared by the Tamara web app and call worker.

A versioned **library**, not a service: pure functions, plain TypeScript types and constants. No I/O, no network.

## What is in it today

- `src/profile/`: the **voice contract v1** (`VOICE_CONTRACT_VERSION = 1`), moved verbatim from the web app: the voice ids and genders, styles, paces, engines, `DEFAULT_VOICE`, `parseVoice`, `mergeVoice`, `paceMode`, `VOICE_STYLE_PRESETS`, `voiceContractRules()` and the `contract.json` it produces; and the **voice contract v2** (style sliders, `sampleStyle`, language, the tenant validator: see below).
- `tamara-voice/public`: the tenant-safe subset (voice ids, genders, order, paces, styles, and v2's slider stops, preset pairs, call languages, `isPresetMode`, `displayedStyle`), with no supplier name in it.
- `tamara-voice/contract.json`: the shared rules as plain JSON.
- `tamara-voice/catalogue` (`src/catalogue/`): the engines' voice and model constants, moved verbatim from the call worker (`DEFAULT_GEMINI_LIVE_MODEL`, `DEFAULT_GEMINI_VOICE`, `DEFAULT_GEMINI_MALE_VOICE`, `GEMINI_VOICES`, `OPENAI_TO_GEMINI_VOICE`, `OPENAI_MALE_VOICES`, `DEFAULT_GROK_VOICE_MODEL`, `OPENAI_TO_GROK_VOICE`, `GROK_VOICES`, the `RealtimeProvider` type), and the web app's default engine languages as data (`ANY_MODEL`, `DEFAULT_ENGINE_LANGUAGES`), and the models' public names and the offered models (`MODEL_DISPLAY`, `modelDisplay`, `OFFERED_MODELS`, `offeredModels`, and the default OpenAI model rule `LEGACY_DEFAULT_OPENAI_MODEL`, `isDefaultOpenaiModel`, `resolveOpenaiModel`: see below). Server / admin side: it holds the engines' real voice names, so tenant-facing code imports `tamara-voice/public` instead.
- `tamara-voice/engine` (`src/engine/`): the call worker's pure engine maps, moved verbatim: `resolveVoiceProfile` (with `SPEAKING_STYLE_MAX` / `ADMIN_STYLE_MAX`, see below), `mapOpenAI`, `mapGemini`, `mapGrok`, `mapSession`, `profileInstructions` (incl. the `- Style: …` line), `VAD_BY_LEVEL`, `PACE_FACTOR`, `clampSpeed`, the worker's `VoiceProfile` and `DEFAULT_VOICE_PROFILE` mirror, and `resolveRealtimeProvider`, `withKeyFallback`, `openaiReasoning`, `geminiLiveOptions`, `grokOptions`, `providerLanguageWarning`.

- `tamara-voice/ui-core` (`src/ui-core/`): headless logic for the sites' screens. Today the **test microphone's state machine**: `createMicState`, `micReduce(state, event)` (pure, never throws; an event out of place returns the same state), the phases idle → asking → connecting → live (a level 0..1, elapsed / limit) → ended, the errors `refused` / `no_microphone` / `connection_lost` / `limit`, the **2-minute auto-end** (`MIC_SESSION_LIMIT_MS`), `micMessage(state)` → a message **key** + numbers (never a text: each site words the keys, so no supplier name can appear), `micClock(ms)` ("0:42"), `micSessionOpen`, `micCanStart`. No DOM, no SDK, no timer, no clock: the caller passes `now`.
  The **« Voix et style » block** is a SEPARATE subpath, `tamara-voice/ui-core/voice-style` (`voice-style.ts`), because it reads and writes through the contract (zod, the catalogue): `tamara-voice/ui-core` stays the mic machine only, light and tenant-safe, importing nothing but `./mic`. It holds: `styleControls(engine, viewer, opened)` (speed only on an engine with a native speed; warmth / emotion hidden from tenants until opened per engine, shown to admins with `inTest`; a control an engine does not honour is absent; unknown engine / viewer = nothing). **Every ui-core function takes a RESOLVED engine** (`openai` / `gemini` / `xai`, the engine the calls run on): `"auto"` must be resolved by the caller, and `"auto"`, a missing or an unknown engine shows nothing and writes nothing (`styleControls` → `[]`, `editScale` → `null`, `callLanguages` → no language offered), `scaleState(stored, key)` → `{ stop, isDefault, fromPreset }` (read through `parseVoiceV2` + `displayedStyle`; a preset is never « par défaut »; a setting the call takes from a kept marker, absent itself with `presetSpeed` for the speed or `presetTone` for warmth / emotion, shows what the call does: the preset's stop, `isDefault: false`, `fromPreset: true`; a setting with its own stop, or a speed with a kept v1 pace, shows as before), `editScale(stored, key, stop, viewer, engine, opened?)` → the next stored voice, **delegated** to the contract (`applyTenantVoiceEdit` / `mergeVoiceV2`, passing `styleControls(engine, viewer, opened)` as `visibleControls`: a hidden control is never written), `callLanguages(engine, voiceId, catalogue, accountLanguage?)` → the languages both the engine and the voice speak, and the default; message keys `VOICE_STYLE_MESSAGE_KEYS`, `STYLE_SCALE_KEYS`.
  The **style scales for browser code** are a third subpath, `tamara-voice/ui-core/scale` (`scale.ts`): **no supplier name, no engine, no model or voice id, no voice table and no zod anywhere in its import graph** (it reaches only `profile/style`, `profile/presets` and `profile/style-edit`; a test walks the BUILT graph from `dist/ui-core/scale.js` and its `.d.ts`, with a forbidden list derived from the catalogue itself). It exports `scaleState(stored, key)`, `editScale(stored, key, stop, visibleControls)`, `scaleStateOf(styleVoice, key)`, `readStyleVoice(stored)`, `isStyleKey`, the stops (`STYLE_STOPS`, `STYLE_MIDDLE_STOP`, `STYLE_SETTINGS`), the preset stops (`STYLE_PRESET_STOPS`, `VOICE_STYLES`, `DEFAULT_VOICE_STYLE`), `displayedStyle`, `isPresetMode`, and the message keys (`VOICE_STYLE_MESSAGE_KEYS`, `STYLE_SCALE_KEYS`), with their types. The engine is **not** an input: the caller passes `visibleControls`, the keys of the controls its screen shows, computed by the server with `styleControls(engine, viewer, opened)` (from `ui-core/voice-style`). It reads and returns the **style keys only** (`sampleStyle`, `style`, `pace`, `presetSpeed`, `presetTone`, the contract's canonical form): `editScale` returns the style keys the server's write stores, never the whole voice, and a voice refused only for another key still shows its scales (the server's `parseVoiceV2` is the full read; an admin's speed edit also clears `advanced.speed`, which the server's write does). The rules are not copied: `src/profile/style-edit.ts` holds the slider edit rule and the rules between the style keys, and the contract (`parseVoiceV2`, `mergeVoiceV2`, `applyTenantVoiceEdit`) runs them too; a test checks both entries equal, byte for byte, over a large table of stored voices × key × stop × visible controls.

```ts
import { geminiLiveOptions, mapOpenAI, resolveVoiceProfile } from "tamara-voice/engine";

const profile = resolveVoiceProfile(config.voiceProfile); // anything invalid -> today's default
const openai = mapOpenAI(profile, { model, speed, primaryLanguage, webhookMode: false });
const gemini = geminiLiveOptions({ voice, primaryLanguage }, process.env); // env is required
```

`resolveVoiceProfile` caps the served `speakingStyle` at `SPEAKING_STYLE_MAX` = `ADMIN_STYLE_MAX` (300, the admin's own free text, capped by the web) + 1 + `MAX_MODULE_STYLE_LENGTH` (the module's own longest text: the longest `styleInstructions` over every engine + 1 + the longest `languageInstructions`, **computed** from the module's sentences, never typed by hand). The module's own sentences are never cut; only the admin's text is capped.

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

## Contract v2: style and language

v1 is unchanged (its golden still passes byte for byte).

**THE rule of v2: a setting changes on a call only when its own control was edited.** Storing a v1 voice as v2 (any save) changes nothing a caller hears. A save that touches only the voice id, the language, the engine or the model changes nothing else a caller hears. A v1 pace keeps today's words and factor until the speed slider itself is edited. A preset keeps its text until one of its sliders is edited. **A control the customer cannot see was not edited by them**: where a control is hidden, by the engine (the speed on gemini / xai, which have no native speed) or by the rollout gate (warmth / emotion until opened), an edit of another slider leaves the hidden control's stop absent and keeps the preset's own words for it (e.g. dynamic's « Speak at a brisk pace. » on gemini / xai; its tone text for a tenant on openai who moves the speed with warmth / emotion not yet opened); the hidden stop is written only by an edit of that control itself, on a screen that shows it. A test checks it as a matrix: every stored shape (v1 with every pace × every preset, v2 shapes incl. preset mode and a kept preset speed) × every single-field tenant edit × every engine, each edit made with that engine's visible controls, with the rollout gate open and closed. Every other line of the instructions, and the speed factor, are byte-identical before and after.

v2 (`VOICE_CONTRACT_VERSION_V2 = 2`, `VoiceV2`, `DEFAULT_VOICE_V2`) adds, all **optional**, absent = today's behaviour:

- `style: { speed?, warmth?, emotion? }`: three sliders, integer stops `0`-`4`. The middle stop `2` is today's behaviour and is stored **absent**: a write of `2` removes the key, and an empty `style` is dropped. `style.speed` and v1's `pace` are one setting: `very_slow` / `slow` / `normal` / `fast` / `very_fast` = stops `0` / `1` / `2` / `3` / `4` (`PACE_TO_SPEED_STOP`, `SPEED_STOP_TO_PACE`).
- `pace`: a v1 pace (never `normal`) **kept** from a v1 voice until the speed slider is edited. While it is there, the call keeps today's pace words and factor, and the speed slider shows its stop. It is read-only (no write names it) and never stored together with `style.speed`. Editing the speed slider (to a value other than the one shown) replaces it with `style.speed`.
- `sampleStyle`: v1's `style` preset enum, renamed. Read-only for tenants.
- `presetSpeed`: an old preset with a speed of its own (`dynamic` or `calm`, `SPEED_PRESETS`) whose **speed is kept** after the preset was dropped by an edit made on an engine that hides the speed control. The call keeps that preset's own speed: its words on gemini / xai (`presetSpeedWords`, derived from `VOICE_STYLE_PRESETS`), its factor on openai; the speed slider shows the preset's speed stop. Read-only (no write names it), never stored with an old preset (`sampleStyle` is then `"warm"`); editing the speed slider, or an admin picking a preset, removes it. A kept v1 `pace` may stay beside it (both were heard before the drop).
- `presetTone`: the same for the **tone**: an old preset with a tone of its own (`professional`, `dynamic`, `calm`, `TONE_PRESETS`) whose warmth / emotion text is kept after the preset was dropped by a speed edit while warmth / emotion were hidden (the rollout gate). The call keeps that preset's tone words (`presetToneWords`: its text without its speed words); the warmth / emotion sliders show the preset's stops. Read-only, never stored with an old preset nor with `style.warmth` / `style.emotion`. A preset's tone is ONE text for warmth and emotion, so the first warmth or emotion edit (once shown) writes **both** tone stops (the edited one and the shown value) and removes it; an admin picking a preset removes it too.
- `language: { preferred?, adapt? }`: `preferred` is one of `fr`, `en`, `he`, `es`, `ar`, `ru` (`CALL_LANGUAGES`); absent = "auto" (no preferred language). `adapt` is admin-only (adapt = `!languageLock`) and has no effect on the text in v0.3.0: the admin's `languageLock` is the only thing that stops the adaptation.

**The languages a call can start in: `CALL_START_LANGUAGES`** (`fr`, `he`, `en`), with `isCallStartLanguage(x)` and the type `CallStartLanguage`, exported by `tamara-voice/catalogue` (the call worker) and re-exported by `tamara-voice/public` (tenant code: language codes only, no supplier data). It is the ONE set shared by the web app and the worker. **Rule: the select never offers a language the worker refuses; adding one = a worker change + this constant** (`es`, `ar`, `ru` come later, after a worker change and a by-ear check). ui-core's `callLanguages` offers only these (in `CALL_LANGUAGES` order). It restricts the **offer** only: `parseVoiceV2` still accepts every `CALL_LANGUAGES` value, so a stored `es` / `ar` / `ru` stays readable (no data refusal).


**The realtime models' public names: `MODEL_DISPLAY`** (model id, exactly as the call sends it → `{ engine, supplier, name, version }`) and `modelDisplay(modelId)` → `{ label, known }`, label = `${supplier} ${name} ${version}`. Exported by `tamara-voice/catalogue` only. **Server-only: never import the catalogue in browser code**; the server computes the label and sends it. **Rule: an id without an entry is shown as its RAW id** (`known: false`; a non-string gives `""`), never under a guessed name.

| Model id | Engine | Label |
| --- | --- | --- |
| `gpt-realtime-2` | openai | OpenAI GPT Realtime 2 |
| `gpt-realtime-2.1` | openai | OpenAI GPT Realtime 2.1 |
| `gpt-realtime-2.1-mini` | openai | OpenAI GPT Realtime 2.1 mini |
| `gpt-realtime-1.5` | openai | OpenAI GPT Realtime 1.5 |
| `gpt-realtime-mini` | openai | OpenAI GPT Realtime mini |
| `gemini-3.8-live` | gemini | Google Gemini Live 3.8 |
| `grok-voice-3.0` | xai | xAI Grok Voice 3.0 |
| `gpt-live-1.1` | openai_live | OpenAI GPT-Live 1.1 |

The ids are the ones the module, the web app and the call worker serve (the catalogue's defaults, the web app's engine models and admin options, the worker's rate rows); a test lists them with their source lines.

**The models offered to a developer: `OFFERED_MODELS`** (engine → a LIST of model ids) and `offeredModels(engine)` (a fresh array; `[]` for an unknown engine). Today: openai `["gpt-realtime-2.1"]`, xai `["grok-voice-3.0"]`, gemini `[]` (hidden while experimental), openai_live `[]` (admin-only). Rule: one model per supplier, the supplier's latest model validated on calls, always an explicit id (never a `latest` alias), changed by a release, never by an env. Callers never assume one entry per engine. **To offer another model: add its `MODEL_DISPLAY` row and set it in `OFFERED_MODELS`** (+ the engine-languages table if its languages differ). A test checks every offered id has an entry for the same engine.

**The default OpenAI model: one rule.** A stored OpenAI model value means "the default" when it is null, undefined, empty or whitespace-only, or equal to `LEGACY_DEFAULT_OPENAI_MODEL` (`"gpt-realtime-2"`): a stored value equal to this id means "the default" (it was the column default), so it follows the offered latest. Any other id is an explicit choice and is honoured, even an id without a `MODEL_DISPLAY` row.

- `isDefaultOpenaiModel(id)`: `true` for the default values above, `false` otherwise.
- `resolveOpenaiModel(id)`: `offeredModels("openai")[0]` when `isDefaultOpenaiModel(id)`, otherwise `id` exactly as given (not trimmed). It **throws** when the default is asked for and no OpenAI model is offered; consumers that must not fail a call catch it and fall back themselves (fail open).

Every other key is v1's, with v1's meaning and validation.

- `parseVoiceV2(raw)`: strict read of a stored voice, **v1 or v2**, as v2 (unknown keys refused; the result is canonical). A v1 shape reads as v2 with `sampleStyle` = its `style`, its pace kept as `pace`, and no style stop or language (`voiceV1ToV2`).
- `toVoiceV1(v2)`: the v1-compatible reading for a consumer that knows only v1 (`style` = `sampleStyle`, `pace` = the kept pace, else from `style.speed`; warmth, emotion and language have no v1 form and reach a call only through the instruction builder). `toVoiceV1(voiceV1ToV2(v))` equals `v` for every v1 voice.
- `mergeVoiceV2(stored, patch)`: an **admin** write. `style`, `language` and `advanced` merge key by key; a stop of `2` removes its key; `language.preferred: "auto"` removes the preferred language; every key the write does not name is kept. As v1's pace rule, writing `style.speed` clears `advanced.speed` unless the same write sets one. Picking an old preset (`sampleStyle` other than the default) clears the three stops (back to preset mode).

### The tenant validator

`applyTenantVoiceEdit(stored, tenantBody, options?)`: the server re-reads `stored` (v1 or v2) and **overlays only** the tenant keys (`TENANT_VOICE_KEYS`): `voiceId`, `style` (speed / warmth / emotion), `language.preferred`, `engine`, `model` (= `advanced.model`). Every admin key (`VOICE_V2_ADMIN_KEYS`: patience, barge-in, key terms, pronunciations, noise reduction, language lock, and every `advanced` key but the model, incl. `speakingStyle` and `advanced.speed`) comes from `stored`.

- A body carrying **any other key** (an admin key, `language.adapt`, `sampleStyle`, `version`, an unknown key) is **refused as a whole**, even when the value equals the stored one: nothing is written, the stored voice stands. One rule, no silent partial save.
- No free text from a tenant: `voiceId` must be a voice of the table; `model` must be `null` (the default) or a model offered for the effective engine (`options.models`, plus the engine's catalogue default); a language or a stop outside its list is refused.
- An engine change without a model resets the model to the new engine's default. A tenant's speed never clears the admin's `advanced.speed`.
- A final check refuses the result if any admin key differs from `stored`.
- `options.visibleControls`: the style controls the tenant's screen **shows** on the edit's engine: pass the keys of ui-core's `styleControls(engine, viewer, opened)` (the one per-engine source; `editScale` does it). Absent = all three shown (the rule as released in v0.3.0). An edit of a hidden control (a value other than the one shown) is refused, and the preset rule leaves every hidden control absent (below). `mergeVoiceV2(stored, patch, { visibleControls })` takes the same option for an admin's slider edit.

### The preset rule

An account still on an old preset (`sampleStyle` other than the default `"warm"`, and neither warmth nor emotion set) is in **preset mode** (`isPresetMode`):

- the sliders **show** the preset's stops (`displayedStyle`, `STYLE_PRESET_STOPS`, as speed / warmth / emotion): professional = 2 / 1 / 1, dynamic = 3 / 3 / 3, calm = 1 / 3 / 1 (dynamic and calm carry a pace). A stored v1 pace shows in place of the preset's speed. The default `"warm"` has an empty text: all three stops absent, never preset mode;
- the instruction text and the speed factor are the preset's, **byte-identical** to `VOICE_STYLE_PRESETS`;
- the **first edit of any slider** (a value different from what the sliders show) writes **all three** stops (the edited ones, and the shown values for the others) and **drops** the preset (`sampleStyle` back to `"warm"`): from then on the text is the stop sentences, and the stop's speed factor replaces the preset's. A write equal to what the sliders show keeps the preset. A kept v1 pace stays (today's words) unless the speed slider is the one edited.
- **on an engine that hides the speed** (`visibleControls` without `speed`): the first warmth / emotion edit writes warmth and emotion only (the edited one, and the preset's value for the other); the speed stays as stored (absent) and a preset with a speed of its own leaves `presetSpeed`, so the speed part of the call (the preset's speed words, a kept pace, the factor) is byte-identical before and after.
- **while warmth / emotion are hidden** (the rollout gate, e.g. a tenant on openai): the first speed edit writes the speed only; warmth / emotion stay absent and the preset's tone is kept as `presetTone`, so the tone part of the call (the preset's tone words) is byte-identical before and after.

### The instruction builder (`tamara-voice/engine`)

- `styleInstructions(profile, engine)`: the diction text, one fixed sentence per set warmth / emotion stop (`STYLE_SENTENCES`), joined by a space; in preset mode the preset's text (the `openai` column of `VOICE_STYLE_PRESETS`, on every engine since v0.6.0); a kept `presetTone` is that preset's tone words. **Since v0.6.0 the speed is never in this text.** Nothing set = `""` (today).
- `styleSpeedFactor(profile, engine)`: since v0.6.0, always 1 (kept exported).
- `languageInstructions(profile)`: since v0.6.0, always `""` (kept exported); the rule is `languageRule()` in the prompt's language block.
- `callStyle(stored, engine)`: the style of a call from a **stored** voice: the text, a factor of 1, and the **pace** = the ONE speed carrier (5 values = speed stops 0..4): the slider's stop, else a kept v1 pace, else a kept `presetSpeed`, else (preset mode) the preset's stop. The worker maps it per engine with `speedFor()`. Unreadable = today's default (fail-open).

The v2 golden (`test/fixtures/v2-golden.json`, from `scripts/capture-v2-golden.mjs`; v0.5.0's kept as `v2-golden-v050.json`, and a test bounds the diff to the documented paths) pins every stop × setting × engine, the presets (untouched, the first edit writing all three stops, and the same edits with the speed hidden and with warmth / emotion hidden), the tenant-validator cases, the languages and `callStyle` for v1, the same voice stored as v2, and after a speed edit; `test/voice-contract-v2.test.ts` checks the properties it must hold.

## The contract version rule

- `version` in a stored voice is the contract's major version. Version 1 is frozen: no key ever changes meaning.
- A new capability is a new **optional** key in a later contract version; reading an older shape keeps today's behaviour.
- The golden fixture (`test/fixtures/golden.json`) pins v1's behaviour byte for byte. Changing it means changing the contract, which is a new version, never an edit to v1.

## zod

The module validates with **zod 4**, as its own `dependencies` entry (not a peer dependency). The public API exposes **no zod type**: the schema is internal, and consumers use `parseVoice` / `mergeVoice`, which return plain objects, and the plain `Voice` type (written out, and checked equal to the schema at compile time). So a consumer on zod 3, or on no zod at all, never touches a zod object. A test walks every `.d.ts` reachable from the package exports and fails if one mentions zod.

Validation error texts (`voice.<path>: <message>`) are zod's messages for the locked zod version.

## Consuming it

Depend on the **release asset** of an exact version (never the `github:` shorthand or `git+https`: npm writes those as `git+ssh` in the lock, which fails a build with no SSH key):

```json
"dependencies": {
  "tamara-voice": "https://github.com/jonathanohayon/tamara-voice/releases/download/vX.Y.Z/tamara-voice-X.Y.Z.tgz"
}
```

The lock then pins the asset's `integrity`. The built `dist/` is committed, so consumers need no build step. CI proves the committed `dist/` equals a fresh build.

Tags (`vX.Y.Z`) are cut by the maintainer on `main` after a merge, never from a branch; each release attaches `npm pack`'s output at the tag, and a released asset is never replaced (a fix is a new version).

## Changes in v0.6.0 (voice v2)

**Call path.** Release order: tamara-voice → worker → web (a new web with an old worker is never shipped: the old worker reads a 5-value pace's ends as `normal`).

- **Speed, per engine** (`./speed.ts`, the bands as named constants in ONE place): `SPEED_BY_ENGINE` (Grok `GROK_SPEED_BY_STOP` 0.85 / 0.93 / 1.0 / 1.10 / 1.20; OpenAI `OPENAI_SPEED_BY_STOP` 0.90 / 0.95 / 1.0 / 1.05 / 1.10 inside `OPENAI_SPEED_BAND` [0.90, 1.10]; gemini / openai_live `null`), `PACING_SENTENCES` (block A, fr / en / he, stops 0 / 1 / 3 / 4), `PACING_WORD_ENGINES`, `speedFor(engine, stop, lang)`, `clampOpenaiSpeed`, `paceStop`. `VoiceProfile.pace` takes the 5 values. `mapOpenAI`: `clampOpenaiSpeed(base × the stop's speed)`; `mapGrok` sends `speed` at stops 0 / 1 / 3 / 4 only (never × the base; NO key at the middle stop, so Grok's payload there is v0.5.0's byte for byte); `profileInstructions` writes the pacing sentence in the call language on openai / gemini / openai_live. **Stop 2 sends no sentence and the neutral speed: byte-identical** (tests replay v0.5.0's capture).
- **Legacy custom speeds (audible change):** an OpenAI account with an admin custom speed outside [0.90, 1.10] is now served the clamped value (the stored value is kept). Number of affected accounts: **unknown** (this package cannot count accounts without a production read).
- **Language rule** (`./wording.ts`): `languageRule({ call, supported, lock, lang })` = block B rendered in `lang` (the prompt's language), naming the supported languages; the lock variant carries the « tell them once » sentence; `LANGUAGE_NAMES`, `geminiLockLine(call)`. The worker's lock line is block B's lock (+ Google's capitals line on Gemini only), in `ctx.promptLanguage` ?? the call language. `languageInstructions()` returns `""`; `MAX_LANGUAGE_INSTRUCTIONS_LENGTH` pinned at 113.
- **Holding phrase** (block C): `HOLDING_PHRASES`, `holdingPhrase(lang, gender)` (Hebrew by the voice's gender), `holdingLine(engine, lang, gender)` (GPT-Live: a delegation policy), `SLOW_TOOLS`, `FILLERS_OFF(_WITH_HOLDING)`. Emitted only with `MapContext.slowTools` (new, optional; plus `voiceGender`, `promptLanguage`). `openaiVoiceGender(voice)`.
- **Turn timing:** `OPENAI_VAD_BY_LEVEL` (prefix 300 at every level), `GEMINI_VAD_BY_LEVEL` (silence 800 / 700 / 600 / 550 / 500), `LEGACY_VAD_BY_LEVEL` (v0.5.0's table, Grok only; `VAD_BY_LEVEL` kept as its deprecated alias).
- **Turn controls** (`tamara-voice/ui-core/voice-style`): `turnControls(engine)` / `TURN_CONTROLS`: Grok hides patience; GPT-Live hides patience, barge-in and min interruption; unknown → all shown. The speed control now shows on openai, gemini and xai.
- **Grok native:** `grokNative(p, ctx)` → `{ replace?, transcription: { language_hint?, keyterms? }, promptPronunciations }`; on xai, `profileInstructions` lists only the pronunciations `replace` cannot carry. **The worker must send `replace`** (else those pronunciations are lost on Grok).
- **GPT-Live voices by language:** `GPT_LIVE_VOICES` += brise, sillage; `GPT_LIVE_VOICE_BY_LANGUAGE` (fr → brise / sillage by gender); `gptLiveOptions(cfg: { voice, primaryLanguage }, env)`; en byte-identical.
- **Gemini 4 Live:** `DEFAULT_GEMINI_LIVE_MODEL = 'gemini-4-live'` (`PREVIOUS_GEMINI_LIVE_MODEL` keeps 3.8's display row); `geminiLiveOptions` adds `contextWindowCompression` (`GEMINI_CONTEXT_COMPRESSION`) and defaults to 150 / 600.
- **Style:** `presetColumn()` is `'openai'` on every engine; `styleSpeedFactor` 1; `NATIVE_SPEED_ENGINES`, `SPEED_STOP_FACTOR`, `PACE_FACTOR`, `clampSpeed` kept, deprecated.
- **Caps never shrink:** `SPEAKING_STYLE_MAX = max(computed, 678)` (`V050_SPEAKING_STYLE_MAX`).

## Changes in v0.5.0

- **A fourth engine, `openai_live`: OpenAI GPT-Live** (a separate API from the Realtime models, full duplex). ADMIN-ONLY and never a default: `OFFERED_MODELS.openai_live` is `[]`; its languages are fr / en only (`DEFAULT_ENGINE_LANGUAGES.openai_live`), so a Hebrew account falls back through the caller's language guard; `providerLanguageWarning("openai_live", "he")` warns.
- **`tamara-voice/catalogue`:** `DEFAULT_GPT_LIVE_MODEL` (`gpt-live-1.1`, with its `MODEL_DISPLAY` row), `GPT_LIVE_VOICES` (the names LiveKit's GPT-Live typings suggest: beacon, cedar, cinder, marin, stone, vesper), `DEFAULT_GPT_LIVE_VOICE` (marin), `DEFAULT_GPT_LIVE_MALE_VOICE` (cedar), `OPENAI_TO_GPT_LIVE_VOICE` (marin and cedar keep their voice; other OpenAI voices go by gender).
- **`tamara-voice/engine`:** `resolveRealtimeProvider` parses `openai_live`; `withKeyFallback` needs `OPENAI_API_KEY` for it (missing → OpenAI); `gptLiveOptions(cfg, env)` → `{ model, voice, apiKey? }` (env overrides `GPT_LIVE_MODEL`, `GPT_LIVE_VOICE`); `resolveVoiceProfile` reads `voiceOverrides.openai_live`; `presetColumn(engine)`: GPT-Live has no native speed and reads the speed-in-words column of `VOICE_STYLE_PRESETS` (xai's; gemini's holds the same words), so its style text equals Grok's.
- **Nothing changes for the other engines.** The voice contract (v1 / v2, `contract.json`, its presets) is unchanged: GPT-Live is not a tenant voice engine. Every captured golden case replays byte-identically; the one addition to the captured catalogue is the GPT-Live row of `DEFAULT_ENGINE_LANGUAGES` (a test checks it is exactly that row). `SPEAKING_STYLE_MAX` is unchanged (678).
- **For consumers:** `RealtimeProvider` gains `'openai_live'`, so an exhaustive `Record<RealtimeProvider, …>` or `switch` in your code fails to compile until it handles it. That is on purpose: decide what GPT-Live does there.

## Changes in v0.4.5

- **`LEGACY_DEFAULT_OPENAI_MODEL`, `isDefaultOpenaiModel`, `resolveOpenaiModel`** in `tamara-voice/catalogue` (server-only, next to `OFFERED_MODELS`): one rule for the default OpenAI model (above). An empty value or the legacy default id follows the offered latest; any other id is kept as is. `resolveOpenaiModel` throws when no OpenAI model is offered.
- `tamara-voice/catalogue` now lists `models.js`'s exports by name (same names as before, plus the three above). No other entry changes; no data changes.

## Changes in v0.4.4

- **`OFFERED_MODELS.openai`** is now `["gpt-realtime-2.1"]` (was `["gpt-realtime-2"]`): the supplier's latest model validated on calls. xai and gemini are unchanged.
- The rule is written above `OFFERED_MODELS` and tested: one model per supplier, an explicit id with a `MODEL_DISPLAY` row, never a `latest` alias, changed by a release, never by an env.
- Data only: no other export changes.

## Changes in v0.4.3

- **`MODEL_DISPLAY` / `modelDisplay`** in `tamara-voice/catalogue`: the realtime models' public names and versions (table above); an unknown id is shown raw. Server-only.
- **`OFFERED_MODELS` / `offeredModels`** in `tamara-voice/catalogue`: per engine, the list of model ids offered to a developer; offering another model is a data change.
- No other entry changes: `tamara-voice/public`, `tamara-voice/ui-core` and `tamara-voice/ui-core/scale` export none of these, and a test walks their built graphs to check they still name no supplier, model id or display name.

## Changes in v0.4.2

- **`tamara-voice/ui-core/scale`**: a supplier-free browser entry for the style scales (above). `ui-core/voice-style` is unchanged for its callers: same names, same results; its `scaleState` now reads through `parseVoiceV2` then the scale entry's `scaleStateOf`, and its message keys are the scale entry's (the same objects).
- **One rule, two entries.** The slider edit rule and the rules between the style keys moved verbatim from `contract-v2.ts` into `src/profile/style-edit.ts` (no supplier name, no zod); the contract calls it, so its writes, its error texts and the goldens are unchanged.
- `VOICE_PACES`, `VOICE_STYLES`, `DEFAULT_VOICE_STYLE` (and their types) now live in `src/profile/presets.ts`, an import-free leaf; `tamara-voice/public` and the root re-export them unchanged.

## Changes in v0.4.1

- **The module's own style sentences are never cut.** `resolveVoiceProfile` used to keep only 300 characters of the served `speakingStyle`, which the web builds as [`styleInstructions`, `languageInstructions`, the admin's text] joined by a space: on gemini / xai, three sliders off the middle plus a language already pass 300, so the cut chopped the module's sentences. The cap is now `SPEAKING_STYLE_MAX` = `ADMIN_STYLE_MAX` + 1 + `MAX_MODULE_STYLE_LENGTH` (678 with today's sentences; `maxStyleInstructionsLength(engine)`: openai 160, gemini / xai 263; `MAX_LANGUAGE_INSTRUCTIONS_LENGTH` 113). The 300 cap is the admin's text only: the web caps it with `ADMIN_STYLE_MAX`.
- A value of at most 300 characters (every value stored before) reads byte-identically to v0.4.0. The engine golden's one 310-character row is now kept whole (the test documents that single divergence from the worker's capture).
- **Rollout:** the worker must run ≥ v0.4.1 before any tenant can set three sliders and a language.
- **`CALL_START_LANGUAGES` (`fr`, `he`, `en`)**, exported by `tamara-voice/catalogue` and `tamara-voice/public`, with `isCallStartLanguage`: the languages a call can start in. ui-core's `callLanguages` now offers only these (`es` / `ar` / `ru` are no longer offered); `defaultLanguage` is one of the offered or null. The v2 contract is unchanged: a stored `es` / `ar` / `ru` still parses.

## Changes in v0.4.0

- **A hidden control stays absent.** `applyTenantVoiceEdit` / `mergeVoiceV2` take `options.visibleControls` (the keys of ui-core's `styleControls(engine, viewer, opened)`): an edit of a hidden control is refused; dropping a preset leaves every hidden stop absent, and read-only markers keep the preset's words for them: `presetSpeed` (speed hidden by the engine) and `presetTone` (warmth / emotion hidden by the rollout gate). The first tone edit writes both tone stops (the second at the value shown).
- **⚠️ Rollout order:** `presetSpeed` / `presetTone` are new keys that a v0.3.0 reader refuses (it falls back to the default voice). **No v2 voice may be written until every reader (web and worker) runs ≥ v0.4.0.**
- **A resolved engine only (ui-core).** `editScale(stored, key, stop, viewer, engine, opened?)` requires `viewer` and `engine`; `"auto"`, a missing or an unknown engine → `editScale` null, `styleControls` `[]`, `callLanguages` `{ offered: [], defaultLanguage: null }`. Pass the engine the calls run on.
- **`scaleState()`** shows the value the call uses when a marker carries it: `{ stop: <the preset's>, isDefault: false, fromPreset: true }`.
- **Exports:** every entry has a `default` condition (the same ESM file as `import`), so standard resolvers need no shim.

## Development

Node 22 or newer. Use npm 10.9.9 for installs and the lock file:

```sh
npx -y npm@10.9.9 ci
npx tsc --noEmit                  # the whole project, tests included
npm test                          # node:test, run through tsx
npm run build                     # clean dist/ from tsc + contract.json; commit the result
```

CI runs the type check, the tests under `TZ=Asia/Jerusalem` and `TZ=UTC`, and the dist check (a fresh build must equal the committed `dist/`).

The v2 golden is captured from this module (`npx tsx scripts/capture-v2-golden.mjs > test/fixtures/v2-golden.json`). The v1 and engine golden fixtures are captured from the apps' own code: `test/fixtures/golden.json` from the web app with `scripts/capture-golden.mjs`, `test/fixtures/engine-golden.json` from the call worker (and the web app's default engine languages) with `scripts/capture-engine-golden.mjs` (see their headers). The engine capture also checks that the voice lists the worker mirrors agree with the web app's voice catalogue. All data in this repository is mock data.

## License

No license file for now.
