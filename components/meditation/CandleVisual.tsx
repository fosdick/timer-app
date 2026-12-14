import { useEffect, useMemo, useRef } from "react";
import { Animated, Easing, StyleSheet, View } from "react-native";
import Svg, {
  Defs,
  Ellipse,
  G,
  LinearGradient,
  Path,
  RadialGradient,
  Stop,
} from "react-native-svg";

import { candlePalette } from "@/assets/data/candle-palette";
import { useAccent } from "@/components/user-preferences-context";

/**
 * The candle, for trataka-style gazing: one steady point to rest the eyes on.
 *
 * MOTION. Trataka asks for a STILL flame, so the motion is small — a flame that
 * breathes and sways, never one that dances. It reads as natural because it is
 * layered: the outer flame, the core, the lean and the glow each loop on
 * durations that share no common beat (1.6 / 1.9 / 2.3 / 2.7 / 3.1 s), so the
 * combined motion never visibly repeats.
 *
 * LOOK: watercolour. Every shape is a translucent wash rather than a solid fill,
 * built the way the medium works:
 * - washes are layered — two slightly different, slightly offset shapes at low
 *   opacity, so the overlap reads as a second glaze;
 * - colour pools at the edge of a wash, so each one carries a faint darker rim;
 * - edges are hand-drawn (gently uneven), never a geometric rect or ellipse;
 * - light is washed in, not drawn: the wax is lit warm near the flame and on the
 *   side facing the viewer, and falls into shadow toward the base and the right.
 * No SVG filters: react-native-svg's filter support is partial, and gradients +
 * opacity do everything needed here on every device.
 */

// Flame shapes live in a 24 x 44 box with the root at (12, 40).
const FLAME_BOX = "0 0 24 44";
const TEARDROP = "M12 2 C15.4 12 22 21.5 22 30.5 A10 9.6 0 0 1 2 30.5 C2 21.5 8.6 12 12 2 Z";
// The second glaze: a touch fuller and leaning the other way, so the two washes
// don't sit exactly on top of each other.
const TEARDROP_GLAZE = "M12.6 4 C15 13 21 22 21.2 30.8 A9.4 9 0 0 1 2.8 31.2 C3 22.5 9.2 13.5 12.6 4 Z";
const CORE = "M12 15 C13.6 21 16.4 25.5 16.4 30.2 A4.4 4.4 0 0 1 7.6 30.2 C7.6 25.5 10.4 21 12 15 Z";

// The candle scene lives in a 100 x 100 box. Body edges wobble a little.
const BODY =
  "M39.6 59.2 C39.1 66 39.9 73 39.4 80 C39.0 86 39.7 91.5 39.3 96.2 " +
  "Q50 98.6 60.8 96.1 C60.3 90.5 61.0 85 60.6 79 C60.2 72 60.9 65.5 60.4 59.2 " +
  "Q50 61.6 39.6 59.2 Z";
const BODY_GLAZE =
  "M40.4 60.4 C40.0 67 40.6 74 40.3 81 C40.0 87 40.5 92 40.2 95.6 " +
  "Q49.4 97.4 58.8 95.8 C58.4 90 59.0 84 58.7 78 C58.4 71 58.9 66 58.6 60.6 " +
  "Q49.6 62.4 40.4 60.4 Z";
// The melted pool at the top of the candle, catching the flame's light.
const POOL = "M40.2 59.4 Q50 57.2 59.8 59.4 Q50 62.2 40.2 59.4 Z";
const WICK = "M50 59.6 C50.2 58 49.7 56.8 50.3 55.4";

// Colours come from the active theme (assets/data/candle-palette): natural
// candle colours with the theme mixed in, subtly. Only the cast shadow is fixed.
const SHADOW = "#000000";

/** A gentle back-and-forth between `from` and `to`, forever. */
function useSway(from: number, to: number, ms: number, delayMs = 0) {
  const v = useRef(new Animated.Value(from)).current;
  useEffect(() => {
    const ease = Easing.inOut(Easing.sin);
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(v, { toValue: to, duration: ms, easing: ease, useNativeDriver: true }),
        Animated.timing(v, { toValue: from, duration: ms, easing: ease, useNativeDriver: true }),
      ]),
    );
    const start = setTimeout(() => loop.start(), delayMs);
    return () => {
      clearTimeout(start);
      loop.stop();
    };
  }, [v, from, to, ms, delayMs]);
  return v;
}

export function CandleVisual({ size }: { size: number }) {
  const g = useMemo(() => geometry(size), [size]);
  const accent = useAccent();
  const C = useMemo(() => candlePalette(accent), [accent]);

  // Amplitudes raised 5% once (2026-12-14): stretch 6 → 6.3%, narrow 5 → 5.25%,
  // core 9 → 9.45%, lean 1.6 → 1.68°. Timings unchanged.
  const outerY = useSway(1, 1.063, 1900);
  const outerX = useSway(1, 0.9475, 2300, 400);
  const lean = useSway(-1, 1, 2700, 200);
  const coreY = useSway(1, 1.0945, 1600, 700);
  const glow = useSway(0.55, 0.85, 3100);
  const rotate = lean.interpolate({ inputRange: [-1, 1], outputRange: ["-1.68deg", "1.68deg"] });

  return (
    <View pointerEvents="none" style={[styles.wrap, { width: size, height: size }]}>
      {/* Glow — the flame's light washed onto the air around it. */}
      <Animated.View style={[styles.abs, g.glow, { opacity: glow }]}>
        <Svg width={g.glow.width} height={g.glow.height} viewBox="0 0 100 100">
          <Defs>
            <RadialGradient id="glow" cx="50%" cy="50%" r="50%">
              <Stop offset="0" stopColor={C.glow} stopOpacity={0.32} />
              <Stop offset="0.45" stopColor={C.glow} stopOpacity={0.12} />
              <Stop offset="1" stopColor={C.glow} stopOpacity={0} />
            </RadialGradient>
          </Defs>
          <Ellipse cx={50} cy={50} rx={50} ry={50} fill="url(#glow)" />
        </Svg>
      </Animated.View>

      {/* The candle itself — static washes of wax, light and shadow. */}
      <Svg style={styles.abs} width={size} height={size} viewBox="0 0 100 100">
        <Defs>
          {/* Across the body: lit on the left, rounding into shadow on the right. */}
          <LinearGradient id="waxAcross" x1="0" y1="0" x2="1" y2="0">
            <Stop offset="0" stopColor={C.waxMid} stopOpacity={0.5} />
            <Stop offset="0.28" stopColor={C.waxLight} stopOpacity={0.62} />
            <Stop offset="0.62" stopColor={C.waxMid} stopOpacity={0.5} />
            <Stop offset="1" stopColor={C.waxShadow} stopOpacity={0.55} />
          </LinearGradient>
          {/* Down the body: the flame's warm light at the top, shadow at the foot. */}
          <LinearGradient id="waxDown" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={C.glow} stopOpacity={0.42} />
            <Stop offset="0.3" stopColor={C.glow} stopOpacity={0.08} />
            <Stop offset="0.7" stopColor={SHADOW} stopOpacity={0.08} />
            <Stop offset="1" stopColor={SHADOW} stopOpacity={0.38} />
          </LinearGradient>
          <RadialGradient id="pool" cx="50%" cy="50%" r="50%">
            <Stop offset="0" stopColor={C.poolLight} stopOpacity={0.85} />
            <Stop offset="1" stopColor={C.poolEdge} stopOpacity={0.35} />
          </RadialGradient>
          <RadialGradient id="ground" cx="50%" cy="50%" r="50%">
            <Stop offset="0" stopColor={SHADOW} stopOpacity={0.45} />
            <Stop offset="1" stopColor={SHADOW} stopOpacity={0} />
          </RadialGradient>
        </Defs>

        {/* Shadow the candle casts on the surface beneath it. */}
        <Ellipse cx={51.5} cy={96.6} rx={17} ry={2.4} fill="url(#ground)" />

        {/* First wash, the second glaze on top, then light and shade over both. */}
        <Path d={BODY} fill="url(#waxAcross)" />
        <Path d={BODY_GLAZE} fill={C.waxLight} opacity={0.14} />
        <Path d={BODY} fill="url(#waxDown)" />
        {/* Pigment pooled at the edge of the wash. */}
        <Path d={BODY} fill="none" stroke={C.edgeInk} strokeWidth={0.45} opacity={0.35} />

        <Path d={POOL} fill="url(#pool)" />
        <Path d={WICK} fill="none" stroke="#3B2C1E" strokeWidth={0.8} strokeLinecap="round" opacity={0.85} />
      </Svg>

      {/* Outer flame — two glazes that breathe, narrow and lean from the root. */}
      <Animated.View
        style={[
          styles.abs,
          g.outer,
          styles.fromRoot,
          { transform: [{ rotate }, { scaleX: outerX }, { scaleY: outerY }] },
        ]}
      >
        <Svg width={g.outer.width} height={g.outer.height} viewBox={FLAME_BOX}>
          <Defs>
            <RadialGradient id="flame" cx="50%" cy="72%" rx="58%" ry="70%">
              <Stop offset="0" stopColor={C.flameTop} stopOpacity={0.8} />
              <Stop offset="0.55" stopColor={C.flameMid} stopOpacity={0.58} />
              <Stop offset="1" stopColor={C.flameEdge} stopOpacity={0.3} />
            </RadialGradient>
            {/* The faint blue at a real flame's root — a soft blush, no edge. */}
            <RadialGradient id="root" cx="50%" cy="50%" r="50%">
              <Stop offset="0" stopColor={C.root} stopOpacity={0.32} />
              <Stop offset="1" stopColor={C.root} stopOpacity={0} />
            </RadialGradient>
          </Defs>
          <G>
            <Path d={TEARDROP_GLAZE} fill={C.flameMid} opacity={0.22} />
            <Path d={TEARDROP} fill="url(#flame)" />
            <Path d={TEARDROP} fill="none" stroke={C.flameEdge} strokeWidth={0.5} opacity={0.32} />
            <Ellipse cx={12} cy={37.5} rx={4.2} ry={2.6} fill="url(#root)" />
          </G>
        </Svg>
      </Animated.View>

      {/* Core — the bright heart of the flame, on its own rhythm. */}
      <Animated.View
        style={[styles.abs, g.core, styles.fromRoot, { transform: [{ rotate }, { scaleY: coreY }] }]}
      >
        <Svg width={g.core.width} height={g.core.height} viewBox={FLAME_BOX}>
          <Defs>
            <RadialGradient id="core" cx="50%" cy="75%" r="60%">
              <Stop offset="0" stopColor={C.core} stopOpacity={0.88} />
              <Stop offset="1" stopColor={C.core} stopOpacity={0.38} />
            </RadialGradient>
          </Defs>
          <Path d={CORE} fill="url(#core)" />
        </Svg>
      </Animated.View>
    </View>
  );
}

/**
 * Screen placement, in proportion to `size`. The flame views share the flame
 * box's proportions (24 x 44) and are positioned so the root (12, 40) sits just
 * above the wick tip at (50, 55.4) of the 100-unit candle scene.
 */
function geometry(size: number) {
  const u = size / 100;
  const flameW = 17 * u;
  const flameH = flameW * (44 / 24);
  const rootX = 50 * u;
  const rootY = 55.8 * u; // a hair below the wick tip, so the flame wraps it
  const outer = {
    left: rootX - flameW * (12 / 24),
    top: rootY - flameH * (40 / 44),
    width: flameW,
    height: flameH,
  };
  const glowD = 64 * u;
  const flameMid = rootY - flameH * 0.4;
  return {
    outer,
    // Same box as the outer flame: the core path is already drawn smaller.
    core: outer,
    glow: { left: rootX - glowD / 2, top: flameMid - glowD / 2, width: glowD, height: glowD },
  };
}

const styles = StyleSheet.create({
  wrap: { position: "relative" },
  abs: { position: "absolute" },
  // The flame sways and stretches from its root at the wick (40/44 down the
  // box), not from the middle of the view.
  fromRoot: { transformOrigin: "50% 91%" },
});
