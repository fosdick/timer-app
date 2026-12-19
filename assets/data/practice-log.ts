/**
 * Practice log — one record per practice session, across all three tabs.
 *
 * This is the user's own history: date, time, how long they actually practised,
 * which tab, the pattern / pace / meditation by name, the settings it ran with,
 * whether it was finished or stopped early, and the Sadhana card that started
 * it (if any). It feeds future features (e.g. sizing the home screen's practices
 * by how often they're used) and is kept as plain JSON so it can be exported.
 *
 * Pure logic only (tested in __tests__/practice-log.test.ts). Storage and the
 * React wiring live in assets/utils/use-session-log.ts.
 *
 * Duration is ACTIVE practice time, not wall time: pauses don't count, so a sit
 * paused for a phone call still logs only the minutes sat. A session that sits
 * idle for IDLE_CLOSE_MS is treated as over; starting again opens a new one.
 *
 * Leaving the app is a pause too. iOS suspends the app in the background, so
 * the timers stop and nothing practised can be counted there. Jarvis ends a
 * yoga practice by putting the app away rather than pressing Stop, and before
 * this the time away was logged whenever the app came back alive (2026-12-18:
 * two flows logged 29 and 41 minutes more than their holds).
 */

export type PracticeKind = "yoga" | "breath" | "meditation";
export type PracticeOutcome = "completed" | "stopped";

/** Settings snapshot: flat and JSON-safe so records stay easy to read/export. */
export type PracticeSettings = Record<string, string | number | boolean | null>;

export interface SessionMeta {
  /** Human name: pattern ("Nadi Shodhana"), meditation type ("Vagus"), or
   *  yoga pace / flow ("Cacao", "Morning Practice", "30 s holds"). */
  name: string;
  /** Planned length in seconds, when the practice has one (yoga holds don't). */
  plannedSec: number | null;
  settings: PracticeSettings;
  /** The Sadhana card that started this session, if any. */
  sadhana?: { id: string; name: string } | null;
}

export interface PracticeSession {
  /** Record format version, for future migrations. */
  v: 1;
  id: string;
  kind: PracticeKind;
  name: string;
  /** Start instant, ISO-8601 UTC. */
  startedAt: string;
  /** The user's local calendar date and clock time at the start (readable). */
  localDate: string; // YYYY-MM-DD
  localTime: string; // HH:MM (24 h)
  /** Minutes EAST of UTC at the start (e.g. -360 for CST), so local time can be rebuilt. */
  utcOffsetMin: number;
  /** Active practice time in whole seconds (pauses excluded). */
  durationSec: number;
  plannedSec: number | null;
  outcome: PracticeOutcome;
  settings: PracticeSettings;
  /** Event counts gathered during the session, e.g. { holds: 12 } for yoga. */
  counts?: Record<string, number>;
  sadhanaId?: string;
  sadhanaName?: string;
}

export interface PracticeLog {
  v: 1;
  sessions: PracticeSession[];
}

/** Sessions shorter than this are accidental starts and aren't recorded. */
export const MIN_LOGGED_SEC = 10;
/** A session idle (paused) this long is over; the next start opens a new one. */
export const IDLE_CLOSE_MS = 10 * 60 * 1000;
/** Oldest records are dropped past this many (years of daily practice). */
export const MAX_SESSIONS = 5000;
/** A session that got within this many seconds of its planned length counts as completed. */
export const COMPLETE_TOLERANCE_SEC = 2;

export const emptyLog = (): PracticeLog => ({ v: 1, sessions: [] });

/** A session in progress (also what's saved as "pending" so a force-quit isn't lost). */
export interface OpenSession {
  kind: PracticeKind;
  meta: SessionMeta;
  startedAtMs: number;
  /** Active time banked from earlier run segments. */
  activeMs: number;
  /** When the current run segment began; null while paused. */
  activeSinceMs: number | null;
  /** When the last run segment ended (for the idle check); null while running. */
  pausedAtMs: number | null;
  counts: Record<string, number>;
}

export function openSession(kind: PracticeKind, meta: SessionMeta, nowMs: number): OpenSession {
  return { kind, meta, startedAtMs: nowMs, activeMs: 0, activeSinceMs: nowMs, pausedAtMs: null, counts: {} };
}

export function resumeSession(s: OpenSession, nowMs: number): OpenSession {
  if (s.activeSinceMs !== null) return s;
  return { ...s, activeSinceMs: nowMs, pausedAtMs: null };
}

export function pauseSession(s: OpenSession, nowMs: number): OpenSession {
  if (s.activeSinceMs === null) return s;
  return {
    ...s,
    activeMs: s.activeMs + Math.max(0, nowMs - s.activeSinceMs),
    activeSinceMs: null,
    pausedAtMs: nowMs,
  };
}

export function bumpCount(s: OpenSession, key: string, by = 1): OpenSession {
  return { ...s, counts: { ...s.counts, [key]: (s.counts[key] ?? 0) + by } };
}

export function activeSeconds(s: OpenSession, nowMs: number): number {
  const running = s.activeSinceMs !== null ? Math.max(0, nowMs - s.activeSinceMs) : 0;
  return (s.activeMs + running) / 1000;
}

/**
 * The app came back to the foreground with a session open (paused when it left).
 * close: away long enough that the session is over; it is logged with the time
 *        banked before leaving, and a still-running timer does not start a new one.
 * resume: back within IDLE_CLOSE_MS and the practice is still running.
 * keep:   back within IDLE_CLOSE_MS but the practice is paused; leave it paused.
 */
export function onReturnToApp(s: OpenSession, nowMs: number, practiceActive: boolean): "close" | "resume" | "keep" {
  if (isStale(s, nowMs)) return "close";
  return practiceActive ? "resume" : "keep";
}

/** True when a paused session has been idle long enough to count as over. */
export function isStale(s: OpenSession, nowMs: number): boolean {
  return s.activeSinceMs === null && s.pausedAtMs !== null && nowMs - s.pausedAtMs >= IDLE_CLOSE_MS;
}

const pad = (n: number) => String(n).padStart(2, "0");

/**
 * Close a session into a record, or null if it's too short to keep.
 * `finished` = the practice reached its natural end. A session that got within
 * COMPLETE_TOLERANCE_SEC of its planned length also counts as completed, so a
 * missed "finished" signal can't mislabel a full sit as stopped.
 */
export function closeSession(s: OpenSession, nowMs: number, finished: boolean): PracticeSession | null {
  const sec = activeSeconds(s, nowMs);
  if (sec < MIN_LOGGED_SEC) return null;
  const durationSec = Math.round(sec);
  const planned = s.meta.plannedSec;
  const reached = planned !== null && planned > 0 && sec >= planned - COMPLETE_TOLERANCE_SEC;
  const start = new Date(s.startedAtMs);
  const rec: PracticeSession = {
    v: 1,
    id: `${s.kind}-${s.startedAtMs}`,
    kind: s.kind,
    name: s.meta.name,
    startedAt: start.toISOString(),
    localDate: `${start.getFullYear()}-${pad(start.getMonth() + 1)}-${pad(start.getDate())}`,
    localTime: `${pad(start.getHours())}:${pad(start.getMinutes())}`,
    utcOffsetMin: -start.getTimezoneOffset(),
    durationSec,
    plannedSec: planned,
    outcome: finished || reached ? "completed" : "stopped",
    settings: s.meta.settings,
  };
  if (Object.keys(s.counts).length) rec.counts = { ...s.counts };
  if (s.meta.sadhana) {
    rec.sadhanaId = s.meta.sadhana.id;
    rec.sadhanaName = s.meta.sadhana.name;
  }
  return rec;
}

/** Add a record (deduped by id), newest last, capped at MAX_SESSIONS. */
export function appendSession(log: PracticeLog, rec: PracticeSession): PracticeLog {
  const sessions = log.sessions.filter((x) => x.id !== rec.id);
  sessions.push(rec);
  sessions.sort((a, b) => a.startedAt.localeCompare(b.startedAt));
  return { v: 1, sessions: sessions.slice(-MAX_SESSIONS) };
}

/** The log without one session (swipe-to-delete in Practice history). */
export function removeSession(log: PracticeLog, id: string): PracticeLog {
  return { v: 1, sessions: log.sessions.filter((x) => x.id !== id) };
}

/** Put cleared sessions back (Undo), keeping anything logged since the clear. */
export function mergeLogs(log: PracticeLog, back: PracticeLog): PracticeLog {
  return back.sessions.reduce(appendSession, log);
}

/** Accept whatever is in storage; anything unrecognised becomes an empty log. */
export function parseLog(raw: unknown): PracticeLog {
  if (raw && typeof raw === "object" && Array.isArray((raw as PracticeLog).sessions)) {
    return { v: 1, sessions: (raw as PracticeLog).sessions.filter((x) => x && typeof x.id === "string") };
  }
  return emptyLog();
}

// ── History view helpers (User Preferences › Practice history) ───────────────

export const KIND_LABEL: Record<PracticeKind, string> = {
  yoga: "Yoga",
  breath: "Pranayama",
  meditation: "Meditation",
};

/** "45 s", "4 min 12 s", "1 h 5 min": short enough for one row. */
export function formatDuration(sec: number): string {
  const s = Math.max(0, Math.round(sec));
  if (s < 60) return `${s} s`;
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  if (h > 0) return m ? `${h} h ${m} min` : `${h} h`;
  const rest = s % 60;
  return rest ? `${m} min ${rest} s` : `${m} min`;
}

/** The local calendar date of an instant, as the log stores it (YYYY-MM-DD). */
export function localDateOf(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** "Today", "Yesterday", or e.g. "Mon 8 Dec" (the year is added when it isn't this year). */
export function dayLabel(localDate: string, today: string): string {
  if (localDate === today) return "Today";
  const [y, m, d] = localDate.split("-").map(Number);
  const [ty, tm, td] = today.split("-").map(Number);
  const date = new Date(y, m - 1, d);
  const yesterday = new Date(ty, tm - 1, td - 1);
  if (localDateOf(yesterday) === localDate) return "Yesterday";
  const base = `${WEEKDAYS[date.getDay()]} ${d} ${MONTHS[m - 1]}`;
  return y === ty ? base : `${base} ${y}`;
}

export interface HistoryDay {
  localDate: string;
  label: string;
  sessions: PracticeSession[];
}

/** The newest `limit` sessions, newest first, grouped by local day. */
export function historyByDay(log: PracticeLog, today: string, limit: number): HistoryDay[] {
  const days: HistoryDay[] = [];
  const recent = [...log.sessions].sort((a, b) => b.startedAt.localeCompare(a.startedAt)).slice(0, limit);
  for (const s of recent) {
    const last = days[days.length - 1];
    if (last && last.localDate === s.localDate) last.sessions.push(s);
    else days.push({ localDate: s.localDate, label: dayLabel(s.localDate, today), sessions: [s] });
  }
  return days;
}

/** On how many of the last `span` days (today included) anything was practised, and for how long. */
export function recentSummary(log: PracticeLog, today: string, span = 14): { days: number; totalSec: number } {
  const [ty, tm, td] = today.split("-").map(Number);
  const first = localDateOf(new Date(ty, tm - 1, td - (span - 1)));
  const inSpan = log.sessions.filter((s) => s.localDate >= first && s.localDate <= today);
  return {
    days: new Set(inSpan.map((s) => s.localDate)).size,
    totalSec: inSpan.reduce((sum, s) => sum + s.durationSec, 0),
  };
}

export interface KindTotal {
  kind: PracticeKind;
  sessions: number;
  totalSec: number;
  /** Distinct days with at least one session of this tab. */
  days: number;
}

/**
 * Sessions and practice time per tab over the last `span` days (today
 * included), always all three, in tab order: the summary bars above the
 * history list.
 */
export function totalsByKind(log: PracticeLog, today: string, span = 14): KindTotal[] {
  const [ty, tm, td] = today.split("-").map(Number);
  const first = localDateOf(new Date(ty, tm - 1, td - (span - 1)));
  const kinds: PracticeKind[] = ["yoga", "breath", "meditation"];
  return kinds.map((kind) => {
    const of = log.sessions.filter((s) => s.kind === kind && s.localDate >= first && s.localDate <= today);
    return {
      kind,
      sessions: of.length,
      totalSec: of.reduce((sum, s) => sum + s.durationSec, 0),
      days: new Set(of.map((s) => s.localDate)).size,
    };
  });
}

/**
 * On how many of the last `span` days (today included) each Sadhana card
 * was practised, keyed by card id. Sizes the circles on the sphere.
 */
export function practiceDaysByCard(log: PracticeLog, today: string, span = 14): Record<string, number> {
  const [ty, tm, td] = today.split("-").map(Number);
  const first = localDateOf(new Date(ty, tm - 1, td - (span - 1)));
  const days: Record<string, Set<string>> = {};
  for (const s of log.sessions) {
    if (!s.sadhanaId || s.localDate < first || s.localDate > today) continue;
    (days[s.sadhanaId] ??= new Set()).add(s.localDate);
  }
  return Object.fromEntries(Object.entries(days).map(([id, d]) => [id, d.size]));
}

// ── Frequency window (User Preferences) ───────────────────────────────────────

/**
 * How far back "how often" looks: the sphere sizes circles by practice days
 * within this window, and the history summary counts over it. A preference,
 * not a fixed rule (canonical entry 9).
 */
export const FREQUENCY_WINDOWS = [7, 14, 30, 90] as const;
export type FrequencyWindow = (typeof FREQUENCY_WINDOWS)[number];
export const DEFAULT_FREQUENCY_WINDOW: FrequencyWindow = 14;

export const FREQUENCY_WINDOW_LABELS: Record<FrequencyWindow, string> = {
  7: "1 week",
  14: "2 weeks",
  30: "1 month",
  90: "3 months",
};

/** A saved value, or the default when it is missing or not one of the choices. */
export function parseFrequencyWindow(value: unknown): FrequencyWindow {
  return (FREQUENCY_WINDOWS as readonly unknown[]).includes(value)
    ? (value as FrequencyWindow)
    : DEFAULT_FREQUENCY_WINDOW;
}
