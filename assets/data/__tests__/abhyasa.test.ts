import {
  ABHYASA_MIN_SEC,
  ABHYASA_SPAN_DAYS,
  ABHYASA_STRIP_DAYS,
  abhyasaColor,
  abhyasaDays,
  abhyasaSummary,
} from "../abhyasa";
import { localDateOf, type PracticeKind, type PracticeLog, type PracticeSession } from "../practice-log";

const TODAY = "2026-12-20";

const dayBefore = (n: number): string => {
  const [y, m, d] = TODAY.split("-").map(Number);
  return localDateOf(new Date(y, m - 1, d - n));
};

let seq = 0;
const session = (localDate: string, durationSec: number, kind: PracticeKind = "yoga"): PracticeSession => ({
  v: 1,
  id: `s${seq++}`,
  kind,
  name: "Test",
  startedAt: `${localDate}T07:00:00.000Z`,
  localDate,
  localTime: "07:00",
  utcOffsetMin: 0,
  durationSec,
  plannedSec: null,
  outcome: "completed",
  settings: {},
});

/** One 20-minute practice on each of the given days ago (0 = today). */
const logOf = (daysAgo: number[], sec = 20 * 60): PracticeLog => ({
  v: 1,
  sessions: daysAgo.map((n) => session(dayBefore(n), sec)),
});

const range = (from: number, to: number) => Array.from({ length: to - from }, (_, i) => from + i);

describe("Abhyasa: what counts as a practice day", () => {
  it("needs at least 5 minutes that day", () => {
    expect(ABHYASA_MIN_SEC).toBe(300);
    expect(abhyasaDays(logOf([0], 299)).size).toBe(0);
    expect(abhyasaDays(logOf([0], 300)).size).toBe(1);
  });

  it("adds the tabs together", () => {
    const log: PracticeLog = { v: 1, sessions: [session(TODAY, 180, "breath"), session(TODAY, 120, "meditation")] };
    expect([...abhyasaDays(log)]).toEqual([TODAY]);
  });

  it("gives a long day no more than a short one", () => {
    expect(abhyasaSummary(logOf([0], 4 * 3600), TODAY).days).toBe(1);
  });
});

describe("Abhyasa: the level is practice days in the last 180", () => {
  it("is full after 180 days in a row", () => {
    expect(ABHYASA_SPAN_DAYS).toBe(180);
    const s = abhyasaSummary(logOf(range(0, 180)), TODAY);
    expect(s.days).toBe(180);
    expect(s.level).toBe(1);
  });

  it("needs 90 practice days to pass halfway, in a row or not", () => {
    const every2nd = abhyasaSummary(logOf(range(0, 180).filter((n) => n % 2 === 0)), TODAY);
    expect(every2nd.days).toBe(90);
    expect(every2nd.level).toBe(0.5);
  });

  it("forgets days older than 180", () => {
    expect(abhyasaSummary(logOf([180, 200]), TODAY).days).toBe(0);
    expect(abhyasaSummary(logOf([179]), TODAY).days).toBe(1);
  });

  it("fades gently after a break, never resets", () => {
    const before = abhyasaSummary(logOf(range(0, 180)), TODAY).level;
    const holiday = abhyasaSummary(logOf(range(14, 180)), TODAY).level; // the last two weeks missed
    expect(before - holiday).toBeCloseTo(14 / 180);
  });
});

describe("Abhyasa: runs and the dot strip", () => {
  it("counts the current run up to today", () => {
    expect(abhyasaSummary(logOf([0, 1, 2, 4]), TODAY).currentRun).toBe(3);
  });

  it("keeps the run while today is not practised yet", () => {
    expect(abhyasaSummary(logOf([1, 2, 3]), TODAY).currentRun).toBe(3);
    expect(abhyasaSummary(logOf([2, 3]), TODAY).currentRun).toBe(0);
  });

  it("finds the longest run ever, across months", () => {
    expect(abhyasaSummary(logOf([0, ...range(30, 40), 300, 301]), TODAY).longestRun).toBe(10);
  });

  it("strips the last 28 days, oldest first", () => {
    const strip = abhyasaSummary(logOf([0, 27]), TODAY).strip;
    expect(strip).toHaveLength(ABHYASA_STRIP_DAYS);
    expect(strip[0]).toBe(true); // 27 days ago
    expect(strip[27]).toBe(true); // today
    expect(strip.filter(Boolean)).toHaveLength(2);
  });

  it("is empty with no practice", () => {
    expect(abhyasaSummary({ v: 1, sessions: [] }, TODAY)).toEqual({
      days: 0,
      level: 0,
      currentRun: 0,
      longestRun: 0,
      strip: new Array(ABHYASA_STRIP_DAYS).fill(false),
    });
  });
});

describe("Abhyasa: the colour, dull green to deep purple", () => {
  const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

  it("starts dull green", () => {
    const [r, g, b] = rgb(abhyasaColor(0));
    expect(g).toBeGreaterThan(r);
    expect(g).toBeGreaterThan(b);
  });

  it("ends deep purple", () => {
    const [r, g, b] = rgb(abhyasaColor(1));
    expect(b).toBeGreaterThan(g);
    expect(r).toBeGreaterThan(g);
    expect(Math.max(r, g, b)).toBeLessThan(160); // deep, not bright
  });

  it("clamps out-of-range levels", () => {
    expect(abhyasaColor(-1)).toBe(abhyasaColor(0));
    expect(abhyasaColor(2)).toBe(abhyasaColor(1));
    expect(abhyasaColor(NaN)).toBe(abhyasaColor(0));
  });
});
