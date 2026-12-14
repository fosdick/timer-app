/**
 * My Sadhana — your daily practices, one press each.
 *
 * Each card fades to its tab and starts that practice right away (see
 * sadhana-launch.tsx). For now the cards are the starters in
 * assets/data/sadhana.ts; saving your own is the next step.
 */
import { useMemo } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { STARTER_SADHANA, sadhanaDetail, type SadhanaCard } from "@/assets/data/sadhana";
import { useBreathTheme, type BreathTheme } from "@/components/breath/breath-theme";
import { useYogaTheme } from "@/components/user-preferences-context";
import { useSadhanaLaunch } from "./sadhana-launch";

export default function SadhanaScreen() {
  const t = useBreathTheme();
  const styles = useMemo(() => makeStyles(t), [t]);
  const { typography } = useYogaTheme();
  const launch = useSadhanaLaunch();

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <Text style={[typography.h2, styles.title]}>My Sadhana</Text>
      <Text style={styles.subtitle}>Your daily practice. One press to begin.</Text>
      <View style={styles.list}>
        {STARTER_SADHANA.map((card) => (
          <Card key={card.id} card={card} styles={styles} onPress={() => launch(card)} />
        ))}
      </View>
    </ScrollView>
  );
}

function Card({
  card,
  styles,
  onPress,
}: {
  card: SadhanaCard;
  styles: ReturnType<typeof makeStyles>;
  onPress: () => void;
}) {
  return (
    <Pressable
      testID={`sadhana-${card.id}`}
      accessibilityRole="button"
      accessibilityLabel={`Begin ${card.name}`}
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
