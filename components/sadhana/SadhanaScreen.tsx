/**
 * My Sadhana — your daily practices: the cards you have saved (starting as
 * the three starters), in sadhana-cards.tsx.
 *
 * Shown as a turning sphere of circles (SadhanaSphere), sized by how many of
 * the frequency window (User Preferences; default 14 days) each was practised.
 * With VoiceOver on it is a plain list
 * instead, since a screen reader cannot turn a globe. Either way a card fades
 * to its tab and starts that practice right away (see sadhana-launch.tsx).
 * For now the cards are the starters in assets/data/sadhana.ts; saving your
 * own is the next step.
 */
import { useCallback, useEffect, useMemo, useState } from "react";
import { AccessibilityInfo, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useFocusEffect } from "expo-router";
import { localDateOf, practiceDaysByCard } from "@/assets/data/practice-log";
import { loadPracticeLog } from "@/assets/utils/use-session-log";
import { SadhanaSphere } from "./SadhanaSphere";
import { sadhanaDetail, type SadhanaCard } from "@/assets/data/sadhana";
import { useBreathTheme, type BreathTheme } from "@/components/breath/breath-theme";
import { useUserPreferences, useYogaTheme } from "@/components/user-preferences-context";
import { useSadhanaLaunch } from "./sadhana-launch";
import { useEditSadhanaCard, useSadhanaCards } from "./sadhana-cards";

export default function SadhanaScreen() {
  const t = useBreathTheme();
  const styles = useMemo(() => makeStyles(t), [t]);
  const { typography } = useYogaTheme();
  const launch = useSadhanaLaunch();
  const screenReader = useScreenReader();
  const { cards, loaded } = useSadhanaCards();
  const editor = useEditSadhanaCard();
  const [days, setDays] = useState<Record<string, number>>({});
  const span = useUserPreferences().prefs.frequencyWindowDays;

  // Re-read the log each time the tab comes into view, so a practice just
  // finished grows its circle.
  useFocusEffect(
    useCallback(() => {
      let live = true;
      loadPracticeLog().then((log) => {
        if (live) setDays(practiceDaysByCard(log, localDateOf(new Date()), span));
      });
      return () => {
        live = false;
      };
    }, [span]),
  );

  if (!screenReader) {
    return (
      <View style={styles.screen}>
        <View style={styles.header}>
          <Text style={[typography.h2, styles.title]}>My Sadhana</Text>
          <Text style={styles.subtitle}>Your daily practice</Text>
        </View>
        {loaded ? (
          <SadhanaSphere cards={cards} days={days} span={span} onBegin={launch} onEdit={editor.edit} />
        ) : null}
      </View>
    );
  }

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <Text style={[typography.h2, styles.title]}>My Sadhana</Text>
      <Text style={styles.subtitle}>Your daily practice. One press to begin.</Text>
      <View style={styles.list}>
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
            Nothing here yet. Use Save to My Sadhana at the top of any practice tab.
          </Text>
        ) : null}
      </View>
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
