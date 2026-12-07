// The test microphone's state machine (design 07/12, decision 8): pure, headless
// logic shared by every site that draws a "test at the microphone" control.
//
// - No DOM, no SDK, no timer, no clock: the caller passes `now` (ms) in the
//   events that need it, so the machine is deterministic and testable.
// - Each state maps to a message KEY (+ numeric values), never to a text: each
//   site translates the keys in its own words, and no supplier or model name
//   can appear here.
// - An event that makes no sense in the current state returns the SAME state
//   object (no throw): a late SDK callback can never corrupt the screen.
//
// The phases:
//   idle → asking (the browser's microphone prompt, asked at the click)
//        → connecting (the session token + the room)
//        → live (a level 0..1, the elapsed time, the limit)
//        → ended (by the user, or by the limit: AUTO-END at `limitMs`)
//   and from asking / connecting / live, an error: refused | no_microphone |
//   connection_lost | limit (the rate limit; with its Retry-After in minutes).

/** A microphone test session ends by itself after 2 minutes (the server's token is the authority; this is the display). */
export const MIC_SESSION_LIMIT_MS = 120_000;

export type MicErrorCode = "refused" | "no_microphone" | "connection_lost" | "limit";
export type MicEndReason = "user" | "time_limit";

export type MicState =
  | { readonly phase: "idle"; readonly limitMs: number }
  | { readonly phase: "asking"; readonly limitMs: number }
  | { readonly phase: "connecting"; readonly limitMs: number }
  | { readonly phase: "live"; readonly limitMs: number; readonly startedAt: number; readonly elapsedMs: number; readonly level: number }
  | { readonly phase: "ended"; readonly limitMs: number; readonly elapsedMs: number; readonly reason: MicEndReason }
  | { readonly phase: "error"; readonly limitMs: number; readonly code: MicErrorCode; readonly elapsedMs: number; readonly retryAfterMinutes: number | null };

export type MicPhase = MicState["phase"];

export type MicEvent =
  /** The user clicks "test": from idle, ended or an error. */
  | { readonly type: "start" }
  /** The browser granted the microphone. */
  | { readonly type: "permission_granted" }
  /** The browser refused it (NotAllowedError → "refused") or found none (NotFoundError → "no_microphone"). */
  | { readonly type: "permission_failed"; readonly reason: "refused" | "no_microphone" }
  /** The session is up: the clock starts at `now`. */
  | { readonly type: "connected"; readonly now: number }
  /** The session could not be opened (token or room). */
  | { readonly type: "connect_failed" }
  /** The server refused for the rate limit (429), with its Retry-After in minutes when known. */
  | { readonly type: "limited"; readonly retryAfterMinutes?: number | null }
  /** A clock tick while live: updates the elapsed time, AUTO-ENDS at the limit. */
  | { readonly type: "tick"; readonly now: number }
  /** The microphone's input level while live (any number; clamped to 0..1). */
  | { readonly type: "level"; readonly value: number }
  /** The user stops: live → ended; asking / connecting → idle (nothing was counted). */
  | { readonly type: "stop"; readonly now: number }
  /** The session dropped: at or past the limit it is the auto-end, otherwise a lost connection. */
  | { readonly type: "disconnected"; readonly now: number }
  /** Back to idle from ended or an error. */
  | { readonly type: "reset" };

/** The initial state. `limitMs` defaults to MIC_SESSION_LIMIT_MS; a non-positive or non-finite value falls back to it. */
export function createMicState(limitMs: number = MIC_SESSION_LIMIT_MS): MicState {
  return { phase: "idle", limitMs: validLimit(limitMs) };
}

function validLimit(ms: number): number {
  return Number.isFinite(ms) && ms > 0 ? ms : MIC_SESSION_LIMIT_MS;
}

function clampLevel(v: number): number {
  if (!Number.isFinite(v) || v <= 0) return 0;
  return v >= 1 ? 1 : v;
}

function elapsedAt(startedAt: number, now: number, limitMs: number): number {
  if (!Number.isFinite(now)) return 0;
  const e = now - startedAt;
  if (e <= 0) return 0;
  return e >= limitMs ? limitMs : e;
}

function retryMinutes(v: number | null | undefined): number | null {
  return typeof v === "number" && Number.isFinite(v) && v > 0 ? Math.ceil(v) : null;
}

/** The transition function: (state, event) → the next state. Pure; never throws. */
export function micReduce(state: MicState, event: MicEvent): MicState {
  const limitMs = state.limitMs;
  switch (event.type) {
    case "start":
      return state.phase === "idle" || state.phase === "ended" || state.phase === "error" ? { phase: "asking", limitMs } : state;
    case "permission_granted":
      return state.phase === "asking" ? { phase: "connecting", limitMs } : state;
    case "permission_failed":
      return state.phase === "asking"
        ? { phase: "error", limitMs, code: event.reason === "no_microphone" ? "no_microphone" : "refused", elapsedMs: 0, retryAfterMinutes: null }
        : state;
    case "connected":
      return state.phase === "connecting" && Number.isFinite(event.now)
        ? { phase: "live", limitMs, startedAt: event.now, elapsedMs: 0, level: 0 }
        : state;
    case "connect_failed":
      return state.phase === "connecting" ? { phase: "error", limitMs, code: "connection_lost", elapsedMs: 0, retryAfterMinutes: null } : state;
    case "limited":
      return state.phase === "asking" || state.phase === "connecting"
        ? { phase: "error", limitMs, code: "limit", elapsedMs: 0, retryAfterMinutes: retryMinutes(event.retryAfterMinutes) }
        : state;
    case "tick": {
      if (state.phase !== "live") return state;
      const elapsedMs = elapsedAt(state.startedAt, event.now, limitMs);
      if (elapsedMs >= limitMs) return { phase: "ended", limitMs, elapsedMs: limitMs, reason: "time_limit" };
      return elapsedMs === state.elapsedMs ? state : { ...state, elapsedMs };
    }
    case "level": {
      if (state.phase !== "live") return state;
      const level = clampLevel(event.value);
      return level === state.level ? state : { ...state, level };
    }
    case "stop":
      if (state.phase === "asking" || state.phase === "connecting") return { phase: "idle", limitMs };
      if (state.phase === "live") {
        const elapsedMs = elapsedAt(state.startedAt, event.now, limitMs);
        return { phase: "ended", limitMs, elapsedMs, reason: elapsedMs >= limitMs ? "time_limit" : "user" };
      }
      return state;
    case "disconnected": {
      if (state.phase !== "live") return state;
      const elapsedMs = elapsedAt(state.startedAt, event.now, limitMs);
      return elapsedMs >= limitMs
        ? { phase: "ended", limitMs, elapsedMs: limitMs, reason: "time_limit" }
        : { phase: "error", limitMs, code: "connection_lost", elapsedMs, retryAfterMinutes: null };
    }
    case "reset":
      return state.phase === "ended" || state.phase === "error" ? { phase: "idle", limitMs } : state;
    default: {
      const never: never = event;
      void never;
      return state;
    }
  }
}

/** Whether the site must hold an open session (and so must disconnect it on leave). */
export function micSessionOpen(state: MicState): boolean {
  return state.phase === "connecting" || state.phase === "live";
}

/** Whether the "test" button starts a session from this state. */
export function micCanStart(state: MicState): boolean {
  return state.phase === "idle" || state.phase === "ended" || state.phase === "error";
}

/** A message KEY with its numeric values. Keys only: each site words them (no text, no supplier name here). */
export type MicMessage = {
  readonly key: MicMessageKey;
  readonly values: { readonly elapsedSeconds: number; readonly limitSeconds: number; readonly retryAfterMinutes?: number };
};

export const MIC_MESSAGE_KEYS = [
  "mic.idle",
  "mic.asking",
  "mic.connecting",
  "mic.live",
  "mic.ended.user",
  "mic.ended.timeLimit",
  "mic.error.refused",
  "mic.error.noMicrophone",
  "mic.error.connectionLost",
  "mic.error.limit",
  "mic.error.limitNoTime",
] as const;
export type MicMessageKey = (typeof MIC_MESSAGE_KEYS)[number];

const ERROR_KEY: Record<Exclude<MicErrorCode, "limit">, MicMessageKey> = {
  refused: "mic.error.refused",
  no_microphone: "mic.error.noMicrophone",
  connection_lost: "mic.error.connectionLost",
};

/** The message for a state: its key and the numbers a sentence may use (seconds, rounded down; the limit; Retry-After). */
export function micMessage(state: MicState): MicMessage {
  const limitSeconds = Math.floor(state.limitMs / 1000);
  const elapsedSeconds = "elapsedMs" in state ? Math.floor(state.elapsedMs / 1000) : 0;
  const values = { elapsedSeconds, limitSeconds };
  switch (state.phase) {
    case "idle":
      return { key: "mic.idle", values };
    case "asking":
      return { key: "mic.asking", values };
    case "connecting":
      return { key: "mic.connecting", values };
    case "live":
      return { key: "mic.live", values };
    case "ended":
      return { key: state.reason === "time_limit" ? "mic.ended.timeLimit" : "mic.ended.user", values };
    case "error":
      if (state.code === "limit") {
        return state.retryAfterMinutes !== null
          ? { key: "mic.error.limit", values: { ...values, retryAfterMinutes: state.retryAfterMinutes } }
          : { key: "mic.error.limitNoTime", values };
      }
      return { key: ERROR_KEY[state.code], values };
  }
}

/** "m:ss" for a timer display (0:42, 2:00). Negative or non-finite → "0:00"; seconds rounded down. */
export function micClock(ms: number): string {
  const total = Number.isFinite(ms) && ms > 0 ? Math.floor(ms / 1000) : 0;
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${s < 10 ? "0" : ""}${s}`;
}
