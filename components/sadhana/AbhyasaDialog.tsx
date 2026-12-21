/**
 * The Abhyasa summary, opened by tapping the Abhyasa circle at the centre of
 * Sadhana. A summary only: nothing to start or edit here.
 *
 * Shows practice days out of the last 180, the colour scale (dull green to deep
 * purple) with where you are on it, the current and longest runs, and a strip
 * of the last 28 days. The rule is written out: a day counts with 5 minutes of
 * practice, any tab, added together. See assets/data/abhyasa.ts.
 */
import { Modal, Pressable, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import Svg, { Defs, LinearGradient, Rect, Stop } from "react-native-svg";

import {
  ABHYASA_FROM,
  ABHYASA_MIN_SEC,
  ABHYASA_SPAN_DAYS,
  ABHYASA_STRIP_DAYS,
  ABHYASA_TO,
  abhyasaColor,
  type AbhyasaSummary,
} from "@/assets/data/abhyasa";
import { useAccent, useAppColors } from "@/components/user-preferences-context";
import { useBreathTheme } from "@/components/breath/breath-theme";

const days = (n: number) => `${n} ${n === 1 ? "day" : "days"}`;

export function AbhyasaDialog({
  visible,
  summary,
  onClose,
}: {
  visible: boolean;
  summary: AbhyasaSummary;
  onClose: () => void;
}) {
  const accent = useAccent();
  const bt = useBreathTheme();
  const c = useAppColors();
  const here = abhyasaColor(summary.level);
  const pct = Math.round(summary.level * 100);

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel="Close Abhyasa"
        />
        <View testID="abhyasa-dialog" style={[styles.card, { backgroundColor: bt.bg, borderColor: here }]}>
          <Text style={[styles.title, { color: accent.muted }]}>Abhyasa</Text>
          <Text style={[styles.subtitle, { color: bt.muted }]}>Steady practice, day by day</Text>

          <Text
            testID="abhyasa-days"
            style={[styles.big, { color: c.headerLiteShade }]}
            accessibilityLabel={`${days(summary.days)} practised of the last ${ABHYASA_SPAN_DAYS}`}
          >
            {summary.days}
            <Text style={[styles.bigOf, { color: bt.muted }]}> of {ABHYASA_SPAN_DAYS} days</Text>
          </Text>

          {/* The colour scale, and where you are on it. */}
          <View style={styles.scale} accessibilityLabel={`${pct}% of the way to deep purple`} accessible>
            <Svg width="100%" height={14}>
              <Defs>
                <LinearGradient id="abhyasa-scale" x1="0" y1="0" x2="1" y2="0">
                  <Stop offset="0" stopColor={ABHYASA_FROM} />
                  <Stop offset="1" stopColor={ABHYASA_TO} />
                </LinearGradient>
              </Defs>
              <Rect x={0} y={0} width="100%" height={14} rx={7} fill="url(#abhyasa-scale)" />
            </Svg>
            <View
              testID="abhyasa-marker"
              style={[styles.marker, { left: `${pct}%`, borderColor: c.headerLiteShade, backgroundColor: here }]}
            />
          </View>
          <View style={styles.scaleEnds}>
            <Text style={[styles.small, { color: bt.muted }]}>Starting</Text>
            <Text style={[styles.small, { color: bt.muted }]}>Every day for {ABHYASA_SPAN_DAYS}</Text>
          </View>

          <View style={styles.runs}>
            <View style={styles.run}>
              <Text testID="abhyasa-current-run" style={[styles.runValue, { color: c.headerLiteShade }]}>
                {days(summary.currentRun)}
              </Text>
              <Text style={[styles.small, { color: bt.muted }]}>in a row now</Text>
            </View>
            <View style={styles.run}>
              <Text testID="abhyasa-longest-run" style={[styles.runValue, { color: c.headerLiteShade }]}>
                {days(summary.longestRun)}
              </Text>
              <Text style={[styles.small, { color: bt.muted }]}>longest run</Text>
            </View>
          </View>

          {/* The last four weeks, a row a week, oldest first. */}
          <View
            style={styles.strip}
            accessible
            accessibilityLabel={`${summary.strip.filter(Boolean).length} of the last ${ABHYASA_STRIP_DAYS} days practised`}
          >
            {summary.strip.map((on, i) => (
              <View
                key={i}
                style={[
                  styles.dot,
                  on
                    ? { backgroundColor: here, borderColor: here }
                    : { backgroundColor: "transparent", borderColor: bt.muted },
                  i === summary.strip.length - 1 && { borderColor: c.headerLiteShade, borderWidth: 2 },
                ]}
              />
            ))}
          </View>
          <Text style={[styles.small, styles.center, { color: bt.muted }]}>Last {ABHYASA_STRIP_DAYS} days · today last</Text>

          <Text style={[styles.rule, { color: bt.muted }]}>
            A day counts with {ABHYASA_MIN_SEC / 60} minutes of practice, any tab. A longer day counts the same. A
            missed day costs one day; nothing resets.
          </Text>

          <TouchableOpacity
            testID="abhyasa-dialog-done"
            onPress={onClose}
            accessibilityRole="button"
            style={[styles.done, { borderColor: accent.mid }]}
            activeOpacity={0.7}
          >
            <Text style={[styles.doneLabel, { color: accent.bright }]}>Done</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}

const DOT = 22;

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: 16,
    backgroundColor: "rgba(0,0,0,0.6)",
  },
  card: {
    width: "100%",
    maxWidth: 420,
    borderRadius: 16,
    borderWidth: 1,
    paddingVertical: 20,
    paddingHorizontal: 22,
    gap: 10,
  },
  title: { fontSize: 14, letterSpacing: 0.5, textTransform: "uppercase", textAlign: "center" },
  subtitle: { fontSize: 14, textAlign: "center", marginTop: -4 },
  big: { fontSize: 44, fontWeight: "300", textAlign: "center", marginTop: 6, fontVariant: ["tabular-nums"] },
  bigOf: { fontSize: 18, fontWeight: "400" },
  scale: { height: 22, justifyContent: "center", marginTop: 4 },
  marker: {
    position: "absolute",
    width: 18,
    height: 18,
    marginLeft: -9,
    borderRadius: 9,
    borderWidth: 2,
  },
  scaleEnds: { flexDirection: "row", justifyContent: "space-between" },
  runs: { flexDirection: "row", justifyContent: "space-around", marginTop: 8 },
  run: { alignItems: "center" },
  runValue: { fontSize: 22, fontWeight: "400", fontVariant: ["tabular-nums"] },
  small: { fontSize: 13 },
  center: { textAlign: "center" },
  strip: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignSelf: "center",
    width: DOT * 7 + 8 * 6,
    gap: 8,
    marginTop: 10,
  },
  dot: { width: DOT, height: DOT, borderRadius: DOT / 2, borderWidth: 1 },
  rule: { fontSize: 13, lineHeight: 19, textAlign: "center", marginTop: 6 },
  done: {
    alignSelf: "center",
    borderWidth: 1,
    borderRadius: 10,
    paddingVertical: 10,
    paddingHorizontal: 36,
    marginTop: 8,
  },
  doneLabel: { fontSize: 16, fontWeight: "500" },
});
