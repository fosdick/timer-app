/**
 * The post session transition: when a sit or a breath practice reaches its end,
 * the whole screen fades to black and holds there until it is touched.
 *
 * Jarvis, 2026-12-22: "the meditation / breath work session is ended however
 * allow the user time to open eyes or continue meditating until they touch any
 * place on the screen and then continue on with the regular user interface."
 * The count-in ("Begin in") is its counterpart, the pre session transition.
 *
 * The session is already over and logged when this shows; it holds no clock.
 * `children` stay visible on the black (Meditation's lotus or candle). The
 * caller keeps its ambient sound playing while `active`.
 *
 * A Modal, so it also covers the header, the ad and the tab bar: the first touch
 * anywhere only wakes the screen and can't press what is underneath.
 */
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Animated, AppState, Easing, Modal, Pressable, StatusBar, StyleSheet } from "react-native";

/** Slow, so closed eyes never notice a change of light. */
export const POST_FADE_IN_MS = 4000;
/** Back to the regular screen on a touch. */
export const POST_FADE_OUT_MS = 600;

export function PostSessionTransition({
  active,
  onDone,
  children,
}: {
  active: boolean;
  /** Touched (or the app was put away): the caller goes back to its regular screen. */
  onDone: () => void;
  children?: ReactNode;
}) {
  const fade = useRef(new Animated.Value(0)).current;
  const [mounted, setMounted] = useState(false); // outlives `active` by the fade out

  useEffect(() => {
    if (active) setMounted(true);
    const anim = Animated.timing(fade, {
      toValue: active ? 1 : 0,
      duration: active ? POST_FADE_IN_MS : POST_FADE_OUT_MS,
      easing: Easing.inOut(Easing.quad),
      useNativeDriver: true,
    });
    anim.start(({ finished }) => {
      if (finished && !active) setMounted(false);
    });
    return () => anim.stop();
  }, [active, fade]);

  // Putting the app away ends it: coming back to a black screen would look broken.
  const doneRef = useRef(onDone);
  doneRef.current = onDone;
  useEffect(() => {
    if (!active) return;
    const sub = AppState.addEventListener("change", (s) => {
      if (s === "background") doneRef.current();
    });
    return () => sub.remove();
  }, [active]);

  if (!active && !mounted) return null;
  return (
    <Modal visible transparent animationType="none" statusBarTranslucent onRequestClose={onDone}>
      {active ? <StatusBar hidden animated /> : null}
      <Animated.View style={[styles.cover, { opacity: fade }]}>
        {children}
        <Pressable
          testID="post-session"
          style={StyleSheet.absoluteFill}
          onPressIn={onDone}
          onPress={onDone}
          accessibilityRole="button"
          accessibilityLabel="Session finished"
          accessibilityHint="Returns to the timer"
        />
      </Animated.View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  cover: { ...StyleSheet.absoluteFillObject, backgroundColor: "#000000" },
});
