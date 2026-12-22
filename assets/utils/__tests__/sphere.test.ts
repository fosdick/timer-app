import {
  angleFromFront,
  apply,
  baseSize,
  fibonacciPoints,
  glideStep,
  hitTest,
  IDENTITY,
  layoutOrbs,
  type Mat3,
  MIN_TAP_DEPTH,
  mostPractised,
  nearestToFront,
  SETTLE_MS,
  shouldSettle,
  spherePoints,
  sphereRadius,
  spin,
  centreSize,
  DOUBLE_TAP_MS,
  isDoubleTap,
  releasesPin,
} from "../sphere";

const len = (v: number[]) => Math.hypot(...v);
const stage = { cx: 195, cy: 300, rad: 150, scale: 1 };

describe("sphere geometry", () => {
  it("spreads points evenly on the unit sphere", () => {
    for (const n of [1, 3, 15]) {
      const pts = fibonacciPoints(n);
      expect(pts).toHaveLength(n);
      for (const p of pts) expect(len(p)).toBeCloseTo(1, 9);
    }
  });

  it("keeps a few circles together on the front, and spreads many over the whole globe", () => {
    const few = spherePoints(3);
    for (const p of few) {
      expect(len(p)).toBeCloseTo(1, 9);
      expect(angleFromFront(IDENTITY, p)).toBeLessThan((75 * Math.PI) / 180);
    }
    expect(nearestToFront(IDENTITY, few).index).toBe(0);
    const many = spherePoints(15);
    expect(Math.min(...many.map((p) => p[2]))).toBeLessThan(-0.8);
  });

  it("finds the circle nearest the viewer", () => {
    const pts: [number, number, number][] = [[0, 0, -1], [1, 0, 0], [0, 0.6, 0.8]];
    expect(nearestToFront(IDENTITY, pts)).toEqual({ index: 2, z: 0.8 });
  });

  it("turns without stretching", () => {
    let R: Mat3 = IDENTITY;
    for (let i = 0; i < 200; i++) R = spin(R, 0.07, -0.03);
    for (const p of fibonacciPoints(15)) expect(len(apply(R, p))).toBeCloseTo(1, 6);
  });

  it("glides any point, even one directly behind, to dead centre", () => {
    for (const p of [...fibonacciPoints(3), [0, 0, -1] as [number, number, number]]) {
      let R: Mat3 = IDENTITY;
      let done = false;
      for (let i = 0; i < 400 && !done; i++) ({ R, done } = glideStep(R, p, 1 / 60));
      expect(done).toBe(true);
      expect(angleFromFront(R, p)).toBeLessThan(0.003);
    }
  });

  it("keeps a few circles close and lets many bleed off the edges", () => {
    expect(sphereRadius(3, 390)).toBeLessThan(195);
    expect(sphereRadius(15, 390)).toBeGreaterThan(195);
  });

  it("grows circles with practice days, capped at the span", () => {
    expect(baseSize(0, 14)).toBe(66);
    expect(baseSize(7, 14)).toBeGreaterThan(baseSize(1, 14));
    expect(baseSize(14, 14)).toBe(138);
    expect(baseSize(40, 14)).toBe(138);
  });
});

describe("orb layout and taps", () => {
  const points: [number, number, number][] = [
    [0, 0, 1], // dead centre
    [1, 0, 0], // right edge, side-on
    [0, 0, -1], // directly behind
  ];
  const orbs = layoutOrbs(IDENTITY, points, [100, 100, 100], stage);

  it("paints back to front, and marks only the front circle as centred", () => {
    expect(orbs.map((o) => o.index)).toEqual([2, 1, 0]);
    expect(orbs.filter((o) => o.centred).map((o) => o.index)).toEqual([0]);
  });

  it("makes the centre circle biggest and the far one small and faint", () => {
    const by = (i: number) => orbs.find((o) => o.index === i)!;
    expect(by(0).size).toBeGreaterThan(by(1).size);
    expect(by(1).size).toBeGreaterThan(by(2).size);
    expect(by(2).opacity).toBeLessThan(0.2);
    expect(by(2).depth).toBeLessThan(MIN_TAP_DEPTH);
  });

  it("taps the nearest circle under the finger and ignores the far side", () => {
    expect(hitTest(orbs, stage.cx, stage.cy)).toBe(0); // centre circle covers the one behind
    expect(hitTest(orbs, stage.cx + stage.rad, stage.cy)).toBe(1);
    expect(hitTest(orbs, 5, 5)).toBeNull();
    const onlyBehind = layoutOrbs(IDENTITY, [[0, 0, -1]], [100], stage);
    expect(hitTest(onlyBehind, stage.cx, stage.cy)).toBeNull();
  });
});

// Canon 9: the sphere drifts when you arrive or touch it, then settles with a
// circle at the centre: the most-practised card, after a minute.
describe("settle", () => {
  it("drifts for a minute, then settles", () => {
    expect(SETTLE_MS).toBe(60_000);
    expect(shouldSettle(0)).toBe(false);
    expect(shouldSettle(59_999)).toBe(false);
    expect(shouldSettle(60_000)).toBe(true);
  });

  it("settles on the most-practised card, never Goals", () => {
    expect(mostPractised([null, 2, 7, 3])).toBe(2);
    expect(mostPractised([null])).toBe(-1);
    expect(mostPractised([])).toBe(-1);
  });

  it("breaks ties toward the first card", () => {
    expect(mostPractised([4, 4, 1])).toBe(0);
    expect(mostPractised([0, 0])).toBe(0);
  });
});

// Canon 19: My Sadhana sticks to the centre when tapped, opens on a
// double-tap, and is released by holding it and dragging it out.
describe("My Sadhana pinned at the centre", () => {
  it("opens on a double-tap, not a single tap", () => {
    expect(isDoubleTap(null, 1000)).toBe(false);
    expect(isDoubleTap(1000, 1000 + DOUBLE_TAP_MS)).toBe(true);
    expect(isDoubleTap(1000, 1000 + DOUBLE_TAP_MS + 1)).toBe(false);
  });

  it("leaves the centre to the circle in front of it (its own place on the globe doesn't count)", () => {
    const st = { cx: 200, cy: 300, rad: 150, scale: 1 };
    const pts: [number, number, number][] = [
      [0, 0, 1], // My Sadhana's own place
      [0.1, 0, Math.sqrt(1 - 0.01)],
    ];
    expect(layoutOrbs(IDENTITY, pts, [100, 100], st).find((o) => o.centred)?.index).toBe(0);
    const pinned = layoutOrbs(IDENTITY, pts, [100, 100], st, 0);
    expect(pinned.map((o) => o.index)).toEqual([1]);
    expect(pinned[0].centred).toBe(true);
  });

  it("is drawn the size of a circle at dead centre", () => {
    const st = { cx: 200, cy: 300, rad: 150, scale: 1 };
    const front = layoutOrbs(IDENTITY, [[0, 0, 1]], [100], st)[0];
    expect(centreSize(100, st)).toBeCloseTo(front.size);
  });

  it("comes free only when dragged out past its edge", () => {
    const st = { cx: 200, cy: 300, rad: 150, scale: 1 };
    expect(releasesPin(200, 300, st, 180)).toBe(false);
    expect(releasesPin(200 + 89, 300, st, 180)).toBe(false);
    expect(releasesPin(200 + 91, 300, st, 180)).toBe(true);
  });
});
