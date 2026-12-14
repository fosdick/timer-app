/**
 * Meditation session logic. Pure — no React, no timers, no audio.
 *
 * A sit is a plain countdown, framed like the Pranayama tab: the screen's
 * count-in ("Begin in N") runs first, the start bell sounds when it reaches 0,
 * and the end bell sounds when time is up. Between them, two optional sound
 * layers, both computed here so they can be tested:
 *
 * - CHIME (sticks): off, at the halfway mark, or at every quarter.
 * - PULSE (metronome): a click every N seconds — the Vagus type, 6 s, the same
 *   pace the lotus opens and closes at.
 *
 * One sound per tick. A chime that lands on a pulse replaces that click (same
 * moment, so the grid timing is untouched), and the finishing tick sounds
 * nothing of its own — the end bell owns it. That is the overlap rule the breath
 * timer learned the hard way: a phase cue and the finishing cue on one tick.
 */

export type ChimeMode = "off" | "half" | "quarters";

export interface MeditationConfig {
  /** Session length in seconds (the count-in is NOT part of it). */
  totalSec: number;
  chime: ChimeMode;
  /** Seconds between metronome clicks; 0 or undefined = no metronome. */
  pulseSec?: number;
}

export type MeditationCue = "chime" | "pulse";

export interface MeditationView {
  /** Seconds since the session began, clamped to totalSec. */
  elapsed: number;
  totalRemaining: number;
  /** The sound for this tick, if a mark was crossed; null otherwise. */
  cue: MeditationCue | null;
  finished: boolean;
}

export const CHIME_MODES: { id: ChimeMode; label: string }[] = [
  { id: "off", label: "Off" },
  { id: "half", label: "Half" },
  { id: "quarters", label: "Quarters" },
];

/** The chime marks, in seconds from the start. */
export function chimeMarks(totalSec: number, mode: ChimeMode): number[] {
  if (mode === "half") return [totalSec / 2];
  if (mode === "quarters") return [totalSec / 4, totalSec / 2, (3 * totalSec) / 4];
  return [];
}

/** True when some multiple of `step` (> 0) falls in the window (a, b]. */
const crossesMultiple = (a: number, b: number, step: number): boolean =>
  Math.floor(b / step) > Math.floor(a / step);

/**
 * The view at `elapsed` seconds. `prevElapsed` is the previous tick; a mark fires
 * when it lands in the half-open window (prevElapsed, elapsed].
 */
export function meditationView(
  elapsedRaw: number,
  prevElapsed: number,
  c: MeditationConfig,
): MeditationView {
  const elapsed = Math.min(Math.max(elapsedRaw, 0), c.totalSec);
  const finished = elapsed >= c.totalSec;

  let cue: MeditationCue | null = null;
  if (!finished && elapsed > prevElapsed) {
    if (chimeMarks(c.totalSec, c.chime).some((m) => m > prevElapsed && m <= elapsed)) {
      cue = "chime";
    } else if (c.pulseSec && c.pulseSec > 0 && crossesMultiple(prevElapsed, elapsed, c.pulseSec)) {
      cue = "pulse";
    }
  }

  return {
    elapsed,
    totalRemaining: Math.max(0, c.totalSec - elapsed),
    cue,
    finished,
  };
}
