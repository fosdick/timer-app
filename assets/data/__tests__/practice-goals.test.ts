import {
  DEFAULT_PRACTICE_GOALS,
  formatGoalHHMM,
  goalProgress,
  goalSec,
  MAX_GOAL_MIN,
  metKinds,
  newlyMet,
  parsePracticeGoals,
  parseSeenMet,
} from "../practice-goals";

const yoga = DEFAULT_PRACTICE_GOALS.yoga; // 40 min, 4 days

describe("practice goals", () => {
  it("defaults: yoga 40 min 4 days, pranayama 15 min 3 days, meditation 20 min 3 days", () => {
    expect(DEFAULT_PRACTICE_GOALS).toEqual({
      yoga: { minPerDay: 40, daysPerWeek: 4 },
      breath: { minPerDay: 15, daysPerWeek: 3 },
      meditation: { minPerDay: 20, daysPerWeek: 3 },
    });
  });

  it("parses saved goals, falling back per tab and clamping", () => {
    expect(parsePracticeGoals(undefined)).toEqual(DEFAULT_PRACTICE_GOALS);
    expect(parsePracticeGoals("junk")).toEqual(DEFAULT_PRACTICE_GOALS);
    const g = parsePracticeGoals({
      yoga: { minPerDay: 80, daysPerWeek: 5 },
      breath: { minPerDay: 9999, daysPerWeek: 0 },
      meditation: { minPerDay: "x" },
    });
    expect(g.yoga).toEqual({ minPerDay: 80, daysPerWeek: 5 });
    expect(g.breath).toEqual({ minPerDay: MAX_GOAL_MIN, daysPerWeek: 1 });
    expect(g.meditation).toEqual(DEFAULT_PRACTICE_GOALS.meditation);
  });

  it("implies a time goal of minutes × days: yoga 160 min", () => {
    expect(goalSec(yoga)).toBe(160 * 60);
  });

  it("writes minutes as HH:MM", () => {
    expect(formatGoalHHMM(80)).toBe("01:20");
    expect(formatGoalHHMM(15)).toBe("00:15");
    expect(formatGoalHHMM(240)).toBe("04:00");
  });
});

describe("meeting a goal: either test, last 7 days", () => {
  it("is met by any amount on enough days", () => {
    expect(goalProgress(yoga, { days: 4, totalSec: 4 * 60 }).met).toBe(true);
  });

  it("is met by enough total time on fewer days", () => {
    expect(goalProgress(yoga, { days: 2, totalSec: 160 * 60 }).met).toBe(true);
  });

  it("is not met short on both", () => {
    const p = goalProgress(yoga, { days: 3, totalSec: 100 * 60 });
    expect(p.met).toBe(false);
    expect(p.daysFrac).toBe(0.75);
    expect(p.timeFrac).toBeCloseTo(0.625);
    expect(p.fill).toBe(0.75); // whichever is further
  });

  it("fills full when met", () => {
    expect(goalProgress(yoga, { days: 4, totalSec: 60 }).fill).toBe(1);
  });

  it("no minutes means no goal", () => {
    expect(goalProgress({ minPerDay: 0, daysPerWeek: 3 }, { days: 7, totalSec: 9999 })).toEqual({
      daysFrac: 0,
      timeFrac: 0,
      fill: 0,
      met: false,
    });
  });

  it("lists met tabs in tab order", () => {
    const done = {
      yoga: { days: 1, totalSec: 600 },
      breath: { days: 3, totalSec: 300 },
      meditation: { days: 1, totalSec: 3600 },
    };
    expect(metKinds(DEFAULT_PRACTICE_GOALS, done)).toEqual(["breath", "meditation"]);
  });
});

describe("the reward on the next app open", () => {
  it("celebrates goals met since the app last looked", () => {
    expect(newlyMet(["yoga", "breath"], ["breath"])).toEqual(["yoga"]);
    expect(newlyMet(["yoga"], ["yoga"])).toEqual([]);
  });

  it("celebrates again after a goal lapses and is met again", () => {
    // Last look: nothing met (yoga had lapsed). Now met again.
    expect(newlyMet(["yoga"], [])).toEqual(["yoga"]);
  });

  it("reads the stored list safely", () => {
    expect(parseSeenMet(undefined)).toEqual([]);
    expect(parseSeenMet(["meditation", "junk", "yoga"])).toEqual(["yoga", "meditation"]);
  });
});
