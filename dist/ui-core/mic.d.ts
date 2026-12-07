/** A microphone test session ends by itself after 2 minutes (the server's token is the authority; this is the display). */
export declare const MIC_SESSION_LIMIT_MS = 120000;
export type MicErrorCode = "refused" | "no_microphone" | "connection_lost" | "limit";
export type MicEndReason = "user" | "time_limit";
export type MicState = {
    readonly phase: "idle";
    readonly limitMs: number;
} | {
    readonly phase: "asking";
    readonly limitMs: number;
} | {
    readonly phase: "connecting";
    readonly limitMs: number;
} | {
    readonly phase: "live";
    readonly limitMs: number;
    readonly startedAt: number;
    readonly elapsedMs: number;
    readonly level: number;
} | {
    readonly phase: "ended";
    readonly limitMs: number;
    readonly elapsedMs: number;
    readonly reason: MicEndReason;
} | {
    readonly phase: "error";
    readonly limitMs: number;
    readonly code: MicErrorCode;
    readonly elapsedMs: number;
    readonly retryAfterMinutes: number | null;
};
export type MicPhase = MicState["phase"];
export type MicEvent = 
/** The user clicks "test": from idle, ended or an error. */
{
    readonly type: "start";
}
/** The browser granted the microphone. */
 | {
    readonly type: "permission_granted";
}
/** The browser refused it (NotAllowedError → "refused") or found none (NotFoundError → "no_microphone"). */
 | {
    readonly type: "permission_failed";
    readonly reason: "refused" | "no_microphone";
}
/** The session is up: the clock starts at `now`. */
 | {
    readonly type: "connected";
    readonly now: number;
}
/** The session could not be opened (token or room). */
 | {
    readonly type: "connect_failed";
}
/** The server refused for the rate limit (429), with its Retry-After in minutes when known. */
 | {
    readonly type: "limited";
    readonly retryAfterMinutes?: number | null;
}
/** A clock tick while live: updates the elapsed time, AUTO-ENDS at the limit. */
 | {
    readonly type: "tick";
    readonly now: number;
}
/** The microphone's input level while live (any number; clamped to 0..1). */
 | {
    readonly type: "level";
    readonly value: number;
}
/** The user stops: live → ended; asking / connecting → idle (nothing was counted). */
 | {
    readonly type: "stop";
    readonly now: number;
}
/** The session dropped: at or past the limit it is the auto-end, otherwise a lost connection. */
 | {
    readonly type: "disconnected";
    readonly now: number;
}
/** Back to idle from ended or an error. */
 | {
    readonly type: "reset";
};
/** The initial state. `limitMs` defaults to MIC_SESSION_LIMIT_MS; a non-positive or non-finite value falls back to it. */
export declare function createMicState(limitMs?: number): MicState;
/** The transition function: (state, event) → the next state. Pure; never throws. */
export declare function micReduce(state: MicState, event: MicEvent): MicState;
/** Whether the site must hold an open session (and so must disconnect it on leave). */
export declare function micSessionOpen(state: MicState): boolean;
/** Whether the "test" button starts a session from this state. */
export declare function micCanStart(state: MicState): boolean;
/** A message KEY with its numeric values. Keys only: each site words them (no text, no supplier name here). */
export type MicMessage = {
    readonly key: MicMessageKey;
    readonly values: {
        readonly elapsedSeconds: number;
        readonly limitSeconds: number;
        readonly retryAfterMinutes?: number;
    };
};
export declare const MIC_MESSAGE_KEYS: readonly ["mic.idle", "mic.asking", "mic.connecting", "mic.live", "mic.ended.user", "mic.ended.timeLimit", "mic.error.refused", "mic.error.noMicrophone", "mic.error.connectionLost", "mic.error.limit", "mic.error.limitNoTime"];
export type MicMessageKey = (typeof MIC_MESSAGE_KEYS)[number];
/** The message for a state: its key and the numbers a sentence may use (seconds, rounded down; the limit; Retry-After). */
export declare function micMessage(state: MicState): MicMessage;
/** "m:ss" for a timer display (0:42, 2:00). Negative or non-finite → "0:00"; seconds rounded down. */
export declare function micClock(ms: number): string;
