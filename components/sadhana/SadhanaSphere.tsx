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
 * - Four circles are not cards. Goals, always there, opens the Goals dialog
 *   instead of a practice. Today, always there, wears the same rings for today
 *   alone and opens the Today dialog. Abhyasa, always there, is coloured by steady
 *   practice (dull green to deep purple, assets/data/abhyasa.ts) and opens its
 *   summary. My Sadhana, always there, is your practice list (canon 19): tap
 *   it and it glides to the centre and sticks there while the globe turns
 *   behind it; long-press another circle and let go on it to add it; double-tap
 *   it to open the list; hold it and drag it out to put it back on the globe.
 *   Its dots (one per item) fill as they are done today.
 * - A stack is a card that holds yoga flows, with a small circle per flow round
 *   its rim, like My Sadhana's: long-press a flow and let go on another flow to
 *   make one, or on a stack to add it. On hold: only with `onStack` (STACKS_ENABLED).
 *   None of the four can be edited or started; all are sized like Goals, by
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
import { MY_SADHANA_INK, MySadhanaFill } from "./MySadhanaFill";

import { stackDrop, type SadhanaCard } from "@/assets/data/sadhana";
import { ABHYASA_SPAN_DAYS, abhyasaColor } from "@/assets/data/abhyasa";
import { formatDuration, KIND_LABEL, type PracticeKind } from "@/assets/data/practice-log";
import { DISCIPLINE_COLORS } from "@/assets/theme/discipline-colors";
import { over, withAlpha } from "@/assets/theme/accent";
import {
  baseSize,
  centreSize,
  glideStep,
  hitTest,
  IDENTITY,
  isDoubleTap,
  layoutOrbs,
  mostPractised,
  type Mat3,
  nearestToFront,
  RECENTRE_Z,
  releasesPin,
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
// The dark ground the practice circles' discipline tint is mixed over.
const GROUND = "#080B0C";
const LABEL_FS = 18;
const LABEL_REF = 138; // pt: the circle size whose label is LABEL_FS
const DRIFT_MAX_STEP = 0.25; // s: the longest drift step, so a stall never jumps far
// The pencil: its resting centre in stage coordinates (from the top-right
// corner), its size, and how far above the finger it rides while dragged.
const PENCIL = { right: 40, top: 32, size: 48, lift: 44 };
// Long-press a circle this long, without moving, to lift it (to drop on My Sadhana).
const LIFT_MS = 450;
// TRIAL (Jarvis, 2026-12-22): "if the my sadhana is stuck in the center let's
// allow the other circles to keep their tap feature working." While My Sadhana is
// pinned, a tap brings another circle forward over it, and a tap on that one
// opens or begins it. Set to false to go back: taps on other circles do nothing
// while it is pinned.
const PINNED_TAPS: boolean = true;
const LIFT_SIZE = 76; // pt: the lifted circle, carried above the finger
const LIFT_RISE = 56; // pt: how far above the finger it rides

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

/** The Today circle: today's practice against the minutes a day. Not a card. */
export interface TodayOrb {
  /** One ring per tab, today. */
  rings: readonly Ring[];
  /** All of today's practice, for the circle's detail line. */
  totalSec: number;
  onOpen: () => void;
}

const TODAY_ID = "__today";

/** The Abhyasa circle: steady practice, shown by its colour. Not a card. */
export interface AbhyasaOrb {
  /** Practice days in the last 180 ÷ 180, 0–1: the colour. */
  level: number;
  /** Practice days in the last 180, for the circle's detail line. */
  days: number;
  onOpen: () => void;
}

const ABHYASA_ID = "__abhyasa";

/** The My Sadhana circle: your practice list. Not a card. */
export interface MySadhanaOrb {
  /** The list, in order. */
  items: readonly RimItem[];
  onOpen: () => void;
  /** A circle was lifted and let go on My Sadhana. */
  onAdd: (card: SadhanaCard) => void;
}

/** A small circle on a rim: its 2–3 letter tag, its discipline, and whether it is done today. */
export interface RimItem {
  tag: string;
  kind: PracticeKind;
  done: boolean;
}

const MINE_ID = "__my_sadhana";

/** A circle on the globe: a saved card, or Goals, Today, Abhyasa or My Sadhana (no card). */
interface Item {
  id: string;
  name: string;
  card?: SadhanaCard;
  today?: true;
  abhyasa?: true;
  mine?: true;
}

/**
 * A circle lifted by a long-press: a card being carried to My Sadhana, or
 * pinned My Sadhana itself being dragged out to release it (unpin).
 */
interface Carry {
  card?: SadhanaCard;
  unpin?: true;
  x: number;
  y: number;
  /** The circle under the lifted one, when it can go there: My Sadhana, a flow or a stack. */
  target: number | null;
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
  today,
  abhyasa,
  mine,
  stacks,
  onStack,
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
  /** The Today circle, after Goals. */
  today?: TodayOrb;
  /** The Abhyasa circle, after Today. */
  abhyasa?: AbhyasaOrb;
  /** The My Sadhana circle, after Abhyasa. */
  mine?: MySadhanaOrb;
  /** What each stack holds, by card id. */
  stacks?: Readonly<Record<string, readonly RimItem[]>>;
  /** A flow was lifted and let go on another flow, or on a stack. */
  onStack?: (carried: SadhanaCard, onto: SadhanaCard) => void;
}) {
  const accent = useAccent();
  const c = useAppColors();
  const bt = useBreathTheme();

  const [box, setBox] = useState({ w: 0, h: 0 });
  const [, setFrame] = useState(0);
  const [reduceMotion, setReduceMotion] = useState(false);

  const hasGoals = !!goals;
  const hasToday = !!today;
  const hasAbhyasa = !!abhyasa;
  const hasMine = !!mine;
  const items = useMemo<Item[]>(
    () => [
      ...(hasGoals ? [{ id: GOALS_ID, name: "Goals" }] : []),
      ...(hasToday ? [{ id: TODAY_ID, name: "Today", today: true as const }] : []),
      ...(hasAbhyasa ? [{ id: ABHYASA_ID, name: "Abhyasa", abhyasa: true as const }] : []),
      ...(hasMine ? [{ id: MINE_ID, name: "My Sadhana", mine: true as const }] : []),
      ...cards.map((card) => ({ id: card.id, name: card.name, card })),
    ],
    [cards, hasGoals, hasToday, hasAbhyasa, hasMine],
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
  const carry = useRef<Carry | null>(null);
  // Canon 19: My Sadhana, tapped, glides to the centre and sticks there (pinned)
  // while the globe turns behind it. A double-tap opens it; hold and drag it out
  // to release it.
  const pinned = useRef(false);
  const pinOnArrive = useRef(false);
  const lastMineTap = useRef<number | null>(null);
  const lastGlideTap = useRef<number | null>(null); // a tap that brought a circle forward
  const liftTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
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
  const mineIndex = items.findIndex((it) => it.mine);
  if (mineIndex < 0) pinned.current = false;
  const latest = useRef({ items, points, bases, stage, onBegin, onEdit, goals, today, abhyasa, mine, onStack, best, mineIndex });
  latest.current = { items, points, bases, stage, onBegin, onEdit, goals, today, abhyasa, mine, onStack, best, mineIndex };

  /** Pinned My Sadhana's size: a circle at dead centre. */
  const pinSize = useCallback(() => {
    const L = latest.current;
    return L.mineIndex >= 0 ? centreSize(L.bases[L.mineIndex] ?? 0, L.stage) : 0;
  }, []);
  /** The circle under (x, y): pinned My Sadhana first, then the globe without it. */
  // Circles pass over pinned My Sadhana. A drop on it still finds My Sadhana;
  // a long-press, the pencil or (PINNED_TAPS) a tap finds the circle on top.
  const hitAt = useCallback(
    (x: number, y: number, cardFirst = false): number | null => {
      const L = latest.current;
      if (pinned.current && L.mineIndex >= 0) {
        const orbs = layoutOrbs(R.current, L.points, L.bases, L.stage, L.mineIndex);
        if (cardFirst) {
          // Only circles on the near half are drawn over it.
          const over = hitTest(
            orbs.filter((o) => o.depth >= 0.5),
            x,
            y,
          );
          if (over !== null) return over;
        }
        if (!releasesPin(x, y, L.stage, pinSize())) return L.mineIndex;
        return hitTest(orbs, x, y);
      }
      return hitTest(layoutOrbs(R.current, L.points, L.bases, L.stage), x, y);
    },
    [pinSize],
  );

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
        if (pinOnArrive.current) {
          pinOnArrive.current = false;
          pinned.current = true; // My Sadhana sticks to the centre
        }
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
      if (shouldSettle(now - wakeAt.current) && pinned.current) {
        settled.current = true; // My Sadhana holds the centre: just come to rest
      } else if (shouldSettle(now - wakeAt.current)) {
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
        if (near.z < RECENTRE_Z && !pinned.current) focus.current = near.index;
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

  const dropLift = useCallback(() => {
    if (liftTimer.current !== null) clearTimeout(liftTimer.current);
    liftTimer.current = null;
  }, []);
  useEffect(() => dropLift, [dropLift]);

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
          carry.current = null;
          dropLift();
          // Held still on a card long enough: lift it, to carry to My Sadhana.
          liftTimer.current = setTimeout(() => {
            liftTimer.current = null;
            const t = touch.current;
            const { items: its, mine: m, mineIndex: mi } = latest.current;
            if (!t || t.dragging || !m) return;
            const hit = hitAt(t.x, t.y, true);
            focus.current = null;
            if (hit !== null && hit === mi && pinned.current) {
              // Holding pinned My Sadhana: it lifts, to be dragged out and released.
              carry.current = { unpin: true, x: t.x + t.lx, y: t.y + t.ly, target: null };
              return redraw();
            }
            const card = hit !== null ? its[hit]?.card : undefined;
            if (!card) return;
            carry.current = { card, x: t.x + t.lx, y: t.y + t.ly - LIFT_RISE, target: null };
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
          const cr = carry.current;
          if (cr) {
            // Carrying a lifted circle: the globe holds still; light up what it can go into.
            cr.x = t.x + g.dx;
            cr.y = t.y + g.dy - (cr.unpin ? 0 : LIFT_RISE);
            if (!cr.unpin) {
              const hit = hitAt(cr.x, cr.y);
              const under = hit !== null ? latest.current.items[hit] : undefined;
              const takes = under?.mine || (latest.current.onStack && cr.card && under?.card && stackDrop(cr.card, under.card) !== null);
              cr.target = takes ? hit : null;
            }
            t.lt = now;
            redraw();
            return;
          }
          // A tap wobbles a few points; only a real move away from the start is a drag.
          if (!t.dragging && Math.hypot(g.dx, g.dy) > DRAG_SLOP) {
            t.dragging = true;
            dropLift(); // moved first: a turn, not a lift
            focus.current = null;
            pinOnArrive.current = false;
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
          dropLift();
          const cr = carry.current;
          if (cr) {
            // Let go: on My Sadhana it joins the list, a flow on a flow or a stack is
            // stacked; anywhere else nothing happens.
            carry.current = null;
            if (cr.unpin) {
              // Dragged out past its edge: back into the orbit. Inside it: stays.
              if (releasesPin(cr.x, cr.y, latest.current.stage, pinSize())) pinned.current = false;
              redraw();
              return run();
            }
            redraw();
            const onto = cr.target !== null ? latest.current.items[cr.target] : undefined;
            if (cr.card && onto?.mine) latest.current.mine?.onAdd(cr.card);
            else if (cr.card && onto?.card) latest.current.onStack?.(cr.card, onto.card);
            // Hold the globe still, so My Sadhana stays put for the next one.
            holdUntil.current = performance.now() + HOLD_MS;
            return run();
          }
          if (!t) return;
          const {
            items: its,
            points: pts,
            bases: bs,
            stage: st,
            onBegin: begin,
            goals: g,
            today: td,
            abhyasa: ab,
            mine: m,
            mineIndex: mi,
          } = latest.current;
          if (t.dragging) {
            // Held still before letting go: no fling.
            if (performance.now() - t.lt > 80) vel.current = [0, 0];
            return run();
          }
          const hit = hitAt(t.x, t.y, PINNED_TAPS);
          if (hit === null) return run();
          if (hit === mi) {
            if (pinned.current) {
              // Pinned: a double-tap opens the list; a single tap does nothing.
              const now = performance.now();
              if (isDoubleTap(lastMineTap.current, now)) {
                lastMineTap.current = null;
                m?.onOpen();
              } else {
                lastMineTap.current = now;
              }
              return run();
            }
            // Tapped: glide to the centre and stick there.
            vel.current = [0, 0];
            focus.current = hit;
            pinOnArrive.current = true;
            lastMineTap.current = null;
            return run();
          }
          lastMineTap.current = null;
          // Trial off: My Sadhana holds the centre, other circles are only for dropping in.
          if (pinned.current && !PINNED_TAPS) return run();
          // A double-tap meant for My Sadhana can land on a circle passing over it:
          // the first tap brings that circle forward, the second must not start it.
          if (pinned.current && isDoubleTap(lastGlideTap.current, performance.now())) return run();
          const orbs = layoutOrbs(R.current, pts, bs, st, pinned.current ? mi : -1);
          if (orbs.find((o) => o.index === hit)?.centred) {
            focus.current = null;
            const it = its[hit];
            if (it?.card) return begin(it.card);
            if (it?.today) td?.onOpen();
            else if (it?.abhyasa) ab?.onOpen();
            else g?.onOpen();
            return run();
          }
          vel.current = [0, 0];
          focus.current = hit;
          pinOnArrive.current = false;
          lastGlideTap.current = performance.now();
          run();
        },
        onPanResponderTerminate: () => {
          touch.current = null;
          carry.current = null;
          dropLift();
          redraw();
          run();
        },
      }),
    [run, redraw, dropLift, hitAt, pinSize],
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
          p.target = p.moved ? hitAt(p.x, p.y, true) : null;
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
          else if (it?.today) Alert.alert("Today stays", "Today shows your practice so far. Tap it to see it.");
          else if (it?.abhyasa) Alert.alert("Abhyasa stays", "Abhyasa shows your steady practice. Tap it to see it.");
          else if (it?.mine) Alert.alert("My Sadhana stays", "Double-tap My Sadhana at the centre to see your list and change it.");
          else if (it) Alert.alert("Goals stays", "Tap Goals to change your goals.");
        },
        onPanResponderTerminate: () => {
          pen.current = null;
          redraw();
          run();
        },
      }),
    [run, redraw, hitAt],
  );

  const onLayout = (e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout;
    setBox({ w: width, h: height });
  };

  const penNow = pen.current;
  const carryNow = carry.current;
  const target = penNow?.target ?? carryNow?.target ?? null;
  const isPinned = pinned.current && mineIndex >= 0;
  // Pinned My Sadhana is drawn on its own, in the middle of the globe.
  const orbs =
    box.w > 0
      ? layoutOrbs(R.current, points, bases, stage, isPinned ? mineIndex : -1).map((o) =>
          isPinned && !PINNED_TAPS ? { ...o, centred: false } : o,
        )
      : [];
  const unpinning = carryNow?.unpin ? carryNow : null;
  const pinOrb =
    isPinned && box.w > 0
      ? {
          index: mineIndex,
          x: unpinning ? unpinning.x : stage.cx,
          y: unpinning ? unpinning.y : stage.cy,
          size: centreSize(bases[mineIndex] ?? 0, stage),
          depth: 1,
          opacity: 1,
          centred: true,
        }
      : null;
  const free = unpinning ? releasesPin(unpinning.x, unpinning.y, stage, pinOrb?.size ?? 0) : false;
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
        {/* Pinned My Sadhana sits in the middle of the globe: circles on the far
            half pass behind it, circles on the near half pass over it. */}
        {[
          ...orbs.filter((o) => !pinOrb || o.depth < 0.5),
          ...(pinOrb ? [pinOrb] : []),
          ...orbs.filter((o) => pinOrb && o.depth >= 0.5),
        ].map((o) => {
          const it = items[o.index];
          if (!it) return null;
          const card = it.card;
          const n = itemDays(it);
          const isTarget = target === o.index;
          // The labels are laid out once, at LABEL_REF, and scaled with the circle:
          // a new fontSize every frame re-lays the text out, and it steps.
          const k = Math.min(1, o.size / LABEL_REF);
          const kindColor = card ? DISCIPLINE_COLORS[card.tab] : undefined;
          let detail: string;
          if (isTarget) detail = carryNow ? (card && !stacks?.[card.id] ? "Let go to stack" : "Let go to add") : card ? "Let go to edit" : "Not editable";
          else if (it.mine && o === pinOrb)
            detail = unpinning ? (free ? "Let go to release" : "Drag out to release") : "Double-tap to open";
          else if (card && !o.centred && stacks?.[card.id]) detail = flowCount(stacks[card.id].length);
          else if (card) detail = o.centred ? "Tap to begin" : `${KIND_LABEL[card.tab]} · ${n} ${n === 1 ? "day" : "days"}`;
          else if (it.mine && o.centred) detail = "Tap to keep it here";
          else if (o.centred) detail = "Tap to open";
          else if (it.today) detail = today && today.totalSec > 0 ? formatDuration(today.totalSec) : "None yet";
          else if (it.abhyasa) detail = `${abhyasa?.days ?? 0} of ${ABHYASA_SPAN_DAYS} days`;
          else if (it.mine) detail = mineDetail(mine?.items.map((x) => x.done) ?? []);
          else detail = `${goals?.rings.filter((r) => r.met).length ?? 0} of 3 met`;
          return (
            <View
              key={it.id}
              pointerEvents="none"
              testID={card ? `sphere-${card.id}` : it.today ? "sphere-today" : it.abhyasa ? "sphere-abhyasa" : it.mine ? "sphere-my-sadhana" : "sphere-goals"}
              style={[
                styles.orb,
                {
                  left: o.x - o.size / 2,
                  top: o.y - o.size / 2,
                  width: o.size,
                  height: o.size,
                  borderRadius: o.size / 2,
                  borderWidth: o.centred || isTarget ? 3 : 2,
                  // Practice circles wear their discipline's colour, as on the goal rings.
                  borderColor: isTarget ? accent.bright : kindColor ?? (o.centred ? accent.bright : accent.mid),
                  backgroundColor:
                    it.abhyasa && abhyasa
                      ? abhyasaColor(abhyasa.level)
                      : kindColor
                        ? over(kindColor, GROUND, o.centred ? 0.24 : 0.16) // solid: circles behind must not show through
                        : accent.trackOff,
                  // My Sadhana fades less round the back of the globe, so it is easy to find.
                  opacity: isTarget ? 1 : it.mine ? Math.max(o.opacity, 0.6) : o.opacity,
                  shadowColor: kindColor ?? accent.bright,
                  shadowOpacity: o.centred ? 0.45 : isTarget ? 0.6 : 0,
                },
              ]}
            >
              {it.abhyasa && abhyasa ? (
                <View style={[StyleSheet.absoluteFill, { borderRadius: o.size / 2, overflow: "hidden" }]}>
                  <AbhyasaFill level={abhyasa.level} />
                </View>
              ) : null}
              {it.mine ? (
                <View style={[StyleSheet.absoluteFill, { borderRadius: o.size / 2, overflow: "hidden" }]}>
                  <MySadhanaFill />
                </View>
              ) : null}
              {it.today && today ? <GoalRings size={o.size} rings={today.rings} /> : null}
              {it.id === GOALS_ID && goals ? <GoalRings size={o.size} rings={goals.rings} /> : null}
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
                    style={[styles.name, { fontSize: LABEL_FS, color: it.mine ? MY_SADHANA_INK : c.headerLiteShade }]}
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
                        color: it.mine
                          ? MY_SADHANA_INK
                          : o.centred
                            ? accent.bright
                            : it.abhyasa
                              ? c.headerLiteShade
                              : bt.muted,
                      },
                    ]}
                    numberOfLines={1}
                  >
                    {detail}
                  </Text>
                ) : null}
              </View>
              {it.mine && mine ? <RimTags size={o.size} items={mine.items} ink={MY_SADHANA_INK} /> : null}
              {card && stacks?.[card.id] ? <RimTags size={o.size} items={stacks[card.id]} ink={GROUND} /> : null}
            </View>
          );
        })}
      </View>

      {/* A lifted circle, carried above the finger to My Sadhana, a flow or a stack. */}
      {carryNow?.card ? (
        <View
          pointerEvents="none"
          testID="sphere-lifted"
          style={[
            styles.orb,
            {
              left: carryNow.x - LIFT_SIZE / 2,
              top: carryNow.y - LIFT_SIZE / 2,
              width: LIFT_SIZE,
              height: LIFT_SIZE,
              borderRadius: LIFT_SIZE / 2,
              borderWidth: 2,
              borderColor: DISCIPLINE_COLORS[carryNow.card.tab],
              backgroundColor: withAlpha(DISCIPLINE_COLORS[carryNow.card.tab], 0.3),
              shadowColor: DISCIPLINE_COLORS[carryNow.card.tab],
              shadowOpacity: 0.6,
              zIndex: 30,
            },
          ]}
        >
          <Text
            style={[styles.name, { fontSize: 13, color: c.headerLiteShade }]}
            numberOfLines={2}
            adjustsFontSizeToFit
            minimumFontScale={0.6}
          >
            {carryNow.card.name}
          </Text>
        </View>
      ) : null}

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
        {unpinning
          ? free
            ? "Let go to put My Sadhana back on the sphere"
            : "Drag My Sadhana out to put it back on the sphere"
          : carryNow?.card
          ? target !== null
            ? items[target]?.card && !stacks?.[items[target].id]
              ? `Let go to stack ${carryNow.card.name} with ${items[target].name}`
              : `Let go to add ${carryNow.card.name} to ${items[target]?.name ?? "My Sadhana"}`
            : onStack && carryNow.card.tab === "yoga" && carryNow.card.yoga.flowId
              ? "Carry it onto another flow or a stack, or onto My Sadhana"
              : "Carry it onto My Sadhana"
          : penNow?.moved
          ? target !== null
            ? items[target]?.card
              ? `Let go to edit ${items[target]?.name ?? ""}`
              : `${items[target]?.name ?? "This"} can't be edited here`
            : "Move the pencil onto a circle"
          : isPinned
            ? PINNED_TAPS
              ? "Tap a circle to bring it forward, again to open it · hold a circle and drop it on My Sadhana · double-tap My Sadhana to open · hold it and drag it out to release"
              : "Turn the sphere · hold a circle and drop it on My Sadhana · double-tap to open · hold My Sadhana and drag it out to release"
            : `Drag to turn · tap a circle to bring it forward · tap the centre to begin · tap My Sadhana to keep it at the centre · ${
                onStack ? "hold a flow and drop it on another to stack them · " : ""
              }drag the pencil onto a circle to edit`}
      </Text>
    </View>
  );
}

const flowCount = (n: number): string => `${n} ${n === 1 ? "flow" : "flows"}`;

/** My Sadhana's detail line: how much of the list is done today. */
function mineDetail(done: readonly boolean[]): string {
  if (done.length === 0) return "Your practice list";
  const n = done.filter(Boolean).length;
  return n === done.length ? "All done today" : `${n} of ${done.length} done`;
}

/**
 * What My Sadhana or a stack holds: one small circle per item around the rim, clockwise
 * from the top, with its 2–3 letter tag in its discipline's colour; filled
 * once done today. Big enough to read on the circle at the centre; far back
 * on the sphere, where the circle is small, they are plain dots.
 */
function RimTags({
  size,
  items,
  ink,
}: {
  size: number;
  items: readonly RimItem[];
  ink: string;
}) {
  if (items.length === 0) return null;
  // As big as fits: a seventh of the circle, but never so big that they overlap.
  const around = Math.PI * (size - size * 0.16);
  const d = Math.max(5, Math.min(size * 0.15, (around / items.length) * 0.86));
  const r = size / 2 - d * 0.7;
  const lettered = d >= 18;
  return (
    <>
      {items.map((x, i) => {
        const a = (i / items.length) * Math.PI * 2 - Math.PI / 2;
        const color = DISCIPLINE_COLORS[x.kind];
        return (
          <View
            key={i}
            style={{
              position: "absolute",
              left: size / 2 + r * Math.cos(a) - d / 2,
              top: size / 2 + r * Math.sin(a) - d / 2,
              width: d,
              height: d,
              borderRadius: d / 2,
              borderWidth: Math.max(1, d * 0.06),
              borderColor: color,
              backgroundColor: x.done ? color : withAlpha(ink, 0.88),
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            {lettered ? (
              <Text
                style={{ color: x.done ? ink : color, fontSize: d * 0.36, fontWeight: "700" }}
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.7}
              >
                {x.tag}
              </Text>
            ) : null}
          </View>
        );
      })}
    </>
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
