/**
 * My Sadhana, opened by double-tapping the My Sadhana circle at the centre of
 * Sadhana: your practice list as a checklist (docs/ideas/my-sadhana.md).
 *
 * - Tap an item to begin it: it fades to its tab and starts, as a circle does.
 * - An item is ticked once a session from its card is logged today; the ticks
 *   clear at midnight, the list stays until you change it.
 * - Drag a row sideways out of the list to take it out (VoiceOver: the Remove
 *   action). Clear list empties it, after asking.
 * - Adding happens on the sphere: tap My Sadhana so it sticks to the centre,
 *   turn the sphere, long-press a circle, let go on My Sadhana.
 */
import { useMemo, useRef } from "react";
import {
  Alert,
  Animated,
  Modal,
  PanResponder,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";

import { sadhanaDetail, type SadhanaCard } from "@/assets/data/sadhana";
import { DISCIPLINE_COLORS } from "@/assets/theme/discipline-colors";
import { useAccent, useAppColors } from "@/components/user-preferences-context";
import { useBreathTheme } from "@/components/breath/breath-theme";

/** How far a row is dragged sideways before letting go takes it out. */
const OUT_DX = 110;

export interface MySadhanaRow {
  card: SadhanaCard;
  done: boolean;
}

export function MySadhanaDialog({
  visible,
  rows,
  onBegin,
  onRemove,
  onClear,
  onClose,
}: {
  visible: boolean;
  rows: readonly MySadhanaRow[];
  onBegin: (card: SadhanaCard) => void;
  onRemove: (index: number) => void;
  onClear: () => void;
  onClose: () => void;
}) {
  const accent = useAccent();
  const bt = useBreathTheme();
  const c = useAppColors();
  const doneCount = rows.filter((r) => r.done).length;
  const next = rows.findIndex((r) => !r.done);

  const confirmClear = () =>
    Alert.alert("Clear My Sadhana?", "Takes every practice out of the list.", [
      { text: "Cancel", style: "cancel" },
      { text: "Clear", style: "destructive", onPress: onClear },
    ]);

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel="Close My Sadhana"
        />
        <View testID="my-sadhana-dialog" style={[styles.card, { backgroundColor: bt.bg, borderColor: accent.mid }]}>
          <Text style={[styles.title, { color: accent.muted }]}>My Sadhana</Text>
          <Text testID="my-sadhana-progress" style={[styles.subtitle, { color: bt.muted }]}>
            {rows.length === 0
              ? "Your practice list"
              : doneCount === rows.length
                ? "All done today"
                : `${doneCount} of ${rows.length} done today`}
          </Text>

          {rows.length === 0 ? (
            <Text style={[styles.empty, { color: c.headerLiteShade }]}>
              Turn the sphere, long-press a circle and let go on My Sadhana to add it to your list.
            </Text>
          ) : (
            <ScrollView style={styles.list} contentContainerStyle={styles.listContent}>
              {rows.map((r, i) => (
                <Row
                  // A card can be in the list twice, so the position is part of the key.
                  key={`${i}-${r.card.id}`}
                  index={i}
                  row={r}
                  isNext={i === next}
                  onBegin={() => onBegin(r.card)}
                  onRemove={() => onRemove(i)}
                />
              ))}
            </ScrollView>
          )}

          {rows.length > 0 ? (
            <Text style={[styles.hint, { color: bt.muted }]}>
              Tap to begin · drag a row aside to take it out · the ticks clear at midnight, the list stays
            </Text>
          ) : null}

          <View style={styles.buttons}>
            {rows.length > 0 ? (
              <TouchableOpacity
                testID="my-sadhana-clear"
                onPress={confirmClear}
                accessibilityRole="button"
                style={[styles.button, { borderColor: bt.muted }]}
                activeOpacity={0.7}
              >
                <Text style={[styles.buttonLabel, { color: bt.muted }]}>Clear list</Text>
              </TouchableOpacity>
            ) : null}
            <TouchableOpacity
              testID="my-sadhana-done"
              onPress={onClose}
              accessibilityRole="button"
              style={[styles.button, { borderColor: accent.mid }]}
              activeOpacity={0.7}
            >
              <Text style={[styles.buttonLabel, { color: accent.bright }]}>Done</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
}

function Row({
  index,
  row,
  isNext,
  onBegin,
  onRemove,
}: {
  index: number;
  row: MySadhanaRow;
  isNext: boolean;
  onBegin: () => void;
  onRemove: () => void;
}) {
  const accent = useAccent();
  const bt = useBreathTheme();
  const c = useAppColors();
  const dx = useRef(new Animated.Value(0)).current;
  const removeRef = useRef(onRemove);
  removeRef.current = onRemove;

  const pan = useMemo(
    () =>
      PanResponder.create({
        // Only a sideways drag takes the row; a tap still reaches the row, a scroll the list.
        onMoveShouldSetPanResponder: (_e, g) => Math.abs(g.dx) > 12 && Math.abs(g.dx) > Math.abs(g.dy) * 1.5,
        onPanResponderMove: (_e, g) => dx.setValue(g.dx),
        onPanResponderRelease: (_e, g) => {
          if (Math.abs(g.dx) > OUT_DX) {
            Animated.timing(dx, { toValue: Math.sign(g.dx) * 500, duration: 160, useNativeDriver: true }).start(
              () => {
                dx.setValue(0);
                removeRef.current();
              },
            );
          } else {
            Animated.spring(dx, { toValue: 0, useNativeDriver: true }).start();
          }
        },
        onPanResponderTerminate: () => Animated.spring(dx, { toValue: 0, useNativeDriver: true }).start(),
      }),
    [dx],
  );
  const fade = dx.interpolate({ inputRange: [-OUT_DX * 1.5, 0, OUT_DX * 1.5], outputRange: [0.3, 1, 0.3] });

  return (
    <Animated.View {...pan.panHandlers} style={{ transform: [{ translateX: dx }], opacity: fade }}>
      <Pressable
        testID={`my-sadhana-row-${index}`}
        accessibilityRole="button"
        accessibilityLabel={`${row.done ? "Done: " : ""}Begin ${row.card.name}`}
        accessibilityHint="Swipe up or down to remove it from the list"
        accessibilityState={{ checked: row.done }}
        accessibilityActions={[{ name: "remove", label: "Remove" }]}
        onAccessibilityAction={(e) => e.nativeEvent.actionName === "remove" && onRemove()}
        onPress={onBegin}
        style={({ pressed }) => [
          styles.row,
          { borderColor: isNext ? accent.mid : bt.line },
          pressed && { opacity: 0.8, borderColor: accent.bright },
        ]}
      >
        <View
          style={[
            styles.tick,
            row.done
              ? { backgroundColor: DISCIPLINE_COLORS[row.card.tab], borderColor: DISCIPLINE_COLORS[row.card.tab] }
              : { backgroundColor: "transparent", borderColor: DISCIPLINE_COLORS[row.card.tab] },
          ]}
        >
          {row.done ? <Text style={[styles.tickMark, { color: bt.bg }]}>✓</Text> : null}
        </View>
        <View style={styles.rowText}>
          <Text
            style={[styles.name, { color: row.done ? bt.muted : c.headerLiteShade }]}
            numberOfLines={1}
          >
            {row.card.name}
          </Text>
          <Text style={[styles.detail, { color: bt.muted }]} numberOfLines={1}>
            {sadhanaDetail(row.card)}
          </Text>
        </View>
        <Text style={[styles.begin, { color: isNext ? accent.bright : bt.muted }]}>
          {isNext ? "Next" : row.done ? "Again" : "Begin"}
        </Text>
      </Pressable>
    </Animated.View>
  );
}

const TICK = 24;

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
    maxWidth: 420,
    maxHeight: "85%",
    borderRadius: 16,
    borderWidth: 1,
    paddingVertical: 20,
    paddingHorizontal: 18,
    gap: 10,
  },
  title: { fontSize: 14, letterSpacing: 0.5, textTransform: "uppercase", textAlign: "center" },
  subtitle: { fontSize: 14, textAlign: "center", marginTop: -4 },
  empty: { fontSize: 15, lineHeight: 22, textAlign: "center", paddingVertical: 18, paddingHorizontal: 8 },
  list: { flexGrow: 0 },
  listContent: { gap: 8, paddingVertical: 4 },
  row: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    borderRadius: 12,
    paddingVertical: 10,
    paddingHorizontal: 12,
    gap: 12,
  },
  tick: {
    width: TICK,
    height: TICK,
    borderRadius: TICK / 2,
    borderWidth: 1.5,
    alignItems: "center",
    justifyContent: "center",
  },
  tickMark: { fontSize: 14, fontWeight: "700" },
  rowText: { flex: 1, gap: 2 },
  name: { fontSize: 17, fontWeight: "500" },
  detail: { fontSize: 12 },
  begin: { fontSize: 13, letterSpacing: 1 },
  hint: { fontSize: 12, lineHeight: 17, textAlign: "center" },
  buttons: { flexDirection: "row", justifyContent: "center", gap: 12, marginTop: 4 },
  button: { borderWidth: 1, borderRadius: 10, paddingVertical: 10, paddingHorizontal: 26 },
  buttonLabel: { fontSize: 16, fontWeight: "500" },
});
