/**
 * Pose rig v2 — one code-drawn body that every yoga pose shares.
 *
 * The body is a small 3D skeleton seen through a camera, so one pose can be drawn from the
 * front, the side or three-quarter, and foreshortening comes for free. A pose is data:
 *   { root: [x, y, z],                 pelvis position
 *     d: { <bone>: [x, y, z], ... },   unit direction of each bone
 *     hips: [x, y, z], shoulders: [x, y, z],   unit vectors, side a → side b
 *     view: { yaw, pitch },            degrees; the camera this pose is drawn from
 *     grounded: true,
 *     kneel: true }                    optional: full thighs over folded shins, and shoulders filled in for side bends
 * World axes: x right, y DOWN, z toward the viewer (at yaw 0).
 * Bone lengths and body thickness live in BODY, so all poses share one body.
 *
 * Canvas: 200 × 200 units, floor at y = 190. Dependency-free and pure, to port to the app.
 */
(function (global) {
  "use strict";

  const CANVAS = 200, FLOOR = 190;
  const FRAME = [-8, -16, 216, 216];                               // the drawn area, with room for raised arms

  // Proportions measured from Jarvis's front-view video (2026-12-22), scaled to a ~182-unit reach
  // in the headstand. Limb thickness is about 5% slimmer than measured, to stay clear when small.
  const BODY = {
    len: { spine1: 25.5, spine2: 27.5, neck: 8.5, upperarm: 30, forearm: 26, hand: 12,
           thigh: 41, shin: 43, foot: 14 },
    hipHalf: 8, shoulderHalf: 14.5,
    head: { long: 11.5, wide: 8.4, deep: 9.8 },
    // [position along the part 0..1, radius]
    leg: [[0, 9.3], [0.12, 8.9], [0.28, 7.4], [0.43, 5.9], [0.5, 5.2], [0.6, 5.5], [0.67, 5.2], [0.87, 3.2], [1, 2.9]],
    arm: [[0, 5.4], [0.15, 5], [0.42, 4.1], [0.52, 3.9], [0.62, 4], [0.9, 2.9], [1, 2.6]],
    // [position up the spine 0..1, half-width, half-depth]
    torso: [[0, 15, 9.8], [0.14, 15.6, 9.6], [0.4, 14.6, 8.6], [0.68, 15.8, 9.4], [0.88, 15.4, 8], [1, 8.5, 5.8]],
  };

  // bone → [parent joint, child joint, length key]
  const BONES = {
    spine1: ["pelvis", "chest", "spine1"],
    spine2: ["chest", "shoulder", "spine2"],
    head: ["shoulder", "headBase", "neck"],
  };
  for (const s of ["a", "b"]) Object.assign(BONES, {
    [`uarm_${s}`]: [`shoulder_${s}`, `elbow_${s}`, "upperarm"],
    [`farm_${s}`]: [`elbow_${s}`, `wrist_${s}`, "forearm"],
    [`hand_${s}`]: [`wrist_${s}`, `fingers_${s}`, "hand"],
    [`thigh_${s}`]: [`hip_${s}`, `knee_${s}`, "thigh"],
    [`shin_${s}`]: [`knee_${s}`, `ankle_${s}`, "shin"],
    [`foot_${s}`]: [`ankle_${s}`, `toes_${s}`, "foot"],
  });
  const BONE_ORDER = Object.keys(BONES);
  const JOINT_BONE = {};
  for (const b of BONE_ORDER) JOINT_BONE[BONES[b][1]] = b;
  JOINT_BONE.head = "head";

  // ── vectors ───────────────────────────────────────────────────────────────
  const rad = d => (d * Math.PI) / 180;
  const add = (p, v, s = 1) => [p[0] + v[0] * s, p[1] + v[1] * s, p[2] + v[2] * s];
  const sub = (p, q) => add(p, q, -1);
  const dot = (p, q) => p[0] * q[0] + p[1] * q[1] + p[2] * q[2];
  const cross = (p, q) => [p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]];
  const mag = p => Math.hypot(p[0], p[1], p[2]);
  const unit = (p, fallback = [1, 0, 0]) => { const m = mag(p); return m < 1e-6 ? fallback.slice() : [p[0] / m, p[1] / m, p[2] / m]; };
  const lerp = (a, b, t) => a + (b - a) * t;
  const mix = (p, q, t) => [lerp(p[0], q[0], t), lerp(p[1], q[1], t), lerp(p[2], q[2], t)];
  const perp = (v, axis) => add(v, axis, -dot(v, axis));          // part of v square to a unit axis
  function slerp(p, q, t) {
    const c = Math.max(-1, Math.min(1, dot(p, q))), w = Math.acos(c);
    if (w < 1e-4) return unit(mix(p, q, t));
    if (Math.PI - w < 1e-3) q = unit(add(q, [0.02, 0, 0.02]));
    const w2 = Math.acos(Math.max(-1, Math.min(1, dot(p, q)))), s = Math.sin(w2);
    return unit(add([0, 0, 0].map((_, i) => p[i] * Math.sin((1 - t) * w2) / s), q, Math.sin(t * w2) / s));
  }

  // ── camera ────────────────────────────────────────────────────────────────
  const viewOf = pose => pose.view || { yaw: 0, pitch: 0 };
  function toCam(v, view) {                                        // rotate a vector
    const y = rad(view.yaw || 0), p = rad(view.pitch || 0);
    const x1 = v[0] * Math.cos(y) + v[2] * Math.sin(y), z1 = -v[0] * Math.sin(y) + v[2] * Math.cos(y);
    return [x1, v[1] * Math.cos(p) + z1 * Math.sin(p), -v[1] * Math.sin(p) + z1 * Math.cos(p)];
  }
  function fromCam(c, view) {
    const y = rad(view.yaw || 0), p = rad(view.pitch || 0);
    const v1 = c[1] * Math.cos(p) - c[2] * Math.sin(p), z1 = c[1] * Math.sin(p) + c[2] * Math.cos(p);
    return [c[0] * Math.cos(y) - z1 * Math.sin(y), v1, c[0] * Math.sin(y) + z1 * Math.cos(y)];
  }
  const PIVOT = [100, FLOOR, 0];                                   // the camera turns about the mat
  const project = (pt, view) => add(PIVOT, toCam(sub(pt, PIVOT), view));

  // ── forward kinematics (world) ────────────────────────────────────────────
  function solve(pose) {
    const J = { pelvis: pose.root.slice() };
    for (const b of ["spine1", "spine2", "head"]) J[BONES[b][1]] = add(J[BONES[b][0]], pose.d[b], BODY.len[BONES[b][2]]);
    J.head = add(J.headBase, pose.d.head, BODY.head.long * 0.85);
    for (const [s, sign] of [["a", -1], ["b", 1]]) {
      J[`hip_${s}`] = add(J.pelvis, pose.hips, sign * BODY.hipHalf);
      J[`shoulder_${s}`] = add(J.shoulder, pose.shoulders, sign * BODY.shoulderHalf);
    }
    for (const b of BONE_ORDER.slice(3)) J[BONES[b][1]] = add(J[BONES[b][0]], pose.d[b], BODY.len[BONES[b][2]]);
    if (pose.grounded !== false) {
      const dy = FLOOR - lowest(J);
      for (const k in J) J[k][1] += dy;
    }
    return J;
  }
  const JOINT_R = { toes: 1.8, ankle: 4.6, fingers: 1.6, wrist: 2.3, knee: 4.8, elbow: 3.4 };
  function lowest(J) {
    let y = J.head[1] + BODY.head.long;
    for (const k in JOINT_R) for (const s of ["a", "b"]) y = Math.max(y, J[`${k}_${s}`][1] + JOINT_R[k]);
    return y;
  }

  // ── shape: swept ellipsoids, projected ────────────────────────────────────
  const N = 22, DIRS = Array.from({ length: N }, (_, i) => [Math.cos(2 * Math.PI * i / N), Math.sin(2 * Math.PI * i / N)]);
  // outline points of an ellipsoid with camera-space axis vectors
  function blob(c, axes) {
    return DIRS.map(n => {
      const k = axes.map(a => a[0] * n[0] + a[1] * n[1]);
      const h = Math.hypot(...k) || 1e-6;
      return [c[0] + axes.reduce((s, a, i) => s + a[0] * k[i], 0) / h, c[1] + axes.reduce((s, a, i) => s + a[1] * k[i], 0) / h];
    });
  }
  const ball = (c, r) => DIRS.map(n => [c[0] + n[0] * r, c[1] + n[1] * r]);
  function hull(pts) {                                             // always the same winding
    const P = pts.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    const half = list => {
      const h = [];
      for (const p of list) {
        while (h.length > 1) {
          const [a, b] = h.slice(-2);
          if ((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]) > 1e-9) break;
          h.pop();
        }
        h.push(p);
      }
      h.pop(); return h;
    };
    return half(P).concat(half(P.reverse()));
  }
  const poly = pts => "M" + pts.map(p => `${p[0].toFixed(1)},${p[1].toFixed(1)}`).join("L") + "Z";
  const sweep = rings => rings.slice(1).map((r, i) => poly(hull(rings[i].concat(r)))).join("");
  function profile(table, t) {
    let i = 1; while (i < table.length - 1 && t > table[i][0]) i++;
    const A = table[i - 1], B = table[i], u = Math.max(0, Math.min(1, (t - A[0]) / (B[0] - A[0])));
    const e = u * u * (3 - 2 * u);
    return A.slice(1).map((v, k) => lerp(v, B[k + 1], e));
  }
  // centre line of a two-bone limb with a softened middle joint
  function bend(p, q, r, t) {
    const c = 0.14;
    const at = u => u <= 0.5 ? mix(p, q, u * 2) : mix(q, r, u * 2 - 1);
    if (t <= 0.5 - c || t >= 0.5 + c) return at(t);
    const u = (t - 0.5 + c) / (2 * c), A = at(0.5 - c), B = at(0.5 + c);
    return mix(mix(A, q, u), mix(q, B, u), u);
  }

  function limb(C, s, kind) {
    const leg = kind === "leg";
    const [p, q, r, e] = (leg ? ["hip", "knee", "ankle", "toes"] : ["shoulder", "elbow", "wrist", "fingers"]).map(k => C[`${k}_${s}`]);
    const rings = [], slim = [], n = 18;
    for (let i = 0; i <= n; i++) {
      const c = bend(p, q, r, i / n), w = profile(leg ? BODY.leg : BODY.arm, i / n)[0];
      rings.push(ball(c, w)); slim.push(ball(c, w * Math.min(1, 0.55 + i * 0.09)));   // slim: tapered at the hip
    }
    let end;
    if (leg) {
      const f = unit(sub(e, r)), shin = unit(sub(r, q)), heel = add(add(r, f, -2.6), unit(perp(shin, f), shin), 1.6);
      end = sweep([ball(r, 2.9), ball(heel, 2.7), ball(mix(heel, e, 0.62), 2.5), ball(e, 1.8)]) + poly(hull(ball(r, 2.9).concat(ball(mix(r, e, 0.6), 2.3))));
    } else {
      end = sweep([ball(r, 2.3), ball(mix(r, e, 0.4), 2.9), ball(e, 1.6)]);
    }
    // the separating line starts below the hip or shoulder, so limbs grow out of the torso
    return { d: sweep(rings) + end, below: sweep(leg ? slim : rings) + end, edge: sweep(rings.slice(leg ? 5 : 4)) + end, z: (p[2] + 2 * q[2] + 2 * r[2]) / 5 };
  }

  function torso(pose, C, view) {
    const d1 = toCam(pose.d.spine1, view), d2 = toCam(pose.d.spine2, view), dm = unit(add(d1, d2), d2);
    const hips = toCam(pose.hips, view), sh = toCam(pose.shoulders, view);
    const herm = (p, q, a, b, L, t) => {
      const t2 = t * t, t3 = t2 * t, k = [2 * t3 - 3 * t2 + 1, t3 - 2 * t2 + t, -2 * t3 + 3 * t2, t3 - t2];
      return [0, 1, 2].map(i => k[0] * p[i] + k[1] * a[i] * L + k[2] * q[i] + k[3] * b[i] * L);
    };
    const rings = [], n = 16;
    for (let i = 0; i <= n; i++) {
      const t = i / n, low = t < 0.5, u = low ? t * 2 : t * 2 - 1;
      const c = low ? herm(C.pelvis, C.chest, d1, dm, BODY.len.spine1, u) : herm(C.chest, C.shoulder, dm, d2, BODY.len.spine2, u);
      const tan = low ? slerp(d1, dm, u) : slerp(dm, d2, u);
      const across = unit(perp(mix(hips, sh, t), tan)), front = cross(tan, across);
      const [w, dp] = profile(BODY.torso, t);
      const cap = i === 0 || i === n ? 5 : 3;
      rings.push(blob(c, [across.map(v => v * w), front.map(v => v * dp), tan.map(v => v * cap)]));
    }
    const h = unit(sub(C.headBase, C.shoulder)), ax = unit(perp(sh, h)), fr = cross(h, ax);
    const H = BODY.head;
    return {
      torso: sweep(rings),
      edge: sweep(rings.slice(5, 14)),                             // no line at the hips or shoulders, where limbs join
      neck: sweep([blob(add(C.shoulder, d2, -2), [ax.map(v => v * 8), fr.map(v => v * 5), h.map(v => v * 2)]), ball(C.headBase, 4.1), ball(C.head, 4)]),
      head: poly(hull(blob(C.head, [ax.map(v => v * H.wide), fr.map(v => v * H.deep), h.map(v => v * H.long)]))),
    };
  }

  // ── props: yoga blocks, boxes standing on the mat ─────────────────────────
  // { id, kind: "block", at: [x, y, z] (centre), size: [x, y, z], o: opacity }. A wood block is
  // 21 x 14 x 7 units (23 x 15 x 7.5 cm); size says which way it stands.
  function propPart(pr, view) {
    const half = pr.size.map(v => v / 2), C = [];
    for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (const sz of [-1, 1])
      C.push(project([pr.at[0] + sx * half[0], pr.at[1] + sy * half[1], pr.at[2] + sz * half[2]], view));
    const top = C.filter((_, i) => ((i >> 1) & 1) === 0);
    // drawn at its back face, so a limb resting on it stays in front
    return { name: pr.id || "block", prop: true, d: poly(hull(C)), top: poly(hull(top)), o: pr.o ?? 1,
             z: project(pr.at, view)[2] - half[2] };
  }

  /** The body as parts, back to front: [{ name, d, z, shade }]; shade 0 = near, 1 = far. Blocks have prop: true. */
  function parts(pose, view = viewOf(pose)) {
    const J = solve(pose), C = {};
    for (const k in J) C[k] = project(J[k], view);
    const T = torso(pose, C, view), mid = (C.pelvis[2] + C.shoulder[2]) / 2;
    const out = [
      { name: "torso", d: T.torso + T.neck, edge: T.edge, z: mid },
      { name: "head", d: T.head, z: C.head[2] },
    ];
    for (const s of ["a", "b"]) for (const k of ["leg", "arm"]) out.push({ name: `${k}_${s}`, ...limb(C, s, k) });
    // a limb is "far" when it sits behind its partner on the other side
    for (const k of ["leg", "arm"]) {
      const A = out.find(p => p.name === `${k}_a`), B = out.find(p => p.name === `${k}_b`), gap = B.z - A.z;
      A.shade = Math.max(0, Math.min(1, (gap - 9) / 7)); B.shade = Math.max(0, Math.min(1, (-gap - 9) / 7));
    }
    if (pose.kneel) for (const s of ["a", "b"]) out[0].d += poly(hull(ball(mix(C.chest, C.shoulder, 0.6), 10).concat(ball(C[`shoulder_${s}`], 5.6))));
    for (const p of out) if (p.below && p.z < mid && !pose.kneel) p.d = p.edge = p.below;   // hidden hip: don't let it peek past the torso
    for (const pr of pose.props || []) if ((pr.o ?? 1) > 0.01) out.push(propPart(pr, view));
    return out.sort((p, q) => p.z - q.z);
  }

  /** A square viewBox that fits the drawn figure, for showing a pose on its own. */
  function bounds(pose, view = viewOf(pose), pad = 6) {
    const n = parts(pose, view).map(p => p.d).join("").match(/-?[\d.]+/g).map(Number);
    let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
    for (let i = 0; i < n.length; i += 2) { x0 = Math.min(x0, n[i]); x1 = Math.max(x1, n[i]); y0 = Math.min(y0, n[i + 1]); y1 = Math.max(y1, n[i + 1]); }
    const side = Math.max(x1 - x0, y1 - y0) + pad * 2;
    return [(x0 + x1 - side) / 2, y1 + pad - side, side, side].map(v => +v.toFixed(1));
  }

  const hex = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16));
  const tint = (c, bg, t) => { const A = hex(c), B = hex(bg); return "#" + A.map((v, i) => Math.round(lerp(v, B[i], t)).toString(16).padStart(2, "0")).join(""); };

  /**
   * SVG markup. opts: { color, back, farShade, gap, view, bg, floor, underlay, opacity, joints, size, fit, props, propColor }
   * props: false leaves the blocks out; propColor: their colour (default: the body colour, dimmed).
   * back: the colour behind the figure; gap: width of the line that separates overlapping parts.
   */
  function render(pose, opts = {}) {
    const color = opts.color || "#CDDC39", back = opts.back || "#080B0c";
    const view = opts.view || viewOf(pose), gap = opts.gap ?? 1.3, far = opts.farShade ?? 0.45;
    const size = opts.size ? ` width="${opts.size}" height="${opts.size}"` : "";
    const box = opts.fit ? bounds(pose, view) : FRAME;
    let s = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${box.join(" ")}"${size}>`;
    if (opts.bg) s += `<rect x="${box[0]}" y="${box[1]}" width="${box[2]}" height="${box[3]}" fill="${opts.bg}"/>`;
    if (opts.underlay) s += opts.underlay;
    if (opts.floor) s += `<line x1="0" y1="${FLOOR}" x2="${CANVAS}" y2="${FLOOR}" stroke="#333" stroke-width="0.6"/>`;
    s += `<g opacity="${opts.opacity ?? 1}" stroke-linejoin="round">`;
    for (const p of parts(pose, view)) {
      if (p.prop && opts.props === false) continue;
      const op = p.o < 1 ? ` opacity="${p.o.toFixed(2)}"` : "";
      if (gap) s += `<path d="${p.edge || p.d}" fill="${back}" stroke="${back}" stroke-width="${gap * 2}"${op}/>`;
      if (p.prop) {
        const pc = opts.propColor || color;
        s += `<path d="${p.d}" fill="${tint(pc, back, 0.72)}"${op}/><path d="${p.top}" fill="${tint(pc, back, 0.6)}"${op}/>`;
      } else s += `<path d="${p.d}" fill="${tint(color, back, (p.shade || 0) * far)}"/>`;
    }
    s += `</g>`;
    if (opts.joints) {
      const J = solve(pose);
      for (const k of Object.keys(J)) {
        if (k === "headBase") continue;
        const c = project(J[k], view), on = k === opts.selected;
        s += `<circle class="joint" data-j="${k}" cx="${c[0].toFixed(2)}" cy="${c[1].toFixed(2)}" r="${on ? 3.2 : 2.3}"` +
             ` fill="${on ? "#40c4ff" : "#ff5252"}" stroke="#fff" stroke-width="0.6"/>`;
      }
    }
    return s + `</svg>`;
  }

  // ── editing ───────────────────────────────────────────────────────────────
  const clone = p => JSON.parse(JSON.stringify(p));

  /**
   * Pose with the joint moved toward canvas point p. A bone keeps its length: pulling a joint
   * in toward its parent turns the bone toward or away from the viewer.
   */
  function dragJoint(pose, joint, p, view = viewOf(pose)) {
    const out = clone(pose), J = solve(pose);
    if (joint === "pelvis") {
      const c = project(J.pelvis, view);
      out.root = add(pose.root, fromCam([p[0] - c[0], p[1] - c[1], 0], view));
      return out;
    }
    const pair = joint.match(/^(hip|shoulder)_([ab])$/);
    let from, L, old, put;
    if (pair) {
      const key = pair[1] === "hip" ? "hips" : "shoulders", sign = pair[2] === "a" ? -1 : 1;
      from = J[pair[1] === "hip" ? "pelvis" : "shoulder"]; L = BODY[pair[1] + "Half"];
      old = pose[key].map(v => v * sign); put = v => { out[key] = v.map(x => x * sign); };
    } else {
      const bone = JOINT_BONE[joint];
      if (!bone) return out;
      from = J[BONES[bone][0]];
      L = joint === "head" ? BODY.len.neck + BODY.head.long * 0.85 : BODY.len[BONES[bone][2]];
      old = pose.d[bone]; put = v => { out.d[bone] = v; };
    }
    const c = project(from, view), dx = (p[0] - c[0]) / L, dy = (p[1] - c[1]) / L, r = Math.hypot(dx, dy);
    const side = toCam(old, view)[2] < 0 ? -1 : 1;
    put(unit(fromCam(r >= 1 ? [dx, dy, 0] : [dx, dy, side * Math.sqrt(1 - r * r)], view)));
    return out;
  }
  /** Mirror the bone above a joint in depth: toward the viewer ↔ away. */
  function flipDepth(pose, joint, view = viewOf(pose)) {
    const out = clone(pose), flip = v => { const c = toCam(v, view); return fromCam([c[0], c[1], -c[2]], view); };
    if (/^hip_/.test(joint)) out.hips = flip(pose.hips);
    else if (/^shoulder_/.test(joint)) out.shoulders = flip(pose.shoulders);
    else if (JOINT_BONE[joint]) out.d[JOINT_BONE[joint]] = flip(pose.d[JOINT_BONE[joint]]);
    return out;
  }
  /** Turn one bone by degrees: in the picture plane, or in depth. */
  function turn(pose, bone, degrees, depth, view = viewOf(pose)) {
    const out = clone(pose), c = toCam(pose.d[bone], view), t = rad(degrees);
    if (depth) {
      const r = Math.hypot(c[0], c[1]) || 1e-6, a = Math.atan2(c[2], r) + t;
      out.d[bone] = unit(fromCam([c[0] / r * Math.cos(a), c[1] / r * Math.cos(a), Math.sin(a)], view));
    } else out.d[bone] = unit(fromCam([c[0] * Math.cos(t) - c[1] * Math.sin(t), c[0] * Math.sin(t) + c[1] * Math.cos(t), c[2]], view));
    return out;
  }

  // ── inverse kinematics: put an ankle or wrist on a world point ────────────
  function ik(P, end, goal, pole) {
    const s = end.slice(-1), leg = end.startsWith("ankle");
    const [b1, b2] = leg ? [`thigh_${s}`, `shin_${s}`] : [`uarm_${s}`, `farm_${s}`];
    const l1 = BODY.len[BONES[b1][2]], l2 = BODY.len[BONES[b2][2]];
    const base = solve(P)[BONES[b1][0]], line = sub(goal, base), u = unit(line);
    const d = Math.max(Math.abs(l1 - l2) + 0.01, Math.min(mag(line), l1 + l2 - 0.01));
    const cosA = Math.max(-1, Math.min(1, (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d)));
    const side = unit(perp(pole || sub(P.d[b1], P.d[b2]), u), unit(perp([0.1, 0, 1], u)));
    P.d[b1] = unit(add(u.map(v => v * cosA), side, Math.sqrt(1 - cosA * cosA)));
    P.d[b2] = unit(sub(add(base, u, d), add(base, P.d[b1], l1)));
    return P;
  }

  // ── blending ──────────────────────────────────────────────────────────────
  const ease = t => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);
  /**
   * Pose between A and B at t (0..1). opts.pins: limb ends that stay planted;
   * opts.anchor: one joint held steady by moving the whole body.
   */
  function blend(A, B, t, opts = {}) {
    const e = opts.linear ? t : ease(t), va = viewOf(A), vb = viewOf(B), JA = solve(A), JB = solve(B);
    const P = { root: mix(JA.pelvis, JB.pelvis, e), d: {}, hips: slerp(A.hips, B.hips, e), shoulders: slerp(A.shoulders, B.shoulders, e),
                view: { yaw: lerp(va.yaw, vb.yaw, e), pitch: lerp(va.pitch, vb.pitch, e) }, grounded: false };
    for (const b of BONE_ORDER) P.d[b] = slerp(A.d[b], B.d[b], e);
    const goal = j => mix(JA[j], JB[j], e);
    if (opts.anchor) P.root = add(P.root, sub(goal(opts.anchor), solve(P)[opts.anchor]));
    const plant = () => { for (const pin of opts.pins || []) ik(P, pin, goal(pin)); };
    plant();
    const over = lowest(solve(P)) - FLOOR;
    if (over > 0.01) { P.root = add(P.root, [0, -over, 0]); plant(); }
    // blocks in both poses slide; a block in only one fades in or out
    const pa = {}, pb = {}, props = [];
    for (const p of A.props || []) pa[p.id] = p;
    for (const p of B.props || []) pb[p.id] = p;
    for (const id of new Set([...Object.keys(pa), ...Object.keys(pb)])) {
      const a = pa[id], b = pb[id];
      if (a && b) props.push({ ...b, at: mix(a.at, b.at, e), o: lerp(a.o ?? 1, b.o ?? 1, e) });
      else if (a) props.push({ ...a, o: (a.o ?? 1) * (1 - e) });
      else props.push({ ...b, o: (b.o ?? 1) * e });
    }
    if (props.length) P.props = props;
    return P;
  }

  global.Rig = { FRAME, CANVAS, FLOOR, BODY, BONES, BONE_ORDER, solve, project, viewOf, parts, bounds, render, dragJoint, flipDepth, turn, ik, blend, clone, ease, unit };
})(typeof window !== "undefined" ? window : globalThis);
