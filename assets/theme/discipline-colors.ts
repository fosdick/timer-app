/**
 * One colour per discipline, for the goal rings on Sadhana and the practice
 * bars. User (2026-12-17): "goals, the rings on sadhana and the line charts,
 * each one should have a more distinct color."
 *
 * Fixed, NOT themed by the accent: identity must not change when the accent
 * does, and the accent ramps are too close in hue to tell three apart. The app's
 * own accent mids (golden sun, tide, dusk) were tried first and failed the
 * colour checks: too grey, and tide vs dusk ran together under colour
 * blindness. These three pass every check on the dark ground (#080B0C), all
 * pairs (the rings sit side by side): worst colour-blind ΔE 12.8, worst
 * normal-vision ΔE 19.4, each over 3:1 contrast. Checked with the dataviz
 * skill's validate_palette.js --mode dark --pairs all.
 *
 * Colour is never the only cue: bars carry the discipline's name, and the
 * rings keep a fixed order (yoga outside, meditation inside) with a legend dot
 * beside each bar in the Goals dialog.
 */
import type { PracticeKind } from "@/assets/data/practice-log";

export const DISCIPLINE_COLORS: Record<PracticeKind, string> = {
  yoga: "#e76624", // orange
  breath: "#00a888", // aqua
  meditation: "#338ced", // blue
};
