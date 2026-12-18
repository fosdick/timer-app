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
 * Days are out of the last 7, a rolling window ending today, never a calendar
 * week: "I don't want goals to track as weekly, it should just be the last 7
 * days ... it's a bit of a cop-out to hit a weekly goal on thursday and not
 * start again till monday, espeically when sadhana is daily".
 */
import type { PracticeKind } from "./practice-log";

export interface PracticeGoal {
  /** Minutes a practice day. 0 = no goal for this tab. */
  minPerDay: number;
  /** Practice days out of the last 7 (rolling, not a calendar week), 1–7. */
  daysPerWeek: number;
}

export type PracticeGoals = Record<PracticeKind, PracticeGoal>;

export const GOAL_KINDS: PracticeKind[] = ["yoga", "breath", "meditation"];

/** Longest daily goal the picker offers: 4 h. */
export const MAX_GOAL_MIN = 4 * 60;
export const MIN_GOAL_DAYS = 1;
export const MAX_GOAL_DAYS = 7;
/** Goals are measured over the last 7 days, today included. */
export const GOAL_SPAN_DAYS = 7;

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

/** Goal time over a window of `span` days, in seconds. 0 when there is no goal. */
export function goalSecForSpan(goal: PracticeGoal, span: number): number {
  return Math.round(goal.minPerDay * 60 * goal.daysPerWeek * (span / 7));
}

/** Goal practice days over a window of `span` days, rounded to whole days. */
export function goalDaysForSpan(goal: PracticeGoal, span: number): number {
  return goal.minPerDay > 0 ? Math.round(goal.daysPerWeek * (span / 7)) : 0;
}

/** Minutes as "HH:MM", e.g. 80 → "01:20". */
export function formatGoalHHMM(min: number): string {
  const h = Math.floor(min / 60);
  const m = min % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}
