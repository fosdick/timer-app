import {
  DEFAULT_PRACTICE_GOALS,
  formatGoalHHMM,
  goalDaysForSpan,
  goalSecForSpan,
  MAX_GOAL_MIN,
  parsePracticeGoals,
} from "../practice-goals";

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

  it("scales to the history window", () => {
    const yoga = DEFAULT_PRACTICE_GOALS.yoga;
    expect(goalSecForSpan(yoga, 7)).toBe(40 * 60 * 4);
    expect(goalSecForSpan(yoga, 14)).toBe(40 * 60 * 8);
    expect(goalDaysForSpan(yoga, 14)).toBe(8);
    expect(goalDaysForSpan(yoga, 30)).toBe(17);
  });

  it("no minutes means no goal", () => {
    const none = { minPerDay: 0, daysPerWeek: 3 };
    expect(goalSecForSpan(none, 14)).toBe(0);
    expect(goalDaysForSpan(none, 14)).toBe(0);
  });

  it("writes minutes as HH:MM", () => {
    expect(formatGoalHHMM(80)).toBe("01:20");
    expect(formatGoalHHMM(15)).toBe("00:15");
    expect(formatGoalHHMM(240)).toBe("04:00");
  });
});
