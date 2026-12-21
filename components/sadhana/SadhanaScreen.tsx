/**
 * Sadhana — your daily practices: the cards you have saved (starting as
 * the three starters), in sadhana-cards.tsx.
 *
 * Shown as a turning sphere of circles (SadhanaSphere), sized by how many of
 * the frequency window (User Preferences; default 14 days) each was practised.
 * With VoiceOver on it is a plain list
 * instead, since a screen reader cannot turn a globe. Either way a card fades
 * to its tab and starts that practice right away (see sadhana-launch.tsx).
 * For now the cards are the starters in assets/data/sadhana.ts; saving your
 * own is the next step.
 *
 * Goals is always there too, as a circle (or the first row of the list): it
 * opens the Goals dialog, the goals and this week against them. So is Abhyasa
 * (the second): coloured by steady practice, it opens its summary.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AccessibilityInfo, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useFocusEffect } from "expo-router";
import {
  localDateOf,
  practiceDaysByCard,
  recentSummary,
  totalsByKind,
  type KindTotal,
} from "@/assets/data/practice-log";
import { goalProgress, goalWeekSpan } from "@/assets/data/practice-goals";
import { abhyasaSummary, ABHYASA_SPAN_DAYS, type AbhyasaSummary } from "@/assets/data/abhyasa";
import { loadPracticeLog } from "@/assets/utils/use-session-log";
import { SadhanaSphere } from "./SadhanaSphere";
import { sadhanaDetail, type SadhanaCard } from "@/assets/data/sadhana";
import { useBreathTheme, type BreathTheme } from "@/components/breath/breath-theme";
import { useUserPreferences, useYogaTheme } from "@/components/user-preferences-context";
import { useSadhanaLaunch } from "./sadhana-launch";
import { useEditSadhanaCard, useSadhanaCards } from "./sadhana-cards";
import { GoalsDialog } from "./GoalsDialog";
import { AbhyasaDialog } from "./AbhyasaDialog";

export default function SadhanaScreen() {
  const t = useBreathTheme();
  const styles = useMemo(() => makeStyles(t), [t]);
  const { typography } = useYogaTheme();
  const launch = useSadhanaLaunch();
  const screenReader = useScreenReader();
  const { cards, loaded } = useSadhanaCards();
  const editor = useEditSadhanaCard();
  const [days, setDays] = useState<Record<string, number>>({});
  const { frequencyWindowDays: span, practiceGoals } = useUserPreferences().prefs;
  const [lastWeek, setLastWeek] = useState<KindTotal[]>([]);
  const [practiceDays, setPracticeDays] = useState(0);
  const [goalsOpen, setGoalsOpen] = useState(false);
  const openGoals = useCallback(() => setGoalsOpen(true), []);
  const [abhyasa, setAbhyasa] = useState<AbhyasaSummary>(() =>
    abhyasaSummary({ v: 1, sessions: [] }, localDateOf(new Date())),
  );
  const [abhyasaOpen, setAbhyasaOpen] = useState(false);
  const openAbhyasa = useCallback(() => setAbhyasaOpen(true), []);
  const abhyasaOrb = useMemo(
    () => ({ level: abhyasa.level, days: abhyasa.days, onOpen: openAbhyasa }),
    [abhyasa.level, abhyasa.days, openAbhyasa],
  );
  // One ring per tab, this week (Monday to Sunday); recomputed when a goal is edited in the dialog.
  const rings = useMemo(
    () => lastWeek.map((t) => ({ kind: t.kind, ...goalProgress(practiceGoals[t.kind], t) })),
    [lastWeek, practiceGoals],
  );
  const goalsOrb = useMemo(() => ({ days: practiceDays, rings, onOpen: openGoals }), [practiceDays, rings, openGoals]);
  // Re-read the log each time the tab comes into view, so a practice just
  // finished grows its circle, and when the Goals dialog closes (the log may
  // have been cleared there).
  const live = useRef(true);
  const reload = useCallback(() => {
    loadPracticeLog().then((log) => {
      if (!live.current) return;
      const today = localDateOf(new Date());
      setDays(practiceDaysByCard(log, today, span));
      setPracticeDays(recentSummary(log, today, span).days);
      setLastWeek(totalsByKind(log, today, goalWeekSpan(today)));
      setAbhyasa(abhyasaSummary(log, today));
    });
  }, [span]);
  useFocusEffect(
    useCallback(() => {
      live.current = true;
      reload();
      return () => {
        live.current = false;
      };
    }, [reload]),
  );
  const closeGoals = useCallback(() => {
    setGoalsOpen(false);
    reload();
  }, [reload]);
  const closeAbhyasa = useCallback(() => setAbhyasaOpen(false), []);
  const dialog = (
    <>
      <GoalsDialog visible={goalsOpen} onClose={closeGoals} />
      <AbhyasaDialog visible={abhyasaOpen} summary={abhyasa} onClose={closeAbhyasa} />
    </>
  );

  if (!screenReader) {
    return (
      <View style={styles.screen}>
        <View style={styles.header}>
          <Text style={[typography.h2, styles.title]}>Sadhana</Text>
          <Text style={styles.subtitle}>Your daily practice</Text>
        </View>
        {loaded ? (
          <SadhanaSphere
            cards={cards}
            days={days}
            span={span}
            onBegin={launch}
            onEdit={editor.edit}
            goals={goalsOrb}
            abhyasa={abhyasaOrb}
          />
        ) : null}
        {dialog}
      </View>
    );
  }

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <Text style={[typography.h2, styles.title]}>Sadhana</Text>
      <Text style={styles.subtitle}>Your daily practice. One press to begin.</Text>
      <View style={styles.list}>
        <Pressable
          testID="sadhana-goals"
          accessibilityRole="button"
          accessibilityLabel="Goals"
          accessibilityHint="Opens your goals and this week"
          onPress={openGoals}
          style={({ pressed }) => [styles.card, pressed && styles.cardPressed]}
        >
          <View style={styles.cardText}>
            <Text style={styles.name}>Goals</Text>
            <Text style={styles.detail}>Your goals and this week</Text>
          </View>
          <Text style={styles.begin}>Open</Text>
        </Pressable>
        <Pressable
          testID="sadhana-abhyasa"
          accessibilityRole="button"
          accessibilityLabel="Abhyasa"
          accessibilityHint="Opens your steady practice summary"
          onPress={openAbhyasa}
          style={({ pressed }) => [styles.card, pressed && styles.cardPressed]}
        >
          <View style={styles.cardText}>
            <Text style={styles.name}>Abhyasa</Text>
            <Text style={styles.detail}>
              {abhyasa.days} of {ABHYASA_SPAN_DAYS} days practised
            </Text>
          </View>
          <Text style={styles.begin}>Open</Text>
        </Pressable>
        {cards.map((card) => (
          <Card
            key={card.id}
            card={card}
            styles={styles}
            onPress={() => launch(card)}
            onRename={() => editor.rename(card)}
            onDelete={() => editor.remove(card)}
          />
        ))}
        {loaded && cards.length === 0 ? (
          <Text style={styles.subtitle}>
            Nothing here yet. Use Save to Sadhana at the top of any practice tab.
          </Text>
        ) : null}
      </View>
      {dialog}
    </ScrollView>
  );
}

function useScreenReader(): boolean {
  const [on, setOn] = useState(false);
  useEffect(() => {
    AccessibilityInfo.isScreenReaderEnabled().then(setOn);
    const sub = AccessibilityInfo.addEventListener("screenReaderChanged", setOn);
    return () => sub.remove();
  }, []);
  return on;
}

function Card({
  card,
  styles,
  onPress,
  onRename,
  onDelete,
}: {
  card: SadhanaCard;
  styles: ReturnType<typeof makeStyles>;
  onPress: () => void;
  onRename: () => void;
  onDelete: () => void;
}) {
  return (
    <Pressable
      testID={`sadhana-${card.id}`}
      accessibilityRole="button"
      accessibilityLabel={`Begin ${card.name}`}
      accessibilityHint="Swipe up or down for rename and delete"
      // VoiceOver's rotor actions: the list's equivalent of dragging to the pencil.
      accessibilityActions={[
        { name: "rename", label: "Rename" },
        { name: "delete", label: "Delete" },
      ]}
      onAccessibilityAction={(e) => {
        if (e.nativeEvent.actionName === "rename") onRename();
        if (e.nativeEvent.actionName === "delete") onDelete();
      }}
      onPress={onPress}
      style={({ pressed }) => [styles.card, pressed && styles.cardPressed]}
    >
      <View style={styles.cardText}>
        <Text style={styles.name}>{card.name}</Text>
        <Text style={styles.detail}>{sadhanaDetail(card)}</Text>
      </View>
      <Text style={styles.begin}>Begin</Text>
    </Pressable>
  );
}

const makeStyles = (t: BreathTheme) =>
  StyleSheet.create({
    screen: { flex: 1 },
    header: { paddingTop: t.space.lg, paddingHorizontal: t.space.lg },
    content: {
      paddingHorizontal: t.space.lg,
      paddingTop: t.space.xl,
      paddingBottom: t.space.xl,
      maxWidth: 600,
      width: "100%",
      alignSelf: "center",
    },
    title: { color: t.accentSoft, textAlign: "center" },
    subtitle: { color: t.label, fontSize: 14, textAlign: "center", marginTop: t.space.xs },
    list: { marginTop: t.space.xl, gap: t.space.md },
    card: {
      flexDirection: "row",
      alignItems: "center",
      borderWidth: 1,
      borderColor: t.line,
      borderRadius: t.radius,
      paddingVertical: t.space.md,
      paddingHorizontal: t.space.md,
      gap: t.space.md,
    },
    cardPressed: { borderColor: t.label, opacity: 0.85 },
    cardText: { flex: 1, gap: 4 },
    name: { color: t.accentSoft, fontSize: 20, fontWeight: "500" },
    detail: { color: t.label, fontSize: 13 },
    begin: { color: t.muted, fontSize: 14, letterSpacing: 1 },
  });
