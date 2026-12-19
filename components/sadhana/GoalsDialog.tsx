/**
 * The Goals dialog, opened from the Goals circle on Sadhana: the goals
 * themselves (editable, the same rows as User Preferences) and how the last
 * 7 days measure up against them.
 *
 * Always the last 7 days, never a calendar week. User's words (2026-12-17):
 * "I don't want goals to track as weekly, it should just be the last 7 days.
 * ... it's a bit of a cop-out to hit a weekly goal on thursday and not start
 * again till monday, espeically when sadhana is daily".
 *
 * With DEV_TOOLS on, a "Clear history (dev)" button empties the practice log so
 * testing starts from a known state, with an Undo toast for a few seconds.
 */
import { useEffect, useMemo, useRef, useState } from "react";
import { Modal, Pressable, ScrollView, StyleSheet, Text, TouchableOpacity, View } from "react-native";

import { emptyLog, localDateOf, totalsByKind, type PracticeLog } from "@/assets/data/practice-log";
import { GOAL_SPAN_DAYS } from "@/assets/data/practice-goals";
import { clearPracticeLog, loadPracticeLog, restorePracticeLog } from "@/assets/utils/use-session-log";
import { DEV_TOOLS } from "@/constants/dev-tools";
import { PracticeGoals } from "@/components/practice-goals";
import { KindBars } from "@/components/practice-history";
import { useAccent, useAppColors, useUserPreferences } from "@/components/user-preferences-context";
import { useBreathTheme } from "@/components/breath/breath-theme";

const UNDO_MS = 6000;

export function GoalsDialog({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const accent = useAccent();
  const bt = useBreathTheme();
  const c = useAppColors();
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

  // Dev: the sessions just cleared, while their Undo toast is showing.
  const [undo, setUndo] = useState<PracticeLog | null>(null);
  const undoTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const dropUndo = () => {
    if (undoTimer.current) clearTimeout(undoTimer.current);
    undoTimer.current = null;
    setUndo(null);
  };
  useEffect(() => () => {
    if (undoTimer.current) clearTimeout(undoTimer.current);
  }, []);
  useEffect(() => {
    if (!visible) dropUndo();
  }, [visible]);

  const clearAll = () => {
    clearPracticeLog()
      .then((was) => {
        setLog(emptyLog());
        if (undoTimer.current) clearTimeout(undoTimer.current);
        setUndo(was);
        undoTimer.current = setTimeout(() => setUndo(null), UNDO_MS);
      })
      .catch(() => undefined);
  };
  const undoClear = () => {
    if (!undo) return;
    const back = undo;
    dropUndo();
    restorePracticeLog(back)
      .then(setLog)
      .catch(() => undefined);
  };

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
              <KindBars totals={totals} goals={goals} />
            </View>
            {DEV_TOOLS ? (
              <TouchableOpacity
                testID="goals-dev-clear"
                onPress={clearAll}
                disabled={log.sessions.length === 0}
                accessibilityRole="button"
                style={[styles.devClear, { borderColor: bt.muted, opacity: log.sessions.length === 0 ? 0.4 : 1 }]}
                activeOpacity={0.7}
              >
                <Text style={[styles.devClearLabel, { color: bt.muted }]}>
                  Clear history (dev) · {log.sessions.length} {log.sessions.length === 1 ? "session" : "sessions"}
                </Text>
              </TouchableOpacity>
            ) : null}
          </ScrollView>
          {undo ? (
            <View
              testID="goals-undo-toast"
              style={[styles.toast, { backgroundColor: accent.trackOff }]}
              accessibilityLiveRegion="polite"
            >
              <Text style={[styles.toastText, { color: c.headerLiteShade }]}>History cleared</Text>
              <TouchableOpacity testID="goals-undo" onPress={undoClear} accessibilityRole="button" hitSlop={10}>
                <Text style={[styles.toastUndo, { color: accent.bright }]}>Undo</Text>
              </TouchableOpacity>
            </View>
          ) : null}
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
  devClear: {
    alignSelf: "center",
    borderWidth: 1,
    borderStyle: "dashed",
    borderRadius: 10,
    paddingVertical: 8,
    paddingHorizontal: 16,
    marginTop: 8,
  },
  devClearLabel: { fontSize: 13 },
  toast: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginHorizontal: 18,
    marginTop: 12,
    borderRadius: 10,
    paddingVertical: 10,
    paddingHorizontal: 14,
  },
  toastText: { fontSize: 15 },
  toastUndo: { fontSize: 15, fontWeight: "600" },
});
