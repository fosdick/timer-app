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
 * opens the Goals dialog, the goals and this week against them. So is Today
 * (the second): today against the minutes a day. And Abhyasa (the third):
 * coloured by steady practice, it opens its summary. And My
 * Sadhana (the fourth): your practice list, a checklist (MySadhanaDialog).
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { AccessibilityInfo, Alert, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import {
  emptyLog,
  formatDuration,
  localDateOf,
  practiceDaysByCard,
  recentSummary,
  totalsByKind,
  type KindTotal,
  type PracticeLog,
} from "@/assets/data/practice-log";
import { dayProgress, goalProgress, goalWeekSpan } from "@/assets/data/practice-goals";
import { abhyasaSummary, ABHYASA_SPAN_DAYS, type AbhyasaSummary } from "@/assets/data/abhyasa";
import {
  abbreviate,
  addToMySadhana,
  emptyMySadhana,
  MAX_MY_SADHANA,
  MY_SADHANA_KEY,
  flowsDoneToday,
  mySadhanaDone,
  parseMySadhana,
  pruneMySadhana,
  moveInMySadhana,
  removeFromMySadhana,
  type MySadhanaList,
} from "@/assets/data/my-sadhana";
import { usePracticeHistory } from "@/assets/utils/use-practice-history";
import { SadhanaSphere } from "./SadhanaSphere";
import { STACKS_ENABLED } from "@/constants/constants";
import { cardFlow, sadhanaDetail, stackFlows, type SadhanaCard } from "@/assets/data/sadhana";
import { useBreathTheme, type BreathTheme } from "@/components/breath/breath-theme";
import { useUserPreferences, useYogaTheme } from "@/components/user-preferences-context";
import { useSadhanaLaunch } from "./sadhana-launch";
import { useEditSadhanaCard, useSadhanaCards, useStacking } from "./sadhana-cards";
import { GoalsDialog } from "./GoalsDialog";
import { TodayDialog } from "./TodayDialog";
import { AbhyasaDialog } from "./AbhyasaDialog";
import { MySadhanaDialog } from "./MySadhanaDialog";

export default function SadhanaScreen() {
  const t = useBreathTheme();
  const styles = useMemo(() => makeStyles(t), [t]);
  const { typography } = useYogaTheme();
  const launch = useSadhanaLaunch();
  const screenReader = useScreenReader();
  const { cards, loaded } = useSadhanaCards();
  const editor = useEditSadhanaCard();
  const stacking = useStacking();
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
  // Today: the same rings, today's time against the minutes a day.
  const [todayTotals, setTodayTotals] = useState<KindTotal[]>(() => totalsByKind(emptyLog(), localDateOf(new Date()), 1));
  const [todayOpen, setTodayOpen] = useState(false);
  const openToday = useCallback(() => setTodayOpen(true), []);
  const closeToday = useCallback(() => setTodayOpen(false), []);
  const todayOrb = useMemo(
    () => ({
      rings: todayTotals.map((t) => ({ kind: t.kind, ...dayProgress(practiceGoals[t.kind], t.totalSec) })),
      totalSec: todayTotals.reduce((sum, t) => sum + t.totalSec, 0),
      onOpen: openToday,
    }),
    [todayTotals, practiceGoals, openToday],
  );
  const mine = useMySadhana(cards, loaded);
  const [log, setLog] = useState<PracticeLog>(emptyLog());
  const [mineOpen, setMineOpen] = useState(false);
  const openMine = useCallback(() => setMineOpen(true), []);
  const closeMine = useCallback(() => setMineOpen(false), []);
  const mineDone = useMemo(() => {
    const flows = new Map(cards.map((card) => [card.id, card.tab === "yoga" ? card.yoga.flowId : undefined]));
    return mySadhanaDone(mine.items, log, localDateOf(new Date()), (id) => flows.get(id));
  }, [cards, mine.items, log]);
  const mineRows = useMemo(() => {
    const byId = new Map(cards.map((card) => [card.id, card]));
    return mine.items.flatMap((id, i) => {
      const card = byId.get(id);
      return card ? [{ card, done: mineDone[i] ?? false }] : [];
    });
  }, [cards, mine.items, mineDone]);
  /** What each stack holds, for the small circles round its rim. */
  const stacks = useMemo(() => {
    const done = flowsDoneToday(log, localDateOf(new Date()));
    return Object.fromEntries(
      cards.flatMap((card) => {
        const held = stackFlows(card);
        return held
          ? [[card.id, held.map((f) => ({ tag: abbreviate(f.name), kind: card.tab, done: done.has(f.id) }))]]
          : [];
      }),
    );
  }, [cards, log]);
  const mineAdd = mine.add;
  const mineOrb = useMemo(
    () => ({
      items: mineRows.map((r) => ({ tag: abbreviate(r.card.name), kind: r.card.tab, done: r.done })),
      onOpen: openMine,
      onAdd: mineAdd,
    }),
    [mineRows, openMine, mineAdd],
  );
  const beginFromList = useCallback(
    (card: SadhanaCard) => {
      setMineOpen(false);
      launch(card);
    },
    [launch],
  );
  // Kept current while the tab is in view, so a practice just finished (or
  // stopped) grows its circle and counts toward the goals, Abhyasa and the ticks.
  usePracticeHistory(setLog);
  useEffect(() => {
    const today = localDateOf(new Date());
    setDays(practiceDaysByCard(log, today, span));
    setPracticeDays(recentSummary(log, today, span).days);
    setLastWeek(totalsByKind(log, today, goalWeekSpan(today)));
    setTodayTotals(totalsByKind(log, today, 1));
    setAbhyasa(abhyasaSummary(log, today));
  }, [log, span]);
  const closeGoals = useCallback(() => setGoalsOpen(false), []);
  const closeAbhyasa = useCallback(() => setAbhyasaOpen(false), []);
  const dialog = (
    <>
      <GoalsDialog visible={goalsOpen} onClose={closeGoals} />
      <TodayDialog visible={todayOpen} totals={todayTotals} onClose={closeToday} />
      <AbhyasaDialog visible={abhyasaOpen} summary={abhyasa} onClose={closeAbhyasa} />
      <MySadhanaDialog
        visible={mineOpen}
        rows={mineRows}
        onBegin={beginFromList}
        onRemove={mine.removeAt}
        onMove={mine.move}
        onClear={mine.clear}
        onClose={closeMine}
      />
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
            today={todayOrb}
            abhyasa={abhyasaOrb}
            mine={mineOrb}
            stacks={stacks}
            onStack={STACKS_ENABLED ? stacking.drop : undefined}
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
          testID="sadhana-today"
          accessibilityRole="button"
          accessibilityLabel="Today"
          accessibilityHint="Opens today's practice against your goals"
          onPress={openToday}
          style={({ pressed }) => [styles.card, pressed && styles.cardPressed]}
        >
          <View style={styles.cardText}>
            <Text style={styles.name}>Today</Text>
            <Text style={styles.detail}>
              {todayOrb.totalSec > 0 ? `${formatDuration(todayOrb.totalSec)} today` : "None today"}
            </Text>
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
        <Pressable
          testID="sadhana-my-sadhana"
          accessibilityRole="button"
          accessibilityLabel="My Sadhana"
          accessibilityHint="Opens your practice list"
          onPress={openMine}
          style={({ pressed }) => [styles.card, pressed && styles.cardPressed]}
        >
          <View style={styles.cardText}>
            <Text style={styles.name}>My Sadhana</Text>
            <Text style={styles.detail}>
              {mineRows.length === 0
                ? "Your practice list is empty"
                : `${mineRows.filter((r) => r.done).length} of ${mineRows.length} done today`}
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
            onAddToList={() => mine.add(card)}
            onStack={STACKS_ENABLED && cardFlow(card) ? () => stacking.choose(card) : undefined}
            onTakeOut={(stackFlows(card)?.length ?? 0) > 1 ? () => editor.takeOut(card) : undefined}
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

/**
 * My Sadhana's list, kept in storage until you change it. Cards deleted from
 * Sadhana drop out of it once the cards have loaded.
 */
function useMySadhana(cards: readonly SadhanaCard[], cardsLoaded: boolean) {
  const [list, setList] = useState<MySadhanaList>(emptyMySadhana());
  const [loaded, setLoaded] = useState(false);
  const latest = useRef(list);
  latest.current = list;

  useEffect(() => {
    AsyncStorage.getItem(MY_SADHANA_KEY)
      .then((raw) => (raw ? JSON.parse(raw) : null))
      .catch(() => null)
      .then((raw) => {
        setList(parseMySadhana(raw));
        setLoaded(true);
      });
  }, []);

  const commit = useCallback((next: MySadhanaList) => {
    if (next === latest.current) return;
    latest.current = next;
    setList(next);
    AsyncStorage.setItem(MY_SADHANA_KEY, JSON.stringify(next)).catch(() => {});
  }, []);

  useEffect(() => {
    if (loaded && cardsLoaded) commit(pruneMySadhana(latest.current, cards.map((c) => c.id)));
  }, [loaded, cardsLoaded, cards, commit]);

  const add = useCallback(
    (card: SadhanaCard) => {
      if (latest.current.items.length >= MAX_MY_SADHANA) {
        Alert.alert("My Sadhana is full", `It holds up to ${MAX_MY_SADHANA} practices. Take one out to make room.`);
        return;
      }
      commit(addToMySadhana(latest.current, card.id));
    },
    [commit],
  );
  const removeAt = useCallback((i: number) => commit(removeFromMySadhana(latest.current, i)), [commit]);
  const move = useCallback(
    (from: number, to: number) => commit(moveInMySadhana(latest.current, from, to)),
    [commit],
  );
  const clear = useCallback(() => commit(emptyMySadhana()), [commit]);

  return useMemo(
    () => ({ items: list.items, add, removeAt, move, clear }),
    [list.items, add, removeAt, move, clear],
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
  onAddToList,
  onStack,
  onTakeOut,
}: {
  card: SadhanaCard;
  styles: ReturnType<typeof makeStyles>;
  onPress: () => void;
  onRename: () => void;
  onDelete: () => void;
  onAddToList: () => void;
  /** A flow's circle: put it in a stack. */
  onStack?: () => void;
  /** A stack: take a flow out. */
  onTakeOut?: () => void;
}) {
  return (
    <Pressable
      testID={`sadhana-${card.id}`}
      accessibilityRole="button"
      accessibilityLabel={`Begin ${card.name}`}
      accessibilityHint="Swipe up or down to add to My Sadhana, rename or delete"
      // VoiceOver's rotor actions: the list's equivalent of dragging to the pencil.
      accessibilityActions={[
        { name: "add", label: "Add to My Sadhana" },
        ...(onStack ? [{ name: "stack", label: "Stack with another flow" }] : []),
        ...(onTakeOut ? [{ name: "takeOut", label: "Take a flow out" }] : []),
        { name: "rename", label: "Rename" },
        { name: "delete", label: "Delete" },
      ]}
      onAccessibilityAction={(e) => {
        if (e.nativeEvent.actionName === "add") onAddToList();
        if (e.nativeEvent.actionName === "stack") onStack?.();
        if (e.nativeEvent.actionName === "takeOut") onTakeOut?.();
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
