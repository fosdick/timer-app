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

/** The whole sit: the lead-in and 108 cycles. */
export const japaTotalSec = (m: Mantra): number =>
  JAPA_LEAD_SEC + MALA * m.cycleSec;

/** Seconds from the start bell to chant k (0-based). */
export const chantStartSec = (m: Mantra, k: number): number =>
  JAPA_LEAD_SEC + k * m.cycleSec;

/** Which take (0-3) plays as chant k (0-based). */
export const takeIndex = (m: Mantra, k: number): number =>
  Math.max(0, "ABCD".indexOf(m.order[k % m.order.length]));

/** How many chants have begun by `elapsed` seconds: 0 in the lead-in, at most 108. */
export function chantsBegun(m: Mantra, elapsed: number): number {
  if (elapsed < JAPA_LEAD_SEC) return 0;
  return Math.min(
    MALA,
    Math.floor((elapsed - JAPA_LEAD_SEC) / m.cycleSec + 1e-9) + 1,
  );
}

/** "10 min 27 s", for the length line and the Sadhana circle. */
export function formatJapaLength(sec: number): string {
  const s = Math.round(sec);
  const min = Math.floor(s / 60);
  const rest = s % 60;
  return rest ? `${min} min ${rest} s` : `${min} min`;
}
