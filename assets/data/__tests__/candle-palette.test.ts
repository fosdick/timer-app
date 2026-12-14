import { ACCENTS } from "@/assets/theme/accent";
import { CANDLE_THEME_MIX, NATURAL_CANDLE, candlePalette } from "../candle-palette";

const rgb = (hex: string) => {
  const n = parseInt(hex.replace("#", ""), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};
const distance = (a: string, b: string) => {
  const [r1, g1, b1] = rgb(a);
  const [r2, g2, b2] = rgb(b);
  return Math.hypot(r1 - r2, g1 - g2, b1 - b2);
};

describe("candle palette", () => {
  const themes = Object.entries(ACCENTS);

  it("produces a valid colour for every part in every theme", () => {
    for (const [, accent] of themes) {
      for (const v of Object.values(candlePalette(accent))) {
        expect(v).toMatch(/^#[0-9A-F]{6}$/i);
      }
    }
  });

  it("keeps the flame's core near-white in every theme — it must still read as a flame", () => {
    for (const [, accent] of themes) {
      expect(distance(candlePalette(accent).core, NATURAL_CANDLE.core)).toBeLessThan(30);
    }
  });

  it("stays subtle: the core moves least, then the flame, then the wax", () => {
    expect(CANDLE_THEME_MIX.core).toBeLessThan(CANDLE_THEME_MIX.flame);
    expect(CANDLE_THEME_MIX.flame).toBeLessThan(CANDLE_THEME_MIX.wax);
    expect(CANDLE_THEME_MIX.flameRim).toBeLessThan(CANDLE_THEME_MIX.wax);
    for (const m of Object.values(CANDLE_THEME_MIX)) expect(m).toBeLessThanOrEqual(0.7);
  });

  it("actually follows the theme: different themes give different wax", () => {
    const waxes = new Set(themes.map(([, a]) => candlePalette(a).waxMid));
    expect(waxes.size).toBe(themes.length);
  });

  it("the flame follows the theme too: different themes give different flames", () => {
    const flames = new Set(themes.map(([, a]) => candlePalette(a).flameMid));
    expect(flames.size).toBe(themes.length);
  });
});
