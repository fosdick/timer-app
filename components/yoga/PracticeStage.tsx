/**
 * The middle of the Yoga tab between flows: the ring to choose from, or, while
 * only a pace is running, the lotus breathing alone.
 *
 * Jarvis, 2026-12-23: "when the timer is running for just a 'pace' have the
 * lotus flower expand and contract ... hide the flow selector ring ... enable an
 * on touch that brings the flow select ring back".
 *
 * The first touch on the lotus only brings the ring back, so it cannot start a
 * flow. The nudge is a flow's icon in the lotus's place for one breath; touching
 * the icon starts that flow.
 */
import React, { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Animated, Pressable, StyleSheet, TouchableOpacity, View } from "react-native";
import { miniFlowLength, type MiniFlow } from "@/assets/data/mini-flows";
import { LotusVisual } from "@/components/breath/LotusVisual";
import { useYogaTheme } from "@/components/user-preferences-context";
import { FlowPose } from "./FlowPose";
import { LOTUS_CLOSED } from "./use-lotus-breath";

const FADE_MS = 700;
/** Fully open; its closed size matches the ring's lotus (use-lotus-breath). */
const LOTUS_SIZE = 190;
/** A flow's icon in its place; closed, it is the size it has in the ring. */
const ICON_SIZE = 150;
/** The middle of the ring's icons, from the top of this area. */
const LOTUS_MIDDLE = 78;
/** Opening, it settles this much lower, clear of the pace's name above it. */
const LOTUS_SETTLE = 14;

/** Fades its children in and out, and takes them away once they are out. */
function Fade({ show, children }: { show: boolean; children: ReactNode }) {
  const [mounted, setMounted] = useState(show);
  const opacity = useRef(new Animated.Value(show ? 1 : 0)).current;
  useEffect(() => {
    if (show) setMounted(true);
    Animated.timing(opacity, { toValue: show ? 1 : 0, duration: FADE_MS, useNativeDriver: true }).start();
    if (show) return;
    const t = setTimeout(() => setMounted(false), FADE_MS);
    return () => clearTimeout(t);
  }, [show, opacity]);
  if (!show && !mounted) return null;
  return (
    <Animated.View
      style={[StyleSheet.absoluteFill, { opacity }]}
      pointerEvents={show ? "box-none" : "none"}
      accessibilityElementsHidden={!show}
      importantForAccessibility={show ? "auto" : "no-hide-descendants"}
    >
      {children}
    </Animated.View>
  );
}

interface Props {
  /** The ring is showing; otherwise the lotus breathes alone. */
  ringShown: boolean;
  ring: ReactNode;
  scale: Animated.Value;
  onReveal: () => void;
  /** The ring is being touched: keep it. */
  onRingTouch: () => void;
  nudge: MiniFlow | null;
  onNudge: (flow: MiniFlow) => void;
}

export function PracticeStage({ ringShown, ring, scale, onReveal, onRingTouch, nudge, onNudge }: Props) {
  const { colors } = useYogaTheme();
  const settle = useMemo(() => scale.interpolate({ inputRange: [LOTUS_CLOSED, 1], outputRange: [0, LOTUS_SETTLE] }), [scale]);
  // The flow stays drawn while it fades out.
  const lastNudge = useRef<MiniFlow | null>(null);
  if (nudge) lastNudge.current = nudge;
  const flow = nudge ?? lastNudge.current;
  return (
    <View style={styles.stage}>
      <Fade show={!ringShown}>
        <Pressable
          testID="breathing-lotus"
          style={StyleSheet.absoluteFill}
          onPress={onReveal}
          accessibilityRole="button"
          accessibilityLabel="Practice underway"
          accessibilityHint="Shows the flows to choose from"
        >
          <Fade show={!nudge}>
            <Animated.View testID="lotus" style={[styles.lotus, { transform: [{ translateY: settle }] }]}>
              <LotusVisual scale={scale} tint={colors.poseCurrentIcon} size={LOTUS_SIZE} opacity={1} />
            </Animated.View>
          </Fade>
        </Pressable>
        <Fade show={!!nudge}>
          {flow ? (
            <Animated.View style={[styles.icon, { transform: [{ translateY: settle }, { scale }] }]}>
              <TouchableOpacity
                testID={`flow-nudge-${flow.id}`}
                activeOpacity={0.7}
                onPress={() => onNudge(flow)}
                accessibilityRole="button"
                accessibilityLabel={`${flow.name} flow, ${miniFlowLength(flow)}, in My Sadhana today`}
                accessibilityHint="Starts it"
              >
                <FlowPose pose={flow.icon} size={ICON_SIZE} color={colors.poseCurrentIcon} />
              </TouchableOpacity>
            </Animated.View>
          ) : null}
        </Fade>
      </Fade>
      <Fade show={ringShown}>
        <View onTouchStart={onRingTouch}>
          {ring}
        </View>
      </Fade>
    </View>
  );
}

const styles = StyleSheet.create({
  stage: { width: "100%", height: 256 },
  lotus: {
    position: "absolute",
    top: LOTUS_MIDDLE - LOTUS_SIZE / 2,
    alignSelf: "center",
    width: LOTUS_SIZE,
    height: LOTUS_SIZE,
  },
  icon: {
    position: "absolute",
    top: LOTUS_MIDDLE - ICON_SIZE / 2,
    alignSelf: "center",
    width: ICON_SIZE,
    height: ICON_SIZE,
  },
});
