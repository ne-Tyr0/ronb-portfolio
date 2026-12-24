// The robot arm's posture: its size on the page, its joints' ranges and servos, where every part is at given joint
// angles, what the parts keep clear of, and the inverse kinematics that put the claw somewhere. No state: the arm that
// moves is rig.ts. Lengths are in u, a size in px that the stage sets. Angles are radians in screen space (y down).
import { CLAW, CLAW_EDGE, FORE, HOUSING, L, LINK, WIDE, clawEdge, type Edge } from './parts';
import { UP, along, basis, clamp, gap, place, smooth, wrap, type Basis, type Vec } from './math';
import { armUnit } from './unit';

/** Joint ranges: the base swings from a little into the wall to well out; the elbow only bends one way, so the arm
 *  cannot flip; the wrist turns most of the way round. */
const LIMITS: readonly (readonly [number, number])[] = [
  [-0.3, 1.85],
  [-0.3, 2.9],
  [0.08, 2.75],
  [-2.1, 2.1],
];
/** The park pose: the base link leaning out from the mount, the upper arm out and a little up. On a wide stage the forearm
 *  and the claw reach out and down past the middle, over the name; on a tall one they hang straight down. */
export const PARK = [0.3, Math.PI / 2 - 0.3 - 0.12, 1.02, 0.12];
/** On a stage nearer square there is less room past the middle: steeper. */
const PARK_MID = [0.42, Math.PI / 2 - 0.42 - 0.3, 1.2, -0.1];
const PARK_TALL = [0.42, Math.PI / 2 - 0.42 - 0.3, 1.62, 0.25];
// Servos, base to wrist: top speed (rad/s) and acceleration (rad/s²), so every move is a trapezoid, as a real
// controller makes it. Each joint also rides on a stiff spring (the arm's give), kicked by acceleration. The pace
// and the give match the arms out of view on Work and the Lab (src/scripts/reach, 2026-12-20, owner: "give the hero
// arm the same feel"): a heavier, slower servo that eases in. The link follows its
// servo on a spring (FLEX 1: exactly a second-order filter of it), so the drawn arm has no step in its push; it gives
// once as it stops and settles (2026-12-23, owner: "not jittery ... smooth while still having that mechanical feel").
export const VMAX = [1.75, 2.4, 3.2, 5.2];
export const AMAX = [6.5, 9, 13, 22];
export const FLEX = 1;
export const OMEGA = 2 * Math.PI * 3;
export const ZETA = 0.7;
// The lowest the claw's hold point goes, u above the bench: its tips just clear it.
export const GRAB = 0.28;
// Inverse kinematics weights: damping, the pull toward a comfortable pose, the claw's angle, the keep-out zones.
const LAMBDA = 0.06;
// What moving each joint costs the solver: the heavy base most, so the shoulder, elbow and wrist do the quick work and
// the base drifts to its lean behind them, slowly enough for its servo to stop in time.
const EFFORT = [10, 2.5, 1, 1];
export const W_ANGLE = 0.5;
const W_KEEP = 6;
export interface Geometry {
  w: number;
  h: number;
  /** The arm's unit, px. */
  u: number;
  /** The sheet's top edge, under the header. */
  top: number;
  /** The bench: the floor of the stage, the screen's bottom edge. */
  bench: number;
  /** The wall's face. */
  wall: number;
  /** The base joint. */
  j0: Vec;
  /** How high any part of the arm may go: the top of the page, or the underside of hardware a page hangs
   *  there (the nav strip's switches), so the arm never passes through it. */
  ceil: number;
  /** Where that hardware begins, px from the left: short of it the page is open up to its top edge. */
  hang: number;
  /** RON, a solid block on the floor: its top, and its right side. The arm goes over it and round it, never into it; what
   *  is under it is out of reach. Null where there is none. */
  block: Vec | null;
}
/** How high a part of radius m (u) may go at x, px: under the hardware, its underside; short of it, up to the page's top
 *  edge, by a slope RAMP u long, so a part coming out from under it rises instead of popping up. */
const RAMP = 0.9;
/** The solid's edges are met by a part of radius m (u) at P: how far it is clear of the nearer one, px (less than 0:
 *  in it), and the way out. */
function offBlock(c: Vec, P: Vec, r: number): { d: number; n: Vec } {
  const dx = P.x - c.x;
  const dy = c.y - P.y;
  // Off its corner; else over its top or past its side, whichever is nearer out.
  if (dx > 0 && dy > 0) {
    const l = Math.hypot(dx, dy) || 1;
    return { d: l - r, n: { x: dx / l, y: -dy / l } };
  }
  return dx > dy ? { d: dx - r, n: { x: 1, y: 0 } } : { d: dy - r, n: { x: 0, y: -1 } };
}
const roof = (g: Geometry, x: number, m: number): number => {
  const open = Math.min(g.ceil, g.top);
  return open + (g.ceil - open) * clamp((x + m * g.u - g.hang) / (RAMP * g.u) + 1, 0, 1);
};
/** How far down the stage the arm is mounted. */
const MOUNT = 0.49;
/** On an upright stage: how far its elbow is over the base as it parks, and its claw's tips under it, u. */
const OVER = 2.2;
const UNDER = 1.12;
/** clear: on an upright stage, the foot of what is written over the arm and the top of the line the claw hangs down to,
 *  beside RON; it stands midway between them. */
export function geometry(w: number, h: number, top: number, bench: number, ceil = 0, hang = 0, block: Vec | null = null, clear: readonly [number, number] | null = null): Geometry {
  const u = armUnit(w, Math.max(1, bench - top));
  const y = clear ? (clear[0] + clear[1]) / 2 + ((OVER - UNDER) / 2) * u : top + (bench - top) * MOUNT;
  return { w, h, u, top, bench, wall: 0, j0: { x: 0.95 * u, y: Math.round(y) }, ceil, hang, block };
}
/** The way the claw should point at t, with the shoulder at j1: straight down near the bench; out at
 *  far or high targets, so the arm reaches with it. Blended as directions, never as raw angles, so it never swings the long way
 *  round. */
export function toolAngle(g: Geometry, t: Vec, j1: Vec): number {
  const { u, bench, top } = g;
  const dx = t.x - j1.x;
  const dy = t.y - j1.y;
  const d = Math.hypot(dx, dy) || 1;
  const far = smooth(0.55, 0.95, d / ((L.upper + L.fore + CLAW.hold) * u));
  const high = smooth(top + 1.3 * u, top + 0.3 * u, t.y);
  const low = smooth(bench - 1.8 * u, bench - 0.8 * u, t.y);
  const s = Math.max(far, high) * (1 - low);
  return Math.atan2(1 - s + s * (dy / d), s * (dx / d + 0.2));
}
/** How far the base leans for a target: a little toward it, as an arm turns at the shoulder to reach. */
export function restLean(g: Geometry, t: Vec): number {
  return clamp(0.45 * wrap(Math.atan2(t.y - g.j0.y, t.x - g.j0.x) - UP), -0.2, 1.4);
}
/** The arm at joint angles q. */
export function fkq(g: Geometry, q: readonly number[]): Pose {
  const { u, j0 } = g;
  const a0 = UP + q[0];
  const a1 = a0 + q[1];
  const a2 = a1 + q[2];
  const a3 = a2 + q[3];
  const j1 = along(j0, L.base * u, a0);
  const j2 = along(j1, L.upper * u, a1);
  const j3 = along(j2, L.fore * u, a2);
  return { q: [...q], a: [a0, a1, a2, a3], j: [j0, j1, j2, j3], tcp: along(j3, CLAW.hold * u, a3) };
}
/** The park pose for g: PARK, or, where hardware hangs low over the sheet (see Geometry.ceil) and the elbow would be
 *  up in it, the nearest pose with the upper arm lowered and the elbow bent to match, so the arm clears it and the
 *  bench, and the claw still points the same way. */
export function parkPose(g: Geometry): number[] {
  const park = g.w < g.h ? PARK_TALL : g.w < 1.45 * g.h ? PARK_MID : PARK;
  if (clearOf(g, fkq(g, park), -0.02)) return [...park];
  let best: number[] | null = null;
  let least = Infinity;
  for (let k1 = 0.02; k1 <= 0.8; k1 += 0.02) {
    for (let k2 = -0.8; k2 <= 0.8; k2 += 0.02) {
      const cost = k1 * k1 + k2 * k2;
      if (cost >= least) continue;
      const q = [park[0]!, park[1]! + k1, park[2]! + k2, park[3]! - k1 - k2];
      if (q.some((v, i) => v < LIMITS[i][0] || v > LIMITS[i][1])) continue;
      if (!clearOf(g, fkq(g, q), -0.02)) continue;
      best = q;
      least = cost;
    }
  }
  return best ?? [...park];
}
/** A point that keeps clear: where it is, the last joint that moves it, its radius (u), and what it keeps clear of. */
interface Keep {
  P: Vec;
  k: number;
  m: number;
  floor: boolean;
  top: boolean;
  wall: boolean;
  /** The page's right edge. */
  right: boolean;
  /** The arm's own base: the housing at J0. */
  base: boolean;
  /** The solid block (Geometry.block). */
  solid: boolean;
}
/** How far the arm keeps from the middle of its own base, u: the base housing and a little room. */
const BASE_R = HOUSING[0].r + 0.04;
/** The claw's farthest edge point from its wrist, u: within this (and BASE_R) of J0 it can touch the base. */
const CLAW_SPAN = CLAW_EDGE.reduce((m, e) => Math.max(m, Math.hypot(e.x, e.y) + e.r), 0);
/** Which edges of the claw keep clear of what: of the bench and the wall (low), and of the top of the page (high). */
interface Edges {
  low: readonly Edge[];
  high: readonly Edge[];
}
/** The index of the edge point that sticks out farthest along (dx, dy), for the claw at angle a. */
function scan(edge: readonly Edge[], a: number, dx: number, dy: number): number {
  const c = Math.cos(a);
  const s = Math.sin(a);
  let best = 0;
  let most = -Infinity;
  for (let i = 0; i < edge.length; i++) {
    const e = edge[i];
    const d = (e.x * c - e.y * s) * dx + (e.x * s + e.y * c) * dy + e.r;
    if (d > most) {
      most = d;
      best = i;
    }
  }
  return best;
}
/** For the fixed sets of edge points the reach maps use, the answer by angle, worked out once (half a degree apart):
 *  the maps ask it some hundred thousand times. */
const BINS = 720;
const tables = new Map<readonly Edge[], Map<string, Uint8Array>>();
/** The edge point that sticks out farthest along (dx, dy), for the claw at angle a: just that one needs checking, so
 *  a claw with many edge points costs no more than one. */
function farthest(edge: readonly Edge[], a: number, dx: number, dy: number): Edge {
  const byDir = tables.get(edge);
  if (!byDir) return edge[scan(edge, a, dx, dy)];
  const key = `${dx},${dy}`;
  let t = byDir.get(key);
  if (!t) {
    t = new Uint8Array(BINS);
    for (let b = 0; b < BINS; b++) t[b] = scan(edge, ((b + 0.5) / BINS) * 2 * Math.PI, dx, dy);
    byDir.set(key, t);
  }
  const turn = a / (2 * Math.PI);
  return edge[t[Math.floor((turn - Math.floor(turn)) * BINS) % BINS]];
}
/** What else keeps clear of the block: the limbs where its corner comes nearest along them, and each of the claw's
 *  jaws where it is deepest in it, or nearest: both, as one may be over it with the other past its side. */
function solids(g: Geometry, p: Pose, b3: Basis, edges: Edges, out: Keep[]): void {
  const { u } = g;
  const c = g.block!;
  const add = (P: Vec, k: number, m: number): void => void out.push({ P, k, m, floor: false, top: false, wall: false, right: false, base: false, solid: true });
  // Where the screen is so low (a phone on its side) that the arm's own mount stands behind it, the shoulder and the
  // upper arm may dip there too: there is no other way to press Kill. The elbow, the forearm and the claw may not.
  const low = g.j0.y + HOUSING[0].r * u > c.y;
  if (!low) add(p.j[1]!, 0, HOUSING[1].r);
  for (const [k, a, b, m] of [[1, p.j[1]!, p.j[2]!, LINK.upper2], [2, p.j[2]!, p.j[3]!, FORE.cuffW], [3, p.j[3]!, p.tcp, CLAW.mountW]] as const) {
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const t = ((c.x - a.x) * dx + (c.y - a.y) * dy) / (dx * dx + dy * dy || 1);
    if (low && k === 1) continue;
    const s = clamp(t, 0, 1);
    add({ x: a.x + dx * s, y: a.y + dy * s }, k, m);
  }
  if (gap(p.j[3]!, c) > (CLAW_SPAN + 1) * u && offBlock(c, p.j[3]!, 0).d > (CLAW_SPAN + 1) * u) return;
  for (const jaw of [-1, 1]) {
    let near: Edge | null = null;
    let least = Infinity;
    for (const e of edges.low) {
      if (e.y * jaw < 0) continue;
      const { d } = offBlock(c, place(b3, e.x, e.y), e.r * u);
      if (d < least) {
        least = d;
        near = e;
      }
    }
    if (near) add(place(b3, near.x, near.y), 3, near.r);
  }
}
/** The points that keep clear of the bench, the wall, the page's top and right edges and the arm's own base: the
 *  elbow's housing, the forearm's cuff, the wrist and the claw's hold point, of all five; the claw's edge that sticks
 *  out farthest down, left, right and up, each of the one thing it faces; and, near the base, the claw's edge nearest
 *  it. */
const keepOuts = (g: Geometry, p: Pose, edges: Edges): Keep[] => {
  const { u, j0 } = g;
  const a = p.a[3];
  const b3 = basis(p.j[3], a, u);
  const all = { floor: true, top: true, wall: true, right: true, base: true, solid: true };
  const at = (e: Edge, floor: boolean, top: boolean, wall: boolean, right: boolean, base = false): Keep => ({
    P: place(b3, e.x, e.y),
    k: 3,
    m: e.r,
    floor,
    top,
    wall,
    right,
    base,
    solid: false,
  });
  const out: Keep[] = [
    { P: p.j[2], k: 1, m: HOUSING[2].r, ...all },
    { P: along(p.j[2], (FORE.sleeve1 + FORE.cuff1) * 0.5 * u, p.a[2]), k: 2, m: FORE.cuffW, ...all },
    { P: p.j[3], k: 2, m: 0.32, ...all },
    { P: p.tcp, k: 3, m: 0.12, ...all },
    at(farthest(edges.low, a, 0, 1), true, false, false, false),
    at(farthest(edges.low, a, -1, 0), false, false, true, false),
    at(farthest(edges.low, a, 1, 0), false, false, false, true),
    at(farthest(edges.high, a, 0, -1), false, true, false, false),
  ];
  if (gap(p.j[3], j0) < (BASE_R + CLAW_SPAN) * u) {
    let near = edges.low[0];
    let least = Infinity;
    for (const e of edges.low) {
      const P = place(b3, e.x, e.y);
      const d = gap(P, j0) / u - e.r;
      if (d < least) {
        least = d;
        near = e;
      }
    }
    out.push(at(near, false, false, false, false, true));
  }
  if (g.block) solids(g, p, b3, edges, out);
  return out;
};
/** How far P (radius m, u) is into the arm's base, px, and the row that moves it straight out; null when it is clear. */
function baseRow(g: Geometry, p: Pose, P: Vec, k: number, m: number): { J: number[]; e: number } | null {
  const { u, j0 } = g;
  const dx = P.x - j0.x;
  const dy = P.y - j0.y;
  const d = Math.hypot(dx, dy) || 1e-6;
  const need = (BASE_R + m) * u;
  if (d >= need) return null;
  const jx = jacobian(p, P, k, 'x', u);
  const jy = jacobian(p, P, k, 'y', u);
  return { J: jx.map((v, i) => (dx * v + dy * jy[i]) / d), e: (need - d) / u };
}
/** How far P (radius m, u) is off the block, u, and the row that moves it straight away from it. */
function blockRow(g: Geometry, p: Pose, P: Vec, k: number, m: number): { J: number[]; d: number } | null {
  if (!g.block) return null;
  const { d, n } = offBlock(g.block, P, (m + EDGE) * g.u);
  const jy = jacobian(p, P, k, 'y', g.u);
  return { J: jacobian(p, P, k, 'x', g.u).map((v, i) => v * n.x + jy[i]! * n.y), d: d / g.u };
}
/** The claw's edge points at a grip, to the nearest hundredth: each worked out once, with its lookup tables, since the
 *  arm asks for them every step. */
const edgeCache = new Map<number, Edge[]>();
export function edgeAt(grip: number): Edge[] {
  const k = Math.round(clamp(grip, WIDE, 1) * 100);
  let e = edgeCache.get(k);
  if (!e) {
    e = clawEdge(k / 100);
    edgeCache.set(k, e);
    tables.set(e, new Map());
  }
  return e;
}
/** The claw's edges for working out where it can go: of the bench and the wall at every grip, of the top shut (it
 *  closes to reach up for a link, see Arm.tick). */
const FIELD_EDGES: Edges = { low: CLAW_EDGE, high: edgeAt(1) };
tables.set(CLAW_EDGE, new Map());
/** The claw's edges at one grip. */
export const gripEdges = (grip: number): Edges => {
  const e = edgeAt(grip);
  return { low: e, high: e };
};
/** How far below the top of the page every part stays, and how far in from its right edge, u. */
const CEILING = 0.03;
export const EDGE = 0.06;
/** Whether every part keeps clear of the bench, the wall and the top of the page, within tol u,
 *  with head u of room to spare under the top; the claw at every grip, or with the edges given. */
export function clearOf(g: Geometry, p: Pose, tol: number, head = 0, edges: Edges = FIELD_EDGES): boolean {
  const { u, bench, wall, j0, w, block } = g;
  for (const { P, m, floor, top, wall: side, right, base, solid } of keepOuts(g, p, edges)) {
    if (
      (floor && P.y > bench - (m - tol) * u) ||
      (side && P.x < wall + (m + 0.1 - tol) * u) ||
      (right && P.x > w - (m + EDGE - tol) * u) ||
      (top && P.y < roof(g, P.x, m) + (m + CEILING + head - tol) * u) ||
      (base && gap(P, j0) < (BASE_R + m - tol) * u) ||
      (solid && block && offBlock(block, P, (m + EDGE - tol) * u).d < 0)
    ) {
      return false;
    }
  }
  return true;
}
/** d(point)/d(joint i), per u, for a point carried by joints 0..k: the point swung about joint i. */
const jacobian = (p: Pose, P: Vec, k: number, axis: 'x' | 'y', u: number): number[] =>
  p.j.map((J, i) => (i > k ? 0 : axis === 'x' ? -(P.y - J.y) / u : (P.x - J.x) / u));
/** The reflex that keeps the arm out of the bench, the wall and the space above the page, whatever its servos and
 *  springs are doing: where a part is in, the joints move (in place) by the least that takes it out, the heavy base
 *  least. Every step, so a part never gets more than a step's travel in. off is added before the check: the spring's
 *  flex, for the arm as drawn. */
export function guard(g: Geometry, q: number[], edges: Edges, off?: readonly number[]): void {
  const { u, bench, wall } = g;
  for (let it = 0; it < 3; it++) {
    const p = fkq(g, off ? q.map((v, i) => v + off[i]) : q);
    const A = new Array<number>(16).fill(0);
    const b = [0, 0, 0, 0];
    let inside = false;
    const row = (J: readonly number[], e: number): void => {
      inside = true;
      for (let i = 0; i < 4; i++) {
        b[i] += J[i] * e;
        for (let k = 0; k < 4; k++) A[i * 4 + k] += J[i] * J[k];
      }
    };
    for (const { P, k, m, floor, top, wall: side, right, base, solid } of keepOuts(g, p, edges)) {
      const fy = bench - m * u;
      if (floor && P.y > fy) row(jacobian(p, P, k, 'y', u), (fy - P.y) / u);
      const ty = roof(g, P.x, m) + (m + CEILING) * u;
      if (top && P.y < ty) row(jacobian(p, P, k, 'y', u), (ty - P.y) / u);
      const sx = wall + (m + 0.1) * u;
      if (side && P.x < sx) row(jacobian(p, P, k, 'x', u), (sx - P.x) / u);
      const rx = g.w - (m + EDGE) * u;
      if (right && P.x > rx) row(jacobian(p, P, k, 'x', u), (rx - P.x) / u);
      const r = base ? baseRow(g, p, P, k, m) : null;
      if (r) row(r.J, r.e);
      const s = solid ? blockRow(g, p, P, k, m) : null;
      if (s && s.d < 0) row(s.J, -s.d);
    }
    if (!inside) return;
    for (let i = 0; i < 4; i++) A[i * 4 + i] += 1e-3 * EFFORT[i];
    const dq = solve4(A, b);
    for (let i = 0; i < 4; i++) q[i] = clamp(q[i] + clamp(dq[i], -0.15, 0.15), LIMITS[i][0], LIMITS[i][1]);
  }
}
/** The room a part has left, u, times this is the fastest it may close on what it keeps clear of, u/s: it slows into the
 *  limit as a machine does, and the guard has nothing left to stop. */
const BRAKE = 9;
/** The joints' speeds v held, in place, so every part closing on the bench, the wall, the top, the page's edge or the
 *  base brakes in time: changed by the least that does it, the heavy base least. */
export function brake(g: Geometry, q: readonly number[], v: number[], edges: Edges, off: readonly number[]): void {
  const { u, bench, wall } = g;
  const p = fkq(g, q.map((x, i) => x + off[i]!));
  const near: { J: number[]; most: number }[] = [];
  /** J: how fast the part moves away; room: how far off it is, u. */
  const row = (J: number[], room: number): void => {
    if (room < 1) near.push({ J, most: BRAKE * Math.max(0, room) });
  };
  for (const { P, k, m, floor, top, wall: side, right, base, solid } of keepOuts(g, p, edges)) {
    const s = solid ? blockRow(g, p, P, k, m) : null;
    if (s) row(s.J, s.d);
    if (floor) row(jacobian(p, P, k, 'y', u).map((x) => -x), (bench - m * u - P.y) / u);
    if (top) row(jacobian(p, P, k, 'y', u), (P.y - roof(g, P.x, m) - (m + CEILING) * u) / u);
    if (side) row(jacobian(p, P, k, 'x', u), (P.x - wall - (m + 0.1) * u) / u);
    if (right) row(jacobian(p, P, k, 'x', u).map((x) => -x), (g.w - (m + EDGE) * u - P.x) / u);
    if (base) {
      const d = gap(P, g.j0);
      const jx = jacobian(p, P, k, 'x', u);
      const jy = jacobian(p, P, k, 'y', u);
      row(jx.map((x, i) => (x * (P.x - g.j0.x) + jy[i]! * (P.y - g.j0.y)) / d), d / u - BASE_R - m);
    }
  }
  for (let it = 0; it < 4; it++) {
    for (const { J, most } of near) {
      let s = 0;
      let w = 1e-6;
      for (let i = 0; i < 4; i++) {
        s += J[i]! * v[i]!;
        w += (J[i]! * J[i]!) / EFFORT[i]!;
      }
      const over = -s - most;
      if (over <= 0) continue;
      for (let i = 0; i < 4; i++) v[i] = v[i]! + ((J[i]! / EFFORT[i]!) * over) / w;
    }
  }
}
/** One step of damped least squares on q, in place: the claw toward t, pointing along phi (weight wAngle), with soft
 *  walls that keep the elbow, wrist, claw and tips off the bench, the wall and the top, and a pull toward rest (mu).
 *  The heavy base costs most to move. A joint against its stop drops out, so the others make up the difference.
 *  Returns the largest change. */
export function ikStep(
  g: Geometry,
  q: number[],
  t: Vec,
  phi: number,
  rest: readonly number[],
  wAngle: number,
  mu: number,
  edges: Edges = FIELD_EDGES,
): number {
  const { u, bench, wall } = g;
  const p = fkq(g, q);
  const A = new Array<number>(16).fill(0);
  const b = [0, 0, 0, 0];
  const row = (J: readonly number[], e: number, w: number): void => {
    for (let i = 0; i < 4; i++) {
      b[i] += w * J[i] * e;
      for (let k = 0; k < 4; k++) A[i * 4 + k] += w * J[i] * J[k];
    }
  };
  const jac = (P: Vec, k: number, axis: 'x' | 'y'): number[] => jacobian(p, P, k, axis, u);
  row(jac(p.tcp, 3, 'x'), (t.x - p.tcp.x) / u, 1);
  row(jac(p.tcp, 3, 'y'), (t.y - p.tcp.y) / u, 1);
  row([1, 1, 1, 1], wrap(phi - p.a[3]), wAngle);
  for (const { P, k, m, floor, top, wall: side, right, base, solid } of keepOuts(g, p, edges)) {
    const fy = bench - m * u;
    if (floor && P.y > fy) row(jac(P, k, 'y'), (fy - P.y) / u, W_KEEP);
    const sx = wall + (m + 0.1) * u;
    if (side && P.x < sx) row(jac(P, k, 'x'), (sx - P.x) / u, W_KEEP);
    const rx = g.w - (m + EDGE) * u;
    if (right && P.x > rx) row(jac(P, k, 'x'), (rx - P.x) / u, W_KEEP);
    const ty = roof(g, P.x, m) + (m + CEILING) * u;
    if (top && P.y < ty) row(jac(P, k, 'y'), (ty - P.y) / u, W_KEEP);
    const r = base ? baseRow(g, p, P, k, m) : null;
    if (r) row(r.J, r.e, W_KEEP);
    const s = solid ? blockRow(g, p, P, k, m) : null;
    if (s && s.d < 0) row(s.J, -s.d, W_KEEP);
  }
  for (let i = 0; i < 4; i++) {
    A[i * 4 + i] += LAMBDA * LAMBDA * EFFORT[i] + mu * mu;
    b[i] += mu * mu * (rest[i] - q[i]);
  }
  let dq = solve4(A, b);
  const stuck = dq.map((d, i) => (q[i] <= LIMITS[i][0] + 1e-4 && d < 0) || (q[i] >= LIMITS[i][1] - 1e-4 && d > 0));
  if (stuck.some(Boolean)) {
    for (let i = 0; i < 4; i++) {
      if (!stuck[i]) continue;
      for (let k = 0; k < 4; k++) A[i * 4 + k] = A[k * 4 + i] = 0;
      A[i * 4 + i] = 1;
      b[i] = 0;
    }
    dq = solve4(A, b);
  }
  let most = 0;
  for (let i = 0; i < 4; i++) {
    const next = clamp(q[i] + clamp(dq[i], -0.3, 0.3), LIMITS[i][0], LIMITS[i][1]);
    most = Math.max(most, Math.abs(next - q[i]));
    q[i] = next;
  }
  return most;
}
/** The joint angles that put the claw's hold point at `at` with the base at q0 and the claw pointing along aim, worked out
 *  directly (the elbow bends one way, so there is one): as far as the arm stretches or folds, where it cannot get there. */
export function exactly(g: Geometry, at: Vec, q0: number, aim: number): number[] {
  const { u, j0 } = g;
  const w = along(at, -CLAW.hold * u, aim);
  const j1 = along(j0, L.base * u, UP + q0);
  const U = L.upper * u;
  const F = L.fore * u;
  const d = gap(w, j1);
  const q2 = Math.acos(clamp((d * d - U * U - F * F) / (2 * U * F), Math.cos(LIMITS[2]![1]), Math.cos(LIMITS[2]![0])));
  const a1 = Math.atan2(w.y - j1.y, w.x - j1.x) - Math.atan2(F * Math.sin(q2), U + F * Math.cos(q2));
  const q1 = clamp(wrap(a1 - UP - q0), LIMITS[1]![0], LIMITS[1]![1]);
  return [q0, q1, q2, clamp(wrap(aim - (UP + q0 + q1) - q2), LIMITS[3]![0], LIMITS[3]![1])];
}
/** Every posture within the joints' ranges with the claw's hold point at `at`, pointing along aim: for each lean of the
 *  base (step rad apart), the elbow that puts the wrist where it must be (it bends one way only), then the wrist
 *  turned to aim. */
export function postures(g: Geometry, at: Vec, aim: number, step = 0.05): number[][] {
  const { u, j0 } = g;
  const w = along(at, -CLAW.hold * u, aim);
  const U = L.upper * u;
  const F = L.fore * u;
  const out: number[][] = [];
  for (let q0 = LIMITS[0]![0]; q0 <= LIMITS[0]![1] + 1e-9; q0 += step) {
    const j1 = along(j0, L.base * u, UP + q0);
    const d = gap(w, j1);
    const c2 = (d * d - U * U - F * F) / (2 * U * F);
    if (c2 < -1 || c2 > 1) continue;
    const q2 = Math.acos(c2);
    const a1 = Math.atan2(w.y - j1.y, w.x - j1.x) - Math.atan2(F * Math.sin(q2), U + F * Math.cos(q2));
    const q = [q0, wrap(a1 - UP - q0), q2, wrap(aim - a1 - q2)];
    if (q.every((v, i) => v >= LIMITS[i]![0] && v <= LIMITS[i]![1])) out.push(q);
  }
  return out;
}
/** A lift straight up from (x, low) to high, claw hanging down: a posture every step px, as far up as the arm can go
 *  without touching anything, and of all the ways up the one that turns the joints most evenly. */
export function lift(g: Geometry, x: number, low: number, high: number, step: number): number[][] {
  interface Node {
    q: number[];
    cost: number;
    from: Node | null;
  }
  const n = Math.max(1, Math.ceil((low - high) / step));
  let row: Node[] = [];
  for (let i = 0; i <= n; i++) {
    const at = { x, y: Math.max(high, low - i * step) };
    const next: Node[] = [];
    for (const q of postures(g, at, Math.PI / 2, 0.04)) {
      if (!clearOf(g, fkq(g, q), 0.02)) continue;
      let from: Node | null = null;
      let cost = i ? Infinity : 0;
      for (const p of i ? row : []) {
        const d = Math.max(...q.map((v, k) => Math.abs(v - p.q[k]!) / VMAX[k]!));
        const c = p.cost + d * d;
        if (d < 0.3 && c < cost) {
          cost = c;
          from = p;
        }
      }
      if (cost < Infinity) next.push({ q, cost, from });
    }
    if (!next.length) break;
    row = next;
  }
  const way: number[][] = [];
  let at: Node | null = row.reduce<Node | null>((m, p) => (!m || p.cost < m.cost ? p : m), null);
  for (; at; at = at.from) way.unshift(at.q);
  return way;
}
export interface Pose {
  q: number[];
  a: number[];
  j: Vec[];
  tcp: Vec;
}
/** Solve a 4×4 linear system by Gaussian elimination with partial pivoting. A is row-major. */
function solve4(A: readonly number[], b: readonly number[]): number[] {
  const m = [0, 1, 2, 3].map((i) => [A[i * 4], A[i * 4 + 1], A[i * 4 + 2], A[i * 4 + 3], b[i]]);
  for (let c = 0; c < 4; c++) {
    let p = c;
    for (let r = c + 1; r < 4; r++) if (Math.abs(m[r][c]) > Math.abs(m[p][c])) p = r;
    [m[c], m[p]] = [m[p], m[c]];
    const d = Math.abs(m[c][c]) > 1e-12 ? m[c][c] : 1e-12;
    for (let r = c + 1; r < 4; r++) {
      const f = m[r][c] / d;
      for (let k = c; k < 5; k++) m[r][k] -= f * m[c][k];
    }
  }
  const x = [0, 0, 0, 0];
  for (let r = 3; r >= 0; r--) {
    let s = m[r][4];
    for (let k = r + 1; k < 4; k++) s -= m[r][k] * x[k];
    x[r] = s / (Math.abs(m[r][r]) > 1e-12 ? m[r][r] : 1e-12);
  }
  return x;
}
