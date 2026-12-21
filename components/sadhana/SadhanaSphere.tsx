/**
 * Sadhana as a sphere: each card is a circle on a slowly turning globe.
 *
 * - Drag to turn it; it keeps spinning briefly when let go, then drifts.
 * - Tap a circle to glide it to the centre; tap the centre circle to begin.
 * - Drag the pencil (top right) onto a circle to rename or delete it. The
 *   pencil rides a little above the finger so the circle under it stays in
 *   view, and the circle it is over lights up. The globe holds still meanwhile.
 * - A few cards sit together on the front of the globe; if the drift turns
 *   them all away, the nearest glides back so the screen is never empty.
 * - Circles swell near the centre and shrink and fade towards the far side,
 *   and they bleed off the edges rather than staying inside a ring.
 * - A circle's base size is how many days of the frequency window (a User
 *   Preference, default 14) its card was practised: days, not minutes, so a
 *   6-minute sit and a 40-minute flow weigh the same for showing up.
 *
 * - Two circles are not cards. Goals, always there, opens the Goals dialog
 *   instead of a practice. Abhyasa, always there, is coloured by steady
 *   practice (dull green to deep purple, assets/data/abhyasa.ts) and opens its
 *   summary. Neither can be edited or started; both are sized like Goals, by
 *   the days practised at all in the window, and the sphere never settles on
 *   them.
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
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useFocusEffect } from "expo-router";
import { PencilSvg } from "@/assets/images/svgx/sadhana-edit";
import { GoalRings, type Ring } from "./GoalRings";
import { AbhyasaFill } from "./AbhyasaFill";

import { type SadhanaCard } from "@/assets/data/sadhana";
import { ABHYASA_SPAN_DAYS, abhyasaColor } from "@/assets/data/abhyasa";
import { KIND_LABEL } from "@/assets/data/practice-log";
import {
  baseSize,
  glideStep,
  hitTest,
  IDENTITY,
  layoutOrbs,
  mostPractised,
  type Mat3,
  nearestToFront,
  RECENTRE_Z,
  shouldSettle,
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
const DRIFT = [0.07, 0.018] as const; // rad/s, sideways and up/down
const DRIFT_FPS = 15; // the idle drift redraws this often; touch, glide and fling run every frame
const DRIFT_FRAME_MS = 1000 / DRIFT_FPS;
// A circle's labels are laid out once, in a LABEL_REF-wide circle at LABEL_FS,
// then scaled with the circle (never above full size). From 77 pt up this
// matches the old fontSize clamp(size × 0.13, 10, 18); smaller circles, far
// back on the sphere, now get text below 10 pt instead of a 10 pt floor.
const LABEL_FS = 18;
const LABEL_REF = 138; // pt: the circle size whose label is LABEL_FS
const DRIFT_MAX_STEP = 0.25; // s: the longest drift step, so a stall never jumps far
// The pencil: its resting centre in stage coordinates (from the top-right
// corner), its size, and how far above the finger it rides while dragged.
const PENCIL = { right: 40, top: 32, size: 48, lift: 44 };

interface Touch {
  x: number;
  y: number;
  lx: number;
  ly: number;
  lt: number;
  dragging: boolean;
}

/** The Goals circle: not a practice, so not a card. */
export interface GoalsOrb {
  /** Days practised (any tab) within the frequency window: sizes the circle. */
  days: number;
  /** One ring per tab (yoga, pranayama, meditation), this week. */
  rings: readonly Ring[];
  onOpen: () => void;
}

const GOALS_ID = "__goals";

/** The Abhyasa circle: steady practice, shown by its colour. Not a card. */
export interface AbhyasaOrb {
  /** Practice days in the last 180 ÷ 180, 0–1: the colour. */
  level: number;
  /** Practice days in the last 180, for the circle's detail line. */
  days: number;
  onOpen: () => void;
}

const ABHYASA_ID = "__abhyasa";

/** A circle on the globe: a saved card, or Goals or Abhyasa (no card). */
interface Item {
  id: string;
  name: string;
  card?: SadhanaCard;
  abhyasa?: true;
}

/** The pencil while it is being dragged: where it is drawn, and the circle under it. */
interface Pen {
  x: number;
  y: number;
  moved: boolean;
  target: number | null;
}

export function SadhanaSphere({
  cards,
  days,
  span,
  onBegin,
  onEdit,
  goals,
  abhyasa,
}: {
  cards: readonly SadhanaCard[];
  /** Practice days within the frequency window, by card id. */
  days: Record<string, number>;
  /** The frequency window in days (User Preferences): a card practised every day of it is full size. */
  span: number;
  onBegin: (card: SadhanaCard) => void;
  onEdit: (card: SadhanaCard) => void;
  /** The Goals circle, first on the globe. */
  goals?: GoalsOrb;
  /** The Abhyasa circle, after Goals. */
  abhyasa?: AbhyasaOrb;
}) {
  const accent = useAccent();
  const c = useAppColors();
  const bt = useBreathTheme();

  const [box, setBox] = useState({ w: 0, h: 0 });
  const [, setFrame] = useState(0);
  const [reduceMotion, setReduceMotion] = useState(false);

  const hasGoals = !!goals;
  const hasAbhyasa = !!abhyasa;
  const items = useMemo<Item[]>(
    () => [
      ...(hasGoals ? [{ id: GOALS_ID, name: "Goals" }] : []),
      ...(hasAbhyasa ? [{ id: ABHYASA_ID, name: "Abhyasa", abhyasa: true as const }] : []),
      ...cards.map((card) => ({ id: card.id, name: card.name, card })),
    ],
    [cards, hasGoals, hasAbhyasa],
  );
  const goalsDays = goals?.days ?? 0;
  const itemDays = useCallback(
    (it: Item) => (it.card ? (days[it.card.id] ?? 0) : goalsDays),
    [days, goalsDays],
  );
  const points = useMemo(() => spherePoints(items.length), [items.length]);
  const bases = useMemo(() => items.map((it) => baseSize(itemDays(it), span)), [items, itemDays, span]);
  const stage = useMemo(() => {
    const rad = sphereRadius(items.length, box.w);
    return { cx: box.w / 2, cy: box.h / 2, rad, scale: box.w / 390 };
  }, [box, items.length]);

  // Everything the loop and the touch handlers read lives in refs, so they
  // always see the current cards even though they were created once.
  const R = useRef<Mat3>(IDENTITY);
  const vel = useRef<[number, number]>([0, 0]);
  const focus = useRef<number | null>(null);
  const touched = useRef(false);
  const touch = useRef<Touch | null>(null);
  const pen = useRef<Pen | null>(null);
  const holdUntil = useRef(0);
  const raf = useRef<number | null>(null);
  const nap = useRef<ReturnType<typeof setTimeout> | null>(null); // wait before the next drift frame
  const last = useRef(0);
  const live = useRef(false); // tab in view and app active
  const reduceRef = useRef(false);
  reduceRef.current = reduceMotion;
  // Canon 9: the sphere drifts when you arrive or touch it, then settles. Every
  // wake (run) restarts the minute; settling is the last glide, settled is rest.
  const wakeAt = useRef(0);
  const settling = useRef(false);
  const settled = useRef(false);
  const best = useMemo(
    () => mostPractised(items.map((it) => (it.card ? itemDays(it) : null))),
    [items, itemDays],
  );
  const latest = useRef({ items, points, bases, stage, onBegin, onEdit, goals, abhyasa, best });
  latest.current = { items, points, bases, stage, onBegin, onEdit, goals, abhyasa, best };

  // A card removed while gliding to it: forget the glide.
  if (focus.current !== null && focus.current >= points.length) focus.current = null;

  const redraw = useCallback(() => setFrame((f) => (f + 1) % 1_000_000), []);

  // ── animation loop ──────────────────────────────────────────────────────
  // Touch, glide and fling run every display frame. The idle drift is slow, so
  // it redraws at DRIFT_FPS instead: each frame re-renders the whole SVG, and at
  // 60 fps an idle Sadhana screen kept about one CPU core busy.
  const stepRef = useRef<(now: number) => void>(() => {});
  stepRef.current = (now: number) => {
    const pts: Vec3[] = latest.current.points;
    const elapsed = (now - last.current) / 1000;
    const dt = Math.min(0.05, elapsed);
    last.current = now;
    let moving = true;
    let drifting = false;
    if (touch.current || pen.current) {
      // the finger is turning it, or carrying the pencil: no motion of its own
    } else if (focus.current !== null && focus.current < pts.length) {
      const g = glideStep(R.current, pts[focus.current], reduceRef.current ? 1 : dt);
      R.current = g.R;
      if (g.done) {
        focus.current = null;
        if (settling.current) {
          settling.current = false;
          settled.current = true; // the last glide: rest here until woken
        } else {
          holdUntil.current = now + HOLD_MS; // let it sit still long enough to tap
        }
      }
    } else if (Math.abs(vel.current[0]) + Math.abs(vel.current[1]) > 0.02) {
      R.current = spin(R.current, vel.current[0] * dt, vel.current[1] * dt);
      const k = Math.exp(-dt * 2.2);
      vel.current = [vel.current[0] * k, vel.current[1] * k];
    } else if (now < holdUntil.current) {
      // holding a circle at the centre; nothing to redraw
      raf.current = live.current ? requestAnimationFrame(tick) : null;
      return;
    } else if (settled.current) {
      moving = false; // settled: still until a touch, the tab or the app wakes it
    } else if (!reduceRef.current && pts.length > 0) {
      if (shouldSettle(now - wakeAt.current)) {
        // Drifted its minute: glide the most-practised card in, then rest.
        const best = latest.current.best;
        focus.current = best >= 0 ? best : nearestToFront(R.current, pts).index;
        settling.current = true;
      } else {
        // Drift frames are DRIFT_FRAME_MS apart, so allow a longer step than 0.05 s.
        const ddt = Math.min(DRIFT_MAX_STEP, elapsed);
        R.current = spin(R.current, DRIFT[0] * ddt, DRIFT[1] * ddt);
        // Drifted until every circle faces away: bring the nearest one back.
        const near = nearestToFront(R.current, pts);
        if (near.z < RECENTRE_Z) focus.current = near.index;
        else drifting = true;
      }
    } else {
      moving = false; // still: stop drawing until the next touch
    }
    redraw();
    raf.current = null;
    if (!moving || !live.current) return;
    if (drifting) {
      nap.current = setTimeout(() => {
        nap.current = null;
        raf.current = requestAnimationFrame(tick);
      }, DRIFT_FRAME_MS);
    } else {
      raf.current = requestAnimationFrame(tick);
    }
  };
  const tick = useCallback((now: number) => stepRef.current(now), []);

  const run = useCallback(() => {
    if (!live.current) return;
    // Arriving, touching, a new card: the drift starts its minute again.
    wakeAt.current = performance.now();
    settling.current = false;
    settled.current = false;
    // Waiting out a drift frame: wake now, so a touch answers at once.
    if (nap.current !== null) {
      clearTimeout(nap.current);
      nap.current = null;
    } else if (raf.current !== null) {
      return;
    }
    last.current = performance.now();
    raf.current = requestAnimationFrame(tick);
  }, [tick]);

  const halt = useCallback(() => {
    if (raf.current !== null) cancelAnimationFrame(raf.current);
    raf.current = null;
    if (nap.current !== null) clearTimeout(nap.current);
    nap.current = null;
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

  // Open on the most-practised card (never Goals), until the first touch.
  useEffect(() => {
    if (touched.current || cards.length === 0) return;
    focus.current = best;
    run();
  }, [best, cards.length, run]);

  // A new card (saved from a tab): glide it into view so it is seen. Cards
  // come after Goals, so the newest is the last circle.
  const prevCount = useRef(cards.length);
  useEffect(() => {
    if (cards.length > prevCount.current && touched.current) {
      focus.current = items.length - 1;
      run();
    }
    prevCount.current = cards.length;
  }, [cards.length, items.length, run]);

  // ── touch ───────────────────────────────────────────────────────────────
  const responder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: () => true,
        onPanResponderTerminationRequest: () => false,
        onPanResponderGrant: (e) => {
          touched.current = true;
          const { locationX: x, locationY: y } = e.nativeEvent;
          touch.current = { x, y, lx: 0, ly: 0, lt: performance.now(), dragging: false };
          vel.current = [0, 0];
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
          // A tap wobbles a few points; only a real move away from the start is a drag.
          if (!t.dragging && Math.hypot(g.dx, g.dy) > DRAG_SLOP) {
            t.dragging = true;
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
          const t = touch.current;
          touch.current = null;
          if (!t) return;
          const { items: its, points: pts, bases: bs, stage: st, onBegin: begin, goals: g, abhyasa: ab } =
            latest.current;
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
            const it = its[hit];
            if (it?.card) return begin(it.card);
            if (it?.abhyasa) ab?.onOpen();
            else g?.onOpen();
            return run();
          }
          vel.current = [0, 0];
          focus.current = hit;
          run();
        },
        onPanResponderTerminate: () => {
          touch.current = null;
          run();
        },
      }),
    [run],
  );

  // ── the pencil: drag it onto a circle to edit that circle ───────────────
  const penHome = () => ({ x: latest.current.stage.cx * 2 - PENCIL.right, y: PENCIL.top });
  const penResponder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: () => true,
        onPanResponderTerminationRequest: () => false,
        onPanResponderGrant: () => {
          touched.current = true;
          vel.current = [0, 0];
          focus.current = null;
          const h = penHome();
          pen.current = { x: h.x, y: h.y, moved: false, target: null };
          redraw();
        },
        onPanResponderMove: (_e, g) => {
          const p = pen.current;
          if (!p) return;
          if (!p.moved && Math.hypot(g.dx, g.dy) > DRAG_SLOP) p.moved = true;
          const h = penHome();
          // Drawn above the finger, so the circle it points at is not hidden.
          p.x = h.x + g.dx;
          p.y = h.y + g.dy - (p.moved ? PENCIL.lift : 0);
          const { points: pts, bases: bs, stage: st } = latest.current;
          p.target = p.moved ? hitTest(layoutOrbs(R.current, pts, bs, st), p.x, p.y) : null;
          redraw();
        },
        onPanResponderRelease: () => {
          const p = pen.current;
          pen.current = null;
          redraw();
          run();
          if (!p) return;
          if (!p.moved) {
            Alert.alert("Edit a practice", "Drag the pencil onto a circle to rename or delete it.");
            return;
          }
          const it = p.target !== null ? latest.current.items[p.target] : undefined;
          if (it?.card) latest.current.onEdit(it.card);
          else if (it?.abhyasa) Alert.alert("Abhyasa stays", "Abhyasa shows your steady practice. Tap it to see it.");
          else if (it) Alert.alert("Goals stays", "Tap Goals to change your goals.");
        },
        onPanResponderTerminate: () => {
          pen.current = null;
          redraw();
          run();
        },
      }),
    [run, redraw],
  );

  const onLayout = (e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout;
    setBox({ w: width, h: height });
  };

  const penNow = pen.current;
  const target = penNow?.target ?? null;
  const orbs = box.w > 0 ? layoutOrbs(R.current, points, bases, stage) : [];
  const home = { x: box.w - PENCIL.right, y: PENCIL.top };
  const penAt = penNow ? { x: penNow.x, y: penNow.y } : home;

  return (
    <View style={styles.wrap}>
      <View style={styles.stage} onLayout={onLayout} {...responder.panHandlers} testID="sadhana-sphere">
        {cards.length === 0 ? (
          <Text style={[styles.empty, { color: bt.muted }]}>
            Nothing here yet. Use the bookmark at the top of any practice tab to save it as a circle.
          </Text>
        ) : null}
        {orbs.map((o) => {
          const it = items[o.index];
          if (!it) return null;
          const card = it.card;
          const n = itemDays(it);
          const isTarget = target === o.index;
          // The labels are laid out once, at LABEL_REF, and scaled with the circle:
          // a new fontSize every frame re-lays the text out, and it steps.
          const k = Math.min(1, o.size / LABEL_REF);
          return (
            <View
              key={it.id}
              pointerEvents="none"
              testID={card ? `sphere-${card.id}` : it.abhyasa ? "sphere-abhyasa" : "sphere-goals"}
              style={[
                styles.orb,
                {
                  left: o.x - o.size / 2,
                  top: o.y - o.size / 2,
                  width: o.size,
                  height: o.size,
                  borderRadius: o.size / 2,
                  borderWidth: o.centred || isTarget ? 3 : 2,
                  borderColor: o.centred || isTarget ? accent.bright : accent.mid,
                  backgroundColor: it.abhyasa && abhyasa ? abhyasaColor(abhyasa.level) : accent.trackOff,
                  overflow: it.abhyasa ? "hidden" : undefined,
                  opacity: isTarget ? 1 : o.opacity,
                  shadowColor: accent.bright,
                  shadowOpacity: o.centred ? 0.45 : isTarget ? 0.6 : 0,
                },
              ]}
            >
              {it.abhyasa && abhyasa ? <AbhyasaFill level={abhyasa.level} /> : null}
              {!card && !it.abhyasa && goals ? <GoalRings size={o.size} rings={goals.rings} /> : null}
              <View
                style={[
                  styles.label,
                  {
                    left: (o.size - LABEL_REF) / 2,
                    top: (o.size - LABEL_REF) / 2,
                    transform: [{ scale: k }],
                  },
                ]}
              >
                {o.size > 50 ? (
                  <Text
                    style={[styles.name, { fontSize: LABEL_FS, color: c.headerLiteShade }]}
                    // One word gets one line, so it shrinks to fit instead of
                    // breaking mid-word ("Vinyas / a"); several words may wrap.
                    numberOfLines={/\s/.test(it.name.trim()) ? 2 : 1}
                    adjustsFontSizeToFit
                    minimumFontScale={0.6}
                  >
                    {it.name}
                  </Text>
                ) : null}
                {o.size > 100 ? (
                  <Text
                    style={[
                      styles.detail,
                      {
                        fontSize: LABEL_FS * 0.7,
                        color: o.centred ? accent.bright : it.abhyasa ? c.headerLiteShade : bt.muted,
                      },
                    ]}
                    numberOfLines={1}
                  >
                    {isTarget
                      ? card
                        ? "Let go to edit"
                        : "Not editable"
                      : !card
                        ? o.centred
                          ? "Tap to open"
                          : it.abhyasa
                            ? `${abhyasa?.days ?? 0} of ${ABHYASA_SPAN_DAYS} days`
                            : `${goals?.rings.filter((r) => r.met).length ?? 0} of 3 met`
                        : o.centred
                          ? "Tap to begin"
                          : `${KIND_LABEL[card.tab]} · ${n} ${n === 1 ? "day" : "days"}`}
                  </Text>
                ) : null}
              </View>
            </View>
          );
        })}
      </View>

      {/* The pencil. Outside the stage, with its own touch handling: drag it onto a circle. */}
      {cards.length > 0 ? (
        <View
          testID="sadhana-edit-pencil"
          accessible
          accessibilityRole="button"
          accessibilityLabel="Edit a practice"
          accessibilityHint="Drag the pencil onto a circle to rename or delete it"
          {...penResponder.panHandlers}
          style={[
            styles.pencil,
            {
              left: penAt.x - PENCIL.size / 2,
              top: penAt.y - PENCIL.size / 2,
              width: PENCIL.size,
              height: PENCIL.size,
              borderRadius: PENCIL.size / 2,
              borderColor: target !== null ? accent.bright : penNow ? accent.mid : "transparent",
              backgroundColor: penNow ? accent.trackOff : "transparent",
              transform: [{ scale: penNow?.moved ? 1.15 : 1 }],
            },
          ]}
        >
          <PencilSvg color={penNow ? accent.bright : accent.muted} />
        </View>
      ) : null}

      <Text style={[styles.hint, { color: bt.label }]}>
        {penNow?.moved
          ? target !== null
            ? items[target]?.card
              ? `Let go to edit ${items[target]?.name ?? ""}`
              : `${items[target]?.name ?? "This"} can't be edited here`
            : "Move the pencil onto a circle"
          : "Drag to turn · tap a circle to bring it forward · tap the centre to begin · drag the pencil onto a circle to edit"}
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
  label: {
    position: "absolute",
    width: LABEL_REF,
    height: LABEL_REF,
    alignItems: "center",
    justifyContent: "center",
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
