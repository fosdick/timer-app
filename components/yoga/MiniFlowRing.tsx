/**
 * What you can practise from the Yoga tab, as an endless ring of icons: a lotus
 * for the plain practice (the default) and the mini flows. The one in the
 * centre is the one in focus; the last leads on to the first, both ways.
 * (Jarvis, 2026-12-22: "one icon should be focused in the center to represent
 * the current one in focus which would change as the horizontal list scrolls
 * ... the last becomes the first and the scroll is continous in both directions".)
 *
 * Tap the centred icon to start it; tap one at the side to bring it to the
 * centre. A flow completed today wears a tick.
 *
 * The ring is a long list repeating the same icons, opened in the middle: the
 * ends are hundreds of icons away, and only the few near the centre are drawn.
 */
import React, { useCallback, useMemo, useRef, useState } from "react";
import {
  Animated,
  FlatList,
  StyleSheet,
  Text,
  TouchableOpacity,
  useWindowDimensions,
  View,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from "react-native";
import { LotusSvg } from "@/assets/images/svgx/lotus";
import { miniFlowLength, type MiniFlow } from "@/assets/data/mini-flows";
import { useYogaTheme } from "@/components/user-preferences-context";
import { FlowPose } from "./FlowPose";

const ITEM = 128;
const CIRCLE = 124;
const LAPS = 101;
/** The lotus: practising at the current pace, with no flow. */
export const LOTUS = "lotus";

interface Props {
  flows: readonly MiniFlow[];
  /** Times each flow was completed today, by id. */
  done: Record<string, number>;
  /** The icon to open on: a flow's id, or LOTUS. */
  initialFocus: string;
  onFocus: (id: string) => void;
  onStart: (flow: MiniFlow) => void;
  /** The centred lotus was tapped: practise at the current pace. */
  onLotus: () => void;
}

export function MiniFlowRing(props: Props) {
  const { flows, done, initialFocus } = props;
  const { colors } = useYogaTheme();
  const window = useWindowDimensions();
  const [width, setWidth] = useState(window.width);

  const ring = useMemo<(MiniFlow | null)[]>(() => [null, ...flows], [flows]);
  const n = ring.length;
  const [opened] = useState(() => {
    const at = ring.findIndex((f) => (f?.id ?? LOTUS) === initialFocus);
    return Math.floor(LAPS / 2) * n + Math.max(0, at);
  });
  const [focused, setFocused] = useState(opened);
  const focusedRef = useRef(opened);
  const scrollX = useRef(new Animated.Value(opened * ITEM)).current;
  const list = useRef<FlatList<number>>(null);
  const indexes = useMemo(() => Array.from({ length: LAPS * n }, (_, i) => i), [n]);
  // The screen re-renders every second; the icons only when what they show changes.
  const latest = useRef(props);
  latest.current = props;

  const focus = useCallback(
    (index: number) => {
      if (index === focusedRef.current || index < 0 || index >= LAPS * n) return;
      focusedRef.current = index;
      setFocused(index);
      latest.current.onFocus(ring[index % n]?.id ?? LOTUS);
    },
    [n, ring],
  );

  const onScroll = useMemo(
    () =>
      Animated.event([{ nativeEvent: { contentOffset: { x: scrollX } } }], {
        useNativeDriver: true,
        listener: (e: NativeSyntheticEvent<NativeScrollEvent>) => focus(Math.round(e.nativeEvent.contentOffset.x / ITEM)),
      }),
    [scrollX, focus],
  );

  const press = useCallback(
    (index: number) => {
      if (index !== focusedRef.current) {
        focus(index);
        list.current?.scrollToOffset({ offset: index * ITEM, animated: true });
        return;
      }
      const flow = ring[index % n];
      if (flow) latest.current.onStart(flow);
      else latest.current.onLotus();
    },
    [focus, n, ring],
  );

  const renderItem = useCallback(
    ({ item: index }: { item: number }) => {
      const flow = ring[index % n];
      const id = flow?.id ?? LOTUS;
      const isFocused = index === focused;
      const isDone = flow !== null && (done[flow.id] ?? 0) > 0;
      const color = colors.poseCurrentIcon;
      // One lap around the focus is the real one; the repeats are only for the eye.
      const real = index - focused > -n / 2 && index - focused <= n / 2;
      const inputRange = [(index - 1) * ITEM, index * ITEM, (index + 1) * ITEM];
      const near = (side: number) => scrollX.interpolate({ inputRange, outputRange: [side, 1, side], extrapolate: "clamp" });
      return (
        <Animated.View
          style={[styles.item, { opacity: near(0.45), transform: [{ scale: near(0.6) }] }]}
          accessibilityElementsHidden={!real}
          importantForAccessibility={real ? "auto" : "no-hide-descendants"}
        >
          <TouchableOpacity
            testID={real ? `mini-flow-${id}` : undefined}
            activeOpacity={0.7}
            onPress={() => press(index)}
            style={styles.touch}
            accessibilityRole="button"
            accessibilityState={{ selected: isFocused }}
            accessibilityLabel={
              flow ? `${flow.name} flow, ${miniFlowLength(flow)}${isDone ? ", done today" : ""}` : "Practice, no flow"
            }
            accessibilityHint={isFocused ? "Starts it" : "Brings it to the centre"}
          >
            {flow ? (
              <>
                <View style={[styles.circle, { borderColor: color, borderWidth: isDone ? 2 : 1 }]}>
                  <FlowPose pose={flow.icon} size={92} color={color} />
                  {isDone ? (
                    <View
                      testID={real ? `mini-flow-${id}-done` : undefined}
                      style={[styles.tick, { backgroundColor: color }]}
                    >
                      <Text style={styles.tickText}>✓</Text>
                    </View>
                  ) : null}
                </View>
                <Text style={[styles.name, { color: colors.timerCountdown }]} numberOfLines={1}>
                  {flow.name}
                </Text>
                <Text style={[styles.length, { color: colors.timerLabel }]}>
                  {miniFlowLength(flow)}
                </Text>
              </>
            ) : (
              <View style={styles.lotus}>
                <LotusSvg width={112} height={112} color={color} />
              </View>
            )}
          </TouchableOpacity>
        </Animated.View>
      );
    },
    [ring, n, focused, done, colors, scrollX, press],
  );

  return (
    <View style={styles.ring} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
      <Animated.FlatList
        ref={list}
        testID="mini-flow-ring"
        horizontal
        data={indexes}
        renderItem={renderItem}
        keyExtractor={String}
        getItemLayout={(_: unknown, index: number) => ({ length: ITEM, offset: index * ITEM, index })}
        initialScrollIndex={opened}
        initialNumToRender={6}
        windowSize={5}
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ paddingHorizontal: (width - ITEM) / 2 }}
        snapToInterval={ITEM}
        decelerationRate="fast"
        scrollEventThrottle={16}
        onScroll={onScroll}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  ring: { width: "100%", height: 184, marginTop: 12 },
  item: { width: ITEM, alignItems: "center" },
  touch: { alignItems: "center", paddingTop: 4 },
  circle: { width: CIRCLE, height: CIRCLE, borderRadius: CIRCLE / 2, alignItems: "center", justifyContent: "center" },
  lotus: { width: CIRCLE, height: CIRCLE, alignItems: "center", justifyContent: "center" },
  tick: {
    position: "absolute",
    top: 2,
    right: 2,
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  tickText: { color: "#080B0c", fontSize: 16, fontWeight: "700" },
  name: { marginTop: 8, fontSize: 16, maxWidth: ITEM },
  length: { marginTop: 2, fontSize: 13 },
});
