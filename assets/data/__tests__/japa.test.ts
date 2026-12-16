import {
  JAPA_LEAD_SEC,
  MALA,
  MANTRAS,
  chantStartSec,
  chantsBegun,
  formatJapaLength,
  getMantra,
  japaTotalSec,
  takeIndex,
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
