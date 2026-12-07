// The test microphone's state machine (src/ui-core/mic.ts): every transition,
// the 2-minute auto-end, the errors, the message KEYS (never a text), purity.

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

import {
  MIC_MESSAGE_KEYS,
  MIC_SESSION_LIMIT_MS,
  createMicState,
  micCanStart,
  micClock,
  micMessage,
  micReduce,
  micSessionOpen,
  type MicEvent,
  type MicState,
} from "../src/ui-core/index.js";

const T0 = 1_000_000; // a fixed mock clock (ms)

function run(events: MicEvent[], s: MicState = createMicState()): MicState {
  return events.reduce(micReduce, s);
}
const live = (limitMs?: number) => run([{ type: "start" }, { type: "permission_granted" }, { type: "connected", now: T0 }], createMicState(limitMs));

test("the 2-minute limit is the default; a bad limit falls back to it", () => {
  assert.equal(MIC_SESSION_LIMIT_MS, 120_000);
  assert.deepEqual(createMicState(), { phase: "idle", limitMs: 120_000 });
  for (const bad of [0, -5, Number.NaN, Number.POSITIVE_INFINITY]) assert.equal(createMicState(bad).limitMs, 120_000, String(bad));
  assert.equal(createMicState(30_000).limitMs, 30_000);
});

test("the happy path: idle → asking → connecting → live → ended (user)", () => {
  let s = createMicState();
  s = micReduce(s, { type: "start" });
  assert.equal(s.phase, "asking");
  s = micReduce(s, { type: "permission_granted" });
  assert.equal(s.phase, "connecting");
  s = micReduce(s, { type: "connected", now: T0 });
  assert.deepEqual(s, { phase: "live", limitMs: 120_000, startedAt: T0, elapsedMs: 0, level: 0 });
  s = micReduce(s, { type: "tick", now: T0 + 42_000 });
  assert.equal(s.phase === "live" && s.elapsedMs, 42_000);
  s = micReduce(s, { type: "stop", now: T0 + 72_400 });
  assert.deepEqual(s, { phase: "ended", limitMs: 120_000, elapsedMs: 72_400, reason: "user" });
  assert.equal(micReduce(s, { type: "reset" }).phase, "idle");
  assert.equal(micReduce(s, { type: "start" }).phase, "asking", "« Tester encore » starts again from ended");
});

test("AUTO-END at the limit: a tick at or past 2:00 ends it (time_limit), capped at the limit", () => {
  const s = live();
  assert.equal(micReduce(s, { type: "tick", now: T0 + 119_999 }).phase, "live");
  for (const now of [T0 + 120_000, T0 + 500_000]) {
    assert.deepEqual(micReduce(s, { type: "tick", now }), { phase: "ended", limitMs: 120_000, elapsedMs: 120_000, reason: "time_limit" });
  }
  // a custom limit is honoured
  assert.equal(micReduce(live(30_000), { type: "tick", now: T0 + 30_000 }).phase, "ended");
  // the server dropping the session at the limit is the auto-end, not a lost connection
  assert.deepEqual(micReduce(s, { type: "disconnected", now: T0 + 120_300 }), { phase: "ended", limitMs: 120_000, elapsedMs: 120_000, reason: "time_limit" });
  // stopping exactly at the limit counts as the limit
  assert.equal((micReduce(s, { type: "stop", now: T0 + 120_000 }) as { reason: string }).reason, "time_limit");
});

test("errors: refused, no microphone, connection lost (before and while live), limit", () => {
  const asking = run([{ type: "start" }]);
  assert.deepEqual(micReduce(asking, { type: "permission_failed", reason: "refused" }), { phase: "error", limitMs: 120_000, code: "refused", elapsedMs: 0, retryAfterMinutes: null });
  assert.equal((micReduce(asking, { type: "permission_failed", reason: "no_microphone" }) as { code: string }).code, "no_microphone");
  const connecting = micReduce(asking, { type: "permission_granted" });
  assert.equal((micReduce(connecting, { type: "connect_failed" }) as { code: string }).code, "connection_lost");
  assert.deepEqual(micReduce(live(), { type: "disconnected", now: T0 + 30_500 }), { phase: "error", limitMs: 120_000, code: "connection_lost", elapsedMs: 30_500, retryAfterMinutes: null });
  // the rate limit, with and without Retry-After (minutes, rounded up)
  assert.deepEqual(micReduce(connecting, { type: "limited", retryAfterMinutes: 19.2 }), { phase: "error", limitMs: 120_000, code: "limit", elapsedMs: 0, retryAfterMinutes: 20 });
  for (const v of [undefined, null, 0, -3, Number.NaN]) assert.equal((micReduce(asking, { type: "limited", retryAfterMinutes: v }) as { retryAfterMinutes: unknown }).retryAfterMinutes, null, String(v));
  // an error can start again
  assert.ok(micCanStart(micReduce(asking, { type: "permission_failed", reason: "refused" })));
});

test("stop before the session is live goes back to idle (nothing counted)", () => {
  assert.deepEqual(micReduce(run([{ type: "start" }]), { type: "stop", now: T0 }), { phase: "idle", limitMs: 120_000 });
  assert.deepEqual(micReduce(run([{ type: "start" }, { type: "permission_granted" }]), { type: "stop", now: T0 }), { phase: "idle", limitMs: 120_000 });
});

test("the level: clamped to 0..1, only while live", () => {
  const s = live();
  assert.equal((micReduce(s, { type: "level", value: 0.42 }) as { level: number }).level, 0.42);
  for (const [v, want] of [[-1, 0], [7, 1], [Number.NaN, 0], [Number.POSITIVE_INFINITY, 0]] as const) {
    assert.equal((micReduce(s, { type: "level", value: v }) as { level: number }).level, want, String(v));
  }
  const idle = createMicState();
  assert.equal(micReduce(idle, { type: "level", value: 0.5 }), idle);
});

test("an event out of place returns the SAME state object (no throw, no corruption)", () => {
  const states: MicState[] = [
    createMicState(),
    run([{ type: "start" }]),
    run([{ type: "start" }, { type: "permission_granted" }]),
    live(),
    micReduce(live(), { type: "stop", now: T0 + 1_000 }),
    micReduce(run([{ type: "start" }]), { type: "permission_failed", reason: "refused" }),
  ];
  const allowed: Record<string, MicEvent["type"][]> = {
    idle: ["start"],
    asking: ["permission_granted", "permission_failed", "limited", "stop"],
    connecting: ["connected", "connect_failed", "limited", "stop"],
    live: ["tick", "level", "stop", "disconnected"],
    ended: ["start", "reset"],
    error: ["start", "reset"],
  };
  const events: MicEvent[] = [
    { type: "start" },
    { type: "permission_granted" },
    { type: "permission_failed", reason: "refused" },
    { type: "connected", now: T0 },
    { type: "connect_failed" },
    { type: "limited", retryAfterMinutes: 5 },
    { type: "tick", now: T0 + 1 },
    { type: "level", value: 0.3 },
    { type: "stop", now: T0 + 1 },
    { type: "disconnected", now: T0 + 1 },
    { type: "reset" },
  ];
  for (const s of states) {
    for (const e of events) {
      const next = micReduce(s, e);
      if (!allowed[s.phase]!.includes(e.type)) assert.equal(next, s, `${s.phase} + ${e.type} → unchanged`);
    }
  }
  // a tick with the same elapsed time, or a repeated level, returns the same object too
  const l = micReduce(live(), { type: "tick", now: T0 + 5_000 });
  assert.equal(micReduce(l, { type: "tick", now: T0 + 5_000 }), l);
  // a non-finite clock never starts a session
  const c = run([{ type: "start" }, { type: "permission_granted" }]);
  assert.equal(micReduce(c, { type: "connected", now: Number.NaN }), c);
});

test("pure: the input state is never mutated", () => {
  const s = live();
  const snapshot = JSON.stringify(s);
  micReduce(s, { type: "tick", now: T0 + 9_000 });
  micReduce(s, { type: "level", value: 0.9 });
  micReduce(s, { type: "stop", now: T0 + 9_000 });
  assert.equal(JSON.stringify(s), snapshot);
});

test("session open: connecting and live only (the site disconnects on leave)", () => {
  assert.deepEqual(
    [createMicState(), run([{ type: "start" }]), run([{ type: "start" }, { type: "permission_granted" }]), live()].map(micSessionOpen),
    [false, false, true, true],
  );
});

test("messages: a KEY per state + numbers, never a text", () => {
  const cases: [MicState, string][] = [
    [createMicState(), "mic.idle"],
    [run([{ type: "start" }]), "mic.asking"],
    [run([{ type: "start" }, { type: "permission_granted" }]), "mic.connecting"],
    [live(), "mic.live"],
    [micReduce(live(), { type: "stop", now: T0 + 72_400 }), "mic.ended.user"],
    [micReduce(live(), { type: "tick", now: T0 + 120_000 }), "mic.ended.timeLimit"],
    [micReduce(run([{ type: "start" }]), { type: "permission_failed", reason: "refused" }), "mic.error.refused"],
    [micReduce(run([{ type: "start" }]), { type: "permission_failed", reason: "no_microphone" }), "mic.error.noMicrophone"],
    [micReduce(live(), { type: "disconnected", now: T0 + 1_000 }), "mic.error.connectionLost"],
    [micReduce(run([{ type: "start" }]), { type: "limited", retryAfterMinutes: 20 }), "mic.error.limit"],
    [micReduce(run([{ type: "start" }]), { type: "limited" }), "mic.error.limitNoTime"],
  ];
  const seen = new Set<string>();
  for (const [s, key] of cases) {
    const m = micMessage(s);
    assert.equal(m.key, key);
    seen.add(m.key);
    assert.ok((MIC_MESSAGE_KEYS as readonly string[]).includes(m.key));
    assert.match(m.key, /^mic\.[a-z]+(\.[a-zA-Z]+)?$/, "a key, not a sentence");
    for (const v of Object.values(m.values)) assert.equal(typeof v, "number", "values are numbers only");
  }
  assert.deepEqual([...seen].sort(), [...MIC_MESSAGE_KEYS].sort(), "every key is reachable");
  assert.deepEqual(micMessage(micReduce(live(), { type: "stop", now: T0 + 72_400 })).values, { elapsedSeconds: 72, limitSeconds: 120 });
  assert.equal(micMessage(micReduce(run([{ type: "start" }]), { type: "limited", retryAfterMinutes: 20 })).values.retryAfterMinutes, 20);
});

test("the clock: m:ss, rounded down; bad input → 0:00", () => {
  assert.deepEqual([0, 999, 42_000, 72_400, 120_000, 600_000].map(micClock), ["0:00", "0:00", "0:42", "1:12", "2:00", "10:00"]);
  for (const bad of [-1, Number.NaN, Number.POSITIVE_INFINITY]) assert.equal(micClock(bad), "0:00");
});

test("headless: the ui-core sources import nothing (no DOM, no SDK, no site), name no supplier, carry no sentence", () => {
  const dir = resolve(dirname(fileURLToPath(import.meta.url)), "../src/ui-core");
  for (const f of ["mic.ts", "index.ts"]) {
    const src = readFileSync(resolve(dir, f), "utf8");
    const code = src.replace(/\/\/[^\n]*/g, "").replace(/\/\*[\s\S]*?\*\//g, "");
    const imports = [...code.matchAll(/from\s+["']([^"']+)["']/g)].map((m) => m[1]!);
    assert.deepEqual(imports.filter((p) => !p.startsWith("./")), [], `${f}: no external import`);
    assert.doesNotMatch(code, /\b(document|window|navigator|setTimeout|setInterval|Date\.now|performance)\b/, `${f}: no DOM, no clock, no timer`);
    assert.doesNotMatch(code, /openai|gemini|grok|xai|livekit|twilio/i, `${f}: no supplier name`);
  }
});
