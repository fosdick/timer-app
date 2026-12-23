/**
 * Practice goals, one per tab: minutes a day and days a week. Set in User
 * Preferences above Practice history, and drawn on its bars as a reference.
 *
 * User's words (2026-12-17): "add right above it a goals section for each of
 * the disciplines. yoga, pranaymama and meditation. minutes a day and days per
 * week ... that will give the existing line charts a reference. default the
 * goals to yoga 40Min 4 day / week, pranayama 15min 3 days and meditation 20
 * min 3 days."
 *
 * Goals run over the calendar week, Monday to Sunday in local time, and start
 * over at the end of Sunday (user, 2026-12-20): "it works like a weekly goal
 * that starts over end of sunday." This reverses the rolling 7 days chosen on
 * 2026-12-17 ("it's a bit of a cop-out to hit a weekly goal on thursday and
 * not start again till monday"): Abhyasa now carries the daily practice, "abhyasa
 * answers the last 7 days issue ... weekly goals is more of a beginner
 * feature." Canon 16.
 *
 * A goal is met by EITHER test over the week (user, 2026-12-17, said of the
 * rolling 7 days; kept for the calendar week on 2026-12-20): "it
 * should be a win if any amount of yoga is done 4 times a week as well as if
 * 160 min of yoga has been done in the last 7 days. assuming the goal for yoga
 * is 40min 4 days a week." The time goal is implied: minutes × days.
 * Rings fill as the week goes (half a ring at 2 of 4 days). Met goals close
 * their ring on the Goals circle, and the reward shows the next time the app
 * opens, never at the end of a practice, once per goal per week: "i don't want
 * to interupt the practice with gamification." Canon 17.
 */
import type { PracticeKind } from "./practice-log";

export interface PracticeGoal {
  /** Minutes a practice day. 0 = no goal for this tab. */
  minPerDay: number;
  /** Practice days in the week, Monday to Sunday, 1–7. */
  daysPerWeek: number;
}

export type PracticeGoals = Record<PracticeKind, PracticeGoal>;

export const GOAL_KINDS: PracticeKind[] = ["yoga", "breath", "meditation"];

/** Longest daily goal the picker offers: 4 h. */
export const MAX_GOAL_MIN = 4 * 60;
export const MIN_GOAL_DAYS = 1;
export const MAX_GOAL_DAYS = 7;
/** The Monday that starts `today`'s goal week, as a local date ("YYYY-MM-DD"). */
export function goalWeekStart(today: string): string {
  const [y, m, d] = today.split("-").map(Number);
  const monday = new Date(y, m - 1, d - goalWeekSpan(today) + 1);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${monday.getFullYear()}-${pad(monday.getMonth() + 1)}-${pad(monday.getDate())}`;
}

/** Days of the goal week so far, today included: 1 on a Monday, 7 on a Sunday. */
export function goalWeekSpan(today: string): number {
  const [y, m, d] = today.split("-").map(Number);
  return ((new Date(y, m - 1, d).getDay() + 6) % 7) + 1;
}

export const DEFAULT_PRACTICE_GOALS: PracticeGoals = {
  yoga: { minPerDay: 40, daysPerWeek: 4 },
  breath: { minPerDay: 15, daysPerWeek: 3 },
  meditation: { minPerDay: 20, daysPerWeek: 3 },
};

const clampInt = (v: unknown, lo: number, hi: number, fallback: number): number =>
  typeof v === "number" && Number.isFinite(v) ? Math.min(hi, Math.max(lo, Math.round(v))) : fallback;

/** A saved goal, clamped, or the tab's default when missing or unreadable. */
export function parsePracticeGoals(raw: unknown): PracticeGoals {
  const src = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  const out = {} as PracticeGoals;
  for (const kind of GOAL_KINDS) {
    const d = DEFAULT_PRACTICE_GOALS[kind];
    const g = src[kind] && typeof src[kind] === "object" ? (src[kind] as Record<string, unknown>) : {};
    out[kind] = {
      minPerDay: clampInt(g.minPerDay, 0, MAX_GOAL_MIN, d.minPerDay),
      daysPerWeek: clampInt(g.daysPerWeek, MIN_GOAL_DAYS, MAX_GOAL_DAYS, d.daysPerWeek),
    };
  }
  return out;
}

/** The implied time goal for the week, in seconds: minutes × days. 0 = no goal. */
export function goalSec(goal: PracticeGoal): number {
  return goal.minPerDay * 60 * goal.daysPerWeek;
}

/** What was done this week, for one tab. */
export interface GoalDone {
  days: number;
  totalSec: number;
}

export interface GoalProgress {
  /** Practice days ÷ goal days, capped at 1. */
  daysFrac: number;
  /** Time ÷ implied time goal, capped at 1. */
  timeFrac: number;
  /** How full the ring is: whichever test is further along. */
  fill: number;
  /** Either test passed. */
  met: boolean;
}

/** Progress toward one tab's goal. A tab with no goal (0 minutes) is never met. */
export function goalProgress(goal: PracticeGoal, done: GoalDone): GoalProgress {
  const target = goalSec(goal);
  if (target <= 0) return { daysFrac: 0, timeFrac: 0, fill: 0, met: false };
  const daysFrac = Math.min(1, done.days / goal.daysPerWeek);
  const timeFrac = Math.min(1, done.totalSec / target);
  const met = done.days >= goal.daysPerWeek || done.totalSec >= target;
  return { daysFrac, timeFrac, fill: met ? 1 : Math.max(daysFrac, timeFrac), met };
}

/**
 * Progress toward one tab's goal for a single day: today's time against its
 * minutes a day. Time only, unlike the week, where any practice makes a day.
 */
export function dayProgress(goal: PracticeGoal, totalSec: number): { fill: number; met: boolean } {
  const target = goal.minPerDay * 60;
  if (target <= 0) return { fill: 0, met: false };
  return { fill: Math.min(1, totalSec / target), met: totalSec >= target };
}

/** The tabs whose goals are met, in tab order. */
export function metKinds(goals: PracticeGoals, done: Record<PracticeKind, GoalDone>): PracticeKind[] {
  return GOAL_KINDS.filter((k) => goalProgress(goals[k], done[k]).met);
}

/**
 * Goals to celebrate on this app open: met now, and not yet celebrated this
 * week. Within a week a goal only fills, so each goal blooms once a week.
 */
export function newlyMet(met: readonly PracticeKind[], seen: readonly PracticeKind[]): PracticeKind[] {
  return met.filter((k) => !seen.includes(k));
}

/**
 * The stored "already celebrated" list for `week` (its Monday), or empty when
 * missing, unreadable, or from an earlier week: a new week celebrates afresh.
 */
export function parseSeenMet(raw: unknown, week: string): PracticeKind[] {
  if (!raw || typeof raw !== "object") return [];
  const r = raw as { week?: unknown; kinds?: unknown };
  if (r.week !== week || !Array.isArray(r.kinds)) return [];
  const kinds = r.kinds;
  return GOAL_KINDS.filter((k) => kinds.includes(k));
}

/** Minutes as "HH:MM", e.g. 80 → "01:20". */
export function formatGoalHHMM(min: number): string {
  const h = Math.floor(min / 60);
  const m = min % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}
