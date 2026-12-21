/**
 * My Sadhana, opened by double-tapping the My Sadhana circle at the centre of
 * Sadhana: your practice list as a checklist (docs/ideas/my-sadhana.md).
 *
 * - Tap an item to begin it: it fades to its tab and starts, as a circle does.
 * - An item is ticked once a session from its card is logged today; the ticks
 *   clear at midnight, the list stays until you change it.
 * - Drag a row sideways out of the list to take it out (VoiceOver: the Remove
 *   action). Clear list empties it, after asking.
 * - Drag a row's grip (≡) up or down to put the list in the order you'll
 *   practise it (VoiceOver: Move up / Move down). User, 2026-12-21: "it's nice
 *   to arrange them in the order i want to do them in. it's nice as a part of
 *   setting up the intention, building the flow in order." 
 * - Adding happens on the sphere: tap My Sadhana so it sticks to the centre,
 *   turn the sphere, long-press a circle, let go on My Sadhana.
 */
import { useEffect, useMemo, useRef, useState } from "react";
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
/** The gap between rows (listContent.gap), part of one row's step when reordering. */
const ROW_GAP = 8;

export interface MySadhanaRow {
  card: SadhanaCard;
  done: boolean;
}

export function MySadhanaDialog({
  visible,
  rows,
  onBegin,
  onRemove,
  onMove,
  onClear,
  onClose,
}: {
  visible: boolean;
  rows: readonly MySadhanaRow[];
  onBegin: (card: SadhanaCard) => void;
  onRemove: (index: number) => void;
  onMove: (from: number, to: number) => void;
  onClear: () => void;
  onClose: () => void;
}) {
  const accent = useAccent();
  const bt = useBreathTheme();
  const c = useAppColors();
  const doneCount = rows.filter((r) => r.done).length;
  const next = rows.findIndex((r) => !r.done);

  // Reordering: the row being dragged by its grip, and where it would land.
  const [drag, setDrag] = useState<{ from: number; to: number } | null>(null);
  const dragY = useRef(new Animated.Value(0)).current;
  const step = useRef(56);
  const count = useRef(rows.length);
  count.current = rows.length;
  const onMoveRef = useRef(onMove);
  onMoveRef.current = onMove;
  const reorder = useMemo(
    () => ({
      start: (from: number) => {
        dragY.setValue(0);
        setDrag({ from, to: from });
      },
      move: (from: number, dy: number) => {
        dragY.setValue(dy);
        const to = Math.max(0, Math.min(count.current - 1, from + Math.round(dy / step.current)));
        setDrag((d) => (d && d.to !== to ? { from, to } : d));
      },
      end: (from: number, dy: number) => {
        const to = Math.max(0, Math.min(count.current - 1, from + Math.round(dy / step.current)));
        dragY.setValue(0);
        setDrag(null);
        if (to !== from) onMoveRef.current(from, to);
      },
    }),
    [dragY],
  );
  /** How far the row at `i` steps aside while another is dragged past it. */
  const shiftOf = (i: number): number => {
    if (!drag || i === drag.from) return 0;
    if (drag.from < drag.to && i > drag.from && i <= drag.to) return -step.current;
    if (drag.to < drag.from && i >= drag.to && i < drag.from) return step.current;
    return 0;
  };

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
            <ScrollView
              style={styles.list}
              contentContainerStyle={styles.listContent}
              scrollEnabled={drag === null}
            >
              {rows.map((r, i) => (
                <Row
                  // A card can be in the list twice, so the position is part of the key.
                  key={`${i}-${r.card.id}`}
                  index={i}
                  count={rows.length}
                  row={r}
                  isNext={i === next}
                  onBegin={() => onBegin(r.card)}
                  onRemove={() => onRemove(i)}
                  onMoveTo={(to) => onMove(i, to)}
                  reorder={reorder}
                  lifted={drag?.from === i}
                  liftY={dragY}
                  shift={shiftOf(i)}
                  onHeight={i === 0 ? (h) => (step.current = h + ROW_GAP) : undefined}
                />
              ))}
            </ScrollView>
          )}

          {rows.length > 0 ? (
            <Text style={[styles.hint, { color: bt.muted }]}>
              Tap to begin · drag ≡ to set the order · drag a row aside to take it out · the ticks clear at
              midnight, the list stays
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

interface Reorder {
  start: (from: number) => void;
  move: (from: number, dy: number) => void;
  end: (from: number, dy: number) => void;
}

function Row({
  index,
  count,
  row,
  isNext,
  onBegin,
  onRemove,
  onMoveTo,
  reorder,
  lifted,
  liftY,
  shift,
  onHeight,
}: {
  index: number;
  count: number;
  row: MySadhanaRow;
  isNext: boolean;
  onBegin: () => void;
  onRemove: () => void;
  onMoveTo: (to: number) => void;
  reorder: Reorder;
  lifted: boolean;
  liftY: Animated.Value;
  shift: number;
  onHeight?: (h: number) => void;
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

  // Rows step aside smoothly while another is dragged past them.
  const shiftY = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(shiftY, { toValue: shift, duration: 120, useNativeDriver: true }).start();
  }, [shift, shiftY]);

  // The grip takes the touch at once, so an up/down drag on it reorders
  // instead of scrolling the list or taking the row out.
  const indexRef = useRef(index);
  indexRef.current = index;
  const grip = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: () => true,
        onPanResponderTerminationRequest: () => false,
        onPanResponderGrant: () => reorder.start(indexRef.current),
        onPanResponderMove: (_e, g) => reorder.move(indexRef.current, g.dy),
        onPanResponderRelease: (_e, g) => reorder.end(indexRef.current, g.dy),
        onPanResponderTerminate: () => reorder.end(indexRef.current, 0),
      }),
    [reorder],
  );

  const a11yActions = [
    { name: "remove", label: "Remove" },
    ...(index > 0 ? [{ name: "up", label: "Move up" }] : []),
    ...(index < count - 1 ? [{ name: "down", label: "Move down" }] : []),
  ];
  const onA11yAction = (name: string) => {
    if (name === "remove") onRemove();
    else if (name === "up") onMoveTo(index - 1);
    else if (name === "down") onMoveTo(index + 1);
  };

  return (
    <Animated.View
      {...pan.panHandlers}
      onLayout={onHeight ? (e) => onHeight(e.nativeEvent.layout.height) : undefined}
      style={[
        { transform: [{ translateX: dx }, { translateY: lifted ? liftY : shiftY }], opacity: fade },
        lifted && styles.lifted,
      ]}
    >
      <Pressable
        testID={`my-sadhana-row-${index}`}
        accessibilityRole="button"
        accessibilityLabel={`${row.done ? "Done: " : ""}Begin ${row.card.name}`}
        accessibilityHint="Swipe up or down to remove it from the list"
        accessibilityState={{ checked: row.done }}
        accessibilityActions={a11yActions}
        onAccessibilityAction={(e) => onA11yAction(e.nativeEvent.actionName)}
        onPress={onBegin}
        style={({ pressed }) => [
          styles.row,
          { borderColor: isNext ? accent.mid : bt.line },
          { backgroundColor: bt.bg },
          pressed && { opacity: 0.8, borderColor: accent.bright },
          lifted && { borderColor: accent.bright },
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
        <View
          {...grip.panHandlers}
          testID={`my-sadhana-grip-${index}`}
          style={styles.grip}
          hitSlop={{ top: 8, bottom: 8, left: 6, right: 10 }}
          importantForAccessibility="no-hide-descendants"
          accessibilityElementsHidden
        >
          {[0, 1, 2].map((k) => (
            <View key={k} style={[styles.gripLine, { backgroundColor: lifted ? accent.bright : bt.muted }]} />
          ))}
        </View>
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
  grip: { width: 28, alignSelf: "stretch", justifyContent: "center", alignItems: "center", gap: 4, marginRight: -4 },
  gripLine: { width: 18, height: 2, borderRadius: 1 },
  lifted: { zIndex: 1, shadowColor: "#000", shadowOpacity: 0.5, shadowRadius: 8, shadowOffset: { width: 0, height: 4 } },
  hint: { fontSize: 12, lineHeight: 17, textAlign: "center" },
  buttons: { flexDirection: "row", justifyContent: "center", gap: 12, marginTop: 4 },
  button: { borderWidth: 1, borderRadius: 10, paddingVertical: 10, paddingHorizontal: 26 },
  buttonLabel: { fontSize: 16, fontWeight: "500" },
});
