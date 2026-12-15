/**
 * My Sadhana as a sphere: each card is a circle on a slowly turning globe.
 *
 * - Drag to turn it; it keeps spinning briefly when let go, then drifts.
 * - Tap a circle to glide it to the centre; tap the centre circle to begin.
 * - A few cards sit together on the front of the globe; if the drift turns
 *   them all away, the nearest glides back so the screen is never empty.
 * - Circles swell near the centre and shrink and fade towards the far side,
 *   and they bleed off the edges rather than staying inside a ring.
 * - A circle's base size is how many days of the frequency window (a User
 *   Preference, default 14) its card was practised (days, not minutes: a 6-minute sit and a 40-minute flow
 *   weigh the same for showing up).
 *
 * The geometry is pure and tested in assets/utils/sphere.ts. The animation
 * loop runs only while the tab is in view and the app is active, and with
 * Reduce Motion on the globe does not drift.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AccessibilityInfo,
  AppState,
  type LayoutChangeEvent,
  PanResponder,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useFocusEffect } from "expo-router";

import { type SadhanaCard } from "@/assets/data/sadhana";
import { KIND_LABEL } from "@/assets/data/practice-log";
import {
  baseSize,
  glideStep,
  hitTest,
  IDENTITY,
  layoutOrbs,
  nearestToFront,
  RECENTRE_Z,
  spherePoints,
  type Mat3,
  sphereRadius,
  spin,
} from "@/assets/utils/sphere";
import { useAccent, useAppColors } from "@/components/user-preferences-context";
import { useBreathTheme } from "@/components/breath/breath-theme";

const DRAG_SLOP = 10; // pt from where the finger went down before a touch counts as a drag
const MAX_SPIN = 6; // rad/s: the fastest a fling can turn the globe
const HOLD_MS = 8000; // after a circle glides to the centre, the drift waits this long
const DRIFT = [0.07, 0.018] as const; // rad/s, sideways and up/down

export function SadhanaSphere({
  cards,
  days,
  span,
  onBegin,
}: {
  cards: readonly SadhanaCard[];
  /** Practice days within the frequency window, by card id. */
  days: Record<string, number>;
  /** The frequency window in days (User Preferences): a card practised every day of it is full size. */
  span: number;
  onBegin: (card: SadhanaCard) => void;
}) {
  const accent = useAccent();
  const c = useAppColors();
  const bt = useBreathTheme();

  const [box, setBox] = useState({ w: 0, h: 0 });
  const [, setFrame] = useState(0);
  const [reduceMotion, setReduceMotion] = useState(false);

  const points = useMemo(() => spherePoints(cards.length), [cards.length]);
  const bases = useMemo(() => cards.map((card) => baseSize(days[card.id] ?? 0, span)), [cards, days, span]);

  const R = useRef<Mat3>(IDENTITY);
  const vel = useRef<[number, number]>([0, 0]);
  const focus = useRef<number | null>(null);
  const touched = useRef(false);
  const drag = useRef<{ x: number; y: number; lx: number; ly: number; lt: number; dragging: boolean } | null>(null);
  const holdUntil = useRef(0);
  const raf = useRef<number | null>(null);
  const last = useRef(0);
  const live = useRef(false); // tab in view and app active
  const reduceRef = useRef(false);
  reduceRef.current = reduceMotion;

  const stage = useMemo(() => {
    const rad = sphereRadius(cards.length, box.w);
    return { cx: box.w / 2, cy: box.h / 2, rad, scale: box.w / 390 };
  }, [box, cards.length]);
  const stageRef = useRef(stage);
  stageRef.current = stage;

  // ── animation loop ──────────────────────────────────────────────────────
  const step = useCallback((now: number) => {
    const dt = Math.min(0.05, (now - last.current) / 1000);
    last.current = now;
    let moving = true;
    if (drag.current) {
      // turned directly by the finger
    } else if (focus.current !== null) {
      const g = glideStep(R.current, points[focus.current], reduceRef.current ? 1 : dt);
      R.current = g.R;
      if (g.done) {
        focus.current = null;
        holdUntil.current = now + HOLD_MS; // let it sit still long enough to tap
      }
    } else if (Math.abs(vel.current[0]) + Math.abs(vel.current[1]) > 0.02) {
      R.current = spin(R.current, vel.current[0] * dt, vel.current[1] * dt);
      const k = Math.exp(-dt * 2.2);
      vel.current = [vel.current[0] * k, vel.current[1] * k];
    } else if (now < holdUntil.current) {
      // holding a circle at the centre; nothing to redraw
      raf.current = live.current ? requestAnimationFrame(step) : null;
      return;
    } else if (!reduceRef.current) {
      R.current = spin(R.current, DRIFT[0] * dt, DRIFT[1] * dt);
      // Drifted until every circle faces away: bring the nearest one back.
      const near = nearestToFront(R.current, points);
      if (near.z < RECENTRE_Z) focus.current = near.index;
    } else {
      moving = false; // still: stop drawing until the next touch
    }
    setFrame((f) => (f + 1) % 1_000_000);
    raf.current = moving && live.current ? requestAnimationFrame(step) : null;
  }, [points]);

  const run = useCallback(() => {
    if (raf.current !== null || !live.current) return;
    last.current = performance.now();
    raf.current = requestAnimationFrame(step);
  }, [step]);

  const halt = useCallback(() => {
    if (raf.current !== null) cancelAnimationFrame(raf.current);
    raf.current = null;
  }, []);

  useFocusEffect(
    useCallback(() => {
      live.current = AppState.currentState === "active";
      run();
      const sub = AppState.addEventListener("change", (s) => {
        live.current = s === "active";
        if (live.current) run();
        else halt();
      });
      return () => {
        live.current = false;
        halt();
        sub.remove();
      };
    }, [run, halt]),
  );

  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled().then(setReduceMotion);
    const sub = AccessibilityInfo.addEventListener("reduceMotionChanged", setReduceMotion);
    return () => sub.remove();
  }, []);
  useEffect(() => {
    run(); // Reduce Motion turned off: start drifting again
  }, [reduceMotion, run]);

  // Open on the most-practised card, until the first touch.
  useEffect(() => {
    if (touched.current || cards.length === 0) return;
    let best = 0;
    cards.forEach((card, i) => {
      if ((days[card.id] ?? 0) > (days[cards[best].id] ?? 0)) best = i;
    });
    focus.current = best;
    run();
  }, [cards, days, run]);

  // ── touch ───────────────────────────────────────────────────────────────
  const latest = useRef({ cards, bases, onBegin });
  latest.current = { cards, bases, onBegin };

  const responder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: () => true,
        onPanResponderTerminationRequest: () => false,
        onPanResponderGrant: (e) => {
          touched.current = true;
          const { locationX: x, locationY: y } = e.nativeEvent;
          drag.current = { x, y, lx: 0, ly: 0, lt: performance.now(), dragging: false };
          vel.current = [0, 0];
          run();
        },
        onPanResponderMove: (_e, g) => {
          const d = drag.current;
          if (!d) return;
          const dx = g.dx - d.lx;
          const dy = g.dy - d.ly;
          const now = performance.now();
          // A tap wobbles a few points; only a real move away from the start is a drag.
          if (!d.dragging && Math.hypot(g.dx, g.dy) > DRAG_SLOP) {
            d.dragging = true;
            focus.current = null;
            holdUntil.current = 0;
          }
          if (d.dragging) {
            const k = 1 / (stageRef.current.rad || 1);
            R.current = spin(R.current, dx * k, dy * k);
            // Smoothed and capped, so one jumpy sample cannot fling the globe away.
            const dts = Math.max(0.016, (now - d.lt) / 1000);
            const cap = (v: number) => Math.max(-MAX_SPIN, Math.min(MAX_SPIN, v));
            vel.current = [
              cap(0.6 * ((dx * k) / dts) + 0.4 * vel.current[0]),
              cap(0.6 * ((dy * k) / dts) + 0.4 * vel.current[1]),
            ];
          }
          d.lx = g.dx;
          d.ly = g.dy;
          d.lt = now;
        },
        onPanResponderRelease: () => {
          const d = drag.current;
          drag.current = null;
          if (!d) return;
          if (d.dragging) {
            // Held still before letting go: no fling.
            if (performance.now() - d.lt > 80) vel.current = [0, 0];
            return run();
          }
          const { cards: cs, bases: bs, onBegin: begin } = latest.current;
          const orbs = layoutOrbs(R.current, points, bs, stageRef.current);
          const hit = hitTest(orbs, d.x, d.y);
          if (hit === null) return run();
          if (orbs.find((o) => o.index === hit)?.centred) {
            focus.current = null;
            return begin(cs[hit]);
          }
          vel.current = [0, 0];
          focus.current = hit;
          run();
        },
        onPanResponderTerminate: () => {
          drag.current = null;
          run();
        },
      }),
    [points, run],
  );

  const onLayout = (e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout;
    setBox({ w: width, h: height });
  };

  const orbs = box.w > 0 ? layoutOrbs(R.current, points, bases, stage) : [];

  return (
    <View style={styles.wrap}>
      <View style={styles.stage} onLayout={onLayout} {...responder.panHandlers} testID="sadhana-sphere">
        {orbs.map((o) => {
          const card = cards[o.index];
          const n = days[card.id] ?? 0;
          const fs = Math.max(10, Math.min(18, o.size * 0.13));
          return (
            <View
              key={card.id}
              pointerEvents="none"
              testID={`sphere-${card.id}`}
              style={[
                styles.orb,
                {
                  left: o.x - o.size / 2,
                  top: o.y - o.size / 2,
                  width: o.size,
                  height: o.size,
                  borderRadius: o.size / 2,
                  borderWidth: o.centred ? 3 : 2,
                  borderColor: o.centred ? accent.bright : accent.mid,
                  backgroundColor: accent.trackOff,
                  opacity: o.opacity,
                  shadowColor: accent.bright,
                  shadowOpacity: o.centred ? 0.45 : 0,
                },
              ]}
            >
              {o.size > 50 ? (
                <Text
                  style={[styles.name, { fontSize: fs, color: c.headerLiteShade }]}
                  numberOfLines={2}
                  adjustsFontSizeToFit
                  minimumFontScale={0.75}
                >
                  {card.name}
                </Text>
              ) : null}
              {o.size > 100 ? (
                <Text
                  style={[
                    styles.detail,
                    { fontSize: Math.max(10, fs * 0.7), color: o.centred ? accent.bright : bt.muted },
                  ]}
                  numberOfLines={1}
                >
                  {o.centred ? "Tap to begin" : `${KIND_LABEL[card.tab]} · ${n} ${n === 1 ? "day" : "days"}`}
                </Text>
              ) : null}
            </View>
          );
        })}
      </View>
      <Text style={[styles.hint, { color: bt.label }]}>
        Drag to turn · tap a circle to bring it forward · tap the centre to begin
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1 },
  stage: { flex: 1, overflow: "hidden" },
  orb: {
    position: "absolute",
    alignItems: "center",
    justifyContent: "center",
    shadowOffset: { width: 0, height: 0 },
    shadowRadius: 16,
  },
  name: { fontWeight: "500", textAlign: "center", paddingHorizontal: 8 },
  detail: { marginTop: 4, textAlign: "center", paddingHorizontal: 10 },
  hint: { fontSize: 12, textAlign: "center", paddingHorizontal: 24, paddingVertical: 10 },
});
