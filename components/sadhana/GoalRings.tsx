import { StyleSheet, View } from "react-native";
import Svg, { Circle } from "react-native-svg";

import type { PracticeKind } from "@/assets/data/practice-log";
import { DISCIPLINE_COLORS } from "@/assets/theme/discipline-colors";
import { useBreathTheme } from "@/components/breath/breath-theme";

/** One ring: whose it is, how full (0–1), and whether its goal is met (closed). */
export interface Ring {
  kind: PracticeKind;
  fill: number;
  met: boolean;
}

/**
 * The Goals circle's rings, outermost first (yoga, pranayama, meditation):
 * each in its discipline's colour, fills toward its goal over the week (Monday to Sunday),
 * or over the day on the Today circle,
 * and, once met, closes with a soft glow. "Closing the circle" (user,
 * 2026-12-17).
 */
export function GoalRings({ size, rings }: { size: number; rings: readonly Ring[] }) {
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
          const color = DISCIPLINE_COLORS[ring.kind];
          if (ring.met) {
            // Closed: the whole ring, with a soft halo of its own colour.
            return [
              <Circle key={`g${i}`} cx={c} cy={c} r={r} stroke={color} strokeOpacity={0.3} strokeWidth={stroke * 2} fill="none" />,
              <Circle key={`f${i}`} cx={c} cy={c} r={r} stroke={color} strokeWidth={stroke} fill="none" />,
            ];
          }
          return (
            <Circle
              key={`f${i}`}
              cx={c}
              cy={c}
              r={r}
              stroke={color}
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
