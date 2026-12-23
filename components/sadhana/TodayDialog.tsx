/**
 * The Today dialog, opened from the Today circle on Sadhana: today's practice,
 * per tab, against its minutes-a-day goal. The daily counterpart of "This week"
 * in the Goals dialog, where the goals are set. Starts over at midnight.
 */
import { Modal, Pressable, StyleSheet, Text, TouchableOpacity, View } from "react-native";

import type { KindTotal } from "@/assets/data/practice-log";
import { KindBars } from "@/components/practice-history";
import { useAccent, useUserPreferences } from "@/components/user-preferences-context";
import { useBreathTheme } from "@/components/breath/breath-theme";

export function TodayDialog({
  visible,
  totals,
  onClose,
}: {
  visible: boolean;
  /** Today's sessions and time, per tab. */
  totals: KindTotal[];
  onClose: () => void;
}) {
  const accent = useAccent();
  const bt = useBreathTheme();
  const goals = useUserPreferences().prefs.practiceGoals;

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel="Close today"
        />
        <View testID="today-dialog" style={[styles.card, { backgroundColor: bt.bg, borderColor: accent.mid }]}>
          <Text style={[styles.title, { color: accent.muted }]} accessibilityRole="header">
            Today
          </Text>
          <KindBars totals={totals} goals={goals} period="day" />
          <TouchableOpacity
            testID="today-dialog-done"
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

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: 16,
    backgroundColor: "rgba(0,0,0,0.6)",
  },
  card: { width: "100%", maxWidth: 520, borderRadius: 16, borderWidth: 1, padding: 18, gap: 12 },
  title: { fontSize: 14, letterSpacing: 0.5, textTransform: "uppercase" },
  done: {
    alignSelf: "center",
    borderWidth: 1,
    borderRadius: 10,
    paddingVertical: 10,
    paddingHorizontal: 36,
    marginTop: 6,
  },
  doneLabel: { fontSize: 16, fontWeight: "500" },
});
