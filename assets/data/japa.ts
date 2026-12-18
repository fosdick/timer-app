/**
 * Japa — a mala of 108 chants on the Meditation tab, in Jarvis's own voice,
 * recorded in his shrine.
 *
 * Each mantra is four takes of the chant, picked in Sound Lab from the steadiest
 * stretch of one recording and cut to the same cycle (the chant plus its breath).
 * The app plays them in a fixed, shuffled order, never the same take twice in a
 * row: one take looped 108 times starts to sound like a machine, and four in
 * turn still sound like one person sitting. Playing them one by one is also what
 * lets the screen count them ("54 / 108").
 *
 * The length of a sit is not chosen; it is the mala: a short lead-in after the
 * start bell, then 108 cycles. The last take ends in its own breath, and then
 * the end bell sounds.
 *
 * A sit can be several malas (user, 2026-12-17: "the option to preform xN
 * japa's. so a repeat option"). Between two malas a bell sounds and there is
 * a short quiet before the next 108, like turning the mala at the guru bead.
 *
 * Pure: no React, no audio. The take files are require()'d so the screen can
 * load them, as the other sound catalogs do.
 */

export type MantraId = "om-namah-shivaya" | "om-gam-ganapataye-namaha";

export interface Mantra {
  id: MantraId;
  label: string;
  /** Seconds from one chant's start to the next (chant + breath). */
  cycleSec: number;
  /** The four takes, A to D, each exactly one cycle long. */
  takes: number[];
  /** Which take plays as chant 1..108, as letters A-D. From Sound Lab's order.json. */
  order: string;
}

/** One mala. */
export const MALA = 108;

/** From the start bell to the first chant, so the two don't overlap. */
export const JAPA_LEAD_SEC = 2;
/** The quiet after the bell between two malas, before the next first chant. */
export const MALA_TURN_SEC = 3;
/** Most malas in one sit. */
export const MAX_MALAS = 9;

/** A whole number of malas, 1 to MAX_MALAS (1 if missing or unreadable). */
export function normalizeMalas(n: unknown): number {
  if (typeof n !== "number" || !Number.isFinite(n)) return 1;
  return Math.min(MAX_MALAS, Math.max(1, Math.round(n)));
}

/** "1 mala", "3 malas". */
export const malasLabel = (n: number): string => (n === 1 ? "1 mala" : `${n} malas`);

// Both orders came from the same seeded shuffle in Sound Lab (rounds of four,
// never one take twice in a row), so they are the same string.
const ORDER =
  "ABDCBCADACBDCDABCDBACDABCBADCDABABCDABCDCDBADCABDBCACDABDBCACDBABDCABCDABDCABDCABACDABCDBCADBADCDABCDABCBCDA";

export const MANTRAS: Mantra[] = [
  {
    // New Recording 2 (night, the shrine), chants 89, 86, 95, 94: 7:16-8:32.
    id: "om-namah-shivaya",
    label: "Om Namah Shivaya",
    cycleSec: 5.79,
    takes: [
      require("../sounds/japa/om-namah-shivaya-a.wav"),
      require("../sounds/japa/om-namah-shivaya-b.wav"),
      require("../sounds/japa/om-namah-shivaya-c.wav"),
      require("../sounds/japa/om-namah-shivaya-d.wav"),
    ],
    order: ORDER,
  },
  {
    // "om gam ganapataye namaha" (the shrine), repetitions 32, 22, 36, 40: 1:20-2:21.
    id: "om-gam-ganapataye-namaha",
    label: "Om Gam Ganapataye Namaha",
    cycleSec: 3.28,
    takes: [
      require("../sounds/japa/om-gam-ganapataye-namaha-a.wav"),
      require("../sounds/japa/om-gam-ganapataye-namaha-b.wav"),
      require("../sounds/japa/om-gam-ganapataye-namaha-c.wav"),
      require("../sounds/japa/om-gam-ganapataye-namaha-d.wav"),
    ],
    order: ORDER,
  },
];

export const DEFAULT_MANTRA: MantraId = "om-namah-shivaya";

export const getMantra = (id: string | undefined): Mantra =>
  MANTRAS.find((m) => m.id === id) ?? MANTRAS[0];

/** One mala and the turn after it: where each mala starts relative to the last. */
const malaSpanSec = (m: Mantra): number => MALA * m.cycleSec + MALA_TURN_SEC;

/** The whole sit: the lead-in, 108 cycles per mala, and a turn between malas. */
export const japaTotalSec = (m: Mantra, malas = 1): number =>
  JAPA_LEAD_SEC + malas * MALA * m.cycleSec + (malas - 1) * MALA_TURN_SEC;

/** Seconds from the start bell to chant k (0-based, counting across malas). */
export const chantStartSec = (m: Mantra, k: number): number =>
  JAPA_LEAD_SEC + k * m.cycleSec + Math.floor(k / MALA) * MALA_TURN_SEC;

/** Seconds from the start bell to the bell that ends mala j (1-based) and turns to the next. */
export const turnBellSec = (m: Mantra, j: number): number =>
  JAPA_LEAD_SEC + j * MALA * m.cycleSec + (j - 1) * MALA_TURN_SEC;

/** Which take (0-3) plays as chant k (0-based). */
export const takeIndex = (m: Mantra, k: number): number =>
  Math.max(0, "ABCD".indexOf(m.order[k % m.order.length]));

/**
 * How many chants have begun by `elapsed` seconds, across all malas: 0 in the
 * lead-in, at most malas × 108. Holds at the mala's 108 through the turn.
 */
export function chantsBegun(m: Mantra, elapsed: number, malas = 1): number {
  if (elapsed < JAPA_LEAD_SEC) return 0;
  const t = elapsed - JAPA_LEAD_SEC;
  const j = Math.min(malas - 1, Math.floor(t / malaSpanSec(m) + 1e-9));
  const within = t - j * malaSpanSec(m);
  return j * MALA + Math.min(MALA, Math.floor(within / m.cycleSec + 1e-9) + 1);
}

/**
 * Where a paused Japa sit picks up: the start of the chant it was stopped in,
 * so that chant is heard whole on Start. Stopped in the lead-in or a turn's
 * quiet, it picks up where it stopped. (Stop pauses: "let's match meditate with
 * a resume like pranayama" — user, 2026-12-17.)
 */
export function japaResumeSec(m: Mantra, elapsed: number, malas = 1): number {
  const begun = chantsBegun(m, elapsed, malas);
  if (begun === 0) return elapsed;
  const start = chantStartSec(m, begun - 1);
  return elapsed < start + m.cycleSec ? start : elapsed;
}

/** The first chant (0-based) due at or after `elapsed`: where a resumed sit's chanting picks up. */
export function nextChantIndex(m: Mantra, elapsed: number, malas = 1): number {
  let k = chantsBegun(m, elapsed, malas);
  if (k > 0 && chantStartSec(m, k - 1) >= elapsed - 1e-6) k -= 1;
  return Math.min(k, malas * MALA);
}

/** Where a sit is: which mala (1-based) and which chant of it (0 to 108). */
export function japaPosition(
  m: Mantra,
  elapsed: number,
  malas = 1,
): { mala: number; chant: number } {
  const begun = chantsBegun(m, elapsed, malas);
  if (begun === 0) return { mala: 1, chant: 0 };
  const mala = Math.ceil(begun / MALA);
  return { mala, chant: begun - (mala - 1) * MALA };
}

/** "10 min 27 s", for the length line and the Sadhana circle. */
export function formatJapaLength(sec: number): string {
  const s = Math.round(sec);
  const min = Math.floor(s / 60);
  const rest = s % 60;
  return rest ? `${min} min ${rest} s` : `${min} min`;
}
