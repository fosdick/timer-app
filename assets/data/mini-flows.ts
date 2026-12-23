/**
 * Mini flows: short sets of poses you drop into during a longer yoga practice
 * (docs/ideas/yoga-flows.md).
 *
 * Jarvis, 2026-12-22: "I need a way to see the 'mini flows' ... and insert them
 * into the current hatha flow i'm already in. on tap it starts that flow. on
 * complete mark it complete."
 *
 * A flow is a list of poses. Each pose has time to move into it (`moveSec`)
 * and then its hold (`holdSec`), so a 3 minute headstand is 3 minutes up.
 * Pure logic (tested in __tests__/mini-flows.test.ts); the clock and sounds
 * live in components/yoga/use-mini-flow.ts and yoga-view.tsx.
 */
import type { FlowPoseId } from "./flow-pose-paths";

export interface MiniFlowStep {
  name: string;
  pose: FlowPoseId;
  moveSec: number;
  holdSec: number;
}

export interface MiniFlow {
  id: string;
  name: string;
  /** The pose that stands for the flow in the row. */
  icon: FlowPoseId;
  steps: readonly MiniFlowStep[];
}

export const HEADSTAND_FLOW: MiniFlow = {
  id: "headstand",
  name: "Headstand",
  icon: "headstand",
  steps: [
    { name: "Wide-legged fold", pose: "fold-front", moveSec: 5, holdSec: 30 },
    { name: "Walk to one side", pose: "fold-walk-left", moveSec: 5, holdSec: 30 },
    { name: "Walk to the other side", pose: "fold-walk-right", moveSec: 5, holdSec: 30 },
    { name: "Hands clasped behind", pose: "fold-clasp", moveSec: 5, holdSec: 30 },
    { name: "Crown down", pose: "hs-set", moveSec: 5, holdSec: 15 },
    { name: "Headstand", pose: "headstand", moveSec: 10, holdSec: 180 },
    { name: "Wide-legged fold", pose: "fold-front", moveSec: 5, holdSec: 45 },
  ],
};

/** Filmed 2026-12-22. "Left" and "right" are the practitioner's own: the leg that is out long. */
const gateSide = (side: "left" | "right"): readonly MiniFlowStep[] => [
  { name: `Gate, ${side} leg long`, pose: `gate-${side}`, moveSec: 8, holdSec: 30 },
  { name: "Lean away, hand to the floor", pose: `gate-lean-${side}`, moveSec: 5, holdSec: 30 },
  { name: "Deep gate, hold the foot", pose: `gate-deep-${side}`, moveSec: 5, holdSec: 30 },
];

export const GATE_FLOW: MiniFlow = {
  id: "gate",
  name: "Gate",
  icon: "gate-deep-left",
  steps: [
    { name: "Table", pose: "table", moveSec: 5, holdSec: 15 },
    ...gateSide("left"),
    { name: "Table", pose: "table", moveSec: 5, holdSec: 10 },
    ...gateSide("right"),
    { name: "Table", pose: "table", moveSec: 5, holdSec: 15 },
  ],
};

/**
 * Filmed 2026-12-23 from the side, with blocks (IMG_1959), everything but the walk in and the stand up.
 * "Left" and "right" are the practitioner's own: the leg forward in pigeon.
 *
 * Jarvis, 2026-12-23: "most all should be 30sec. the exception is for these steps: pigeon, both holds,
 * both elbow twists (there is one for each direction, left / right), sleeping pigeon: are for 2 min
 * (12min). the reach need only be the 2 seconds."
 */
const LONG = 120;
const SHORT = 30;
const REACH = 2;
const pose = (name: string, p: FlowPoseId, holdSec = SHORT, moveSec = 5): MiniFlowStep => ({ name, pose: p, moveSec, holdSec });

const pigeonHolds = (side: "left" | "right"): readonly MiniFlowStep[] => [
  pose("Reach back", `pigeon-reach-cross-${side}`, REACH, 3),
  pose("Hold the back foot, other hand", `pigeon-cross-${side}`, LONG),
  pose("Pigeon", `pigeon-${side}`),
  pose("Reach back", `pigeon-reach-${side}`, REACH, 3),
  pose("Hold the back foot", `pigeon-hold-${side}`, LONG),
  pose("Pigeon", `pigeon-${side}`),
];
// both twists rest an elbow on a block, one turning each way; side two does them in the other order, as filmed
const elbowTwist = (side: "left" | "right") => pose("Elbow on the block, twist", `pigeon-elbow-${side}`, LONG);
const blockFold = (side: "left" | "right") => pose("Fold over the block", `pigeon-block-fold-${side}`, LONG);

export const PIGEON_FLOW: MiniFlow = {
  id: "pigeon",
  name: "Pigeon",
  icon: "pigeon-hold-right",
  steps: [
    pose("Table", "table-side"),
    pose("Down dog", "down-dog"),
    pose("Three-legged dog, right leg up", "three-leg-right"),
    pose("Pigeon, right leg forward", "pigeon-right", LONG, 8),
    ...pigeonHolds("right"),
    elbowTwist("right"),
    blockFold("right"),
    pose("Sleeping pigeon", "pigeon-fold-right", LONG),
    pose("Pigeon", "pigeon-right"),
    pose("Down dog", "down-dog"),
    pose("Three-legged dog, knee bent", "scorpion-right"),
    pose("Wild thing", "wild-thing-right"),
    pose("Three-legged dog, right leg up", "three-leg-right"),
    pose("Down dog", "down-dog"),
    pose("Three-legged dog, left leg up", "three-leg-left"),
    pose("Pigeon, left leg forward", "pigeon-left", LONG, 8),
    ...pigeonHolds("left"),
    blockFold("left"),
    elbowTwist("left"),
    pose("Sleeping pigeon", "pigeon-fold-left", LONG),
    pose("Pigeon", "pigeon-left"),
    pose("Down dog", "down-dog"),
    pose("Three-legged dog, knee bent", "scorpion-left"),
    pose("Wild thing", "wild-thing-left"),
    pose("Down dog", "down-dog"),
    pose("Table", "table-side"),
    pose("Child's pose", "child"),
  ],
};

export const MINI_FLOWS: readonly MiniFlow[] = [HEADSTAND_FLOW, GATE_FLOW, PIGEON_FLOW];

export const getMiniFlow = (id: string | undefined): MiniFlow | undefined => MINI_FLOWS.find((f) => f.id === id);

export const miniFlowSeconds = (flow: MiniFlow): number =>
  flow.steps.reduce((sum, s) => sum + s.moveSec + s.holdSec, 0);

/** "7 min": the flow's length to the nearest minute. */
export const miniFlowLength = (flow: MiniFlow): string => `${Math.max(1, Math.round(miniFlowSeconds(flow) / 60))} min`;

// ── playing a flow ──────────────────────────────────────────────────────────

export interface MiniFlowState {
  step: number;
  /** Moving into the pose, or holding it. */
  phase: "move" | "hold";
  /** Seconds left in this phase. */
  left: number;
}

/** What just happened, for the sounds: a new pose is called, or the flow ended. */
export type MiniFlowEvent = "change" | "done" | null;

const enter = (flow: MiniFlow, step: number): MiniFlowState => {
  const s = flow.steps[step];
  return s.moveSec > 0 ? { step, phase: "move", left: s.moveSec } : { step, phase: "hold", left: s.holdSec };
};

export const startMiniFlow = (flow: MiniFlow): MiniFlowState => enter(flow, 0);

/** Go on to the next pose now (the hold ended, or the user skipped ahead). */
export function nextPose(flow: MiniFlow, state: MiniFlowState): { state: MiniFlowState; event: MiniFlowEvent } {
  if (state.step + 1 >= flow.steps.length) return { state: { ...state, left: 0 }, event: "done" };
  return { state: enter(flow, state.step + 1), event: "change" };
}

/** Back to the start of the pose before; from the first pose, that pose again. */
export const previousPose = (flow: MiniFlow, state: MiniFlowState): MiniFlowState =>
  enter(flow, Math.max(0, state.step - 1));

/** One second passes. */
export function tickMiniFlow(flow: MiniFlow, state: MiniFlowState): { state: MiniFlowState; event: MiniFlowEvent } {
  if (state.left > 1) return { state: { ...state, left: state.left - 1 }, event: null };
  if (state.phase === "move") {
    return { state: { ...state, phase: "hold", left: flow.steps[state.step].holdSec }, event: null };
  }
  return nextPose(flow, state);
}

// ── done today ──────────────────────────────────────────────────────────────

/** A completed flow is counted in its practice session's `counts` as FLOW_COUNT + the flow's id. */
export const FLOW_COUNT = "flow:";

export const MINI_FLOWS_DONE_KEY = "yoga_mini_flows_done";

/** How many times each flow was completed on `date`. Clears at midnight, like My Sadhana's ticks. */
export interface MiniFlowsDone {
  v: 1;
  date: string;
  counts: Record<string, number>;
}

/** Whatever storage holds, as today's record; another day's (or anything unrecognised) is empty. */
export function parseMiniFlowsDone(raw: unknown, today: string): MiniFlowsDone {
  const empty: MiniFlowsDone = { v: 1, date: today, counts: {} };
  if (!raw || typeof raw !== "object") return empty;
  const { date, counts } = raw as MiniFlowsDone;
  if (date !== today || !counts || typeof counts !== "object") return empty;
  return {
    ...empty,
    counts: Object.fromEntries(Object.entries(counts).filter(([, n]) => typeof n === "number" && n > 0)),
  };
}

export function markMiniFlowDone(done: MiniFlowsDone, flowId: string, today: string): MiniFlowsDone {
  const now = parseMiniFlowsDone(done, today);
  return { ...now, counts: { ...now.counts, [flowId]: (now.counts[flowId] ?? 0) + 1 } };
}
