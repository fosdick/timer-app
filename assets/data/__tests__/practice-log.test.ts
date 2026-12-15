import {
  appendSession,
  bumpCount,
  closeSession,
  emptyLog,
  IDLE_CLOSE_MS,
  isStale,
  MAX_SESSIONS,
  openSession,
  parseLog,
  pauseSession,
  PracticeSession,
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
