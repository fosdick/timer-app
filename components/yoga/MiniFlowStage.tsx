/**
 * A mini flow underway: the current pose, fading softly into the next, with the
 * poses before and after shown small beside it. Tap either one to go there.
 */
import React, { useEffect, useRef, useState } from "react";
import { Animated, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import type { FlowPoseId } from "@/assets/data/flow-pose-paths";
import type { MiniFlow, MiniFlowState } from "@/assets/data/mini-flows";
import { useYogaTheme } from "@/components/user-preferences-context";
import { FlowPose } from "./FlowPose";

const FADE_MS = 1200;
const SIZE = 190;

function FadingPose({ pose, color }: { pose: FlowPoseId; color: string }) {
  const [shown, setShown] = useState<{ now: FlowPoseId; was: FlowPoseId | null }>({ now: pose, was: null });
  const fade = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    if (pose === shown.now) return;
    fade.setValue(0);
    setShown({ now: pose, was: shown.now });
  }, [pose, shown.now, fade]);
  useEffect(() => {
    if (shown.was === null) return;
    const a = Animated.timing(fade, { toValue: 1, duration: FADE_MS, useNativeDriver: true });
    a.start();
    return () => a.stop();
  }, [shown, fade]);
  return (
    <View style={styles.pose}>
      {shown.was ? (
        <Animated.View style={[StyleSheet.absoluteFill, { opacity: fade.interpolate({ inputRange: [0, 1], outputRange: [1, 0] }) }]}>
          <FlowPose pose={shown.was} size={SIZE} color={color} />
        </Animated.View>
      ) : null}
      <Animated.View style={{ opacity: fade }}>
        <FlowPose pose={shown.now} size={SIZE} color={color} />
      </Animated.View>
    </View>
  );
}

interface Props {
  flow: MiniFlow;
  state: MiniFlowState;
  onPrevious: () => void;
  onNext: () => void;
}

export function MiniFlowStage({ flow, state, onPrevious, onNext }: Props) {
  const { colors } = useYogaTheme();
  const step = flow.steps[state.step];
  const previous = flow.steps[state.step - 1];
  const next = flow.steps[state.step + 1];
  return (
    <View style={styles.stage} testID="mini-flow-stage">
      <View style={styles.poses}>
        {previous ? (
          <TouchableOpacity
            testID="mini-flow-previous"
            style={styles.side}
            activeOpacity={0.7}
            onPress={onPrevious}
            accessibilityRole="button"
            accessibilityLabel={`Previous: ${previous.name}`}
          >
            <FlowPose pose={previous.pose} size={56} color={colors.poseNavIcon} />
            <Text style={[styles.small, { color: colors.timerLabel }]}>Previous</Text>
          </TouchableOpacity>
        ) : (
          <View style={styles.side} />
        )}
        <FadingPose pose={step.pose} color={colors.poseCurrentIcon} />
        <TouchableOpacity
          testID="mini-flow-next"
          style={styles.side}
          activeOpacity={0.7}
          onPress={onNext}
          accessibilityRole="button"
          accessibilityLabel={next ? `Next: ${next.name}` : "Finish this flow"}
        >
          {next ? (
            <>
              <FlowPose pose={next.pose} size={56} color={colors.poseNavIcon} />
              <Text style={[styles.small, { color: colors.timerLabel }]}>Next</Text>
            </>
          ) : (
            <Text style={[styles.small, { color: colors.timerLabel }]}>Done</Text>
          )}
        </TouchableOpacity>
      </View>
      <Text style={[styles.name, { color: colors.timerCountdown }]}>{step.name}</Text>
      <Text style={[styles.small, { color: colors.timerLabel }]}>
        {state.step + 1} of {flow.steps.length}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  stage: { alignItems: "center", marginTop: 8, width: "100%" },
  poses: { flexDirection: "row", alignItems: "center", justifyContent: "center" },
  pose: { width: SIZE, height: SIZE },
  side: { width: 72, minHeight: 72, alignItems: "center", justifyContent: "center" },
  name: { marginTop: 8, fontSize: 22, textAlign: "center" },
  small: { marginTop: 2, fontSize: 13 },
});
