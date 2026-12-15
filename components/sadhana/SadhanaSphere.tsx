/**
 * My Sadhana as a sphere: each card is a circle on a slowly turning globe.
 *
 * - Drag to turn it; it keeps spinning briefly when let go, then drifts.
 * - Tap a circle to glide it to the centre; tap the centre circle to begin.
 * - Press and hold a circle to lift it out of the globe; drop it on the pencil
 *   (top right) to rename or delete it. Dropped anywhere else, it goes back.
 * - A few cards sit together on the front of the globe; if the drift turns
 *   them all away, the nearest glides back so the screen is never empty.
 * - Circles swell near the centre and shrink and fade towards the far side,
 *   and they bleed off the edges rather than staying inside a ring.
 * - A circle's base size is how many days of the frequency window (a User
 *   Preference, default 14) its card was practised: days, not minutes, so a
 *   6-minute sit and a 40-minute flow weigh the same for showing up.
 *
 * The geometry is pure and tested in assets/utils/sphere.ts. The animation
 * loop runs only while the tab is in view and the app is active, and with
 * Reduce Motion on the globe does not drift.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AccessibilityInfo,
  Alert,
  AppState,
  type LayoutChangeEvent,
  PanResponder,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useFocusEffect } from "expo-router";
import { PencilSvg } from "@/assets/images/svgx/sadhana-edit";

import { type SadhanaCard } from "@/assets/data/sadhana";
import { KIND_LABEL } from "@/assets/data/practice-log";
import {
  baseSize,
  glideStep,
  hitTest,
  IDENTITY,
  layoutOrbs,
  type Mat3,
  nearestToFront,
  RECENTRE_Z,
  sphereRadius,
  spherePoints,
  spin,
  type Vec3,
} from "@/assets/utils/sphere";
import { useAccent, useAppColors } from "@/components/user-preferences-context";
import { useBreathTheme } from "@/components/breath/breath-theme";

const DRAG_SLOP = 10; // pt from where the finger went down before a touch counts as a drag
const MAX_SPIN = 6; // rad/s: the fastest a fling can turn the globe
const HOLD_MS = 8000; // after a circle glides to the centre, the drift waits this long
const LIFT_MS = 450; // press and hold this long on a circle to lift it
const DRIFT = [0.07, 0.018] as const; // rad/s, sideways and up/down
// The pencil: its centre in stage coordinates (from the top-right corner), and
// how near a lifted circle's centre must come for a drop to count.
const PENCIL = { right: 40, top: 32, size: 48, reach: 64 };

interface Touch {
  x: number;
  y: number;
  lx: number;
  ly: number;
  lt: number;
  dragging: boolean;
  /** Set once the hold has lifted a circle: which one, and where the finger is. */
  lifted: { index: number; x: number; y: number } | null;
}

export function SadhanaSphere({
  cards,
  days,
  span,
  onBegin,
  onEdit,
}: {
  cards: readonly SadhanaCard[];
  /** Practice days within the frequency window, by card id. */
  days: Record<string, number>;
  /** The frequency window in days (User Preferences): a card practised every day of it is full size. */
  span: number;
  onBegin: (card: SadhanaCard) => void;
  onEdit: (card: SadhanaCard) => void;
}) {
  const accent = useAccent();
  const c = useAppColors();
  const bt = useBreathTheme();

  const [box, setBox] = useState({ w: 0, h: 0 });
  const [, setFrame] = useState(0);
  const [reduceMotion, setReduceMotion] = useState(false);

  const points = useMemo(() => spherePoints(cards.length), [cards.length]);
  const bases = useMemo(() => cards.map((card) => baseSize(days[card.id] ?? 0, span)), [cards, days, span]);
  const stage = useMemo(() => {
    const rad = sphereRadius(cards.length, box.w);
    return { cx: box.w / 2, cy: box.h / 2, rad, scale: box.w / 390 };
  }, [box, cards.length]);

  // Everything the loop and the touch handlers read lives in refs, so they
  // always see the current cards even though they were created once.
  const R = useRef<Mat3>(IDENTITY);
  const vel = useRef<[number, number]>([0, 0]);
  const focus = useRef<number | null>(null);
  const touched = useRef(false);
  const touch = useRef<Touch | null>(null);
  const liftTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const holdUntil = useRef(0);
  const raf = useRef<number | null>(null);
  const last = useRef(0);
  const live = useRef(false); // tab in view and app active
  const reduceRef = useRef(false);
  reduceRef.current = reduceMotion;
  const latest = useRef({ cards, points, bases, stage, onBegin, onEdit });
  latest.current = { cards, points, bases, stage, onBegin, onEdit };

  // A card removed while gliding to it: forget the glide.
  if (focus.current !== null && focus.current >= points.length) focus.current = null;

  const redraw = useCallback(() => setFrame((f) => (f + 1) % 1_000_000), []);

  // ── animation loop ──────────────────────────────────────────────────────
  const stepRef = useRef<(now: number) => void>(() => {});
  stepRef.current = (now: number) => {
    const pts: Vec3[] = latest.current.points;
    const dt = Math.min(0.05, (now - last.current) / 1000);
    last.current = now;
    let moving = true;
    if (touch.current) {
      // the finger is turning it, or holding / carrying a circle: no motion of its own
    } else if (focus.current !== null && focus.current < pts.length) {
      const g = glideStep(R.current, pts[focus.current], reduceRef.current ? 1 : dt);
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
      raf.current = live.current ? requestAnimationFrame(tick) : null;
      return;
    } else if (!reduceRef.current && pts.length > 0) {
      R.current = spin(R.current, DRIFT[0] * dt, DRIFT[1] * dt);
      // Drifted until every circle faces away: bring the nearest one back.
      const near = nearestToFront(R.current, pts);
      if (near.z < RECENTRE_Z) focus.current = near.index;
    } else {
      moving = false; // still: stop drawing until the next touch
    }
    redraw();
    raf.current = moving && live.current ? requestAnimationFrame(tick) : null;
  };
  const tick = useCallback((now: number) => stepRef.current(now), []);

  const run = useCallback(() => {
    if (raf.current !== null || !live.current) return;
    last.current = performance.now();
    raf.current = requestAnimationFrame(tick);
  }, [tick]);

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

  // A new card (saved from a tab): glide it into view so it is seen.
  const prevCount = useRef(cards.length);
  useEffect(() => {
    if (cards.length > prevCount.current && touched.current) {
      focus.current = cards.length - 1;
      run();
    }
    prevCount.current = cards.length;
  }, [cards.length, run]);

  // ── touch ───────────────────────────────────────────────────────────────
  const pencilAt = (w: number) => ({ x: w - PENCIL.right, y: PENCIL.top });
  const overPencil = (x: number, y: number) => {
    const p = pencilAt(latest.current.stage.cx * 2);
    return Math.hypot(x - p.x, y - p.y) < PENCIL.reach;
  };
  const clearLiftTimer = () => {
    if (liftTimer.current) clearTimeout(liftTimer.current);
    liftTimer.current = null;
  };

  const responder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: () => true,
        onPanResponderTerminationRequest: () => false,
        onPanResponderGrant: (e) => {
          touched.current = true;
          const { locationX: x, locationY: y } = e.nativeEvent;
          touch.current = { x, y, lx: 0, ly: 0, lt: performance.now(), dragging: false, lifted: null };
          vel.current = [0, 0];
          clearLiftTimer();
          // Held still on a circle long enough: lift it.
          liftTimer.current = setTimeout(() => {
            const t = touch.current;
            if (!t || t.dragging) return;
            const { points: pts, bases: bs, stage: st } = latest.current;
            const hit = hitTest(layoutOrbs(R.current, pts, bs, st), t.x, t.y);
            if (hit === null) return;
            focus.current = null;
            t.lifted = { index: hit, x: t.x + t.lx, y: t.y + t.ly };
            redraw();
          }, LIFT_MS);
          run();
        },
        onPanResponderMove: (_e, g) => {
          const t = touch.current;
          if (!t) return;
          const dx = g.dx - t.lx;
          const dy = g.dy - t.ly;
          const now = performance.now();
          t.lx = g.dx;
          t.ly = g.dy;
          if (t.lifted) {
            // Carrying a circle: it follows the finger; the globe stays put.
            t.lifted = { ...t.lifted, x: t.x + g.dx, y: t.y + g.dy };
            t.lt = now;
            redraw();
            return;
          }
          // A tap wobbles a few points; only a real move away from the start is a drag.
          if (!t.dragging && Math.hypot(g.dx, g.dy) > DRAG_SLOP) {
            t.dragging = true;
            clearLiftTimer();
            focus.current = null;
            holdUntil.current = 0;
          }
          if (t.dragging) {
            const k = 1 / (latest.current.stage.rad || 1);
            R.current = spin(R.current, dx * k, dy * k);
            // Smoothed and capped, so one jumpy sample cannot fling the globe away.
            const dts = Math.max(0.016, (now - t.lt) / 1000);
            const cap = (v: number) => Math.max(-MAX_SPIN, Math.min(MAX_SPIN, v));
            vel.current = [
              cap(0.6 * ((dx * k) / dts) + 0.4 * vel.current[0]),
              cap(0.6 * ((dy * k) / dts) + 0.4 * vel.current[1]),
            ];
          }
          t.lt = now;
        },
        onPanResponderRelease: () => {
          clearLiftTimer();
          const t = touch.current;
          touch.current = null;
          if (!t) return;
          const { cards: cs, points: pts, bases: bs, stage: st, onBegin: begin, onEdit: edit } = latest.current;
          if (t.lifted) {
            const card = cs[t.lifted.index];
            const dropped = overPencil(t.lifted.x, t.lifted.y);
            redraw();
            run();
            if (dropped && card) edit(card);
            return;
          }
          if (t.dragging) {
            // Held still before letting go: no fling.
            if (performance.now() - t.lt > 80) vel.current = [0, 0];
            return run();
          }
          const orbs = layoutOrbs(R.current, pts, bs, st);
          const hit = hitTest(orbs, t.x, t.y);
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
          clearLiftTimer();
          touch.current = null;
          redraw();
          run();
        },
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- reads everything through refs
    [run, redraw],
  );
  useEffect(() => clearLiftTimer, []);

  const onLayout = (e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout;
    setBox({ w: width, h: height });
  };

  const lifted = touch.current?.lifted ?? null;
  const hovering = !!lifted && overPencil(lifted.x, lifted.y);
  let orbs = box.w > 0 ? layoutOrbs(R.current, points, bases, stage) : [];
  if (lifted) {
    // The lifted circle follows the finger, full strength, a little larger, on top.
    const o = orbs.find((x) => x.index === lifted.index);
    if (o) {
      orbs = [
        ...orbs.filter((x) => x !== o),
        { ...o, x: lifted.x, y: lifted.y, size: Math.max(90 * stage.scale, o.size) * 1.12, opacity: 1, centred: false },
      ];
    }
  }

  return (
    <View style={styles.wrap}>
      <View style={styles.stage} onLayout={onLayout} {...responder.panHandlers} testID="sadhana-sphere">
        {cards.length === 0 ? (
          <Text style={[styles.empty, { color: bt.muted }]}>
            Nothing here yet. Use the bookmark at the top of any practice tab to save it as a circle.
          </Text>
        ) : null}
        {orbs.map((o) => {
          const card = cards[o.index];
          if (!card) return null;
          const n = days[card.id] ?? 0;
          const isLifted = lifted?.index === o.index;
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
                  borderWidth: o.centred || isLifted ? 3 : 2,
                  borderColor: o.centred || isLifted ? accent.bright : accent.mid,
                  backgroundColor: accent.trackOff,
                  opacity: o.opacity,
                  shadowColor: accent.bright,
                  shadowOpacity: o.centred ? 0.45 : isLifted ? 0.6 : 0,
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
                  {isLifted
                    ? "Drop on the pencil to edit"
                    : o.centred
                      ? "Tap to begin"
                      : `${KIND_LABEL[card.tab]} · ${n} ${n === 1 ? "day" : "days"}`}
                </Text>
              ) : null}
            </View>
          );
        })}
      </View>

      {/* The edit target. Outside the stage, so tapping it is a plain button press. */}
      {cards.length > 0 ? (
        <Pressable
          testID="sadhana-edit-target"
          accessibilityRole="button"
          accessibilityLabel="Edit a practice"
          accessibilityHint="Hold a circle, then drag it here to rename or delete it"
          onPress={() =>
            Alert.alert("Edit a practice", "Press and hold a circle, then drag it onto the pencil to rename or delete it.")
          }
          style={[
            styles.pencil,
            {
              right: PENCIL.right - PENCIL.size / 2,
              top: PENCIL.top - PENCIL.size / 2,
              width: PENCIL.size,
              height: PENCIL.size,
              borderRadius: PENCIL.size / 2,
              borderColor: hovering ? accent.bright : lifted ? accent.mid : "transparent",
              backgroundColor: hovering ? accent.trackOff : "transparent",
              transform: [{ scale: hovering ? 1.25 : lifted ? 1.1 : 1 }],
            },
          ]}
        >
          <PencilSvg color={hovering || lifted ? accent.bright : accent.muted} />
        </Pressable>
      ) : null}

      <Text style={[styles.hint, { color: bt.label }]}>
        {lifted
          ? "Drop on the pencil to rename or delete"
          : "Drag to turn · tap a circle to bring it forward · tap the centre to begin · hold to edit"}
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
  empty: { fontSize: 15, lineHeight: 22, textAlign: "center", paddingHorizontal: 40, marginTop: "45%" },
  pencil: {
    position: "absolute",
    zIndex: 20,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 2,
  },
});
