/**
 * Abhyasa — steady, continued practice, shown as a circle on Sadhana whose
 * colour is the measure: dull green at the start, deep purple at full.
 *
 * User's words (2026-12-20): "the circle when drifting is a color themed
 * gradient. from a dull green for min to a deep purple for max. the scale is
 * one interaction per day continously for 180 days. to get above the half way
 * point 90 days most have been in use ... there is no reward for longer single
 * days it's just at least one per day (maybe 5 min minimum)."
 *
 * Decided the same day (docs/ideas/abhyasa.md), option B: the level is the
 * practice days within the last 180 (today included) ÷ 180. A missed day costs
 * one day and never resets anything; a long break fades it slowly.
 *
 * A practice day: at least ABHYASA_MIN_SEC of practice that day, any tab,
 * added together. Longer days count no more.
 *
 * Pure logic only (tested in __tests__/abhyasa.test.ts).
 */
import { localDateOf, type PracticeLog } from "./practice-log";

/** Every day of this many is full: deep purple. */
export const ABHYASA_SPAN_DAYS = 180;
/** A day counts with at least this much practice, all tabs added together. */
export const ABHYASA_MIN_SEC = 5 * 60;
/** The dot strip in the summary: this many days, ending today. */
export const ABHYASA_STRIP_DAYS = 28;

const shift = (localDate: string, by: number): string => {
  const [y, m, d] = localDate.split("-").map(Number);
  return localDateOf(new Date(y, m - 1, d + by));
};

/** The local dates that count as practice days (≥ ABHYASA_MIN_SEC, all tabs). */
export function abhyasaDays(log: PracticeLog): Set<string> {
  const byDay = new Map<string, number>();
  for (const s of log.sessions) byDay.set(s.localDate, (byDay.get(s.localDate) ?? 0) + s.durationSec);
  const out = new Set<string>();
  byDay.forEach((sec, day) => {
    if (sec >= ABHYASA_MIN_SEC) out.add(day);
  });
  return out;
}

export interface AbhyasaSummary {
  /** Practice days within the last 180, today included. */
  days: number;
  /** days ÷ 180, 0–1: the colour. */
  level: number;
  /** Days in a row up to today. Today not practised yet doesn't break it: it counts to yesterday. */
  currentRun: number;
  /** The longest run of days in a row, ever. */
  longestRun: number;
  /** The last ABHYASA_STRIP_DAYS days, oldest first: practised or not. */
  strip: boolean[];
}

export function abhyasaSummary(log: PracticeLog, today: string): AbhyasaSummary {
  const set = abhyasaDays(log);
  let days = 0;
  for (let i = 0; i < ABHYASA_SPAN_DAYS; i++) if (set.has(shift(today, -i))) days++;

  let currentRun = 0;
  for (let i = set.has(today) ? 0 : 1; set.has(shift(today, -i)); i++) currentRun++;

  let longestRun = 0;
  set.forEach((day) => {
    if (set.has(shift(day, -1))) return; // not the start of a run
    let n = 1;
    while (set.has(shift(day, n))) n++;
    longestRun = Math.max(longestRun, n);
  });

  const strip: boolean[] = [];
  for (let i = ABHYASA_STRIP_DAYS - 1; i >= 0; i--) strip.push(set.has(shift(today, -i)));

  return { days, level: days / ABHYASA_SPAN_DAYS, currentRun, longestRun, strip };
}

/**
 * The colour for a level, 0–1: a straight blend from dull green to deep purple.
 * Fixed, not themed, so Abhyasa always reads the same. (A hue sweep was tried
 * first: it passed through bright green, teal and blue and read as a rainbow,
 * not as green turning purple.)
 */
export const ABHYASA_FROM = "#6b7e58"; // dull green
export const ABHYASA_TO = "#4a148c"; // deep purple

export function abhyasaColor(level: number): string {
  return mixHex(ABHYASA_FROM, ABHYASA_TO, clamp01(level));
}

/** A lighter shade of the same colour, for the circle's glow and rim. */
export function abhyasaGlow(level: number): string {
  return mixHex(abhyasaColor(level), "#ffffff", 0.45);
}

const clamp01 = (v: number) => Math.min(1, Math.max(0, Number.isFinite(v) ? v : 0));

function mixHex(a: string, b: string, t: number): string {
  const ch = (hex: string, i: number) => parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16);
  return `#${[0, 1, 2]
    .map((i) =>
      Math.round(ch(a, i) + (ch(b, i) - ch(a, i)) * t)
        .toString(16)
        .padStart(2, "0"),
    )
    .join("")}`;
}
