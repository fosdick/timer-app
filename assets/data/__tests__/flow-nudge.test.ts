import { flowsToDo, nextNudge } from "../flow-nudge";

const flowOf = (id: string) => ({ h: "headstand", h2: "headstand", g: "gate" })[id];

describe("the flows still to do", () => {
  test("only flows, in the list's order, each once", () => {
    expect(flowsToDo(["hatha", "g", "h"], [], flowOf, {})).toEqual(["gate", "headstand"]);
    expect(flowsToDo(["hatha"], [], flowOf, {})).toEqual([]);
    expect(flowsToDo([], [], flowOf, {})).toEqual([]);
  });
  test("not one ticked on the checklist, nor one finished in the practice underway", () => {
    expect(flowsToDo(["g", "h"], [true, false], flowOf, {})).toEqual(["headstand"]);
    expect(flowsToDo(["g", "h"], [false, false], flowOf, { headstand: 1 })).toEqual(["gate"]);
  });
  test("listed twice, it wants doing twice; the same finish is not counted twice", () => {
    expect(flowsToDo(["h", "h"], [true, false], flowOf, { headstand: 1 })).toEqual(["headstand"]);
    expect(flowsToDo(["h", "h2"], [true, true], flowOf, { headstand: 2 })).toEqual([]);
  });
});

test("turns go round, and one alone repeats", () => {
  expect(nextNudge([], null)).toBeNull();
  expect(nextNudge(["gate", "headstand"], null)).toBe("gate");
  expect(nextNudge(["gate", "headstand"], "gate")).toBe("headstand");
  expect(nextNudge(["gate", "headstand"], "headstand")).toBe("gate");
  expect(nextNudge(["gate"], "gate")).toBe("gate");
  expect(nextNudge(["headstand"], "gate")).toBe("headstand"); // the last one is done now
});
