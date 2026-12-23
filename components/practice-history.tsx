import { useMemo, useState } from "react";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { Swipeable } from "react-native-gesture-handler";

import {
  emptyLog,
  formatDuration,
  historyByDay,
  KIND_LABEL,
  localDateOf,
  PracticeLog,
  recentSummary,
  totalsByKind,
  type KindTotal,
} from "@/assets/data/practice-log";
import { dayProgress, goalProgress, goalSec, goalWeekSpan, type PracticeGoals } from "@/assets/data/practice-goals";
import { usePracticeHistory } from "@/assets/utils/use-practice-history";
import { deletePracticeSession } from "@/assets/utils/use-session-log";
import { useAccent, useAppColors, useUserPreferences } from "@/components/user-preferences-context";
import { useBreathTheme } from "@/components/breath/breath-theme";
import { DISCIPLINE_COLORS } from "@/assets/theme/discipline-colors";

const PAGE = 30;

/**
 * Practice history: a list of logged sessions, newest first and
 * grouped by day, under a one-line summary over the frequency window chosen
 * above it (default 14 days) and a bar per tab over this week (Monday to Sunday), the span
 * the goals use. Kept current while the screen is open, so a session just
 * finished (or stopped) shows up. Swipe a row left for Delete, as on the Paces list
 * (Jarvis, 2026-12-18: "swipe it left with the delete button like the apple
 * standard we use already"); VoiceOver gets the same as a row action.
 */
export function PracticeHistory() {
  const accent = useAccent();
  const c = useAppColors();
  const bt = useBreathTheme();
  const [log, setLog] = useState<PracticeLog>(emptyLog());
  const [limit, setLimit] = useState(PAGE);
  const { frequencyWindowDays: span, practiceGoals } = useUserPreferences().prefs;

  usePracticeHistory(setLog);

  const today = localDateOf(new Date());
  const days = useMemo(() => historyByDay(log, today, limit), [log, today, limit]);
  const summary = useMemo(() => recentSummary(log, today, span), [log, today, span]);
  // The goal bars cover this week, Monday to Sunday, the span goals are measured over.
  const byKind = useMemo(() => totalsByKind(log, today, goalWeekSpan(today)), [log, today]);
  const total = log.sessions.length;
  const remove = (id: string) => {
    deletePracticeSession(id)
      .then(setLog)
      .catch(() => undefined);
  };

  const text = c.headerLiteShade;
  return (
    <View style={styles.block} testID="practice-history">
      <Text style={[styles.title, { color: accent.muted }]}>Practice history</Text>

      {total === 0 ? (
        <Text style={[styles.empty, { color: bt.muted }]}>
          Each practice you do appears here: date, time, what you practised and for how long.
        </Text>
      ) : (
        <>
          <Text style={[styles.summary, { color: text }]}>
            Last {span} days: practised on {summary.days} {summary.days === 1 ? "day" : "days"}
            {summary.totalSec > 0 ? ` · ${formatDuration(summary.totalSec)}` : ""}
          </Text>
          <KindBars totals={byKind} goals={practiceGoals} />

          {days.map((day) => (
            <View key={day.localDate} style={styles.day}>
              <Text style={[styles.dayLabel, { color: accent.muted }]}>{day.label}</Text>
              {day.sessions.map((s) => (
                <Swipeable
                  key={s.id}
                  friction={2}
                  overshootRight={false}
                  renderRightActions={() => (
                    <TouchableOpacity
                      testID={`history-delete-${s.id}`}
                      style={styles.swipeDelete}
                      onPress={() => remove(s.id)}
                      accessibilityRole="button"
                      accessibilityLabel="Delete"
                      activeOpacity={0.8}
                    >
                      <Text style={styles.swipeDeleteLabel}>Delete</Text>
                    </TouchableOpacity>
                  )}
                >
                <View
                  style={[styles.row, { borderColor: bt.line, backgroundColor: c.backgroundColor }]}
                  accessible
                  accessibilityLabel={`${s.localTime}, ${s.name}, ${KIND_LABEL[s.kind]}, ${formatDuration(
                    s.durationSec,
                  )}${s.outcome === "stopped" ? ", stopped early" : ""}`}
                  accessibilityActions={[{ name: "delete", label: "Delete" }]}
                  onAccessibilityAction={(e) => e.nativeEvent.actionName === "delete" && remove(s.id)}
                >
                  <Text style={[styles.time, { color: bt.muted }]}>{s.localTime}</Text>
                  <View style={styles.what}>
                    <Text style={[styles.name, { color: text }]} numberOfLines={1}>
                      {s.name}
                    </Text>
                    <Text style={[styles.meta, { color: bt.muted }]} numberOfLines={1}>
                      {KIND_LABEL[s.kind]}
                      {s.sadhanaName ? ` · ${s.sadhanaName}` : ""}
                      {s.counts?.holds ? ` · ${s.counts.holds} ${s.counts.holds === 1 ? "hold" : "holds"}` : ""}
                    </Text>
                  </View>
                  <View style={styles.right}>
                    <Text style={[styles.duration, { color: text }]}>{formatDuration(s.durationSec)}</Text>
                    {s.outcome === "stopped" ? (
                      <Text style={[styles.meta, { color: bt.muted }]}>stopped</Text>
                    ) : null}
                  </View>
                </View>
                </Swipeable>
              ))}
            </View>
          ))}

          {limit < total ? (
            <TouchableOpacity
              onPress={() => setLimit((l) => l + PAGE)}
              accessibilityRole="button"
              style={[styles.more, { borderColor: accent.trackOff }]}
              activeOpacity={0.7}
            >
              <Text style={[styles.moreLabel, { color: accent.muted }]}>Show more</Text>
            </TouchableOpacity>
          ) : null}
        </>
      )}
    </View>
  );
}

/**
 * One row per tab, over this week (Monday to Sunday): its name, a bar for the time
 * practised, and the sessions and time written out, so the numbers never depend
 * on reading the bar. Each bar is in its discipline's colour (the same as its
 * ring on Sadhana), with a dot of it beside the name. The tab's implied time
 * goal (minutes × days, from Goals) is a tick on the rail; the longest of any
 * time or goal is full width, so bars and ticks share one scale. A met goal
 * (either test: enough days or enough time) says "✓ Met". The days goal is
 * not drawn. With `period="day"` (the Today dialog) the totals are today's and
 * the goal is the minutes a day.
 */
export function KindBars({
  totals,
  goals,
  period = "week",
}: {
  totals: KindTotal[];
  goals: PracticeGoals;
  period?: "week" | "day";
}) {
  const daily = period === "day";
  const when = daily ? "today" : "this week";
  const accent = useAccent();
  const c = useAppColors();
  const bt = useBreathTheme();
  const target = (t: KindTotal) => (daily ? goals[t.kind].minPerDay * 60 : goalSec(goals[t.kind]));
  const max = Math.max(...totals.map((t) => Math.max(t.totalSec, target(t))), 1);
  return (
    <View style={styles.bars} testID="practice-summary">
      {totals.map((t) => {
        const met = (daily ? dayProgress(goals[t.kind], t.totalSec) : goalProgress(goals[t.kind], t)).met;
        const done =
          t.sessions === 0
            ? `None ${when}`
            : `${formatDuration(t.totalSec)} ${when} · ${t.sessions} ${t.sessions === 1 ? "session" : "sessions"}`;
        const goalLine = target(t) > 0 ? `Goal ${formatDuration(target(t))}${met ? " · ✓ Met" : ""}` : "";
        return (
          <View
            key={t.kind}
            style={styles.barRow}
            accessible
            accessibilityLabel={`${KIND_LABEL[t.kind]}: ${done}${goalLine ? `. ${goalLine.replace("✓ ", "")}` : ""}`}
          >
            <View style={styles.labelRow}>
              <View style={[styles.dot, { backgroundColor: DISCIPLINE_COLORS[t.kind] }]} />
              <Text style={[styles.barLabel, { color: c.headerLiteShade }]}>{KIND_LABEL[t.kind]}</Text>
            </View>
            <View style={[styles.rail, { backgroundColor: accent.trackOff }]}>
              {t.totalSec > 0 ? (
                <View
                  style={[
                    styles.fill,
                    {
                      width: `${Math.max(3, (t.totalSec / max) * 100)}%`,
                      backgroundColor: DISCIPLINE_COLORS[t.kind],
                    },
                  ]}
                />
              ) : null}
              {target(t) > 0 ? (
                <View
                  testID={`goal-tick-${t.kind}`}
                  style={[styles.tick, { left: `${Math.min(100, (target(t) / max) * 100)}%`, backgroundColor: c.headerLiteShade }]}
                />
              ) : null}
            </View>
            <Text style={[styles.barValue, { color: bt.muted }]} numberOfLines={1}>
              {done}
            </Text>
            {goalLine ? (
              <Text
                testID={met ? `goal-met-${t.kind}` : undefined}
                style={[styles.barValue, { color: met ? accent.bright : bt.muted }]}
                numberOfLines={1}
              >
                {goalLine}
              </Text>
            ) : null}
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  bars: { gap: 10, marginTop: 2, marginBottom: 4 },
  barRow: { gap: 4 },
  barLabel: { fontSize: 14 },
  labelRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  // Not clipped: the goal tick stands taller than the bar.
  rail: { height: 8, borderRadius: 4, overflow: "visible" },
  tick: { position: "absolute", top: -3, width: 2, height: 14, marginLeft: -1, borderRadius: 1 },
  fill: { height: 8, borderRadius: 4 },
  barValue: { fontSize: 12, fontVariant: ["tabular-nums"] },
  block: { marginTop: 28, paddingHorizontal: 20, gap: 12 },
  title: { fontSize: 14, letterSpacing: 0.5, textTransform: "uppercase" },
  empty: { fontSize: 15, lineHeight: 22 },
  summary: { fontSize: 15, lineHeight: 22 },
  day: { gap: 6, marginTop: 6 },
  dayLabel: { fontSize: 12, letterSpacing: 0.5, textTransform: "uppercase" },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    minHeight: 44,
  },
  time: { width: 44, fontSize: 14, fontVariant: ["tabular-nums"] },
  what: { flex: 1, gap: 2 },
  name: { fontSize: 16 },
  meta: { fontSize: 12 },
  right: { alignItems: "flex-end", gap: 2 },
  duration: { fontSize: 15, fontVariant: ["tabular-nums"] },
  more: { alignSelf: "center", borderWidth: 1, borderRadius: 10, paddingVertical: 10, paddingHorizontal: 22, marginTop: 6 },
  moreLabel: { fontSize: 15 },
  // The same red as Delete on the Paces list.
  swipeDelete: { justifyContent: "center", alignItems: "center", paddingHorizontal: 20, minWidth: 80, backgroundColor: "#c0392b" },
  swipeDeleteLabel: { color: "#fff", fontSize: 14, fontWeight: "600" },
});
