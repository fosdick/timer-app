import { useState } from "react";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { Audio } from "expo-av";
import { LinearGradient } from "expo-linear-gradient";
import { TimerPickerModal } from "react-native-timer-picker";

import { KIND_LABEL, type PracticeKind } from "@/assets/data/practice-log";
import {
  formatGoalHHMM,
  GOAL_KINDS,
  MAX_GOAL_DAYS,
  MAX_GOAL_MIN,
  MIN_GOAL_DAYS,
  type PracticeGoal,
} from "@/assets/data/practice-goals";
import { useAccent, useAppColors, useAppStyles, useUserPreferences } from "@/components/user-preferences-context";
import { useBreathTheme } from "@/components/breath/breath-theme";

/**
 * Goals, one row per tab: minutes a day (HH:MM, tap to pick) and days a week
 * (− N +), measured over the week, Monday to Sunday. Sits right above Practice history, whose bars draw them
 * as a marker, and in the Goals dialog on Sadhana (`compact`: less margin).
 */
export function PracticeGoals({ compact = false }: { compact?: boolean }) {
  const accent = useAccent();
  const { prefs, setPracticeGoal } = useUserPreferences();
  const { picker: pickerStyles } = useAppStyles();
  const [editing, setEditing] = useState<PracticeKind | null>(null);

  return (
    <View style={[styles.block, compact && styles.compact]} testID="practice-goals">
      <Text style={[styles.title, { color: accent.muted }]}>Goals</Text>
      {GOAL_KINDS.map((kind) => (
        <GoalRow
          key={kind}
          kind={kind}
          goal={prefs.practiceGoals[kind]}
          onEditTime={() => setEditing(kind)}
          onChange={(g) => setPracticeGoal(kind, g)}
        />
      ))}
      <TimerPickerModal
        visible={editing !== null}
        setIsVisible={(v) => {
          if (!v) setEditing(null);
        }}
        initialValue={
          editing
            ? {
                hours: Math.floor(prefs.practiceGoals[editing].minPerDay / 60),
                minutes: prefs.practiceGoals[editing].minPerDay % 60,
              }
            : undefined
        }
        hideSeconds
        hourLimit={{ max: MAX_GOAL_MIN / 60 }}
        modalTitle={editing ? `${KIND_LABEL[editing]}: a day` : ""}
        onConfirm={(picked) => {
          if (editing) {
            const min = Math.min(MAX_GOAL_MIN, picked.hours * 60 + picked.minutes);
            setPracticeGoal(editing, { ...prefs.practiceGoals[editing], minPerDay: min });
          }
          setEditing(null);
        }}
        onCancel={() => setEditing(null)}
        closeOnOverlayPress
        Audio={Audio}
        LinearGradient={LinearGradient}
        styles={pickerStyles}
        modalProps={{ overlayOpacity: 0.2 }}
      />
    </View>
  );
}

function GoalRow({
  kind,
  goal,
  onEditTime,
  onChange,
}: {
  kind: PracticeKind;
  goal: PracticeGoal;
  onEditTime: () => void;
  onChange: (g: PracticeGoal) => void;
}) {
  const c = useAppColors();
  const bt = useBreathTheme();
  const label = KIND_LABEL[kind];
  const step = (by: number) =>
    onChange({
      ...goal,
      daysPerWeek: Math.min(MAX_GOAL_DAYS, Math.max(MIN_GOAL_DAYS, goal.daysPerWeek + by)),
    });
  const atMin = goal.daysPerWeek <= MIN_GOAL_DAYS;
  const atMax = goal.daysPerWeek >= MAX_GOAL_DAYS;

  return (
    <View style={styles.row} testID={`goal-${kind}`}>
      <Text
        style={[styles.label, { color: c.headerLiteShade }]}
        numberOfLines={1}
        adjustsFontSizeToFit
        minimumFontScale={0.8}
      >
        {label}
      </Text>
      <TouchableOpacity
        testID={`goal-${kind}-time`}
        style={[styles.box, { borderColor: bt.line }]}
        activeOpacity={0.7}
        onPress={onEditTime}
        accessibilityRole="button"
        accessibilityLabel={`${label} goal: ${goal.minPerDay} minutes a day. Change`}
      >
        <Text style={[styles.value, { color: bt.muted }]}>{formatGoalHHMM(goal.minPerDay)}</Text>
        <Text style={[styles.unit, { color: bt.muted }]}>HH:MM</Text>
      </TouchableOpacity>
      <View style={[styles.divider, { backgroundColor: bt.line }]} />
      <View style={styles.stepper}>
        <TouchableOpacity
          testID={`goal-${kind}-minus`}
          style={[styles.stepBtn, { borderColor: bt.line }, atMin && styles.off]}
          disabled={atMin}
          onPress={() => step(-1)}
          accessibilityRole="button"
          accessibilityLabel={`Fewer ${label} days`}
        >
          <Text style={[styles.stepText, { color: bt.muted }]}>−</Text>
        </TouchableOpacity>
        <View style={styles.days} accessible accessibilityLabel={`${goal.daysPerWeek} days a week`}>
          <Text testID={`goal-${kind}-days`} style={[styles.value, { color: bt.muted }]}>
            {goal.daysPerWeek}
          </Text>
          <Text style={[styles.unit, { color: bt.muted }]}>days/wk</Text>
        </View>
        <TouchableOpacity
          testID={`goal-${kind}-plus`}
          style={[styles.stepBtn, { borderColor: bt.line }, atMax && styles.off]}
          disabled={atMax}
          onPress={() => step(1)}
          accessibilityRole="button"
          accessibilityLabel={`More ${label} days`}
        >
          <Text style={[styles.stepText, { color: bt.muted }]}>+</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  block: { marginTop: 28, paddingHorizontal: 20, gap: 12 },
  compact: { marginTop: 0, paddingHorizontal: 18 },
  title: { fontSize: 14, letterSpacing: 0.5, textTransform: "uppercase" },
  row: { flexDirection: "row", alignItems: "center", gap: 8, minHeight: 52 },
  label: { flex: 1, fontSize: 15 },
  box: {
    alignItems: "center",
    minWidth: 70,
    paddingVertical: 4,
    paddingHorizontal: 8,
    borderRadius: 10,
    borderWidth: 1,
  },
  value: { fontSize: 20, fontWeight: "400", fontVariant: ["tabular-nums"] },
  unit: { fontSize: 10, textTransform: "uppercase", letterSpacing: 0.5 },
  divider: { width: StyleSheet.hairlineWidth, alignSelf: "stretch", marginVertical: 6 },
  stepper: { flexDirection: "row", alignItems: "center", gap: 4 },
  stepBtn: { width: 34, height: 34, borderRadius: 10, borderWidth: 1, alignItems: "center", justifyContent: "center" },
  stepText: { fontSize: 20, lineHeight: 22 },
  days: { alignItems: "center", minWidth: 46 },
  off: { opacity: 0.35 },
});
