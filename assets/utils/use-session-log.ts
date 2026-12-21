/**
 * useSessionLog — records practice sessions into the practice log (JSON in
 * AsyncStorage). Each tab reports three plain facts every render and the hook
 * works out where sessions begin and end:
 *
 *   active   the practice clock is running (count-ins are NOT practice)
 *   finished the practice reached its natural end
 *   atRest   the screen is back at its starting state (reset / new pattern),
 *            which ends a paused session
 *
 * plus `meta()`, read once when a session opens (name, plan, settings, card).
 * Pauses keep the session open, and putting the app away is a pause (time
 * away is never practice). Ten idle minutes, leaving the screen, or the
 * app being killed end it. The open session is saved as "pending" on every
 * pause, every 30 s while running, and when the app goes to the background, so
 * a force-quit still gets logged (up to the last save) on the next launch,
 * by flushPendingSessions() in the tab layout.
 *
 * The record format and the bookkeeping are pure: assets/data/practice-log.ts.
 */
import { useCallback, useEffect, useRef } from "react";
import { AppState } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  appendSession,
  bumpCount,
  closeSession,
  isStale,
  mergeLogs,
  openSession,
  onReturnToApp,
  OpenSession,
  parseLog,
  pauseSession,
  PracticeKind,
  removeSession,
  PracticeLog,
  PracticeSession,
  resumeSession,
  SessionMeta,
} from "@/assets/data/practice-log";

export const PRACTICE_LOG_KEY = "practiceLog";
const pendingKey = (kind: PracticeKind) => `practiceLogPending.${kind}`;
const PENDING_SAVE_MS = 30_000;

// All log writes go through one queue so two tabs closing at once can't
// read-modify-write over each other.
let queue: Promise<unknown> = Promise.resolve();
function enqueue<T>(job: () => Promise<T>): Promise<T> {
  const next = queue.then(job, job);
  queue = next.catch(() => undefined);
  return next;
}

export async function loadPracticeLog(): Promise<PracticeLog> {
  try {
    const raw = await AsyncStorage.getItem(PRACTICE_LOG_KEY);
    return parseLog(raw ? JSON.parse(raw) : null);
  } catch {
    return parseLog(null);
  }
}

/** Delete one logged session; resolves to the log as it now stands. */
export function deletePracticeSession(id: string): Promise<PracticeLog> {
  return enqueue(async () => {
    const log = removeSession(await loadPracticeLog(), id);
    await AsyncStorage.setItem(PRACTICE_LOG_KEY, JSON.stringify(log));
    return log;
  });
}

/** Dev testing aid: empty the log; resolves to what was there, for Undo. */
export function clearPracticeLog(): Promise<PracticeLog> {
  return enqueue(async () => {
    const was = await loadPracticeLog();
    await AsyncStorage.setItem(PRACTICE_LOG_KEY, JSON.stringify(parseLog(null)));
    return was;
  });
}

/** Undo a clear: put the sessions back alongside anything logged since. */
export function restorePracticeLog(back: PracticeLog): Promise<PracticeLog> {
  return enqueue(async () => {
    const log = mergeLogs(await loadPracticeLog(), back);
    await AsyncStorage.setItem(PRACTICE_LOG_KEY, JSON.stringify(log));
    return log;
  });
}

function record(s: OpenSession, atMs: number, finished: boolean): Promise<void> {
  return enqueue(async () => {
    const rec = closeSession(s, atMs, finished);
    if (rec) {
      const log = await loadPracticeLog();
      await AsyncStorage.setItem(PRACTICE_LOG_KEY, JSON.stringify(appendSession(log, rec)));
    }
    await AsyncStorage.removeItem(pendingKey(s.kind));
  }).catch(() => undefined);
}

function savePending(s: OpenSession, atMs: number): void {
  void enqueue(() => AsyncStorage.setItem(pendingKey(s.kind), JSON.stringify({ session: s, savedAtMs: atMs }))).catch(
    () => undefined,
  );
}

/**
 * The sessions still open (pending), each as the record it would become if it
 * closed now, without logging them. A practice that was stopped stays open
 * (it may be resumed) until it is reset or idle for IDLE_CLOSE_MS; My Sadhana
 * counts it as done meanwhile. Same id as the record it becomes, so merging
 * with appendSession never counts it twice.
 */
export async function loadOpenSessions(): Promise<PracticeSession[]> {
  const out: PracticeSession[] = [];
  for (const kind of ["yoga", "breath", "meditation"] as const) {
    try {
      const raw = await AsyncStorage.getItem(pendingKey(kind));
      if (!raw) continue;
      const { session, savedAtMs } = JSON.parse(raw) as { session: OpenSession; savedAtMs: number };
      const rec = closeSession(pauseSession(session, savedAtMs), savedAtMs, false);
      if (rec) out.push(rec);
    } catch {
      // unreadable: leave it to flushPendingSessions
    }
  }
  return out;
}

/**
 * Log sessions left over from a previous run (the app was killed mid-practice).
 * Called once at launch from the tab layout, before any tab can open a session.
 */
export function flushPendingSessions(): void {
  (["yoga", "breath", "meditation"] as const).forEach(flushPending);
}

function flushPending(kind: PracticeKind): void {
  void enqueue(async () => {
    const raw = await AsyncStorage.getItem(pendingKey(kind));
    if (!raw) return;
    await AsyncStorage.removeItem(pendingKey(kind));
    const { session, savedAtMs } = JSON.parse(raw) as { session: OpenSession; savedAtMs: number };
    // Close as of the last save — nothing after it is known to have happened.
    const rec = closeSession(pauseSession(session, savedAtMs), savedAtMs, false);
    if (rec) {
      const log = await loadPracticeLog();
      await AsyncStorage.setItem(PRACTICE_LOG_KEY, JSON.stringify(appendSession(log, rec)));
    }
  }).catch(() => undefined);
}

export interface SessionSignals {
  active: boolean;
  finished: boolean;
  atRest: boolean;
  meta: () => SessionMeta;
}

export interface SessionLog {
  /** Add to a per-session counter (e.g. "holds"). Ignored when no session is open. */
  count: (key: string) => void;
  /** End the open session now (e.g. a yoga flow completed, or the user reset). */
  end: (finished: boolean) => void;
}

export function useSessionLog(kind: PracticeKind, { active, finished, atRest, meta }: SessionSignals): SessionLog {
  const open = useRef<OpenSession | null>(null);
  const metaRef = useRef(meta);
  metaRef.current = meta;

  const end = useCallback((done: boolean) => {
    const s = open.current;
    if (!s) return;
    open.current = null;
    const now = Date.now();
    void record(pauseSession(s, now), now, done);
  }, []);

  const count = useCallback((key: string) => {
    if (open.current) open.current = bumpCount(open.current, key);
  }, []);

  useEffect(() => {
    const now = Date.now();
    if (open.current && isStale(open.current, now)) end(false);

    if (active) {
      if (!open.current) {
        open.current = openSession(kind, metaRef.current(), now);
        savePending(open.current, now);
      } else if (open.current.activeSinceMs === null) {
        open.current = resumeSession(open.current, now);
      }
    } else if (open.current && open.current.activeSinceMs !== null) {
      open.current = pauseSession(open.current, now);
      savePending(open.current, now);
    }

    if (finished) end(true);
    else if (atRest && !active) end(false);
  }, [active, finished, atRest, kind, end]);

  // While running, refresh the pending copy so a kill loses at most ~30 s.
  useEffect(() => {
    if (!active) return;
    const id = setInterval(() => {
      if (open.current) savePending(open.current, Date.now());
    }, PENDING_SAVE_MS);
    return () => clearInterval(id);
  }, [active]);

  // Leaving the app pauses the session: iOS suspends the app, so time away is
  // not practice (see practice-log.ts). Only "background" pauses; "inactive"
  // (a pulled-down notification, a call banner) leaves the timers running.
  // Coming back resumes it, or closes it if the app was away IDLE_CLOSE_MS.
  const activeRef = useRef(active);
  activeRef.current = active;
  useEffect(() => {
    const sub = AppState.addEventListener("change", (state) => {
      const s = open.current;
      if (!s) return;
      const now = Date.now();
      if (state === "background") {
        open.current = pauseSession(s, now);
        savePending(open.current, now);
      } else if (state === "active") {
        const next = onReturnToApp(s, now, activeRef.current);
        if (next === "close") end(false);
        else if (next === "resume") open.current = resumeSession(s, now);
      } else {
        savePending(s, now);
      }
    });
    return () => sub.remove();
  }, [end]);

  // Leaving the screen for good ends the session.
  useEffect(() => () => end(false), [end]);

  return { count, end };
}
