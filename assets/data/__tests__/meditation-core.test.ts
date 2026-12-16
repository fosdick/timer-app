import { chimeMarks, meditationView, type MeditationConfig } from "../meditation-core";
import { MEDITATION_TYPES, meditationType, VAGUS_PULSE_SEC } from "../meditation-types";

/** Walk a session in fixed steps and collect every cue that fired. */
const run = (c: MeditationConfig, step = 0.25) => {
  const fired: { at: number; cue: string }[] = [];
  let prev = 0;
  for (let i = 1; i * step <= c.totalSec + step; i++) {
    const t = i * step;
    const v = meditationView(t, prev, c);
    if (v.cue) fired.push({ at: t, cue: v.cue });
    prev = t;
  }
  return fired;
};

describe("chime marks", () => {
  it("off sounds nothing", () => {
    expect(chimeMarks(600, "off")).toEqual([]);
    expect(run({ totalSec: 600, chime: "off" })).toEqual([]);
  });

  it("half sounds once, at the midpoint", () => {
    expect(run({ totalSec: 600, chime: "half" })).toEqual([{ at: 300, cue: "chime" }]);
  });

  it("quarters sound at 1/4, 1/2 and 3/4", () => {
    expect(run({ totalSec: 600, chime: "quarters" }).map((f) => f.at)).toEqual([150, 300, 450]);
  });

  it("a slow tick still fires a mark it jumped over, once", () => {
    const c: MeditationConfig = { totalSec: 600, chime: "half" };
    expect(meditationView(302, 297, c).cue).toBe("chime");
    expect(meditationView(303, 302, c).cue).toBeNull();
  });
});

describe("metronome pulse", () => {
  const vagus: MeditationConfig = { totalSec: 300, chime: "off", pulseSec: 6 };

  it("clicks every 6 seconds and never on the start or the finish", () => {
    const at = run(vagus).map((f) => f.at);
    expect(at[0]).toBe(6);
    expect(at.every((t) => t % 6 === 0)).toBe(true);
    expect(at).not.toContain(0);
    expect(at).not.toContain(300); // the end bell owns the finishing tick
    expect(at.length).toBe(300 / 6 - 1);
  });

  it("a chime on a pulse mark replaces that click — one sound per tick", () => {
    const fired = run({ ...vagus, chime: "half" });
    expect(fired.find((f) => f.at === 150)).toEqual({ at: 150, cue: "chime" });
    expect(fired.filter((f) => f.at === 150)).toHaveLength(1);
  });

  it("no pulse configured means no clicks", () => {
    expect(run({ totalSec: 60, chime: "off", pulseSec: 0 })).toEqual([]);
  });
});

describe("finishing", () => {
  const c: MeditationConfig = { totalSec: 600, chime: "quarters", pulseSec: 6 };

  it("finishes exactly at the total, not before", () => {
    expect(meditationView(599.9, 599.6, c).finished).toBe(false);
    expect(meditationView(600, 599.9, c).finished).toBe(true);
  });

  it("the finishing tick carries no cue of its own", () => {
    expect(meditationView(600, 599.5, c).cue).toBeNull();
    expect(meditationView(650, 599.5, c).cue).toBeNull();
  });

  it("clamps elapsed and counts the remaining time down", () => {
    expect(meditationView(-3, 0, c).elapsed).toBe(0);
    expect(meditationView(120, 119, c).totalRemaining).toBe(480);
    expect(meditationView(9999, 599, c).totalRemaining).toBe(0);
  });
});

describe("types", () => {
  it("keeps the order Silent, Japa, Ocean, Vagus", () => {
    expect(MEDITATION_TYPES.map((t) => t.id)).toEqual(["silent", "japa", "ocean", "vagus"]);
  });

  it("Vagus is a 6-second metronome over the ocean bed", () => {
    const v = meditationType("vagus");
    expect(v.pulseSec).toBe(VAGUS_PULSE_SEC);
    expect(VAGUS_PULSE_SEC).toBe(6);
    expect(v.ambienceId).toBe("ocean");
  });

  it("Ocean is the ocean bed with no clicks", () => {
    const o = meditationType("ocean");
    expect(o.ambienceId).toBe("ocean");
    expect(o.pulseSec).toBeUndefined();
  });

  it("Japa is available, with no ambience or clicks of its own", () => {
    const j = meditationType("japa");
    expect(j.available).toBe(true);
    expect(j.ambienceId).toBeUndefined();
    expect(j.pulseSec).toBeUndefined();
  });
});
