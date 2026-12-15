import { NADI_SHODHANA } from "../breath-patterns";
import { MEDITATION_TYPES } from "../meditation-types";
import {
  SADHANA_FADE_MS,
  STARTER_SADHANA,
  sadhanaBreathTotalSec,
  sadhanaDetail,
  type SadhanaCard,
} from "../sadhana";

const card = (id: string) => STARTER_SADHANA.find((c) => c.id === id) as SadhanaCard;

describe("Sadhana starter cards", () => {
  it("are Hatha, Vinyasa, Vagus Tone Reset and Nadi Shodhana, in that order, with unique ids", () => {
    expect(STARTER_SADHANA.map((c) => c.name)).toEqual(["Hatha", "Vinyasa", "Vagus Tone Reset", "Nadi Shodhana"]);
    expect(new Set(STARTER_SADHANA.map((c) => c.id)).size).toBe(STARTER_SADHANA.length);
  });

  it("Hatha (first named Cacao): yoga, 30 s holds with two equal 5 s pauses, linked to the Hatha pace", () => {
    const c = card("cacao");
    expect(c.tab).toBe("yoga");
    if (c.tab !== "yoga") return;
    expect(c.yoga).toEqual({
      holdSec: 30,
      transitionPauseMs: 5000,
      halfMarkPauseMs: 5000,
      halfMarkEnabled: true,
      paceId: "pace_hatha",
    });
    expect(sadhanaDetail(c)).toBe("Yoga · 30 s holds · two 5 s pauses");
  });

  it("Vinyasa (first named Ujjayi Flow): 10 s holds straight on, ocean breath, linked to the Vinyasa pace", () => {
    const c = card("ujjayi-flow");
    expect(c.tab).toBe("yoga");
    if (c.tab !== "yoga") return;
    expect(c.yoga).toEqual({
      holdSec: 10,
      transitionPauseMs: 0,
      halfMarkPauseMs: 0,
      halfMarkEnabled: false,
      transitionSound: "none",
      halfMarkSound: "none",
      breathSound: "ocean-breath",
      paceId: "pace_vinyasa",
    });
    expect(sadhanaDetail(c)).toBe("Yoga · 10 s holds · no pauses · Ocean breath");
  });

  it("Vagus Tone Reset: a 6-minute Vagus sit", () => {
    const c = card("vagus-tone-reset");
    expect(c.tab).toBe("meditation");
    if (c.tab !== "meditation") return;
    expect(c.meditation).toEqual({ typeId: "vagus", totalSec: 360 });
    expect(MEDITATION_TYPES.find((t) => t.id === "vagus")?.available).not.toBe(false);
    expect(sadhanaDetail(c)).toBe("Meditation · Vagus · 6 min");
  });

  it("Nadi Shodhana: breath 8, retention 4 in and 4 out, 5 rounds — ending on the last exhale", () => {
    const c = card("nadi-shodhana");
    expect(c.tab).toBe("breath");
    if (c.tab !== "breath") return;
    expect(c.breath).toEqual({ patternId: NADI_SHODHANA.id, inhale: 8, holdIn: 4, exhale: 8, holdOut: 4, rounds: 5 });
    // A cycle is 8+4+8+4 = 24 s; a Nadi round is 2 cycles, so 5 rounds = 10
    // cycles, the last cut at its exhale end (20 s): 9 * 24 + 20 = 236 s.
    expect(sadhanaBreathTotalSec(NADI_SHODHANA, c.breath)).toBe(236);
  });

  it("fades over 2 seconds", () => {
    expect(SADHANA_FADE_MS).toBe(2000);
  });
});
