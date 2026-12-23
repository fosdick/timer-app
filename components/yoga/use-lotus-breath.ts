/**
 * The lotus's breath on the Yoga tab: opening and closing for as long as
 * `active`, `halfSec` each way. `onBreath` is called as each full breath ends.
 *
 * Each half is timed to the clock, not to the end of the one before, so it does
 * not drift. `sync` starts an in-breath now: the breath sound calls it at the
 * start of each loop, so what you see stays with what you hear.
 */
import { useCallback, useEffect, useRef } from "react";
import { Animated, Easing } from "react-native";

/** Closed, it is the size of the ring's lotus, so one becomes the other. */
export const LOTUS_CLOSED = 0.61;
const LOTUS_OPEN = 1;

export function useLotusBreath(active: boolean, halfSec: number, onBreath: () => void) {
  const scale = useRef(new Animated.Value(LOTUS_CLOSED)).current;
  const breath = useRef(onBreath);
  breath.current = onBreath;
  const inhale = useRef<(() => void) | null>(null);

  useEffect(() => {
    if (!active) return;
    let timer: ReturnType<typeof setTimeout>;
    let closing = false;
    const half = (opening: boolean, from: number) => {
      closing = !opening;
      const until = from + halfSec * 1000;
      const duration = Math.max(0, until - Date.now());
      Animated.timing(scale, {
        toValue: opening ? LOTUS_OPEN : LOTUS_CLOSED,
        duration,
        easing: Easing.inOut(Easing.sin),
        useNativeDriver: true,
      }).start();
      timer = setTimeout(() => {
        if (!opening) breath.current();
        half(!opening, until);
      }, duration);
    };
    inhale.current = () => {
      clearTimeout(timer);
      if (closing) breath.current(); // the sound came round a moment early: that breath is done
      half(true, Date.now());
    };
    scale.setValue(LOTUS_CLOSED);
    inhale.current();
    return () => {
      inhale.current = null;
      clearTimeout(timer);
      scale.stopAnimation();
    };
  }, [active, halfSec, scale]);

  const sync = useCallback(() => inhale.current?.(), []);
  return { scale, sync };
}
