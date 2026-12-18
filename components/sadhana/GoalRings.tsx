import { StyleSheet, View } from "react-native";
import Svg, { Circle } from "react-native-svg";

import { useAccent } from "@/components/user-preferences-context";
import { useBreathTheme } from "@/components/breath/breath-theme";

/** One ring: how full it is (0–1) and whether its goal is met (closed). */
export interface Ring {
  fill: number;
  met: boolean;
}

/**
 * The Goals circle's rings, outermost first (yoga, pranayama, meditation):
 * each fills toward its goal over the last 7 days and, once met, closes and
 * turns bright. "Closing the circle" (user, 2026-12-17).
 */
export function GoalRings({ size, rings }: { size: number; rings: readonly Ring[] }) {
  const accent = useAccent();
  const bt = useBreathTheme();
  const stroke = Math.max(2, size * 0.026);
  const gap = stroke * 1.6;
  const c = size / 2;
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Svg width={size} height={size}>
        {rings.map((_ring, i) => {
          const r = c - stroke * 1.5 - i * gap;
          if (r <= stroke) return null;
          return <Circle key={`t${i}`} cx={c} cy={c} r={r} stroke={bt.line} strokeWidth={stroke} fill="none" />;
        })}
        {rings.map((ring, i) => {
          const r = c - stroke * 1.5 - i * gap;
          const fill = Math.max(0, Math.min(1, ring.fill));
          if (r <= stroke || fill <= 0) return null;
          const len = 2 * Math.PI * r;
          return (
            <Circle
              key={`f${i}`}
              cx={c}
              cy={c}
              r={r}
              stroke={ring.met ? accent.bright : accent.mid}
              strokeWidth={stroke}
              strokeLinecap="round"
              strokeDasharray={`${len * fill} ${len}`}
              fill="none"
              // Start at twelve o'clock and run clockwise.
              transform={`rotate(-90 ${c} ${c})`}
            />
          );
        })}
      </Svg>
    </View>
  );
}
