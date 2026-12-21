/**
 * The My Sadhana circle's fill: a warm gold radial gradient, so it is easy to
 * find on the sphere (Jarvis, 2026-12-20: "give the my sadhana circle a
 * gradient fill. so it's easy to find").
 *
 * Gold, because every other colour on the sphere already means something: the
 * practice circles wear their discipline's colour (orange yoga, aqua
 * pranayama, blue meditation, assets/theme/discipline-colors.ts) and Abhyasa
 * runs dull green to deep purple. Fills its parent circle.
 */
import { memo } from "react";
import { StyleSheet, View } from "react-native";
import Svg, { Circle, Defs, RadialGradient, Stop } from "react-native-svg";

export const MY_SADHANA_GLOW = "#f3dc8c";
export const MY_SADHANA_GOLD = "#c79a2a";
export const MY_SADHANA_DEEP = "#5e4210";
/** Text on the gold: dark, for contrast at the bright heart of the gradient. */
export const MY_SADHANA_INK = "#1b1406";

export const MySadhanaFill = memo(function MySadhanaFill() {
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Svg width="100%" height="100%" viewBox="0 0 100 100">
        <Defs>
          <RadialGradient id="my-sadhana" cx="42%" cy="36%" r="66%">
            <Stop offset="0" stopColor={MY_SADHANA_GLOW} stopOpacity={1} />
            <Stop offset="0.55" stopColor={MY_SADHANA_GOLD} stopOpacity={1} />
            <Stop offset="1" stopColor={MY_SADHANA_DEEP} stopOpacity={1} />
          </RadialGradient>
        </Defs>
        <Circle cx={50} cy={50} r={50} fill="url(#my-sadhana)" />
      </Svg>
    </View>
  );
});
