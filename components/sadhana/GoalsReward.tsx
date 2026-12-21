/**
 * The goal reward: a lotus that blooms over Sadhana, saying which goals were
 * met. It shows on the next app open, never at the end of a practice. User's
 * words (2026-12-17): "the reward can show next time the app opens. i don't
 * want to interupt the practice with gamification."
 *
 * Checked on each open: a launch, or a return from the background (the user
 * rarely closes the app). Shown over whichever tab is up (mounted in the tabs
 * layout). It celebrates goals met now that were not met when the app last
 * celebrated this week (assets/data/practice-goals.ts: newlyMet), so each goal
 * blooms once a week (canon 17). Tap anywhere to dismiss early. Silent: no bell.
 * Never in screenshot builds.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { Animated, AppState, Easing, Pressable, StyleSheet, Text } from "react-native";

import { KIND_LABEL, localDateOf, totalsByKind, type PracticeKind } from "@/assets/data/practice-log";
import {
  goalWeekSpan,
  goalWeekStart,
  metKinds,
  newlyMet,
  parsePracticeGoals,
  parseSeenMet,
} from "@/assets/data/practice-goals";
import { getData, storeData } from "@/assets/utils/persistent-storage";
import { loadPracticeLog } from "@/assets/utils/use-session-log";
import { SCREENSHOT_MODE } from "@/constants/screenshot-mode";
import { LotusVisual } from "@/components/breath/LotusVisual";
import { useAccent } from "@/components/user-preferences-context";

// v2: the first key was only ever checked on a cold launch; starting fresh
// lets goals already met bloom once on the build that checks on every open.
const SEEN_KEY = "goals_seen_met_v2";
const HOLD_MS = 3800;

/** "Yoga goal met", "Yoga and Meditation goals met", "Yoga, Pranayama and Meditation goals met". */
export function rewardTitle(kinds: readonly PracticeKind[]): string {
  const names = kinds.map((k) => KIND_LABEL[k]);
  const list = names.length < 2 ? names.join("") : `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;
  return `${list} ${names.length === 1 ? "goal" : "goals"} met`;
}

export function GoalsReward() {
  const accent = useAccent();
  const [kinds, setKinds] = useState<PracticeKind[]>([]);
  const fade = useRef(new Animated.Value(0)).current;
  const bloom = useRef(new Animated.Value(0.2)).current;

  const showing = useRef(false);
  showing.current = kinds.length > 0;

  const check = useCallback(() => {
    if (SCREENSHOT_MODE || showing.current) return;
    (async () => {
      // Goals straight from storage, not the context, which may still hold the
      // defaults this early in a launch.
      const [log, prefs, seen] = await Promise.all([
        loadPracticeLog(),
        getData("user_preferences"),
        getData(SEEN_KEY),
      ]);
      const goals = parsePracticeGoals(prefs?.practiceGoals);
      const today = localDateOf(new Date());
      const week = goalWeekStart(today);
      const totals = totalsByKind(log, today, goalWeekSpan(today));
      const done = { yoga: totals[0], breath: totals[1], meditation: totals[2] };
      for (const t of totals) done[t.kind] = t;
      const met = metKinds(goals, done);
      // Remember this week's celebrated goals; a new week starts empty.
      const seenMet = parseSeenMet(seen?.goalsSeenMet, week);
      const fresh = newlyMet(met, seenMet);
      storeData(SEEN_KEY, { goalsSeenMet: { week, kinds: [...seenMet, ...fresh] } });
      if (fresh.length > 0) {
        fade.setValue(0);
        bloom.setValue(0.2);
        setKinds(fresh);
      }
    })();
  }, [fade, bloom]);

  // On launch, and on every return from the background.
  useEffect(() => {
    check();
    let prev = AppState.currentState;
    const sub = AppState.addEventListener("change", (next) => {
      if (prev === "background" && next === "active") check();
      prev = next;
    });
    return () => sub.remove();
  }, [check]);

  useEffect(() => {
    if (kinds.length === 0) return;
    const anim = Animated.sequence([
      Animated.parallel([
        Animated.timing(fade, { toValue: 1, duration: 500, useNativeDriver: true }),
        Animated.timing(bloom, {
          toValue: 1,
          duration: 1800,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
      ]),
      Animated.delay(HOLD_MS),
      Animated.timing(fade, { toValue: 0, duration: 700, useNativeDriver: true }),
    ]);
    anim.start(({ finished }) => finished && setKinds([]));
    return () => anim.stop();
  }, [kinds, fade, bloom]);

  if (kinds.length === 0) return null;
  return (
    <Animated.View style={[styles.overlay, { opacity: fade }]} testID="goals-reward">
      <Pressable
        style={styles.press}
        onPress={() => setKinds([])}
        accessibilityRole="button"
        accessibilityLabel={`${rewardTitle(kinds)}, this week. Dismiss`}
      >
        <LotusVisual scale={bloom} tint={accent.bright} size={240} opacity={0.9} />
        <Text style={[styles.title, { color: accent.bright }]}>{rewardTitle(kinds)}</Text>
        <Text style={[styles.sub, { color: accent.muted }]}>This week</Text>
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  overlay: { ...StyleSheet.absoluteFillObject, zIndex: 30, backgroundColor: "rgba(0,0,0,0.6)" },
  press: { flex: 1, alignItems: "center", justifyContent: "center" },
  title: { fontSize: 22, fontWeight: "500", textAlign: "center", marginTop: 300, paddingHorizontal: 32 },
  sub: { fontSize: 14, marginTop: 6, letterSpacing: 0.5 },
});
