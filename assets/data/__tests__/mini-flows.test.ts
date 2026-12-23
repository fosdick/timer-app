import {
  GATE_FLOW,
  HEADSTAND_FLOW,
  MINI_FLOWS,
  PIGEON_FLOW,
  markMiniFlowDone,
  miniFlowLength,
  miniFlowSeconds,
  nextPose,
  parseMiniFlowsDone,
  previousPose,
  startMiniFlow,
  tickMiniFlow,
} from "../mini-flows";
import { FLOW_POSE_PATHS, FLOW_POSE_PROPS } from "../flow-pose-paths";

describe("the headstand flow", () => {
  test("goes from wide-legged fold to a 3 minute headstand and back, in 4 to 7 minutes", () => {
    const { steps } = HEADSTAND_FLOW;
    expect(steps[0].pose).toBe("fold-front");
    expect(steps.at(-1)!.pose).toBe("fold-front");
    expect(steps.find((s) => s.pose === "headstand")!.holdSec).toBe(180);
    expect(miniFlowSeconds(HEADSTAND_FLOW)).toBeGreaterThanOrEqual(4 * 60);
    expect(miniFlowSeconds(HEADSTAND_FLOW)).toBeLessThanOrEqual(7 * 60);
    expect(miniFlowLength(HEADSTAND_FLOW)).toBe("7 min");
  });
  test("the ring holds the three real flows, and no stand-ins", () => {
    expect(MINI_FLOWS.map((f) => f.id)).toEqual(["headstand", "gate", "pigeon"]);
  });
  test("every flow has a unique id and a drawing for each pose", () => {
    expect(new Set(MINI_FLOWS.map((f) => f.id)).size).toBe(MINI_FLOWS.length);
    for (const f of MINI_FLOWS) for (const p of [f.icon, ...f.steps.map((s) => s.pose)]) expect(FLOW_POSE_PATHS[p]).toMatch(/^M/i);
  });
});

describe("the pigeon flow", () => {
  // Jarvis, 2026-12-23: "most all should be 30sec. the exception is for these steps: pigeon, both holds,
  // both elbow twists ..., sleeping pigeon: are for 2 min (12min). the reach need only be the 2 seconds."
  const { steps } = PIGEON_FLOW;
  const long = (side: string) => steps.filter((s) => s.pose.endsWith(side) && s.holdSec === 120).map((s) => s.pose);
  test("holds pigeon, both foot holds, both elbow twists and sleeping pigeon for 2 min on each side: 12 min a side", () => {
    expect(long("-right")).toEqual(["pigeon-right", "pigeon-cross-right", "pigeon-hold-right", "pigeon-elbow-right", "pigeon-block-fold-right", "pigeon-fold-right"]);
    expect(long("-left")).toEqual(["pigeon-left", "pigeon-cross-left", "pigeon-hold-left", "pigeon-block-fold-left", "pigeon-elbow-left", "pigeon-fold-left"]);
  });
  test("each reach is 2 seconds and every other step 30 seconds", () => {
    for (const s of steps) {
      if (s.pose.includes("reach")) expect(s.holdSec).toBe(2);
      else if (s.holdSec !== 120) expect(s.holdSec).toBe(30);
    }
    expect(steps.filter((s) => s.pose.includes("reach"))).toHaveLength(4);
  });
  test("starts at table and ends in child's pose, without the walk in or the stand up", () => {
    expect(steps[0].pose).toBe("table-side");
    expect(steps.at(-1)!.pose).toBe("child");
  });
  test("draws the blocks where they are used", () => {
    for (const p of ["pigeon-elbow-right", "pigeon-block-fold-left", "pigeon-fold-right", "pigeon-fold-left"] as const) expect(FLOW_POSE_PROPS[p]).toMatch(/^M/i);
    expect(FLOW_POSE_PROPS["pigeon-hold-right"]).toBeUndefined();
  });
});

describe("the gate flow", () => {
  test("does the same three poses for the same time on each side, from table to table", () => {
    const { steps } = GATE_FLOW;
    expect(steps.map((s) => s.pose).filter((p) => p === "table")).toHaveLength(3);
    const side = (k: string) =>
      steps.filter((s) => s.pose.endsWith(k)).map((s) => [s.pose.replace(k, ""), s.moveSec, s.holdSec]);
    expect(side("-left")).toHaveLength(3);
    expect(side("-left")).toEqual(side("-right"));
    expect(miniFlowLength(GATE_FLOW)).toBe("5 min");
  });
});

describe("playing", () => {
  test("a pose is moved into, then held for its full time, then the next is called", () => {
    let state = startMiniFlow(HEADSTAND_FLOW);
    expect(state).toEqual({ step: 0, phase: "move", left: 5 });
    for (let i = 0; i < 5; i++) state = tickMiniFlow(HEADSTAND_FLOW, state).state;
    expect(state).toEqual({ step: 0, phase: "hold", left: 30 });
    for (let i = 0; i < 29; i++) state = tickMiniFlow(HEADSTAND_FLOW, state).state;
    expect(tickMiniFlow(HEADSTAND_FLOW, state)).toEqual({ state: { step: 1, phase: "move", left: 5 }, event: "change" });
  });
  test("runs exactly its length, calling each change once and ending once", () => {
    let state = startMiniFlow(HEADSTAND_FLOW);
    const events: string[] = [];
    let seconds = 0;
    while (!events.includes("done") && seconds < 10_000) {
      const r = tickMiniFlow(HEADSTAND_FLOW, state);
      state = r.state;
      seconds++;
      if (r.event) events.push(r.event);
    }
    expect(seconds).toBe(miniFlowSeconds(HEADSTAND_FLOW));
    expect(events).toEqual([...Array(HEADSTAND_FLOW.steps.length - 1).fill("change"), "done"]);
  });
  test("skipping ahead calls the next pose; from the last one it completes the flow", () => {
    expect(nextPose(HEADSTAND_FLOW, { step: 5, phase: "hold", left: 90 })).toEqual({
      state: { step: 6, phase: "move", left: 5 },
      event: "change",
    });
    expect(nextPose(HEADSTAND_FLOW, { step: 6, phase: "hold", left: 40 }).event).toBe("done");
  });
});

describe("going back", () => {
  test("starts the pose before from its beginning; the first pose starts over", () => {
    expect(previousPose(HEADSTAND_FLOW, { step: 5, phase: "hold", left: 90 })).toEqual({ step: 4, phase: "move", left: 5 });
    expect(previousPose(HEADSTAND_FLOW, { step: 0, phase: "hold", left: 12 })).toEqual({ step: 0, phase: "move", left: 5 });
  });
});

describe("done today", () => {
  test("counts completions, and clears on a new day", () => {
    let d = parseMiniFlowsDone(null, "2026-12-23");
    d = markMiniFlowDone(d, "headstand", "2026-12-23");
    d = markMiniFlowDone(d, "headstand", "2026-12-23");
    expect(d.counts).toEqual({ headstand: 2 });
    expect(parseMiniFlowsDone(d, "2026-12-24").counts).toEqual({});
    expect(markMiniFlowDone(d, "headstand", "2026-12-24").counts).toEqual({ headstand: 1 });
  });
  test("anything unrecognised is an empty day", () => {
    for (const raw of ["x", 3, {}, { date: "2026-12-23" }, { date: "2026-12-23", counts: { a: "1" } }]) {
      expect(parseMiniFlowsDone(raw, "2026-12-23").counts).toEqual({});
    }
  });
});
