/**
 * The Sadhana sphere: practices as circles on a slowly turning globe.
 *
 * Pure geometry, no React. The screen keeps a rotation matrix `R`, turns it
 * by drag, momentum, drift or a glide-to-centre, and calls `layoutOrbs` each
 * frame to get where every circle sits on screen and how big it is.
 *
 * Coordinates: x right, y down (screen), z towards the viewer. A point with
 * z = 1 after rotation is dead centre and nearest.
 */

export type Vec3 = [number, number, number];
export type Mat3 = [Vec3, Vec3, Vec3];

export const IDENTITY: Mat3 = [
  [1, 0, 0],
  [0, 1, 0],
  [0, 0, 1],
];

/** Rotation by `angle` radians about the unit vector `axis`. */
export function rotation(axis: Vec3, angle: number): Mat3 {
  const [x, y, z] = axis;
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  const t = 1 - c;
  return [
    [t * x * x + c, t * x * y - s * z, t * x * z + s * y],
    [t * x * y + s * z, t * y * y + c, t * y * z - s * x],
    [t * x * z - s * y, t * y * z + s * x, t * z * z + c],
  ];
}

export function mul(A: Mat3, B: Mat3): Mat3 {
  const R: Mat3 = [
    [0, 0, 0],
    [0, 0, 0],
    [0, 0, 0],
  ];
  for (let i = 0; i < 3; i++)
    for (let j = 0; j < 3; j++) R[i][j] = A[i][0] * B[0][j] + A[i][1] * B[1][j] + A[i][2] * B[2][j];
  return R;
}

export function apply(R: Mat3, p: Vec3): Vec3 {
  return [
    R[0][0] * p[0] + R[0][1] * p[1] + R[0][2] * p[2],
    R[1][0] * p[0] + R[1][1] * p[1] + R[1][2] * p[2],
    R[2][0] * p[0] + R[2][1] * p[1] + R[2][2] * p[2],
  ];
}

/**
 * Turn the globe as a finger moving (dx, dy) radians would: sideways about
 * the vertical axis, up/down about the horizontal one.
 */
export function spin(R: Mat3, dx: number, dy: number): Mat3 {
  return mul(rotation([1, 0, 0], -dy), mul(rotation([0, 1, 0], dx), R));
}

/** Points spread evenly over the unit sphere (Fibonacci lattice). The first is nearest the top. */
export function fibonacciPoints(n: number): Vec3[] {
  const golden = Math.PI * (3 - Math.sqrt(5));
  return Array.from({ length: n }, (_, i) => {
    const y = n === 1 ? 0 : 1 - (2 * (i + 0.5)) / n;
    const r = Math.sqrt(1 - y * y);
    const phi = i * golden;
    return [Math.cos(phi) * r, y, Math.sin(phi) * r] as Vec3;
  });
}

/**
 * Where `n` circles sit on the globe. Many cover the whole sphere; a few are
 * kept together on the front of it, so the others stay in view beside the
 * centre one instead of hiding round the back. The first point is nearest
 * dead centre.
 */
export function spherePoints(n: number): Vec3[] {
  const cap = Math.min(Math.PI, 0.4 * Math.PI * Math.sqrt(n / 3));
  if (cap >= Math.PI) return fibonacciPoints(n);
  const golden = Math.PI * (3 - Math.sqrt(5));
  const span = 1 - Math.cos(cap);
  return Array.from({ length: n }, (_, i) => {
    const z = 1 - (span * (i + 0.5)) / n;
    const r = Math.sqrt(1 - z * z);
    const phi = i * golden;
    return [Math.cos(phi) * r, Math.sin(phi) * r, z] as Vec3;
  });
}

/** The circle nearest the viewer under `R`, and how near (z, 1 = dead centre). */
export function nearestToFront(R: Mat3, points: Vec3[]): { index: number; z: number } {
  let index = -1;
  let z = -2;
  points.forEach((p, i) => {
    const v = apply(R, p);
    if (v[2] > z) {
      z = v[2];
      index = i;
    }
  });
  return { index, z };
}

/** Below this, the drift has turned every circle away: glide the nearest back. */
export const RECENTRE_Z = 0.35;

/** How long the sphere drifts, after you arrive or touch it, before it settles. */
export const SETTLE_MS = 60_000;

/** Whether the drift has run its time and the sphere should settle. */
export function shouldSettle(sinceWakeMs: number): boolean {
  return sinceWakeMs >= SETTLE_MS;
}

/**
 * The circle the sphere opens and settles on: the most-practised card.
 * `days[i]` is that circle's practice days, or null for one that is not a
 * card (Goals), which is never chosen. Ties go to the first. -1 if none.
 */
export function mostPractised(days: readonly (number | null)[]): number {
  let best = -1;
  days.forEach((d, i) => {
    if (d !== null && (best < 0 || d > (days[best] as number))) best = i;
  });
  return best;
}

/** How far (radians) the point `p` sits from dead centre under `R`. */
export function angleFromFront(R: Mat3, p: Vec3): number {
  const v = apply(R, p);
  return Math.acos(Math.max(-1, Math.min(1, v[2])));
}

/**
 * One frame of gliding `p` towards dead centre. Covers a share of the
 * remaining angle each frame (eases out); `done` once it is there.
 */
export function glideStep(R: Mat3, p: Vec3, dt: number): { R: Mat3; done: boolean } {
  const v = apply(R, p);
  const ang = Math.acos(Math.max(-1, Math.min(1, v[2])));
  if (ang < 0.003) return { R, done: true };
  // Axis = v × front, front = (0, 0, 1). Turning about it carries v to the front.
  let ax: Vec3 = [v[1], -v[0], 0];
  const n = Math.hypot(ax[0], ax[1]);
  // Exactly behind: any axis in the screen plane will do.
  ax = n < 1e-6 ? [0, 1, 0] : [ax[0] / n, ax[1] / n, 0];
  return { R: mul(rotation(ax, ang * Math.min(1, dt * 5)), R), done: false };
}

/** Sphere radius for `count` circles on a stage `width` wide: a few sit close, many bleed off the edges. */
export function sphereRadius(count: number, width: number): number {
  return width * Math.max(0.46, Math.min(0.74, 0.2 * Math.sqrt(count)));
}

/** Circle diameter before depth and centre boost, on a 390-wide screen. Grows with practice days. */
export function baseSize(days: number, span: number): number {
  const share = span > 0 ? Math.max(0, Math.min(1, days / span)) : 0;
  return 66 + 72 * Math.sqrt(share);
}

export interface Orb {
  index: number;
  x: number;
  y: number;
  size: number;
  /** 0 = far side, 1 = nearest. */
  depth: number;
  opacity: number;
  /** The circle at dead centre: tapping it begins the practice. */
  centred: boolean;
}

export interface Stage {
  cx: number;
  cy: number;
  rad: number;
  /** Screen width / 390, so sizes match the mockup on any phone. */
  scale: number;
}

/** Depth below which a circle is too far back to tap. */
export const MIN_TAP_DEPTH = 0.4;
const CENTRED_Z = 0.93; // within about 21° of dead centre

/**
 * Where each circle sits this frame, painted back to front. `bases` are the
 * unscaled `baseSize` of each circle. Circles shrink and fade towards the far
 * side and swell near the centre of the screen. `skip` leaves one circle out
 * (My Sadhana while pinned: it is not on the globe, so it can't be the front one).
 */
export function layoutOrbs(R: Mat3, points: Vec3[], bases: number[], stage: Stage, skip = -1): Orb[] {
  let front = -1;
  let bestZ = -2;
  const proj = points.map((p, i) => {
    const v = apply(R, p);
    if (i !== skip && v[2] > bestZ) {
      bestZ = v[2];
      front = i;
    }
    return v;
  });
  return proj
    .map((v, i) => {
      const depth = (v[2] + 1) / 2;
      const x = stage.cx + v[0] * stage.rad;
      const y = stage.cy + v[1] * stage.rad;
      const dc = Math.min(1, Math.hypot(x - stage.cx, y - stage.cy) / stage.rad);
      const boost = 1 + 0.95 * Math.pow(1 - dc, 1.6) * depth;
      const size = bases[i] * stage.scale * (0.3 + 0.7 * depth) * boost;
      return {
        index: i,
        x,
        y,
        size,
        depth,
        opacity: 0.12 + 0.88 * Math.pow(depth, 1.6),
        centred: i === front && v[2] > CENTRED_Z,
      };
    })
    .filter((o) => o.index !== skip)
    .sort((a, b) => a.depth - b.depth);
}

/** The circle under a touch at (x, y): the nearest one that is close enough to tap, else null. */
export function hitTest(orbs: Orb[], x: number, y: number): number | null {
  let best: Orb | null = null;
  for (const o of orbs) {
    if (o.depth < MIN_TAP_DEPTH) continue;
    if (Math.hypot(x - o.x, y - o.y) > o.size / 2) continue;
    if (!best || o.depth > best.depth) best = o;
  }
  return best ? best.index : null;
}

// ── My Sadhana pinned at the centre (canon 19) ───────────────────────────────

/** Two taps on My Sadhana within this many ms are a double-tap: it opens the list. */
export const DOUBLE_TAP_MS = 320;

/** Whether a tap at `nowMs` completes a double-tap with one at `prevMs` (null: none yet). */
export function isDoubleTap(prevMs: number | null, nowMs: number): boolean {
  return prevMs !== null && nowMs - prevMs >= 0 && nowMs - prevMs <= DOUBLE_TAP_MS;
}

/** The size of a circle at dead centre, front of the globe: how big pinned My Sadhana is drawn. */
export function centreSize(base: number, stage: Stage): number {
  return base * stage.scale * 1.95;
}

/**
 * Pinned My Sadhana, held and carried, then let go at (x, y): it comes free
 * (back into the orbit) only when let go outside its own edge.
 */
export function releasesPin(x: number, y: number, stage: Stage, size: number): boolean {
  return Math.hypot(x - stage.cx, y - stage.cy) > size / 2;
}
