/**
 * The Goals dialog, opened from the Goals circle on Sadhana: the goals
 * themselves (editable, the same rows as User Preferences) and how the last
 * 7 days measure up against them.
 *
 * Always the last 7 days, never a calendar week. User's words (2026-12-17):
 * "I don't want goals to track as weekly, it should just be the last 7 days.
 * ... it's a bit of a cop-out to hit a weekly goal on thursday and not start
 * again till monday, espeically when sadhana is daily".
 */
import { useEffect, useMemo, useState } from "react";
import { Modal, Pressable, ScrollView, StyleSheet, Text, TouchableOpacity, View } from "react-native";

import { emptyLog, localDateOf, totalsByKind, type PracticeLog } from "@/assets/data/practice-log";
import { GOAL_SPAN_DAYS } from "@/assets/data/practice-goals";
import { loadPracticeLog } from "@/assets/utils/use-session-log";
import { PracticeGoals } from "@/components/practice-goals";
import { KindBars } from "@/components/practice-history";
import { useAccent, useUserPreferences } from "@/components/user-preferences-context";
import { useBreathTheme } from "@/components/breath/breath-theme";

export function GoalsDialog({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const accent = useAccent();
  const bt = useBreathTheme();
  const goals = useUserPreferences().prefs.practiceGoals;
  const [log, setLog] = useState<PracticeLog>(emptyLog());

  // Fresh each time it opens, so a practice just finished counts.
  useEffect(() => {
    if (!visible) return;
    let live = true;
    loadPracticeLog().then((l) => live && setLog(l));
    return () => {
      live = false;
    };
  }, [visible]);

  const today = localDateOf(new Date());
  const totals = useMemo(() => totalsByKind(log, today, GOAL_SPAN_DAYS), [log, today]);

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel="Close goals"
        />
        <View testID="goals-dialog" style={[styles.card, { backgroundColor: bt.bg, borderColor: accent.mid }]}>
          <ScrollView contentContainerStyle={styles.content} bounces={false}>
            <PracticeGoals compact />
            <Text style={[styles.title, { color: accent.muted }]}>Last {GOAL_SPAN_DAYS} days</Text>
            <View style={styles.bars}>
              <KindBars totals={totals} goals={goals} span={GOAL_SPAN_DAYS} />
            </View>
          </ScrollView>
          <TouchableOpacity
            testID="goals-dialog-done"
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
  card: {
    width: "100%",
    maxWidth: 520,
    maxHeight: "88%",
    borderRadius: 16,
    borderWidth: 1,
    paddingVertical: 18,
  },
  content: { gap: 12 },
  bars: { paddingHorizontal: 18 },
  title: { fontSize: 14, letterSpacing: 0.5, textTransform: "uppercase", paddingHorizontal: 18, marginTop: 10 },
  done: {
    alignSelf: "center",
    borderWidth: 1,
    borderRadius: 10,
    paddingVertical: 10,
    paddingHorizontal: 36,
    marginTop: 14,
  },
  doneLabel: { fontSize: 16, fontWeight: "500" },
});
