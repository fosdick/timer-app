import { STARTER_SADHANA, sadhanaBreathTotalSec, sadhanaDetail, stackDrop, stackFlows, type SadhanaCard } from "../sadhana";
import { BOX, METRONOME } from "../breath-patterns";
import {
  addCard,
  addToStack,
  cleanName,
  isValidCard,
  MAX_CARDS,
  MAX_NAME_LENGTH,
  newStack,
  parseSadhanaList,
  removeCard,
  renameCard,
  starterList,
  takeFromStack,
} from "../sadhana-store";

const yoga = { holdSec: 45, transitionPauseMs: 3000, halfMarkPauseMs: 1000, halfMarkEnabled: false };
const box = { patternId: "box", inhale: 4, holdIn: 4, exhale: 4, holdOut: 4, rounds: 10 };

describe("saved Sadhana cards", () => {
  it("a yoga card can carry a mini flow, and says so", () => {
    const saved = addCard(starterList(), { name: "Gate", tab: "yoga", yoga: { ...yoga, flowId: "gate" } }, 1)!;
    expect(parseSadhanaList(JSON.parse(JSON.stringify(saved.list))).cards.at(-1)).toEqual(saved.card);
    expect(sadhanaDetail(saved.card)).toBe("Yoga flow · 5 min");
    expect(sadhanaDetail({ id: "x", name: "Gone", tab: "yoga", yoga: { ...yoga, flowId: "gone" } })).toBe(
      "Yoga · 45 s holds · 3 s pause",
    );
    expect(isValidCard({ ...saved.card, yoga: { ...yoga, flowId: 3 } })).toBe(false);
  });

  const ALL = STARTER_SADHANA.map((c) => c.id);

  it("start as the starter cards, until something is stored", () => {
    expect(parseSadhanaList(null).cards.map((c) => c.id)).toEqual(STARTER_SADHANA.map((c) => c.id));
    expect(parseSadhanaList("junk").cards).toHaveLength(STARTER_SADHANA.length);
    // Everything deleted is a real choice, not a reason to bring the starters back.
    expect(parseSadhanaList({ v: 1, cards: [], offered: ALL }).cards).toEqual([]);
  });

  it("drops cards this version cannot launch, and duplicate ids", () => {
    const good = STARTER_SADHANA[0];
    const list = parseSadhanaList({
      v: 1,
      offered: ALL,
      cards: [good, { ...good }, { id: "x", name: "X", tab: "hiit" }, { id: "y", name: "Y", tab: "yoga", yoga: {} }, null],
    });
    expect(list.cards).toEqual([good]);
    expect(STARTER_SADHANA.every(isValidCard)).toBe(true);
    // sounds are optional on yoga cards, but must be strings when present
    const y = STARTER_SADHANA[0];
    if (y.tab !== "yoga") throw new Error("Cacao is a yoga card");
    expect(isValidCard({ ...y, yoga: { ...y.yoga, breathSound: 3 } })).toBe(false);
  });

  it("saves a new card with a fresh id and a tidy name, newest last", () => {
    const first = addCard(starterList(), { name: "  Evening   holds ", tab: "yoga", yoga }, 1_700_000_000_000)!;
    expect(first.card).toMatchObject({ name: "Evening holds", tab: "yoga", yoga });
    expect(first.list.cards.at(-1)).toBe(first.card);
    const again = addCard(first.list, { name: "Same moment", tab: "yoga", yoga }, 1_700_000_000_000)!;
    expect(again.card.id).not.toBe(first.card.id);
    expect(new Set(again.list.cards.map((c) => c.id)).size).toBe(STARTER_SADHANA.length + 2);
  });

  it("refuses an empty name or a full list", () => {
    expect(addCard(starterList(), { name: "   ", tab: "yoga", yoga }, 1)).toBeNull();
    let list = { v: 1 as const, cards: [] as SadhanaCard[] };
    for (let i = 0; i < MAX_CARDS; i++) list = addCard(list, { name: `c${i}`, tab: "yoga", yoga }, i)!.list;
    expect(addCard(list, { name: "one more", tab: "yoga", yoga }, 999)).toBeNull();
  });

  it("caps names", () => {
    expect(cleanName("x".repeat(100))).toHaveLength(MAX_NAME_LENGTH);
    expect(cleanName(" \n ")).toBeNull();
  });

  it("renames and deletes, starters included", () => {
    const renamed = renameCard(starterList(), "cacao", "Morning cacao");
    expect(renamed.cards[0].name).toBe("Morning cacao");
    expect(renameCard(renamed, "cacao", "  ")).toBe(renamed);
    expect(renameCard(renamed, "nope", "X")).toBe(renamed);
    const without = removeCard(renamed, "cacao");
    expect(without.cards.map((c) => c.id)).toEqual(STARTER_SADHANA.map((c) => c.id).filter((id) => id !== "cacao"));
  });
});

describe("breath cards saved by length", () => {
  it("run for their stored length when they have one, else for their rounds", () => {
    expect(sadhanaBreathTotalSec(BOX, { ...box, totalSec: 420 })).toBe(420);
    expect(sadhanaBreathTotalSec(BOX, box)).toBeGreaterThan(0);
    expect(sadhanaBreathTotalSec(BOX, box)).not.toBe(420);
  });

  it("describe themselves by length or rounds", () => {
    const card = (b: typeof box & { totalSec?: number }): SadhanaCard => ({ id: "b", name: "B", tab: "breath", breath: b });
    expect(sadhanaDetail(card(box))).toBe("Pranayama · 10 rounds · 4 in, 4 hold, 4 out, 4 hold");
    expect(sadhanaDetail(card({ ...box, totalSec: 420 }))).toBe("Pranayama · 7 min · 4 in, 4 hold, 4 out, 4 hold");
    expect(sadhanaDetail(card({ ...box, patternId: METRONOME.id, totalSec: 600 }))).toBe("Pranayama · Metronome · 10 min");
    expect(sadhanaDetail(card({ ...box, patternId: "natural", totalSec: 300 }))).toBe("Pranayama · Natural · 5 min");
  });
});

describe("starters added in a later version", () => {
  const old = (ids: string[]) => ({ v: 1, cards: STARTER_SADHANA.filter((c) => ids.includes(c.id)) });

  it("are added once, at the end, to a list saved before them", () => {
    const list = parseSadhanaList(old(["cacao", "vagus-tone-reset", "nadi-shodhana"]));
    expect(list.cards.map((c) => c.id)).toEqual(["cacao", "vagus-tone-reset", "nadi-shodhana", "ujjayi-flow"]);
    expect(list.offered).toContain("ujjayi-flow");
  });

  it("stay deleted once offered", () => {
    const first = parseSadhanaList(old(["cacao"]));
    const without = removeCard(first, "ujjayi-flow");
    const again = parseSadhanaList(JSON.parse(JSON.stringify(without)));
    expect(again.cards.map((c) => c.id)).toEqual(["cacao"]);
  });

  it("do not bring back an old starter the user deleted", () => {
    const list = parseSadhanaList(old(["cacao"]));
    expect(list.cards.map((c) => c.id)).toEqual(["cacao", "ujjayi-flow"]);
  });

  it("are not duplicated, and a fresh list has them all", () => {
    expect(starterList().offered).toEqual(STARTER_SADHANA.map((c) => c.id));
    const fresh = parseSadhanaList(JSON.parse(JSON.stringify(starterList())));
    expect(fresh.cards.map((c) => c.id)).toEqual(STARTER_SADHANA.map((c) => c.id));
  });
});

describe("renamed starters", () => {
  const hatha = STARTER_SADHANA.find((c) => c.id === "cacao")!;
  const vinyasa = STARTER_SADHANA.find((c) => c.id === "ujjayi-flow")!;
  const asStored = (c: SadhanaCard, name: string) => {
    if (c.tab !== "yoga") throw new Error("a yoga starter");
    const { paceId: _drop, ...yoga } = c.yoga;
    return { ...c, name, yoga };
  };

  it("take their new names and pace links on a list stored before", () => {
    const list = parseSadhanaList({ v: 1, cards: [asStored(hatha, "Cacao"), asStored(vinyasa, "Ujjayi Flow")] });
    expect(list.cards.map((c) => c.name)).toEqual(["Hatha", "Vinyasa"]);
    const paces = list.cards.map((c) => (c.tab === "yoga" ? c.yoga.paceId : null));
    expect(paces).toEqual(["pace_hatha", "pace_vinyasa"]);
  });

  it("keep a name the user chose", () => {
    const list = parseSadhanaList({ v: 1, cards: [asStored(hatha, "Morning tea")] });
    expect(list.cards[0].name).toBe("Morning tea");
  });

  it("are left alone once current", () => {
    const fresh = starterList();
    expect(parseSadhanaList(JSON.parse(JSON.stringify(fresh))).cards).toEqual(fresh.cards);
  });
});

describe("japa cards", () => {
  const card: SadhanaCard = {
    id: "j1",
    name: "Om Namah Shivaya",
    tab: "meditation",
    meditation: { typeId: "japa", totalSec: 627.32, mantraId: "om-namah-shivaya" },
  };

  it("show the mantra, the mala and how long it takes", () => {
    expect(sadhanaDetail(card)).toBe("Japa · Om Namah Shivaya · 108 · 10 min 27 s");
    expect(
      sadhanaDetail({ ...card, meditation: { ...card.meditation, mantraId: "om-gam-ganapataye-namaha" } }),
    ).toBe("Japa · Om Gam Ganapataye Namaha · 108 · 5 min 56 s");
  });

  it("are valid with or without a mantra, but not with a mantra that isn't text", () => {
    expect(isValidCard(card)).toBe(true);
    expect(isValidCard({ ...card, meditation: { typeId: "japa", totalSec: 600 } })).toBe(true);
    expect(isValidCard({ ...card, meditation: { ...card.meditation, mantraId: 7 } })).toBe(false);
  });

  it("show the number of malas when there is more than one", () => {
    expect(sadhanaDetail({ ...card, meditation: { ...card.meditation, malas: 3 } })).toBe(
      "Japa · Om Namah Shivaya · 3 × 108 · 31 min 24 s",
    );
    expect(sadhanaDetail({ ...card, meditation: { ...card.meditation, malas: 1 } })).toBe(
      "Japa · Om Namah Shivaya · 108 · 10 min 27 s",
    );
  });

  it("are valid with a number of malas, but not with one that isn't a number", () => {
    expect(isValidCard({ ...card, meditation: { ...card.meditation, malas: 3 } })).toBe(true);
    expect(isValidCard({ ...card, meditation: { ...card.meditation, malas: "3" } })).toBe(false);
  });
});

describe("stacks: a circle that holds yoga flows", () => {
  const of = (id: string, more: object): SadhanaCard => ({ id, name: id, tab: "yoga", yoga: { ...yoga, ...more } });
  const gate = of("Gate", { flowId: "gate" });
  const head = of("Headstand", { flowId: "headstand", paceId: "pace_hatha" });
  const pace = of("Hatha", { paceId: "pace_hatha" });
  const stack = of("Morning", { flowIds: ["headstand"] });
  const breath: SadhanaCard = { id: "b", name: "Box", tab: "breath", breath: box };

  it("two flows make one; a flow joins one; paces and stacks go into nothing", () => {
    expect(stackDrop(gate, head)).toBe("new");
    expect(stackDrop(gate, stack)).toBe("join");
    expect(stackDrop(head, stack)).toBeNull(); // holds it already
    expect(stackDrop(gate, gate)).toBeNull();
    expect(stackDrop(gate, pace)).toBeNull(); // a pace is not a stack
    expect(stackDrop(gate, breath)).toBeNull();
    for (const carried of [pace, stack, breath]) expect(stackDrop(carried, gate)).toBeNull();
    expect(stackDrop(stack, of("Evening", { flowIds: ["gate"] }))).toBeNull();
  });

  it("is saved with both flows and the pace of the circle dropped on, and leaves the two circles", () => {
    const start = { v: 1 as const, cards: [gate, head], offered: STARTER_SADHANA.map((c) => c.id) };
    const made = addCard(start, newStack(gate, head)!, 1)!;
    expect(made.card).toMatchObject({ name: "Headstand + Gate", yoga: { paceId: "pace_hatha", flowIds: ["headstand", "gate"] } });
    expect(made.card).not.toHaveProperty("yoga.flowId");
    expect(made.list.cards).toHaveLength(3);
    expect(parseSadhanaList(JSON.parse(JSON.stringify(made.list))).cards).toEqual(made.list.cards);
    expect(sadhanaDetail(made.card)).toBe("Yoga stack · Headstand, Gate");
    expect(newStack(gate, pace)).toBeNull();
  });

  it("takes flows in once each, and out down to the last", () => {
    const ids = (l: { cards: SadhanaCard[] }) => stackFlows(l.cards[0])!.map((f) => f.id);
    let l = addToStack({ v: 1, cards: [stack, gate] }, "Morning", "gate");
    expect(ids(l)).toEqual(["headstand", "gate"]);
    expect(ids(addToStack(l, "Morning", "gate"))).toEqual(["headstand", "gate"]);
    l = takeFromStack(l, "Morning", "headstand");
    expect(ids(l)).toEqual(["gate"]);
    expect(ids(takeFromStack(l, "Morning", "gate"))).toEqual(["gate"]);
    expect(l.cards[1]).toBe(gate);
  });

  it("ignores flows that no longer exist, and unreadable stacks", () => {
    expect(stackFlows(of("x", { flowIds: ["gone", "gate"] }))!.map((f) => f.id)).toEqual(["gate"]);
    expect(stackFlows(of("x", { flowIds: ["gone"] }))).toBeNull();
    expect(isValidCard(of("x", { flowIds: [3] }))).toBe(false);
  });
});
