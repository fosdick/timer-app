import {
  dayProgress,
  DEFAULT_PRACTICE_GOALS,
  formatGoalHHMM,
  goalProgress,
  goalSec,
  goalWeekSpan,
  goalWeekStart,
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

// Canon 16: goals run Monday to Sunday and start over at the end of Sunday.
describe("the goal week: Monday to Sunday, local time", () => {
  it("counts the days so far, today included", () => {
    expect(goalWeekSpan("2026-12-14")).toBe(1); // Monday
    expect(goalWeekSpan("2026-12-17")).toBe(4); // Thursday
    expect(goalWeekSpan("2026-12-20")).toBe(7); // Sunday
  });

  it("starts over on Monday", () => {
    expect(goalWeekStart("2026-12-20")).toBe("2026-12-14"); // Sunday: still last week
    expect(goalWeekStart("2026-12-21")).toBe("2026-12-21"); // Monday: a new week
  });

  it("crosses months and years", () => {
    expect(goalWeekStart("2027-01-01")).toBe("2026-12-28"); // a Friday
    expect(goalWeekSpan("2027-01-01")).toBe(5);
  });
});

describe("meeting a goal: either test, this week", () => {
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

// Canon 17: the reward shows on the next open, never during practice, once per
// goal per week.
describe("the reward on the next app open", () => {
  it("celebrates goals met and not yet celebrated this week", () => {
    expect(newlyMet(["yoga", "breath"], ["breath"])).toEqual(["yoga"]);
    expect(newlyMet(["yoga"], ["yoga"])).toEqual([]);
  });

  it("remembers this week's celebrations, and forgets them in a new week", () => {
    const stored = { week: "2026-12-14", kinds: ["yoga"] };
    expect(parseSeenMet(stored, "2026-12-14")).toEqual(["yoga"]);
    expect(parseSeenMet(stored, "2026-12-21")).toEqual([]);
  });

  it("reads the stored list safely", () => {
    expect(parseSeenMet(undefined, "2026-12-14")).toEqual([]);
    expect(parseSeenMet(["yoga"], "2026-12-14")).toEqual([]); // the old rolling-window shape
    expect(parseSeenMet({ week: "2026-12-14", kinds: ["meditation", "junk", "yoga"] }, "2026-12-14")).toEqual([
      "yoga",
      "meditation",
    ]);
  });
});

describe("today: time against the minutes a day", () => {
  const goal = { minPerDay: 20, daysPerWeek: 3 };
  it("fills with the time practised and closes at the full minutes", () => {
    expect(dayProgress(goal, 0)).toEqual({ fill: 0, met: false });
    expect(dayProgress(goal, 10 * 60)).toEqual({ fill: 0.5, met: false });
    expect(dayProgress(goal, 20 * 60 - 1).met).toBe(false);
    expect(dayProgress(goal, 20 * 60)).toEqual({ fill: 1, met: true });
    expect(dayProgress(goal, 60 * 60)).toEqual({ fill: 1, met: true });
  });
  it("has nothing to meet without a goal", () => {
    expect(dayProgress({ minPerDay: 0, daysPerWeek: 3 }, 3600)).toEqual({ fill: 0, met: false });
  });
});
