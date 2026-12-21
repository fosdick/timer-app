/**
 * The Abhyasa circle's fill: its level colour (dull green to deep purple, see
 * assets/data/abhyasa.ts) as a soft radial gradient, lighter at the heart, so
 * it reads as a glowing orb rather than a flat disc. Fills its parent circle.
 */
import { memo } from "react";
import { StyleSheet, View } from "react-native";
import Svg, { Circle, Defs, RadialGradient, Stop } from "react-native-svg";

import { abhyasaColor, abhyasaGlow } from "@/assets/data/abhyasa";

export const AbhyasaFill = memo(function AbhyasaFill({ level }: { level: number }) {
  const color = abhyasaColor(level);
  const glow = abhyasaGlow(level);
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Svg width="100%" height="100%" viewBox="0 0 100 100">
        <Defs>
          <RadialGradient id="abhyasa" cx="42%" cy="38%" r="62%">
            <Stop offset="0" stopColor={glow} stopOpacity={0.85} />
            <Stop offset="0.55" stopColor={color} stopOpacity={1} />
            <Stop offset="1" stopColor={color} stopOpacity={1} />
          </RadialGradient>
        </Defs>
        <Circle cx={50} cy={50} r={50} fill="url(#abhyasa)" />
      </Svg>
    </View>
  );
});
