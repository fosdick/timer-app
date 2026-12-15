/**
 * The bookmark in the top-right corner of each practice tab: saves the tab's
 * current setup to My Sadhana as a new circle (asks for a name first).
 *
 * Hidden while a session is underway, so the practice screen stays clear.
 * The tab passes `card()`, which reads its setup at the moment of the press.
 */
import { StyleSheet, TouchableOpacity } from "react-native";
import { BookmarkSvg } from "@/assets/images/svgx/sadhana-edit";

import { useAccent } from "@/components/user-preferences-context";
import { useSaveToSadhana, type NewSadhanaCard } from "./sadhana-cards";

export function SaveToSadhanaButton({ hidden, card }: { hidden: boolean; card: () => NewSadhanaCard }) {
  const accent = useAccent();
  const save = useSaveToSadhana();
  if (hidden) return null;
  return (
    <TouchableOpacity
      testID="save-to-sadhana"
      accessibilityRole="button"
      accessibilityLabel="Save to My Sadhana"
      accessibilityHint="Saves this setup as a new practice on My Sadhana"
      onPress={() => save(card())}
      hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
      activeOpacity={0.6}
      style={styles.button}
    >
      <BookmarkSvg color={accent.muted} />
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  // Mirrors the yoga tab's hamburger (absolute, 12 from the top) on the right.
  button: { position: "absolute", top: 12, right: 16, zIndex: 10, padding: 4 },
});
