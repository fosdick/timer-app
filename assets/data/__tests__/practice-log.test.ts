import {
  appendSession,
  dayLabel,
  formatDuration,
  historyByDay,
  DEFAULT_FREQUENCY_WINDOW,
  parseFrequencyWindow,
  practiceDaysByCard,
  recentSummary,
  totalsByKind,
  bumpCount,
  closeSession,
  emptyLog,
  IDLE_CLOSE_MS,
  isStale,
  mergeLogs,
  MAX_SESSIONS,
  onReturnToApp,
  openSession,
  parseLog,
  pauseSession,
  PracticeSession,
  removeSession,
  resumeSession,
  SessionMeta,
} from "../practice-log";

const T0 = Date.UTC(2026, 11, 14, 14, 5, 0); // a fixed instant
const sec = (n: number) => n * 1000;

const nadi: SessionMeta = {
  name: "Nadi Shodhana",
  plannedSec: 236,
  settings: { patternId: "nadi", inhale: 8, holdIn: 4, exhale: 8, holdOut: 4 },
  sadhana: { id: "nadi-shodhana", name: "Nadi Shodhana" },
};

describe("practice log", () => {
  it("counts only active time across pauses", () => {
    let s = openSession("breath", nadi, T0);
    s = pauseSession(s, T0 + sec(60));
    s = resumeSession(s, T0 + sec(600)); // a 9-minute pause doesn't count
    const rec = closeSession(s, T0 + sec(630), false)!;
    expect(rec.durationSec).toBe(90);
    expect(rec.outcome).toBe("stopped");
  });

  it("marks a session that reached its planned length as completed, even without the finished signal", () => {
    const s = openSession("breath", nadi, T0);
    expect(closeSession(s, T0 + sec(235), false)!.outcome).toBe("completed");
    expect(closeSession(s, T0 + sec(200), true)!.outcome).toBe("completed");
    expect(closeSession(s, T0 + sec(200), false)!.outcome).toBe("stopped");
  });

  it("drops accidental starts shorter than the minimum", () => {
    expect(closeSession(openSession("meditation", nadi, T0), T0 + sec(9), false)).toBeNull();
  });

  it("records the readable fields, the card and the counts", () => {
    let s = openSession("yoga", { name: "Cacao", plannedSec: null, settings: { holdSec: 30 } }, T0);
    s = bumpCount(bumpCount(s, "holds"), "holds");
    const rec = closeSession(s, T0 + sec(75), false)!;
    expect(rec).toMatchObject({
      v: 1,
      kind: "yoga",
      name: "Cacao",
      startedAt: "2026-12-14T14:05:00.000Z",
      plannedSec: null,
      outcome: "stopped",
      counts: { holds: 2 },
      settings: { holdSec: 30 },
    });
    expect(rec.localDate).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(rec.localTime).toMatch(/^\d{2}:\d{2}$/);
    expect(rec.sadhanaId).toBeUndefined();

    const fromCard = closeSession(openSession("breath", nadi, T0), T0 + sec(30), false)!;
    expect(fromCard.sadhanaId).toBe("nadi-shodhana");
    expect(fromCard.sadhanaName).toBe("Nadi Shodhana");
  });

  it("treats a long idle pause as the end of the session", () => {
    const s = pauseSession(openSession("yoga", nadi, T0), T0 + sec(60));
    expect(isStale(s, T0 + sec(60) + IDLE_CLOSE_MS - 1)).toBe(false);
    expect(isStale(s, T0 + sec(60) + IDLE_CLOSE_MS)).toBe(true);
    expect(isStale(resumeSession(s, T0 + sec(61)), T0 + sec(60) + IDLE_CLOSE_MS * 2)).toBe(false);
  });

  it("does not count time away from the app (2026-12-18 yoga over-count)", () => {
    // Practise 30 min, put the app away mid-flow, come back 40 min later.
    let s = openSession("yoga", nadi, T0);
    s = pauseSession(s, T0 + sec(1800)); // the app went to the background
    const back = T0 + sec(1800 + 2400);
    expect(onReturnToApp(s, back, true)).toBe("close");
    expect(closeSession(s, back, false)!.durationSec).toBe(1800);
  });

  it("picks the session up again when back within the idle window", () => {
    const s = pauseSession(openSession("yoga", nadi, T0), T0 + sec(600));
    const back = T0 + sec(600) + IDLE_CLOSE_MS - 1;
    expect(onReturnToApp(s, back, true)).toBe("resume");
    expect(onReturnToApp(s, back, false)).toBe("keep");
    const rec = closeSession(resumeSession(s, back), back + sec(60), false)!;
    expect(rec.durationSec).toBe(660); // the time away is not counted
  });

  it("removes one session by id and leaves the rest", () => {
    const a = closeSession(openSession("yoga", nadi, T0), T0 + sec(60), false)!;
    const b = closeSession(openSession("breath", nadi, T0 + sec(100)), T0 + sec(200), false)!;
    const log = appendSession(appendSession(emptyLog(), a), b);
    expect(removeSession(log, a.id).sessions.map((x) => x.id)).toEqual([b.id]);
    expect(removeSession(log, "nope").sessions).toHaveLength(2);
  });

  it("undo of a clear restores the old sessions and keeps new ones", () => {
    const a = closeSession(openSession("yoga", nadi, T0), T0 + sec(60), false)!;
    const b = closeSession(openSession("breath", nadi, T0 + sec(100)), T0 + sec(200), false)!;
    const c = closeSession(openSession("meditation", nadi, T0 + sec(900)), T0 + sec(960), false)!;
    const cleared = appendSession(appendSession(emptyLog(), a), b);
    const since = appendSession(emptyLog(), c);
    expect(mergeLogs(since, cleared).sessions.map((x) => x.id)).toEqual([a.id, b.id, c.id]);
    expect(mergeLogs(cleared, cleared).sessions).toHaveLength(2);
  });

  it("appends in time order, dedupes by id, and caps the history", () => {
    const rec = (i: number): PracticeSession =>
      closeSession(openSession("meditation", nadi, T0 + sec(i * 1000)), T0 + sec(i * 1000 + 60), false)!;
    let log = appendSession(appendSession(emptyLog(), rec(2)), rec(1));
    expect(log.sessions.map((x) => x.id)).toEqual([rec(1).id, rec(2).id]);
    log = appendSession(log, rec(2));
    expect(log.sessions).toHaveLength(2);

    let big = emptyLog();
    big = { v: 1, sessions: Array.from({ length: MAX_SESSIONS }, (_, i) => rec(i + 10)) };
    big = appendSession(big, rec(MAX_SESSIONS + 10));
    expect(big.sessions).toHaveLength(MAX_SESSIONS);
    expect(big.sessions[0].id).toBe(rec(11).id);
  });

  it("parses whatever storage holds", () => {
    expect(parseLog(null)).toEqual(emptyLog());
    expect(parseLog("junk")).toEqual(emptyLog());
    expect(parseLog({ sessions: [{ id: "a" }, null, 3] }).sessions).toHaveLength(1);
  });
});

describe("practice history helpers", () => {
  const rec = (localDate: string, localTime: string, durationSec: number, name = "Box"): PracticeSession => ({
    v: 1,
    id: `breath-${localDate}-${localTime}`,
    kind: "breath",
    name,
    startedAt: `${localDate}T${localTime}:00.000Z`,
    localDate,
    localTime,
    utcOffsetMin: 0,
    durationSec,
    plannedSec: null,
    outcome: "completed",
    settings: {},
  });

  it("formats durations for one row", () => {
    expect(formatDuration(45)).toBe("45 s");
    expect(formatDuration(60)).toBe("1 min");
    expect(formatDuration(252)).toBe("4 min 12 s");
    expect(formatDuration(3600)).toBe("1 h");
    expect(formatDuration(3900)).toBe("1 h 5 min");
  });

  it("labels days relative to today", () => {
    expect(dayLabel("2026-12-14", "2026-12-14")).toBe("Today");
    expect(dayLabel("2026-12-13", "2026-12-14")).toBe("Yesterday");
    expect(dayLabel("2026-12-08", "2026-12-14")).toBe("Tue 8 Dec");
    expect(dayLabel("2025-12-31", "2026-01-01")).toBe("Yesterday");
    expect(dayLabel("2025-12-30", "2026-01-01")).toBe("Tue 30 Dec 2025");
  });

  it("groups the newest sessions by day, newest first", () => {
    const log = {
      v: 1 as const,
      sessions: [rec("2026-12-12", "07:00", 60), rec("2026-12-14", "07:00", 60), rec("2026-12-14", "18:30", 60, "Nadi")],
    };
    const days = historyByDay(log, "2026-12-14", 10);
    expect(days.map((d) => d.label)).toEqual(["Today", "Sat 12 Dec"]);
    expect(days[0].sessions.map((s) => s.name)).toEqual(["Nadi", "Box"]);
    expect(historyByDay(log, "2026-12-14", 1).flatMap((d) => d.sessions)).toHaveLength(1);
  });

  it("summarises practice days and time over the last two weeks", () => {
    const log = {
      v: 1 as const,
      sessions: [
        rec("2026-11-30", "07:00", 999), // 15 days back: outside
        rec("2026-12-01", "07:00", 60), // 14th day back: inside
        rec("2026-12-14", "07:00", 120),
        rec("2026-12-14", "08:00", 30),
      ],
    };
    expect(recentSummary(log, "2026-12-14")).toEqual({ days: 2, totalSec: 210 });
  });

  it("counts practice days per Sadhana card, once per day", () => {
    const card = (localDate: string, localTime: string, sadhanaId?: string) => ({
      ...rec(localDate, localTime, 60),
      sadhanaId,
    });
    const log = {
      v: 1 as const,
      sessions: [
        card("2026-11-30", "07:00", "cacao"), // outside the 14 days
        card("2026-12-01", "07:00", "cacao"),
        card("2026-12-14", "07:00", "cacao"),
        card("2026-12-14", "19:00", "cacao"), // same day again
        card("2026-12-10", "07:00", "nadi-shodhana"),
        card("2026-12-10", "08:00"), // not from a card
      ],
    };
    expect(practiceDaysByCard(log, "2026-12-14")).toEqual({ cacao: 2, "nadi-shodhana": 1 });
  });

  it("reads the frequency window preference, defaulting to two weeks", () => {
    expect(DEFAULT_FREQUENCY_WINDOW).toBe(14);
    expect(parseFrequencyWindow(30)).toBe(30);
    expect(parseFrequencyWindow(undefined)).toBe(14);
    expect(parseFrequencyWindow(21)).toBe(14);
    expect(parseFrequencyWindow("7")).toBe(14);
  });

  it("counts card days over whichever window is chosen", () => {
    const log = {
      v: 1 as const,
      sessions: [
        { ...rec("2026-12-14", "07:00", 60), sadhanaId: "cacao" },
        { ...rec("2026-12-01", "07:00", 60), sadhanaId: "cacao" },
      ],
    };
    expect(practiceDaysByCard(log, "2026-12-14", 7)).toEqual({ cacao: 1 });
    expect(practiceDaysByCard(log, "2026-12-14", 30)).toEqual({ cacao: 2 });
    expect(recentSummary(log, "2026-12-14", 7).days).toBe(1);
  });
});

describe("totals by tab", () => {
  const at = (kind: PracticeSession["kind"], localDate: string, durationSec: number, n: number): PracticeSession => ({
    v: 1,
    id: `${kind}-${localDate}-${n}`,
    kind,
    name: kind,
    startedAt: `${localDate}T0${n}:00:00.000Z`,
    localDate,
    localTime: `0${n}:00`,
    utcOffsetMin: 0,
    durationSec,
    plannedSec: null,
    outcome: "completed",
    settings: {},
  });
  const log = {
    v: 1 as const,
    sessions: [
      at("yoga", "2026-12-14", 1200, 1),
      at("yoga", "2026-12-10", 600, 2),
      at("breath", "2026-12-14", 300, 3),
      at("meditation", "2026-11-01", 900, 4), // outside 14 days
    ],
  };

  it("counts sessions and time per tab, always all three, in tab order", () => {
    expect(totalsByKind(log, "2026-12-14", 14)).toEqual([
      { kind: "yoga", sessions: 2, totalSec: 1800, days: 2 },
      { kind: "breath", sessions: 1, totalSec: 300, days: 1 },
      { kind: "meditation", sessions: 0, totalSec: 0, days: 0 },
    ]);
  });

  it("follows the window", () => {
    expect(totalsByKind(log, "2026-12-14", 3)[0]).toEqual({ kind: "yoga", sessions: 1, totalSec: 1200, days: 1 });
    expect(totalsByKind(log, "2026-12-14", 60)[2]).toEqual({ kind: "meditation", sessions: 1, totalSec: 900, days: 1 });
  });

  it("is all zeros for an empty log", () => {
    expect(totalsByKind({ v: 1, sessions: [] }, "2026-12-14").every((t) => t.sessions === 0 && t.totalSec === 0)).toBe(true);
  });
});
