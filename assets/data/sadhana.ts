/**
 * Sadhana — one-press daily practices.
 *
 * A Sadhana card is a named snapshot of ONE tab's settings. Pressing it fades
 * to that tab (SADHANA_FADE_MS), applies the settings, and starts the session
 * right away — through the tab's own count-in and start bell, so the practice
 * begins exactly as if you had set it up by hand and pressed Start.
 *
 * Pure data and helpers only (tested); the launch plumbing lives in
 * components/sadhana/.
 *
 * The starter cards are Jarvis's own daily practices (2026-12-14) — the app is
 * becoming a tool for that practice (docs/product-direction.md).
 */
import { NADI_SHODHANA, roundsToSessionSec, type BreathPattern } from "./breath-patterns";
import { MALA, formatJapaLength, getMantra, japaTotalSec, normalizeMalas } from "./japa";
import type { MeditationTypeId } from "./meditation-types";
import { getMiniFlow, miniFlowLength, type MiniFlow } from "./mini-flows";
import type { YogaSoundId } from "@/components/timer-settings-panel";
import { getYogaBreathSound, type YogaBreathSoundId } from "./yoga-breath-sounds";

/** Which tab a card launches. Matches the route names in app/(timer-app). */
export type SadhanaTab = "yoga" | "meditation" | "breath";

/** The yoga tab's pose timer, as a Pace sets it (see yoga-paces.ts). */
export interface YogaSetup {
  holdSec: number;
  transitionPauseMs: number;
  halfMarkPauseMs: number;
  halfMarkEnabled: boolean;
  /**
   * The cue sounds and the breath sound. Cards saved before these existed have
   * none of them, and launch with the tab's current sounds.
   */
  transitionSound?: YogaSoundId;
  halfMarkSound?: YogaSoundId;
  breathSound?: YogaBreathSoundId;
  /**
   * The saved pace this card plays. When that pace still exists, launching
   * the card loads it and makes it the active pace (its name is the title);
   * otherwise the card's own settings above are used.
   */
  paceId?: string;
  /**
   * The mini flow this card plays, bookmarked with that flow in the centre of
   * the ring. It plays the flow and leaves the tab's pace alone. If the flow no
   * longer exists, the settings above (the pace it was saved beside) are used.
   */
  flowId?: string;
  /**
   * A stack: the mini flows this circle holds. It plays the pace above, and
   * only these flows wait in the ring to be tapped. (Jarvis, 2026-12-22: "a
   * stacked sadhana has only the ones stacked"; "circles in circles".)
   */
  flowIds?: string[];
}

export interface MeditationSetup {
  typeId: MeditationTypeId;
  totalSec: number;
  /** Japa only: which mantra. Its length is the mala, so totalSec is what that came to. */
  mantraId?: string;
  /** Japa only: how many malas (1 if absent: cards saved before repeats). */
  malas?: number;
}

export interface BreathSetup {
  patternId: string;
  inhale: number;
  holdIn: number;
  exhale: number;
  holdOut: number;
  rounds: number;
  /**
   * Session length in seconds, for a card saved while working in minutes
   * rather than rounds, or on the metronome (which has no rounds). When set,
   * it is the length; `rounds` is then only informational.
   */
  totalSec?: number;
}

export type SadhanaCard =
  | { id: string; name: string; tab: "yoga"; yoga: YogaSetup }
  | { id: string; name: string; tab: "meditation"; meditation: MeditationSetup }
  | { id: string; name: string; tab: "breath"; breath: BreathSetup };

/** The flow a card plays, if it is a flow's circle. */
export const cardFlow = (card: SadhanaCard): MiniFlow | undefined =>
  card.tab === "yoga" ? getMiniFlow(card.yoga.flowId) : undefined;

/** The flows a stack holds, in order; null for any other card (or a stack whose flows are all gone). */
export function stackFlows(card: SadhanaCard): MiniFlow[] | null {
  if (card.tab !== "yoga" || !card.yoga.flowIds) return null;
  const flows = card.yoga.flowIds.map(getMiniFlow).filter((f): f is MiniFlow => !!f);
  return flows.length > 0 ? flows : null;
}

/**
 * What letting `carried` go on `onto` does: two flows make a new stack, and a
 * flow joins a stack that does not hold it yet. Anything else does nothing: a
 * pace stays a pace, and a stack does not go in a stack.
 */
export function stackDrop(carried: SadhanaCard, onto: SadhanaCard): "new" | "join" | null {
  const flow = cardFlow(carried);
  if (!flow) return null;
  const held = stackFlows(onto);
  if (held) return held.some((f) => f.id === flow.id) ? null : "join";
  const other = cardFlow(onto);
  return other && other.id !== flow.id ? "new" : null;
}

/**
 * Starter names that were changed, by card id. A stored starter still wearing
 * a former name gets the new one; one the user renamed keeps theirs.
 */
export const FORMER_STARTER_NAMES: Readonly<Record<string, readonly string[]>> = {
  cacao: ["Cacao"],
  "ujjayi-flow": ["Ujjayi Flow"],
};

/** Total fade: half to dark on the Sadhana tab, half back up on the practice. */
export const SADHANA_FADE_MS = 2000;

export const STARTER_SADHANA: readonly SadhanaCard[] = [
  {
    // The id stays "cacao" (its first name) so its practice history and
    // circle size carry over.
    id: "cacao",
    name: "Hatha",
    tab: "yoga",
    // 30 s holds with two equal 5 s pauses: between poses and at the half mark.
    yoga: { holdSec: 30, transitionPauseMs: 5000, halfMarkPauseMs: 5000, halfMarkEnabled: true, paceId: "pace_hatha" },
  },
  {
    id: "ujjayi-flow",
    name: "Vinyasa",
    tab: "yoga",
    // Paced by the ocean breath (5 in, 5 out): the sound guides the breath and
    // the timer is visual. 10 s holds, one breath each, run straight on: no
    // transition pause, no half mark, no cue sounds. (User, 2026-12-15.)
    yoga: {
      holdSec: 10,
      transitionPauseMs: 0,
      halfMarkPauseMs: 0,
      halfMarkEnabled: false,
      transitionSound: "none",
      halfMarkSound: "none",
      breathSound: "ocean-breath",
      paceId: "pace_vinyasa",
    },
  },
  {
    id: "vagus-tone-reset",
    name: "Vagus Tone Reset",
    tab: "meditation",
    meditation: { typeId: "vagus", totalSec: 6 * 60 },
  },
  {
    id: "nadi-shodhana",
    name: "Nadi Shodhana",
    tab: "breath",
    // Breath 8 (inhale = exhale), retention in and out 4, 5 rounds.
    breath: { patternId: NADI_SHODHANA.id, inhale: 8, holdIn: 4, exhale: 8, holdOut: 4, rounds: 5 },
  },
];

const minutes = (sec: number) => {
  const m = sec / 60;
  return Number.isInteger(m) ? `${m} min` : `${Math.floor(m)}:${String(sec % 60).padStart(2, "0")}`;
};

/** A one-line description shown under the card's name. */
export function sadhanaDetail(card: SadhanaCard): string {
  switch (card.tab) {
    case "yoga": {
      const y = card.yoga;
      const flow = getMiniFlow(y.flowId);
      const held = stackFlows(card);
      if (held) return `Yoga stack · ${held.map((f) => f.name).join(", ")}`;
      if (flow) return `Yoga flow · ${miniFlowLength(flow)}`;
      const pause = `${y.transitionPauseMs / 1000} s`;
      if (y.transitionPauseMs === 0 && !y.halfMarkEnabled) {
        const b = y.breathSound && y.breathSound !== "none" ? ` · ${getYogaBreathSound(y.breathSound).label}` : "";
        return `Yoga · ${y.holdSec} s holds · no pauses${b}`;
      }
      const breath = y.breathSound && y.breathSound !== "none" ? ` · ${getYogaBreathSound(y.breathSound).label}` : "";
      return y.halfMarkEnabled && y.halfMarkPauseMs === y.transitionPauseMs
        ? `Yoga · ${y.holdSec} s holds · two ${pause} pauses${breath}`
        : `Yoga · ${y.holdSec} s holds · ${pause} pause${breath}`;
    }
    case "meditation": {
      const m = card.meditation;
      if (m.typeId === "japa") {
        const mantra = getMantra(m.mantraId);
        const malas = normalizeMalas(m.malas);
        const count = malas === 1 ? `${MALA}` : `${malas} × ${MALA}`;
        return `Japa · ${mantra.label} · ${count} · ${formatJapaLength(japaTotalSec(mantra, malas))}`;
      }
      const kind = m.typeId.charAt(0).toUpperCase() + m.typeId.slice(1);
      return `Meditation · ${kind} · ${minutes(m.totalSec)}`;
    }
    case "breath": {
      const b = card.breath;
      const length = b.totalSec !== undefined ? minutes(b.totalSec) : `${b.rounds} rounds`;
      if (b.patternId === "metronome") return `Pranayama · Metronome · ${length}`;
      if (b.patternId === "natural") return `Pranayama · Natural · ${length}`;
      return `Pranayama · ${length} · ${b.inhale} in, ${b.holdIn} hold, ${b.exhale} out, ${b.holdOut} hold`;
    }
  }
}

/** The breath pattern a card runs: the base pattern with the card's counts. */
export function sadhanaBreathPattern(base: BreathPattern, b: BreathSetup): BreathPattern {
  return { ...base, inhale: b.inhale, holdIn: b.holdIn, exhale: b.exhale, holdOut: b.holdOut };
}

/**
 * Session length (seconds) for a breath card: its rounds, ending on the final
 * exhale — the same math the rounds picker uses (count = 1 s).
 */
export function sadhanaBreathTotalSec(base: BreathPattern, b: BreathSetup): number {
  if (b.totalSec !== undefined) return b.totalSec;
  return roundsToSessionSec(sadhanaBreathPattern(base, b), b.rounds, { countDurationSec: 1 });
}
