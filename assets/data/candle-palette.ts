/**
 * The candle's colours for a given accent theme.
 *
 * Subtle by design — the candle should sit IN the theme, not wear it. Every
 * colour is a natural candle colour (ivory wax, warm flame light) with the
 * theme's own ramp mixed in, and the mix is strongest where colour is least
 * noticed and weakest where it matters most:
 *
 *   wax body, pooled edge, melt pool  → most theme (the body is mostly shadow)
 *   glow, flame rim                   → some theme
 *   flame body                        → a lean toward the theme
 *   flame core                        → a trace: the bright heart has to stay
 *                                       near-white or it stops reading as a
 *                                       flame, and it is the point you gaze at.
 *
 * The flame was first kept fully natural; Jarvis asked for it to lean into the
 * theme too (2026-12-14), so it now takes a quarter of the theme, its rim a
 * third, and only the core stays almost untouched.
 *
 * Gold resolves almost to the natural palette, which is why the first candle
 * looked like it belonged to Golden Sun.
 */
import { over, type Accent } from "@/assets/theme/accent";

export interface CandlePalette {
  flameTop: string;
  flameMid: string;
  flameEdge: string;
  core: string;
  root: string;
  glow: string;
  waxLight: string;
  waxMid: string;
  waxShadow: string;
  edgeInk: string;
  poolLight: string;
  poolEdge: string;
}

/** The untinted candle — what every theme starts from. */
export const NATURAL_CANDLE: CandlePalette = {
  flameTop: "#FFD98A",
  flameMid: "#FFA94D",
  flameEdge: "#F47A1F",
  core: "#FFF8E2",
  root: "#7F97FF",
  glow: "#FFB75A",
  waxLight: "#FBEFD8",
  waxMid: "#E8D3AE",
  waxShadow: "#8C7354",
  edgeInk: "#6E5638",
  poolLight: "#FFE7B8",
  poolEdge: "#FFC877",
};

/** How much of the theme each part takes (0 = natural, 1 = pure theme). */
// Raised once (2026-12-14, "a bit stronger"): the first values made Ice and
// Golden Sun hard to tell apart unless seen side by side. The flame rim stayed put.
export const CANDLE_THEME_MIX = {
  wax: 0.55,
  shadow: 0.65,
  edge: 0.65,
  pool: 0.4,
  glow: 0.45,
  flameRim: 0.35,
  flame: 0.25,
  core: 0.1,
} as const;

export function candlePalette(a: Accent): CandlePalette {
  const n = NATURAL_CANDLE;
  const m = CANDLE_THEME_MIX;
  return {
    ...n,
    flameTop: over(a.bright, n.flameTop, m.flame),
    flameMid: over(a.soft, n.flameMid, m.flame),
    flameEdge: over(a.border, n.flameEdge, m.flameRim),
    core: over(a.tintStrong, n.core, m.core),
    glow: over(a.bright, n.glow, m.glow),
    waxLight: over(a.tintStrong, n.waxLight, m.wax),
    waxMid: over(a.soft, n.waxMid, m.wax),
    waxShadow: over(a.track, n.waxShadow, m.shadow),
    edgeInk: over(a.deep, n.edgeInk, m.edge),
    poolLight: over(a.tint, n.poolLight, m.pool),
    poolEdge: over(a.bright, n.poolEdge, m.pool),
  };
}
