import {
  abbreviate,
  addToMySadhana,
  emptyMySadhana,
  MAX_MY_SADHANA,
  moveInMySadhana,
  mySadhanaDone,
  mySadhanaNext,
  parseMySadhana,
  pruneMySadhana,
  removeFromMySadhana,
} from "../my-sadhana";
import type { PracticeLog, PracticeSession } from "../practice-log";

const TODAY = "2026-12-20";

let seq = 0;
const session = (localDate: string, sadhanaId?: string): PracticeSession => ({
  v: 1,
  id: `s${seq++}`,
  kind: "yoga",
  name: "Test",
  startedAt: `${localDate}T07:00:00.000Z`,
  localDate,
  localTime: "07:00",
  utcOffsetMin: 0,
  durationSec: 600,
  plannedSec: null,
  outcome: "stopped",
  settings: {},
  ...(sadhanaId ? { sadhanaId, sadhanaName: sadhanaId } : {}),
});
const logOf = (...sessions: PracticeSession[]): PracticeLog => ({ v: 1, sessions });

describe("My Sadhana: building the list", () => {
  it("adds in the order dropped in, repeats allowed", () => {
    let l = emptyMySadhana();
    for (const id of ["vinyasa", "hatha", "nadi", "nadi"]) l = addToMySadhana(l, id);
    expect(l.items).toEqual(["vinyasa", "hatha", "nadi", "nadi"]);
  });

  it("holds at most MAX_MY_SADHANA", () => {
    let l = emptyMySadhana();
    for (let i = 0; i < MAX_MY_SADHANA + 3; i++) l = addToMySadhana(l, `c${i}`);
    expect(l.items).toHaveLength(MAX_MY_SADHANA);
  });

  it("takes out one item by position, not every copy of the card", () => {
    const l = { v: 1 as const, items: ["a", "b", "a"] };
    expect(removeFromMySadhana(l, 2).items).toEqual(["a", "b"]);
    expect(removeFromMySadhana(l, 9)).toBe(l);
  });

  it("moves an item to a new place, the rest keeping their order", () => {
    const l = { v: 1 as const, items: ["a", "b", "c", "d"] };
    expect(moveInMySadhana(l, 0, 2).items).toEqual(["b", "c", "a", "d"]);
    expect(moveInMySadhana(l, 3, 0).items).toEqual(["d", "a", "b", "c"]);
    expect(moveInMySadhana(l, 1, 1)).toBe(l);
    expect(moveInMySadhana(l, 0, 9)).toBe(l);
    expect(l.items).toEqual(["a", "b", "c", "d"]);
  });

  it("drops cards that were deleted from Sadhana", () => {
    const l = { v: 1 as const, items: ["a", "gone", "b"] };
    expect(pruneMySadhana(l, ["a", "b"]).items).toEqual(["a", "b"]);
    expect(pruneMySadhana(l, ["a", "b", "gone"])).toBe(l);
  });

  it("reads storage forgivingly", () => {
    expect(parseMySadhana(null).items).toEqual([]);
    expect(parseMySadhana({ items: "x" }).items).toEqual([]);
    expect(parseMySadhana({ v: 1, items: ["a", 3, "", "b"] }).items).toEqual(["a", "b"]);
  });
});

describe("My Sadhana: the checklist (canon 19: the list stays, the ticks are today's)", () => {
  it("ticks an item when a session from its card is logged today", () => {
    const log = logOf(session(TODAY, "hatha"));
    expect(mySadhanaDone(["vinyasa", "hatha"], log, TODAY)).toEqual([false, true]);
  });

  it("yesterday's sessions tick nothing: the ticks clear at midnight, the list stays", () => {
    const log = logOf(session("2026-12-19", "hatha"), session(TODAY));
    expect(mySadhanaDone(["hatha"], log, TODAY)).toEqual([false]);
  });

  it("a card in the list twice needs two sessions today, ticked in order", () => {
    const one = logOf(session(TODAY, "nadi"));
    expect(mySadhanaDone(["nadi", "hatha", "nadi"], one, TODAY)).toEqual([true, false, false]);
    const two = logOf(session(TODAY, "nadi"), session(TODAY, "nadi"));
    expect(mySadhanaDone(["nadi", "hatha", "nadi"], two, TODAY)).toEqual([true, false, true]);
  });

  describe("a mini flow's card", () => {
    const flowOf = (id: string) => ({ gate: "gate", "gate-2": "gate", head: "headstand" })[id];
    const during = (s: PracticeSession, counts: Record<string, number>) => ({ ...s, counts });
    const done = (items: string[], ...s: PracticeSession[]) => mySadhanaDone(items, logOf(...s), TODAY, flowOf);

    it("is ticked by completing the flow inside another practice, along with that practice", () => {
      const hatha = during(session(TODAY, "hatha"), { holds: 40, "flow:gate": 1 });
      expect(done(["hatha", "gate", "head"], hatha)).toEqual([true, true, false]);
      expect(done(["gate"], during(session(TODAY), { "flow:gate": 1 }))).toEqual([true]);
      expect(done(["gate"], during(session("2026-12-19"), { "flow:gate": 1 }))).toEqual([false]);
    });

    it("counts a flow finished from its own card once", () => {
      const own = during(session(TODAY, "gate"), { "flow:gate": 1 });
      expect(done(["gate", "gate"], own)).toEqual([true, false]);
      expect(done(["gate", "gate"], own, during(session(TODAY), { "flow:gate": 1 }))).toEqual([true, true]);
    });

    it("ticks one item per completion, whichever card holds the flow", () => {
      expect(done(["gate-2", "gate"], during(session(TODAY), { "flow:gate": 1 }))).toEqual([true, false]);
      expect(done(["gate-2", "gate"], during(session(TODAY), { "flow:gate": 2 }))).toEqual([true, true]);
    });
  });

  it("next up is the first not done", () => {
    expect(mySadhanaNext([true, false, false])).toBe(1);
    expect(mySadhanaNext([true, true])).toBe(-1);
    expect(mySadhanaNext([])).toBe(-1);
  });
});

describe("My Sadhana: the tags around its rim", () => {
  it("uses initials for several words, the first three letters for one", () => {
    expect(abbreviate("Nadi Shodhana")).toBe("NS");
    expect(abbreviate("Vagus Tone Reset")).toBe("VTR");
    expect(abbreviate("Slow morning vinyasa flow")).toBe("SMV");
    expect(abbreviate("Vinyasa")).toBe("Vin");
    expect(abbreviate("hatha")).toBe("Hat");
    expect(abbreviate("  ")).toBe("");
  });
});
