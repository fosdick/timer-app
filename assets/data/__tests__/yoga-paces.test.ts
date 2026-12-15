import { DEFAULT_PACES, withDefaultPaces, type TimerPace } from "../yoga-paces";
import { STARTER_SADHANA } from "../sadhana";

const mine: TimerPace = {
  id: "pace_1",
  name: "Slow",
  initialTotalTime: 45,
  transitionPauseMs: 3000,
  transitionSound: "bell",
  halfMarkPauseMs: 1000,
  halfMarkSound: "sticks",
  halfMarkEnabled: true,
  createdAt: 1,
};

describe("default paces", () => {
  it("are Hatha and Vinyasa, with the settings asked for", () => {
    const [hatha, vinyasa] = DEFAULT_PACES;
    expect(hatha).toMatchObject({ name: "Hatha", initialTotalTime: 30, transitionPauseMs: 5000, halfMarkPauseMs: 5000, halfMarkEnabled: true, breathSound: "none" });
    expect(vinyasa).toMatchObject({
      name: "Vinyasa",
      initialTotalTime: 10,
      transitionPauseMs: 0,
      transitionSound: "none",
      halfMarkEnabled: false,
      halfMarkSound: "none",
      breathSound: "ocean-breath",
    });
  });

  it("are added once, after the user's own paces", () => {
    const first = withDefaultPaces([mine], null);
    expect(first.changed).toBe(true);
    expect(first.paces.map((p) => p.name)).toEqual(["Slow", "Hatha", "Vinyasa"]);
    const again = withDefaultPaces(first.paces, first.offered);
    expect(again.changed).toBe(false);
    expect(again.paces).toHaveLength(3);
  });

  it("stay deleted once offered", () => {
    const first = withDefaultPaces([], null);
    const withoutHatha = first.paces.filter((p) => p.id !== "pace_hatha");
    expect(withDefaultPaces(withoutHatha, first.offered).paces.map((p) => p.name)).toEqual(["Vinyasa"]);
  });

  it("are not duplicated when the user already has a pace by that name", () => {
    const own = { ...mine, id: "pace_2", name: "hatha" };
    expect(withDefaultPaces([own], null).paces.map((p) => p.name)).toEqual(["hatha", "Vinyasa"]);
  });

  it("match the Sadhana circles that play them", () => {
    for (const c of STARTER_SADHANA) {
      if (c.tab !== "yoga" || !c.yoga.paceId) continue;
      const pace = DEFAULT_PACES.find((p) => p.id === c.yoga.paceId);
      expect(pace?.name).toBe(c.name);
      expect(pace?.initialTotalTime).toBe(c.yoga.holdSec);
      expect(pace?.transitionPauseMs).toBe(c.yoga.transitionPauseMs);
      expect(pace?.halfMarkEnabled).toBe(c.yoga.halfMarkEnabled);
    }
  });
});
