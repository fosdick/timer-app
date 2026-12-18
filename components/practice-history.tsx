import { useCallback, useMemo, useState } from "react";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { useFocusEffect } from "expo-router";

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
import { goalDaysForSpan, goalSecForSpan, type PracticeGoals } from "@/assets/data/practice-goals";
import { loadPracticeLog } from "@/assets/utils/use-session-log";
import { useAccent, useAppColors, useUserPreferences } from "@/components/user-preferences-context";
import { useBreathTheme } from "@/components/breath/breath-theme";

const PAGE = 30;

/**
 * Practice history: a read-only list of logged sessions, newest first and
 * grouped by day, under a one-line summary and a bar per tab (sessions and
 * time), both over the frequency window chosen above it (default 14 days). Reloads each
 * time the screen comes into focus, so a session just finished shows up.
 */
export function PracticeHistory() {
  const accent = useAccent();
  const c = useAppColors();
  const bt = useBreathTheme();
  const [log, setLog] = useState<PracticeLog>(emptyLog());
  const [limit, setLimit] = useState(PAGE);
  const { frequencyWindowDays: span, practiceGoals } = useUserPreferences().prefs;

  useFocusEffect(
    useCallback(() => {
      let live = true;
      loadPracticeLog().then((l) => live && setLog(l));
      return () => {
        live = false;
      };
    }, []),
  );

  const today = localDateOf(new Date());
  const days = useMemo(() => historyByDay(log, today, limit), [log, today, limit]);
  const summary = useMemo(() => recentSummary(log, today, span), [log, today, span]);
  const byKind = useMemo(() => totalsByKind(log, today, span), [log, today, span]);
  const total = log.sessions.length;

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
          <KindBars totals={byKind} goals={practiceGoals} span={span} />

          {days.map((day) => (
            <View key={day.localDate} style={styles.day}>
              <Text style={[styles.dayLabel, { color: accent.muted }]}>{day.label}</Text>
              {day.sessions.map((s) => (
                <View
                  key={s.id}
                  style={[styles.row, { borderColor: bt.line }]}
                  accessible
                  accessibilityLabel={`${s.localTime}, ${s.name}, ${KIND_LABEL[s.kind]}, ${formatDuration(
                    s.durationSec,
                  )}${s.outcome === "stopped" ? ", stopped early" : ""}`}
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
 * One row per tab: its name, a bar for the time practised, and the sessions and
 * time written out, so the numbers never depend on reading the bar. One measure,
 * one colour: the accent's slider-track pair. The tab's goal (Goals, above),
 * scaled to the same window, is a tick on the rail and a line of text; the
 * longest of any time or goal is full width, so bars and ticks share one scale.
 */
export function KindBars({ totals, goals, span }: { totals: KindTotal[]; goals: PracticeGoals; span: number }) {
  const accent = useAccent();
  const c = useAppColors();
  const bt = useBreathTheme();
  const goalSec = (t: KindTotal) => goalSecForSpan(goals[t.kind], span);
  const max = Math.max(...totals.map((t) => Math.max(t.totalSec, goalSec(t))), 1);
  return (
    <View style={styles.bars} testID="practice-summary">
      {totals.map((t) => (
        <View
          key={t.kind}
          style={styles.barRow}
          accessible
          accessibilityLabel={`${KIND_LABEL[t.kind]}: ${t.sessions} ${t.sessions === 1 ? "session" : "sessions"}${
            t.sessions ? `, ${formatDuration(t.totalSec)}` : ""
          }${goalSec(t) > 0 ? `. ${goalText(t)}` : ""}`}
        >
          <Text style={[styles.barLabel, { color: c.headerLiteShade }]}>{KIND_LABEL[t.kind]}</Text>
          <View style={[styles.rail, { backgroundColor: accent.trackOff }]}>
            {t.totalSec > 0 ? (
              <View style={[styles.fill, { width: `${Math.max(3, (t.totalSec / max) * 100)}%`, backgroundColor: accent.track }]} />
            ) : null}
            {goalSec(t) > 0 ? (
              <View
                testID={`goal-tick-${t.kind}`}
                style={[styles.tick, { left: `${Math.min(100, (goalSec(t) / max) * 100)}%`, backgroundColor: accent.bright }]}
              />
            ) : null}
          </View>
          <Text style={[styles.barValue, { color: bt.muted }]} numberOfLines={1}>
            {t.sessions === 0
              ? "none"
              : `${t.sessions} ${t.sessions === 1 ? "session" : "sessions"} · ${formatDuration(t.totalSec)}`}
          </Text>
          {goalSec(t) > 0 ? (
            <Text style={[styles.barValue, { color: bt.muted }]} numberOfLines={1}>
              {goalText(t)}
            </Text>
          ) : null}
        </View>
      ))}
    </View>
  );

  function goalText(t: KindTotal): string {
    const days = goalDaysForSpan(goals[t.kind], span);
    return `Goal ${formatDuration(goalSec(t))} · on ${t.days} of ${days} days`;
  }
}

const styles = StyleSheet.create({
  bars: { gap: 10, marginTop: 2, marginBottom: 4 },
  barRow: { gap: 4 },
  barLabel: { fontSize: 14 },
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
});
