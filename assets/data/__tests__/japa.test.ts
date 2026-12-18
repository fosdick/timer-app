import {
  JAPA_LEAD_SEC,
  MALA,
  MALA_TURN_SEC,
  MANTRAS,
  MAX_MALAS,
  japaPosition,
  malasLabel,
  normalizeMalas,
  turnBellSec,
  chantStartSec,
  chantsBegun,
  formatJapaLength,
  getMantra,
  japaTotalSec,
  takeIndex,
  japaResumeSec,
  nextChantIndex,
} from "../japa";

const shiva = getMantra("om-namah-shivaya");
const ganapati = getMantra("om-gam-ganapataye-namaha");

describe("the mantras", () => {
  it("offers Om Namah Shivaya first, then Om Gam Ganapataye Namaha", () => {
    expect(MANTRAS.map((m) => m.label)).toEqual(["Om Namah Shivaya", "Om Gam Ganapataye Namaha"]);
  });

  it("each has four takes and an order for a whole mala", () => {
    for (const m of MANTRAS) {
      expect(m.takes).toHaveLength(4);
      expect(m.order).toMatch(/^[ABCD]+$/);
      expect(m.order.length).toBeGreaterThanOrEqual(MALA);
    }
  });

  it("never plays the same take twice in a row", () => {
    for (const m of MANTRAS) {
      for (let k = 1; k < MALA; k++) expect(takeIndex(m, k)).not.toBe(takeIndex(m, k - 1));
    }
  });

  it("uses every take often", () => {
    for (const m of MANTRAS) {
      const counts = [0, 0, 0, 0];
      for (let k = 0; k < MALA; k++) counts[takeIndex(m, k)]++;
      for (const c of counts) expect(c).toBeGreaterThanOrEqual(25);
    }
  });

  it("an unknown id falls back to Om Namah Shivaya", () => {
    expect(getMantra("nope").id).toBe("om-namah-shivaya");
    expect(getMantra(undefined).id).toBe("om-namah-shivaya");
  });
});

describe("the length is the mala", () => {
  it("is the lead-in plus 108 cycles", () => {
    expect(japaTotalSec(shiva)).toBeCloseTo(JAPA_LEAD_SEC + 108 * 5.79);
    expect(formatJapaLength(japaTotalSec(shiva))).toBe("10 min 27 s");
    expect(formatJapaLength(japaTotalSec(ganapati))).toBe("5 min 56 s");
    expect(formatJapaLength(600)).toBe("10 min");
  });

  it("the last chant starts one cycle before the end", () => {
    expect(chantStartSec(shiva, MALA - 1) + shiva.cycleSec).toBeCloseTo(japaTotalSec(shiva));
  });
});

describe("the count", () => {
  it("is 0 in the lead-in, 1 from the first chant", () => {
    expect(chantsBegun(shiva, 0)).toBe(0);
    expect(chantsBegun(shiva, JAPA_LEAD_SEC - 0.01)).toBe(0);
    expect(chantsBegun(shiva, JAPA_LEAD_SEC)).toBe(1);
  });

  it("goes up as each chant begins", () => {
    expect(chantsBegun(shiva, chantStartSec(shiva, 1) - 0.01)).toBe(1);
    expect(chantsBegun(shiva, chantStartSec(shiva, 1))).toBe(2);
    expect(chantsBegun(shiva, chantStartSec(shiva, 53))).toBe(54);
  });

  it("stops at 108", () => {
    expect(chantsBegun(shiva, japaTotalSec(shiva))).toBe(MALA);
    expect(chantsBegun(shiva, 99999)).toBe(MALA);
  });
});

describe("several malas", () => {
  const m = shiva;
  const span = MALA * m.cycleSec + MALA_TURN_SEC;

  it("one mala is the same sit as before", () => {
    expect(japaTotalSec(m, 1)).toBeCloseTo(japaTotalSec(m), 9);
    expect(chantStartSec(m, 107)).toBeCloseTo(JAPA_LEAD_SEC + 107 * m.cycleSec, 9);
  });

  it("adds a mala and a turn for each repeat", () => {
    expect(japaTotalSec(m, 3)).toBeCloseTo(JAPA_LEAD_SEC + 3 * MALA * m.cycleSec + 2 * MALA_TURN_SEC, 9);
    expect(formatJapaLength(japaTotalSec(m, 3))).toBe("31 min 24 s");
  });

  it("rings the bell as a mala ends, and the next mala starts after the quiet", () => {
    const end1 = JAPA_LEAD_SEC + MALA * m.cycleSec;
    expect(turnBellSec(m, 1)).toBeCloseTo(end1, 9);
    expect(chantStartSec(m, MALA)).toBeCloseTo(end1 + MALA_TURN_SEC, 9);
    expect(turnBellSec(m, 2)).toBeCloseTo(JAPA_LEAD_SEC + 2 * MALA * m.cycleSec + MALA_TURN_SEC, 9);
    expect(chantStartSec(m, 2 * MALA)).toBeCloseTo(JAPA_LEAD_SEC + 2 * span, 9);
  });

  it("counts each mala from 1 to 108, holding at 108 through the turn", () => {
    expect(japaPosition(m, 0, 3)).toEqual({ mala: 1, chant: 0 });
    expect(japaPosition(m, JAPA_LEAD_SEC, 3)).toEqual({ mala: 1, chant: 1 });
    expect(japaPosition(m, turnBellSec(m, 1) + 1, 3)).toEqual({ mala: 1, chant: 108 });
    expect(japaPosition(m, chantStartSec(m, MALA), 3)).toEqual({ mala: 2, chant: 1 });
    expect(japaPosition(m, japaTotalSec(m, 3) + 10, 3)).toEqual({ mala: 3, chant: 108 });
    expect(chantsBegun(m, japaTotalSec(m, 3), 3)).toBe(3 * MALA);
  });

  it("every chant starts when the count says it has begun", () => {
    for (let k = 0; k < 3 * MALA; k++) {
      expect(chantsBegun(m, chantStartSec(m, k), 3)).toBe(k + 1);
    }
  });

  it("keeps the count to whole malas, 1 to MAX_MALAS", () => {
    expect(normalizeMalas(undefined)).toBe(1);
    expect(normalizeMalas("3")).toBe(1);
    expect(normalizeMalas(0)).toBe(1);
    expect(normalizeMalas(2.6)).toBe(3);
    expect(normalizeMalas(99)).toBe(MAX_MALAS);
    expect(malasLabel(1)).toBe("1 mala");
    expect(malasLabel(4)).toBe("4 malas");
  });
});

describe("resuming a paused sit (Stop pauses, as on Pranayama)", () => {
  const m = MANTRAS[0];
  const lead = chantStartSec(m, 0);

  it("picks up in the lead-in where it stopped, before any chant", () => {
    expect(japaResumeSec(m, lead / 2)).toBe(lead / 2);
    expect(nextChantIndex(m, lead / 2)).toBe(0);
  });

  it("goes back to the start of the chant it was stopped in, so it is heard whole", () => {
    const mid = chantStartSec(m, 5) + m.cycleSec / 2;
    expect(japaResumeSec(m, mid)).toBe(chantStartSec(m, 5));
    expect(nextChantIndex(m, japaResumeSec(m, mid))).toBe(5);
  });

  it("keeps the bead count the same across the pause", () => {
    const mid = chantStartSec(m, 40) + m.cycleSec * 0.7;
    expect(japaPosition(m, japaResumeSec(m, mid)).chant).toBe(japaPosition(m, mid).chant);
  });

  it("in the quiet between malas, waits there and the next mala's first chant comes next", () => {
    const quiet = turnBellSec(m, 1) + 0.5;
    expect(japaResumeSec(m, quiet, 2)).toBe(quiet);
    expect(nextChantIndex(m, quiet, 2)).toBe(MALA);
  });

  it("never points past the last chant", () => {
    expect(nextChantIndex(m, japaTotalSec(m, 1) + 10)).toBe(MALA);
  });
});
