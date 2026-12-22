// The robot arm (DESIGN.md "Robot arm: the ink claw"): four joints in a plane, bolted to the wall at the sheet's left
// edge, as the owner drew it. This file is the machine: where the claw should go, the joint angles that put it there,
// the servos that drive them, the claw's grip, the card it can carry and the hoses that ride along. ink.ts draws the
// Frame it hands over.
// How it moves: the arm's posture is mapped over the sheet once per size (Field): for every place the claw can reach,
// the joint angles that reach it, each solved from its neighbours', so the posture changes smoothly as the claw moves
// and never flips. The claw's target glides toward the pointer in a straight line, or round the places it cannot
// reach, never faster than the joints can follow; the joint angles are the field's posture there, put exactly on the
// target; each joint's servo drives toward its angle with its own speed and acceleration limits, braking in time so it
// never runs past, and rides on a little spring. Parking is a joint move, every joint arriving together.
// Lengths are in u, a size in px that the stage sets. Angles are radians in screen space (y down): positive turns
// clockwise; the readouts flip them to the usual counterclockwise sense.
import { Card, type Box, type Mover, type Plane } from './card';
import { Rope, type End } from './rope';
import { CARD, CLAW, CLAW_EDGE, FORE, HOLD, HOUSING, J0_HIGH, L, PLATES, ROD_IN, clawEdge, colliders, type Circle, type Edge } from './parts';
import { UP, along, basis, clamp, gap, place, smooth, unplace, wrap, type Vec } from './math';
import { armUnit } from './unit';

export type { Vec } from './math';
export type Status = 'parked' | 'parking' | 'tracking' | 'reach' | 'grip' | 'holding' | 'press';
/** How the claw presses a button: a pin slides out of its centre, a half-shut talon flicks a lever, or the shut claw
 *  taps. */
export type Tool = 'pin' | 'flick' | 'tap' | 'rod';

/** Joint ranges: the base swings from a little into the wall to well out; the elbow only bends one way, so the arm
 *  cannot flip; the wrist turns most of the way round. */
const LIMITS: readonly (readonly [number, number])[] = [
  [-0.3, 1.15],
  [-0.3, 2.9],
  [0.08, 2.75],
  [-2.1, 2.1],
];
/** The park pose, from the owner's sketch: base link up, upper arm up and out, forearm and claw hanging down. */
const PARK = [0, Math.PI / 2 - 0.5, 1.7, 0.3];
// Servos, base to wrist: top speed (rad/s) and acceleration (rad/s²), so every move is a trapezoid, as a real
// controller makes it. Each joint also rides on a stiff spring (the arm's give), kicked by acceleration. The pace
// and the give match the arms out of view on Work and the Lab (src/scripts/reach, 2026-12-20, owner: "give the hero
// arm the same feel"): a heavier, slower servo that eases in, and stops with a small shake that dies away.
const VMAX = [1.8, 2.4, 3.15, 5.25];
const AMAX = [8, 11, 15, 25];
const FLEX = [1.0, 0.9, 0.7, 0.4];
const OMEGA = 2 * Math.PI * 6;
const ZETA = 0.32;
// The fastest the claw itself moves, u/s: catching up after a lag, every joint slows in proportion so the claw keeps
// to this instead of whipping.
const CLAW_MAX = 5;
const PARK_PACE = 0.55;
const GAIN = 36; // 1/s: how hard a servo closes the last of its gap
// The claw's straight-line glide: top speed u/s and acceleration u/s².
const VLIN = 4.2;
const ALIN = 14;
const GRIP_RATE = 5; // open to shut, per second
// Tapping a link: the pointing claw opens this far and shuts again, after holding open this long (s).
const TAP_GRIP = 0.55;
const TAP_HOLD = 0.12;
/** A press: how long the pin takes to slide out or back (s), how long it stays on the button (s), how far short of
 *  the button a flick or a tap starts along the arm's reach (u), the grip a flick sweeps with, and the pace of the push
 *  as a share of the claw's top speed. */
const PIN_TIME = 0.11;
const PRESS_DWELL = 0.09;
const PRESS_RUN = { pin: 0.05, flick: 0.32, tap: 0.18, rod: 0 } as const;
/** Where each tool touches the button, in the claw's frame from the hold point (u): the pin's tip at full stroke, the
 *  upper talon's tip half shut, the shut claw's tips. */
const PRESS_TIP = { pin: { x: CLAW.pin, y: 0 }, flick: { x: 0.19, y: -0.16 }, tap: { x: 0.13, y: 0 }, rod: { x: 0, y: 0 } } as const;
const FLICK_GRIP = 0.6;
const PRESS_PACE = 0.5;
/** Seconds without getting closer that end the line-up. */
const PRESS_STALL = 0.3;
// The most a joint may turn, rad, between points of the reach map's posture 0.05u apart, for a way to count as smooth:
// along a clean way it turns a few hundredths; across a seam, a few tenths.
const SEAM = 0.12;
// How much of the way in to a lever's line-up point must be clean, u.
const APPROACH = 0.4;
// The rod: a telescoping rod that slides out of the claw's centre, along its axis, to press what the claw cannot reach
// (the switches along the top of the page). Its tip, in u past the hold point, the most it reaches (in, it is inside
// the yoke: ROD_IN in parts.ts). The nearest the claw comes to a switch before the rod takes over; how fast it goes
// out and back, u/s; how far out the arm starts to turn into its aimed posture; how far from straight up it may come
// at a switch, and how much a slant counts against a plan, against a longer rod (u per rad); how hard the solver holds
// the aim; the gap kept between the arm and the switches; and how shut the claw is round it.
export const ROD_MAX = 3.6;
const ROD_MIN = 0.12;
const ROD_OUT = 6;
const ROD_BACK = 7;
const ROD_BLEND = 1.2;
const ROD_CONE = 1.05;
const ROD_SLANT = 1.5;
const W_AIM = 8;
const ROD_CLEAR = 0.08;
const ROD_GRIP = 0.55;
// Turning into the aimed posture: the claw glides to the nearest place on the reach map (the stage), then the joints
// turn from the map's posture there to the aimed one, no faster than ROD_TURN rad/s for the joint that turns most,
// within ROD_TURN_MIN..MAX s. How much the turn counts against a plan, u per rad of all the joints together; and the
// farthest the aimed hold point may be from the stage, u.
const ROD_TURN = 2.2;
const ROD_TURN_MIN = 0.22;
const ROD_TURN_MAX = 0.9;
const ROD_SWING = 0.35;
const ROD_STAGE = 1.6;
// The step the rod's length is tried in, u (in threes first, then back over the last in ones).
const ROD_STEP = 0.04;

// Settled enough to push a lever: every joint turning slower than this, rad/s, and what is left of a blend across a
// seam less than this, rad.
const CALM = 0.4;
const CALM_EASE = 0.05;
/** How shut the claw is for each tool: open for the pin, so it shows between the talons; half shut to flick; shut to
 *  tap. */
const PRESS_GRIP = { pin: 0, flick: FLICK_GRIP, tap: 1, rod: ROD_GRIP } as const;
// Where the talons can close, in the claw's frame (u), grown by the card's half diagonal: a claw that has not taken the
// card never shuts while the card lies in there, or it would pinch the card and carry it off.
const JAWS = CLAW_EDGE.reduce(
  (m, e) => ({ x: Math.max(m.x, e.x + e.r), y: Math.max(m.y, Math.abs(e.y) + e.r) }),
  { x: 0, y: 0 },
);
const CARD_R = Math.hypot(CARD.w, CARD.h) / 2;
// The arm's force limit: when a part presses deeper than JAM (u) into a card that cannot get away (it moves slower than
// JAM_V, u/s, wedged against the base, a wall or another part), the arm stops pressing instead of going through it.
const JAM = 0.02;
const JAM_V = 0.3;
/** Held back by a wedged card this long, s: a move ends there, and a parking arm rests there, instead of pressing on. */
const BLOCK_REST = 0.25;
/** How fast the joints ease out of a wedged card the arm is already too deep in, as a share of their top speed. */
const BACK = 0.2;
/** The half size of the square that marks a spot the claw is headed for, u. */
const SPOT = 0.14;
const SEAT_TIME = 0.16; // s for a gripped card to settle square in the claw
const STEP = 1 / 240;
// Heights, u: the lowest the claw's hold point goes empty (its tips just clear the bench), the lowest it carries the
// card (so a grab lifts it), and how far over the card it comes before going down for it.
const GRAB = 0.28;
const LIFT = 0.55;
const OVER = 0.75;
// Inverse kinematics weights: damping, the pull toward a comfortable pose, the claw's angle, the keep-out zones.
const LAMBDA = 0.06;
// What moving each joint costs the solver: the heavy base most, so the shoulder, elbow and wrist do the quick work and
// the base drifts to its lean behind them, slowly enough for its servo to stop in time.
const EFFORT = [10, 2.5, 1, 1];
const W_ANGLE = 0.5;
const W_KEEP = 6;
// The glide never asks a joint for more than SHARE of its top speed, here or a little ahead.
const SHARE = 0.7;
// Taking over (from parking, or when the card changes which field the arm works in), the joints ease from their posture
// into the field's: seconds, and the most of each joint's top speed the easing may use.
const EASE = 0.35;
const EASE_RATE = 0.3;
// And while lining up to push a lever.
const EASE_QUICK = 0.15;
const EASE_RATE_QUICK = 0.7;
// The slowest the speed limit takes the glide, u/s.
const CROSS = 1.2;

/** A joint angle for the readouts: degrees, counterclockwise positive, signed and padded (+012.4). */
export const degrees = (rad: number): string => {
  const d = Math.round((-wrap(rad) * 1800) / Math.PI) / 10;
  return `${d < 0 ? '-' : '+'}${Math.abs(d).toFixed(1).padStart(5, '0')}`;
};

export interface Geometry {
  w: number;
  h: number;
  /** The arm's unit, px. */
  u: number;
  /** The sheet's top edge, under the header. */
  top: number;
  /** The bench: the title block's top edge, where the card rests. */
  bench: number;
  /** The wall's face. */
  wall: number;
  /** The base joint. */
  j0: Vec;
  /** How high any part of the arm (and the card) may go: the top of the page, or the underside of hardware a page hangs
   *  there (the nav strip's switches), so the arm never passes through it. */
  ceil: number;
}

export function geometry(w: number, h: number, top: number, bench: number, ceil = 0): Geometry {
  const u = armUnit(w, Math.max(1, bench - top));
  const wall = 0.24 * u;
  return { w, h, u, top, bench, wall, j0: { x: wall + 0.95 * u, y: bench - J0_HIGH * u }, ceil };
}

/** The way the claw should point at t, with the shoulder at j1: straight down near the bench, ready to pick up; out at
 *  far or high targets, so the arm reaches with it. Carrying the card it leans out half as far, so the card stays near
 *  level and the arm can still reach up. Blended as directions, never as raw angles, so it never swings the long way
 *  round. */
function toolAngle(g: Geometry, t: Vec, j1: Vec, carry: boolean): number {
  const { u, bench, top } = g;
  const dx = t.x - j1.x;
  const dy = t.y - j1.y;
  const d = Math.hypot(dx, dy) || 1;
  const far = smooth(0.55, 0.95, d / ((L.upper + L.fore + CLAW.hold) * u));
  const high = smooth(top + 1.3 * u, top + 0.3 * u, t.y);
  const low = smooth(bench - 1.8 * u, bench - 0.8 * u, t.y);
  const s = Math.max(far, high) * (carry ? 0.5 : 1) * (1 - low);
  return Math.atan2(1 - s + s * (dy / d), s * (dx / d + 0.2));
}

/** How far the base leans for a target: a little toward it, as an arm turns at the shoulder to reach. */
function restLean(g: Geometry, t: Vec): number {
  return clamp(0.45 * wrap(Math.atan2(t.y - g.j0.y, t.x - g.j0.x) - UP), -0.2, 0.9);
}

/** The arm at joint angles q. */
function fkq(g: Geometry, q: readonly number[]): Pose {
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
 *  bench, and the claw still hangs straight down. */
function parkPose(g: Geometry): number[] {
  if (!g.ceil || clearOf(g, fkq(g, PARK), -0.02)) return [...PARK];
  let best: number[] | null = null;
  let least = Infinity;
  for (let k1 = 0.02; k1 <= 0.8; k1 += 0.02) {
    for (let k2 = -0.8; k2 <= 0.8; k2 += 0.02) {
      const cost = k1 * k1 + k2 * k2;
      if (cost >= least) continue;
      const q = [PARK[0], PARK[1] + k1, PARK[2] + k2, PARK[3] - k1 - k2];
      if (q.some((v, i) => v < LIMITS[i][0] || v > LIMITS[i][1])) continue;
      if (!clearOf(g, fkq(g, q), -0.02)) continue;
      best = q;
      least = cost;
    }
  }
  return best ?? [...PARK];
}

/** A point that keeps clear: where it is, the last joint that moves it, its radius (u), and what it keeps clear of. */
interface Keep {
  P: Vec;
  k: number;
  m: number;
  floor: boolean;
  top: boolean;
  wall: boolean;
  /** The arm's own base: the housing at J0. */
  base: boolean;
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

/** The points that keep clear of the bench, the wall, the top of the page and the arm's own base: the elbow's housing,
 *  the forearm's cuff, the wrist and the claw's hold point, of all four; the claw's edge that sticks out farthest down,
 *  left and up, each of the one thing it faces; and, near the base, the claw's edge nearest it. */
const keepOuts = (g: Geometry, p: Pose, edges: Edges): Keep[] => {
  const { u, j0 } = g;
  const a = p.a[3];
  const b3 = basis(p.j[3], a, u);
  const all = { floor: true, top: true, wall: true, base: true };
  const at = (e: Edge, floor: boolean, top: boolean, wall: boolean, base = false): Keep => ({
    P: place(b3, e.x, e.y),
    k: 3,
    m: e.r,
    floor,
    top,
    wall,
    base,
  });
  const out = [
    { P: p.j[2], k: 1, m: HOUSING[2].r, ...all },
    { P: along(p.j[2], (FORE.sleeve1 + FORE.cuff1) * 0.5 * u, p.a[2]), k: 2, m: FORE.cuffW, ...all },
    { P: p.j[3], k: 2, m: 0.32, ...all },
    { P: p.tcp, k: 3, m: 0.12, ...all },
    at(farthest(edges.low, a, 0, 1), true, false, false),
    at(farthest(edges.low, a, -1, 0), false, false, true),
    at(farthest(edges.high, a, 0, -1), false, true, false),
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
    out.push(at(near, false, false, false, true));
  }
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
/** The claw's edge points at a grip, to the nearest hundredth: each worked out once, with its lookup tables, since the
 *  arm asks for them every step. */
const edgeCache = new Map<number, Edge[]>();
function edgeAt(grip: number): Edge[] {
  const k = Math.round(clamp(grip, 0, 1) * 100);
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
const gripEdges = (grip: number): Edges => {
  const e = edgeAt(grip);
  return { low: e, high: e };
};

/** How far below the top of the page every part stays, u. */
const CEILING = 0.03;

/** Whether every part keeps clear of the bench, the wall and the top of the page, within tol u. */
function clearOf(g: Geometry, p: Pose, tol: number): boolean {
  const { u, bench, wall, j0, ceil } = g;
  for (const { P, m, floor, top, wall: side, base } of keepOuts(g, p, FIELD_EDGES)) {
    if (
      (floor && P.y > bench - (m - tol) * u) ||
      (side && P.x < wall + (m + 0.1 - tol) * u) ||
      (top && P.y < ceil + (m + CEILING - tol) * u) ||
      (base && gap(P, j0) < (BASE_R + m - tol) * u)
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
function guard(g: Geometry, q: number[], edges: Edges, off?: readonly number[]): void {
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
    for (const { P, k, m, floor, top, wall: side, base } of keepOuts(g, p, edges)) {
      const fy = bench - m * u;
      if (floor && P.y > fy) row(jacobian(p, P, k, 'y', u), (fy - P.y) / u);
      const ty = g.ceil + (m + CEILING) * u;
      if (top && P.y < ty) row(jacobian(p, P, k, 'y', u), (ty - P.y) / u);
      const sx = wall + (m + 0.1) * u;
      if (side && P.x < sx) row(jacobian(p, P, k, 'x', u), (sx - P.x) / u);
      const r = base ? baseRow(g, p, P, k, m) : null;
      if (r) row(r.J, r.e);
    }
    if (!inside) return;
    for (let i = 0; i < 4; i++) A[i * 4 + i] += 1e-3 * EFFORT[i];
    const dq = solve4(A, b);
    for (let i = 0; i < 4; i++) q[i] = clamp(q[i] + clamp(dq[i], -0.15, 0.15), LIMITS[i][0], LIMITS[i][1]);
  }
}

/** One step of damped least squares on q, in place: the claw toward t, pointing along phi (weight wAngle), with soft
 *  walls that keep the elbow, wrist, claw and tips off the bench, the wall and the top, and a pull toward rest (mu).
 *  The heavy base costs most to move. A joint against its stop drops out, so the others make up the difference.
 *  Returns the largest change. */
function ikStep(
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
  for (const { P, k, m, floor, top, wall: side, base } of keepOuts(g, p, edges)) {
    const fy = bench - m * u;
    if (floor && P.y > fy) row(jac(P, k, 'y'), (fy - P.y) / u, W_KEEP);
    const sx = wall + (m + 0.1) * u;
    if (side && P.x < sx) row(jac(P, k, 'x'), (sx - P.x) / u, W_KEEP);
    const ty = g.ceil + (m + CEILING) * u;
    if (top && P.y < ty) row(jac(P, k, 'y'), (ty - P.y) / u, W_KEEP);
    const r = base ? baseRow(g, p, P, k, m) : null;
    if (r) row(r.J, r.e, W_KEEP);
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

/** The arm's posture over the sheet, built once per size. Each place the claw can reach holds the joint angles that
 *  reach it, solved starting from the places next to it, so the posture changes smoothly as the claw moves and never
 *  flips. A place is in reach when the claw gets there exactly, its angle within reason of the natural one (closer
 *  carrying, so the card stays near level), the elbow up and inside the sheet, and the wrist, claw and tips off the
 *  bench and the wall. A target out of reach moves to the nearest place in it; the claw's way goes round the places
 *  it cannot reach, never through them; and its speed is held to what the joints can follow. */
class Field {
  /** Where the arm parks (see parkPose). */
  private readonly park: number[];
  private readonly x0: number;
  private readonly y0: number;
  private readonly cx: number;
  private readonly cy: number;
  private readonly cols: number;
  private readonly rows: number;
  private readonly ok: Uint8Array;
  private readonly q: Float32Array;
  private readonly near: Int32Array;
  private readonly dist: Float32Array;
  private distTo = -1;
  /** Whether the map is built; until it is, the arm stays parked. */
  ready = false;
  private readonly job: Generator<void, void, void>;
  private readonly qa = [0, 0, 0, 0];
  private readonly qb = [0, 0, 0, 0];

  constructor(
    private readonly g: Geometry,
    private readonly carry: boolean,
  ) {
    const { u, j0, w, bench } = g;
    this.park = parkPose(g);
    const cell = 0.2 * u;
    this.x0 = j0.x + 0.5 * u;
    this.y0 = 0.15 * u;
    const x1 = Math.max(this.x0 + cell, w - 0.1 * u);
    const y1 = Math.max(this.y0 + cell, bench - GRAB * u);
    this.cols = Math.ceil((x1 - this.x0) / cell) + 1;
    this.rows = Math.ceil((y1 - this.y0) / cell) + 1;
    this.cx = (x1 - this.x0) / (this.cols - 1);
    this.cy = (y1 - this.y0) / (this.rows - 1);
    const n = this.cols * this.rows;
    this.ok = new Uint8Array(n);
    this.q = new Float32Array(n * 4);
    this.near = new Int32Array(n).fill(-1);
    this.dist = new Float32Array(n);
    this.job = this.build();
  }

  /** Build for up to ms milliseconds (Infinity: to the end). True once built. */
  work(ms: number): boolean {
    if (this.ready) return true;
    const end = performance.now() + ms;
    do {
      if (this.job.next().done) {
        this.ready = true;
        return true;
      }
    } while (performance.now() < end);
    return false;
  }

  /** t moved into reach: t itself when it is, else just inside the nearest place in reach, on the side toward t. */
  fit(t: Vec): Vec {
    const i = this.index(t.x, t.y);
    if (this.ok[i]) return t;
    const k = this.near[i];
    if (k < 0) return t;
    const p = this.centre(k);
    const d = Math.hypot(t.x - p.x, t.y - p.y) || 1;
    const s = Math.min(1, (0.45 * Math.min(this.cx, this.cy)) / d);
    return { x: p.x + (t.x - p.x) * s, y: p.y + (t.y - p.y) * s };
  }

  /** Whether t is in reach: on the map, and the places round it all in reach, so the posture there is whole. */
  reaches(t: Vec): boolean {
    const fx = (t.x - this.x0) / this.cx;
    const fy = (t.y - this.y0) / this.cy;
    if (fx < 0 || fy < 0 || fx > this.cols - 1 || fy > this.rows - 1) return false;
    const c0 = Math.floor(fx);
    const r0 = Math.floor(fy);
    for (let k = 0; k < 4; k++) {
      const c = Math.min(this.cols - 1, c0 + (k & 1));
      const r = Math.min(this.rows - 1, r0 + (k >> 1));
      if (!this.ok[r * this.cols + c]) return false;
    }
    return true;
  }

  /** The posture for the claw at t, blended from the places in reach round it. */
  pose(t: Vec, out: number[]): void {
    const fx = clamp((t.x - this.x0) / this.cx, 0, this.cols - 1);
    const fy = clamp((t.y - this.y0) / this.cy, 0, this.rows - 1);
    const c0 = Math.min(this.cols - 2, Math.floor(fx));
    const r0 = Math.min(this.rows - 2, Math.floor(fy));
    let wsum = 0;
    out.fill(0);
    for (let k = 0; k < 4; k++) {
      const c = c0 + (k & 1);
      const r = r0 + (k >> 1);
      const i = r * this.cols + c;
      const wgt = (1 - Math.abs(fx - c)) * (1 - Math.abs(fy - r));
      if (!this.ok[i] || wgt <= 0) continue;
      wsum += wgt;
      for (let j = 0; j < 4; j++) out[j] += wgt * this.q[i * 4 + j];
    }
    if (wsum > 1e-6) {
      for (let j = 0; j < 4; j++) out[j] /= wsum;
      return;
    }
    const i = this.inReach(t.x, t.y);
    for (let j = 0; j < 4; j++) out[j] = i < 0 ? this.park[j] : this.q[i * 4 + j];
  }

  /** Where to head now from a on the way to b (in reach): b itself when the line between is clear, else the farthest
   *  place in sight on the shortest way round. And how far there still is to go. */
  route(a: Vec, b: Vec): { at: Vec; left: number } {
    const direct = Math.hypot(b.x - a.x, b.y - a.y);
    if (this.clear(a, b)) return { at: b, left: direct };
    const goal = this.inReach(b.x, b.y);
    let i = this.inReach(a.x, a.y);
    if (goal < 0 || i < 0) return { at: b, left: direct };
    if (goal !== this.distTo) this.flood(goal);
    if (!(this.dist[i] < Infinity)) return { at: b, left: direct };
    let aim = i;
    for (let n = 0; n < 40 && i !== goal; n++) {
      let next = -1;
      let best = this.dist[i];
      this.around(i, (k) => {
        if (this.ok[k] && this.dist[k] < best) {
          best = this.dist[k];
          next = k;
        }
      });
      if (next < 0) break;
      i = next;
      if (!this.clear(a, this.centre(i))) break;
      aim = i;
    }
    const p = this.centre(aim);
    const g = this.centre(goal);
    return { at: p, left: Math.hypot(p.x - a.x, p.y - a.y) + this.dist[aim] + Math.hypot(b.x - g.x, b.y - g.y) };
  }

  /** The farthest right the claw reaches, px, at both heights a pick-up uses (over the card and down on it). */
  /** How high above (x, low) the claw can come straight down to it, no higher than high: the highest place in reach
   *  with every place below it, down to low, in reach too. Null when low itself is out of reach there. */
  straightAbove(x: number, low: number, high: number): number | null {
    const c = Math.round(clamp((x - this.x0) / this.cx, 0, this.cols - 1));
    let r = Math.round(clamp((low - this.y0) / this.cy, 0, this.rows - 1));
    if (!this.ok[r * this.cols + c]) return null;
    while (r > 0 && this.y0 + (r - 1) * this.cy >= high && this.ok[(r - 1) * this.cols + c]) r--;
    return this.y0 + r * this.cy;
  }

  reachRight(): number {
    const { u, bench } = this.g;
    let x = 0;
    for (const y of [bench - (GRAB + OVER) * u, bench - GRAB * u]) {
      const r = Math.round(clamp((y - this.y0) / this.cy, 0, this.rows - 1));
      let best = -Infinity;
      for (let c = 0; c < this.cols; c++) if (this.ok[r * this.cols + c]) best = this.x0 + c * this.cx;
      x = x ? Math.min(x, best) : best;
    }
    return x;
  }

  /** The fastest the claw may glide through t heading (ux, uy), px/s, so no joint goes past SHARE of its top speed. */
  speedAt(t: Vec, ux: number, uy: number): number {
    const h = 0.5 * Math.min(this.cx, this.cy);
    this.pose(t, this.qa);
    this.pose({ x: t.x + ux * h, y: t.y + uy * h }, this.qb);
    let v = Infinity;
    for (let i = 0; i < 4; i++) {
      const dq = Math.abs(this.qb[i] - this.qa[i]);
      if (dq > 1e-9) v = Math.min(v, (SHARE * VMAX[i] * h) / dq);
    }
    // Never to a crawl: a seam is crossed by easing (see Arm.tick), not by stopping.
    return Math.max(v, CROSS * this.g.u);
  }

  private centre(i: number): Vec {
    return { x: this.x0 + (i % this.cols) * this.cx, y: this.y0 + ((i / this.cols) | 0) * this.cy };
  }

  /** Where the claw can glide to for t: t itself when it is in reach, else the nearest place in reach, if that is
   *  within max px. Null if there is none. */
  stage(t: Vec, max: number): Vec | null {
    if (this.reaches(t)) return t;
    const f = this.fit(t);
    if (this.reaches(f)) return gap(f, t) <= max ? f : null;
    const k = this.inReach(t.x, t.y);
    if (k < 0) return null;
    const c = this.centre(k);
    return this.reaches(c) && gap(c, t) <= max ? c : null;
  }

  /** The place nearest (x, y). */
  private index(x: number, y: number): number {
    const c = Math.round(clamp((x - this.x0) / this.cx, 0, this.cols - 1));
    const r = Math.round(clamp((y - this.y0) / this.cy, 0, this.rows - 1));
    return r * this.cols + c;
  }

  /** The place in reach nearest (x, y), or -1 when there is none. */
  private inReach(x: number, y: number): number {
    const i = this.index(x, y);
    return this.ok[i] ? i : this.near[i];
  }

  /** Calls f with each place next to i, diagonals too, and the step to it in px. */
  private around(i: number, f: (k: number, step: number) => void): void {
    const c = i % this.cols;
    const r = (i / this.cols) | 0;
    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        const cc = c + dc;
        const rr = r + dr;
        if ((dr !== 0 || dc !== 0) && cc >= 0 && rr >= 0 && cc < this.cols && rr < this.rows) {
          f(rr * this.cols + cc, Math.hypot(dc * this.cx, dr * this.cy));
        }
      }
    }
  }

  /** Whether the straight line from a to b stays in reach, its first stretch aside (the claw may be coming in). */
  private clear(a: Vec, b: Vec): boolean {
    const d = Math.hypot(b.x - a.x, b.y - a.y);
    const cell = Math.min(this.cx, this.cy);
    const n = Math.ceil(d / (0.5 * cell));
    for (let k = 1; k <= n; k++) {
      const s = k / n;
      if (s * d < 0.7 * cell) continue;
      if (!this.ok[this.index(a.x + (b.x - a.x) * s, a.y + (b.y - a.y) * s)]) return false;
    }
    return true;
  }

  /** The distance from every place in reach to the place `goal`, going round the places out of reach. */
  private flood(goal: number): void {
    const n = this.cols * this.rows;
    const d = this.dist.fill(Infinity);
    const done = new Uint8Array(n);
    d[goal] = 0;
    for (;;) {
      let i = -1;
      let best = Infinity;
      for (let k = 0; k < n; k++) {
        if (!done[k] && d[k] < best) {
          best = d[k];
          i = k;
        }
      }
      if (i < 0) break;
      done[i] = 1;
      this.around(i, (k, step) => {
        if (this.ok[k] && !done[k] && best + step < d[k]) d[k] = best + step;
      });
    }
    this.distTo = goal;
  }

  /** Grown from where the parked claw hangs: each place is solved from the mean of the solved places next to it, and
   *  tried again (up to four times) when a later neighbour gives it a better start. A step at a time (see work), so
   *  the page can go on between steps. */
  private *build(): Generator<void, void, void> {
    const n = this.cols * this.rows;
    const tries = new Uint8Array(n);
    const queued = new Uint8Array(n);
    const queue: number[] = [];
    const push = (k: number): void => {
      if (this.ok[k] || queued[k] || tries[k] >= 4) return;
      queued[k] = 1;
      queue.push(k);
    };
    for (const seed of [this.park, [0.3, 0.9, 1.5, 0.4]]) {
      const t = fkq(this.g, seed).tcp;
      const i = this.index(t.x, t.y);
      const q = [...seed];
      if (!this.solve(i, q)) continue;
      this.ok[i] = 1;
      this.q.set(q, i * 4);
      this.around(i, push);
      break;
    }
    for (let h = 0; h < queue.length; h++) {
      const i = queue[h];
      queued[i] = 0;
      tries[i]++;
      const q = [0, 0, 0, 0];
      let m = 0;
      this.around(i, (k) => {
        if (!this.ok[k]) return;
        m++;
        for (let j = 0; j < 4; j++) q[j] += this.q[k * 4 + j];
      });
      if (!m) continue;
      for (let j = 0; j < 4; j++) q[j] /= m;
      const solved = this.solve(i, q);
      yield;
      if (!solved) continue;
      this.ok[i] = 1;
      this.q.set(q, i * 4);
      this.around(i, push);
    }
    // For each place out of reach, the nearest place in it.
    for (let i = 0; i < n; i++) {
      if (i % 24 === 0) yield;
      if (this.ok[i]) continue;
      const ix = (i % this.cols) * this.cx;
      const iy = ((i / this.cols) | 0) * this.cy;
      let d = Infinity;
      for (let k = 0; k < n; k++) {
        if (!this.ok[k]) continue;
        const dd = ((k % this.cols) * this.cx - ix) ** 2 + (((k / this.cols) | 0) * this.cy - iy) ** 2;
        if (dd < d) {
          d = dd;
          this.near[i] = k;
        }
      }
    }
  }

  /** Solve the place i from q, in place: true when the claw gets there in a pose that counts as in reach. */
  private solve(i: number, q: number[]): boolean {
    const g = this.g;
    const { u } = g;
    const t = this.centre(i);
    const rest = [restLean(g, t), 1.0, 1.4, 0];
    const want = (): number => toolAngle(g, t, along(g.j0, L.base * u, UP + q[0]), this.carry);
    // Angle and place together at first; not there yet, the angle and then the rest pose give way to the place.
    for (let it = 0; it < 60; it++) {
      const late = it >= 40;
      const step = ikStep(g, q, t, want(), rest, it < 20 ? W_ANGLE : late ? 0.005 : 0.05, late ? 0.02 : 0.1);
      if (step >= 1e-4) continue;
      if (gap(fkq(g, q).tcp, t) < 0.004 * u || late) break;
      // Stalled short of it: on to the next phase, where the angle and the rest pose give way more.
      it = it < 20 ? 19 : 39;
    }
    const p = fkq(g, q);
    return (
      gap(p.tcp, t) < 0.01 * u &&
      Math.abs(wrap(p.a[3] - toolAngle(g, t, p.j[1], this.carry))) < (this.carry ? 0.45 : 1.2) &&
      clearOf(g, p, 0.03)
    );
  }
}

/** Everything the drawing needs for one moment of the arm. */
/** A box the arm keeps out of (sheet px): the bar along the top and the switches hanging from it. */
export interface Keepout {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

/** How the arm presses a switch with the rod: where the claw holds still (its hold point), the way it points (the
 *  rod's way), and how far the rod reaches from there to the switch, u. */
/** A switch for the rod to push up (sheet px): the middle of its underside; how far up to push it; boxes the arm
 *  keeps clear of (the bar and the switches; the switch's own box ends at its underside); the most the rod may slant
 *  from straight up (rad; at most ROD_CONE); and how far to either side of the middle the rod may meet the face. */
export interface RodAsk {
  at: Vec;
  travel: number;
  avoid: readonly Keepout[];
  cone?: number;
  span?: number;
}

export interface RodPlan {
  at: Vec;
  aim: number;
  reach: number;
  /** Where the rod first meets the switch, and how far it goes on from there, u. */
  contact: Vec;
  stroke: number;
  /** The arm's posture there, aimed: near the top of the sheet the claw hangs pointing down, so to point the rod up
   *  the arm lifts its forearm and turns its wrist, a posture of its own that it turns into from the stage. */
  q: number[];
  /** Where the claw glides to on the reach map before it turns (at itself, when the map reaches it), and how long
   *  the turn takes, s. */
  stage: Vec;
  turn: number;
}

export interface Frame {
  g: Geometry;
  /** Joint angles as drawn (servo plus flex), each relative to the link before. */
  q: number[];
  /** Absolute angles: base link, upper arm, forearm, claw. */
  a: number[];
  /** J0 to J3 (J3 is the wrist). */
  j: Vec[];
  /** Where the claw holds things. */
  tcp: Vec;
  /** 0 open, 1 shut. */
  grip: number;
  /** The press pin: 0 in, 1 out. */
  pin: number;
  /** The rod's tip, u past the hold point; ROD_IN when it is in. */
  rod: number;
  /** The pointer, drawn as a cross. */
  aim: Vec | null;
  /** What a queued grip is for, until the claw gets there: the card, or the spot where it will grip or put the card
   *  down. Centre and angle, its half width and height (u), and how long ago it was asked for (s). */
  target: { x: number; y: number; a: number; hw: number; hh: number; t: number } | null;
  card: { x: number; y: number; a: number; held: boolean };
  /** The hoses' points: the base cable, then the hose over the upper arm. */
  hoses: Vec[][];
  status: Status;
  moving: boolean;
  /** Simulated seconds. */
  t: number;
}

interface Pose {
  q: number[];
  a: number[];
  j: Vec[];
  tcp: Vec;
}

export class Arm {
  g: Geometry = geometry(1, 1, 0, 1);
  private readonly idleAfter: number;
  private mode: 'track' | 'park' = 'park';
  /** Where it parks, for this geometry (see parkPose). */
  private park = [...PARK];
  private q = [...PARK];
  private v = [0, 0, 0, 0];
  private f = [0, 0, 0, 0];
  private fv = [0, 0, 0, 0];
  private qT = [...PARK];
  /** The claw's glide: where it is headed now, and its speed. */
  private c: Vec = { x: 0, y: 0 };
  private cv: Vec = { x: 0, y: 0 };
  private grip = 0;
  private gripT = 0;
  private pinch = 0;
  private aim: Vec | null = null;
  private reachAt: Vec | null = null;
  private tapped = false;
  /** A press under way: the button, where the claw starts from, the tool, the phase (0 lining up, 1 pushing, 2 on it
   *  and backing off), the seconds in that phase, and what to run on contact. */
  private pressing: {
    at: Vec;
    /** For a push along a line: where the tool's tip lines up. */
    from?: Vec;
    tool: Tool;
    phase: 0 | 1 | 2;
    t: number;
    done: () => void;
    on?: Vec;
    off?: Vec;
    /** Lining up: the nearest the claw has come, and how long ago. */
    best?: number;
    since?: number;
    /** With the rod: where the claw holds still, aimed, and how far the rod goes; and the seconds spent turning into
     *  the aimed posture so far. */
    plan?: RodPlan;
    turned?: number;
  } | null = null;
  /** How far into its aimed posture the arm has turned, 0..1 (see follow). */
  private aimK = 0;
  /** A nav switch the pointer is over: the claw waits lined up to press it, with the tool's grip. */
  private primed: Tool | null = null;
  /** The press pin, 0 in to 1 out, and where it is headed. */
  private pin = 0;
  private pinT = 0;
  /** The rod's tip, u past the hold point (ROD_IN: in), and where it is headed. */
  private rod = ROD_IN;
  private rodT = ROD_IN;
  /** Rod plans already worked out, by switch and size. */
  private plans = new Map<string, RodPlan | null>();
  /** A queued grip. For the card: over it first, then down (and where the card was when the claw started down). */
  private cmd: { at: Vec; t: number; card: boolean; down: boolean; from: Vec } | null = null;
  private idle = Infinity;
  private time = 0;
  private acc = 0;
  private readonly card = new Card();
  private held = false;
  /** A held card's place in the claw's frame (u, radians), and its seating from where it was gripped. */
  private seat = { x: 0, y: 0, a: 0, fx: 0, fy: 0, fa: 0, t: 1 };
  private cardV = { x: 0, y: 0, w: 0 };
  private last: { x: number; y: number; a: number } | null = null;
  private movers: Mover[] = [];
  /** The card is wedged: a part of the arm is into it, and it cannot get away. */
  private wedged = false;
  /** How long the force limit has held the joints back, s. */
  private blocked = 0;
  /** Parked short, against a wedged card: the arm rests where the card stopped it. */
  private resting = false;
  private field = new Field(this.g, false);
  private carryField = new Field(this.g, true);
  /** The field the joint targets come from, and how far the joints still are from its posture (easing out). */
  private posed: Field | null = null;
  private readonly ease = [0, 0, 0, 0];
  /** The field's posture last step, to catch a seam. */
  private fieldQ: number[] | null = null;
  /** The goal, moved into reach. */
  private goalAt: Vec = { x: 0, y: 0 };
  /** Where the card stops on the right: where the claw can still pick it up, or the sheet's edge if that is nearer. */
  private cardRight = 1;
  private readonly cable = new Rope(13, 2, 0.55);
  private readonly hose = new Rope(15, 3, 0.6);

  /** idleAfter: seconds without input before the arm parks. */
  constructor(idleAfter: number) {
    this.idleAfter = idleAfter;
  }

  resize(g: Geometry): void {
    const first = this.g.w === 1;
    this.g = g;
    const { u, j0, bench, w } = g;
    this.park = parkPose(g);
    // The first time, it starts parked (later, it moves there from where it was).
    if (first) this.q = [...this.park];
    this.aim = null;
    this.reachAt = null;
    this.cmd = null;
    this.mode = 'park';
    this.resting = false;
    this.qT = [...this.park];
    this.movers = [];
    // A press cut short by the resize still counts, so whatever waits on it goes ahead.
    const pressed = this.pressing?.phase === 2 ? null : this.pressing?.done;
    this.pressing = null;
    this.pin = this.pinT = 0;
    this.rod = this.rodT = ROD_IN;
    this.plans.clear();
    pressed?.();
    this.field = new Field(g, false);
    this.carryField = new Field(g, true);
    // Until the maps are built (see work), the card may go to the sheet's edge.
    this.cardRight = w;
    this.posed = null;
    this.card.size(u);
    if (!this.held) this.card.place(clamp(j0.x + 4.6 * u, j0.x + 2 * u, this.cardRight - 0.5 * u), bench - (CARD.w / 2) * u, Math.PI / 2);
    const p = this.pose();
    const [a, b, c, d] = this.ends(p);
    this.cable.reset(a, b, 1.65 * u, u);
    this.hose.reset(c, d, 2.4 * u, u);
    // Let the hoses fall into shape before the first frame, so even the still version shows them hanging.
    for (let i = 0; i < 480; i++) {
      this.cable.step(STEP, a, b, bench - 0.04 * u);
      this.hose.step(STEP, c, d);
    }
  }

  /** Whether the arm can move: its reach maps are built. */
  get ready(): boolean {
    return this.field.ready && this.carryField.ready;
  }

  /** Build the reach maps for up to ms milliseconds (Infinity: to the end). True once they are built. Then the card
   *  stops where the claw can still pick it up, and one that lies past there is brought back in reach. */
  work(ms: number): boolean {
    if (this.ready) return true;
    const end = performance.now() + ms;
    if (!this.field.work(ms) || !this.carryField.work(Math.max(0, end - performance.now()))) return false;
    const { u, w } = this.g;
    this.cardRight = Math.min(w, this.field.reachRight() + 0.3 * u);
    if (!this.held && this.card.x > this.cardRight - 0.25 * u) {
      this.card.place(this.cardRight - 0.5 * u, this.card.y, this.card.a);
    }
    return true;
  }

  /** The pointer, or null when it leaves. */
  point(p: Vec | null): void {
    this.aim = p;
  }

  /** A click or tap: go there and grip. On or near the card, go for the card; holding it, put it down there. Each move
   *  finishes: another click on the card while the claw is going for it, closing on it or putting it down, or on the
   *  spot it is already headed for, does nothing, so rapid clicks never restart a move halfway. */
  click(p: Vec): void {
    if (this.pressing) return;
    const { u } = this.g;
    const onCard = gap(p, this.card) < 0.6 * u;
    const busy = (!!this.cmd && (this.cmd.card || this.held)) || (this.held && this.seat.t < 1);
    if (onCard && busy) return;
    if (this.cmd && !this.cmd.card && gap(this.clampT(p), this.cmd.at) < 0.3 * u) return;
    this.aim = p;
    const forCard = !this.held && onCard;
    this.cmd = { at: this.clampT(forCard ? this.card : p), t: 0, card: forCard, down: false, from: { x: this.card.x, y: this.card.y } };
  }

  /** A nav link to reach for, or null. The claw shuts to point at it, and opens again when the reach ends. */
  reach(p: Vec | null): void {
    this.reachAt = p && this.clampT(p);
    this.tapped = false;
    this.primed = null;
    if (!p && !this.held && !this.cmd && !this.pressing) {
      this.gripT = 0;
      this.pinch = 0;
    }
  }

  /** Press a button at `to`: the claw lines up short of it along its own axis, then pushes, and the pin slides out of
   *  its centre onto the button ('pin'), a half-shut talon sweeps through the lever ('flick'), or the shut claw taps it
   *  ('tap'). With `from`, the tool's tip lines up at `from` instead and pushes along the line to `to` (under a lever,
   *  then up past its centre). done runs at contact. Holding the card, it lets go first. One press at a time, and
   *  clicks wait for it: false if one is under way. */
  press(to: Vec, tool: Tool, done: () => void, from?: Vec): boolean {
    if (this.pressing) return false;
    if (this.held) this.release();
    this.cmd = null;
    this.reachAt = null;
    this.pinch = 0;
    this.pressing = { at: { ...to }, from: from && { ...from }, tool, phase: 0, t: 0, done };
    this.primed = null;
    this.gripT = PRESS_GRIP[tool];
    return true;
  }

  /** The pointer is over a switch at p (null: it left): the claw goes to where it would press it from, takes the
   *  tool's grip and waits there, so a click only has to push. Before the reach maps are built, it points instead. */
  prime(p: Vec | null, tool: Tool, from?: Vec): void {
    if (!p || !this.ready) return this.reach(p);
    this.reach(this.pressPoints(p, tool, from).off);
    this.primed = tool;
  }

  /** The parked arm as circles (sheet px): what a page keeps its own parts clear of, so the arm at rest hides none. */
  parked(): Circle[] {
    const p = fkq(this.g, this.park);
    return colliders(p.j, p.a, 0, this.g.u);
  }

  /** Whether the claw can press a button at p with this tool (from `from`, for a push along a line). Before the reach
   *  maps are built, no. A push along a line also needs a clean way there: the last of the way in to where it lines
   *  up, and the push itself, straight and with no seam (see smooth). */
  canPress(p: Vec, tool: Tool, from?: Vec): boolean {
    if (!this.ready) return false;
    const { on, off } = this.pressPoints(p, tool, from);
    if (!this.settles(on, tool)) return false;
    if (!from) return true;
    if (!this.settles(off, tool) || !this.smooth(off, on)) return false;
    // The last of the way in from where it parks: the wrist may swing round on the way (hanging down at rest, it
    // pushes up), but not close to the lever.
    const park = this.fk(this.park).tcp;
    const d = Math.hypot(off.x - park.x, off.y - park.y) || 1;
    const k = Math.min(1, (APPROACH * this.g.u) / d);
    return this.smooth({ x: off.x + (park.x - off.x) * k, y: off.y + (park.y - off.y) * k }, off);
  }

  /** Push a switch up with the rod (see RodAsk): the claw goes to where it can hold still under it (see rodPlan),
   *  turns to aim, the rod slides out to the switch and on, done runs at the end of its stroke, and the rod goes back
   *  in. One press at a time: false if one is under way, or the arm has no way to it. */
  pressRod(ask: RodAsk, done: () => void): boolean {
    if (this.pressing) return false;
    const plan = this.rodPlan(ask);
    if (!plan) return false;
    if (this.held) this.release();
    this.cmd = null;
    this.reachAt = null;
    this.pinch = 0;
    this.pressing = { at: { ...ask.at }, tool: 'rod', phase: 0, t: 0, done, plan };
    this.primed = null;
    this.gripT = ROD_GRIP;
    return true;
  }

  /** The pointer is over a switch the rod presses: the claw goes to where it would hold still for it and waits. */
  primeRod(ask: RodAsk | null): void {
    const plan = ask && this.rodPlan(ask);
    if (!plan) return this.reach(null);
    this.reach(plan.stage);
    this.primed = 'rod';
  }

  /** How the rod pushes a switch up: where the claw holds still, turned to aim the rod, with the rod as short as it
   *  can be and as near straight up as it can come; the whole arm clear of the boxes to avoid (the bar and its
   *  switches) and the rod clear of all but its own switch; and a clean way in from where it parks. A slanted rod
   *  still pushes the switch straight up: it meets the switch's face a little to one side, so it slides across the
   *  face as it goes, and goes further to push it as far. Null if there is no way, or the reach maps are not built
   *  yet. Worked out once per switch and size. */
  rodPlan(ask: RodAsk): RodPlan | null {
    if (!this.ready) return null;
    const { at: t, avoid } = ask;
    const key = [t.x, t.y, ask.travel, (ask.cone ?? ROD_CONE) * 100, ask.span ?? 0, ...avoid.flatMap((b) => [b.x0, b.y0, b.x1, b.y1])]
      .map(Math.round)
      .join(',');
    let plan = this.plans.get(key);
    if (plan === undefined) {
      plan = this.solveRod(ask);
      this.plans.set(key, plan);
    }
    return plan;
  }

  private solveRod({ at: t, travel, avoid, cone = ROD_CONE, span = 0 }: RodAsk): RodPlan | null {
    const { u } = this.g;
    let best: RodPlan | null = null;
    let bestScore = Infinity;
    const devs = [0];
    for (let d = 0.05; d <= Math.min(cone, ROD_CONE) + 1e-9; d += 0.05) devs.push(d, -d);
    const qs = [0, 0, 0, 0];
    for (const dev of devs) {
      // Up at the switch from below, dev off straight up (the page's y runs down); it meets the face to one side.
      const aim = -Math.PI / 2 + dev;
      const ux = Math.cos(aim);
      const uy = Math.sin(aim);
      const contact = { x: t.x - Math.sign(dev) * Math.min((travel * Math.tan(Math.abs(dev))) / 2, span), y: t.y };
      const stroke = travel / Math.cos(dev) / u;
      // A plan with the rod r long, or null.
      const tryRod = (r: number): RodPlan | null => {
        const at = { x: contact.x - ux * r * u, y: contact.y - uy * r * u };
        if (!this.rodClear(at, contact, aim, avoid)) return null;
        // The stage: where the claw can glide to, and from where the arm turns into its aimed posture. (The way in may
        // cross a seam: the turn waits for the joints to settle, so unlike a lever, nothing is pushed off line.)
        const stage = this.field.stage(at, ROD_STAGE * u);
        if (!stage) return null;
        this.field.pose(stage, qs);
        const q = this.aimPose(at, aim, avoid, qs);
        if (!q || !this.turnClear(qs, q)) return null;
        const most = Math.max(...q.map((v, i) => Math.abs(v - qs[i]!)));
        return { at, aim, reach: r, q, contact, stroke, stage, turn: clamp(most / ROD_TURN, ROD_TURN_MIN, ROD_TURN_MAX) };
      };
      // The shortest rod: in coarse steps, then back over the last step in fine ones.
      for (let r = ROD_MIN; r <= ROD_MAX + 1e-9; r += ROD_STEP * 3) {
        if (r + ROD_SLANT * Math.abs(dev) >= bestScore) break;
        let plan = tryRod(r);
        if (!plan) continue;
        for (let f = Math.max(ROD_MIN, r - ROD_STEP * 2); f < r - 1e-9; f += ROD_STEP) {
          const finer = tryRod(f);
          if (finer) {
            plan = finer;
            break;
          }
        }
        // The turn counts against a plan: an aimed posture far from the map's own is a big swing near the switches.
        this.field.pose(plan.stage, qs);
        const swing = plan.q.reduce((sum, v, i) => sum + Math.abs(v - qs[i]!), 0);
        const full = plan.reach + ROD_SLANT * Math.abs(dev) + ROD_SWING * swing;
        if (full < bestScore) {
          best = plan;
          bestScore = full;
        }
        break;
      }
    }
    return best;
  }

  /** Whether the arm, turning joint by joint from posture a to b, keeps every part clear of the bench, the wall, its
   *  base and the top (the page's hardware there) all the way. */
  private turnClear(a: readonly number[], b: readonly number[]): boolean {
    const q = [0, 0, 0, 0];
    for (let s = 1; s < 8; s++) {
      for (let i = 0; i < 4; i++) q[i] = a[i]! + ((b[i]! - a[i]!) * s) / 8;
      if (!clearOf(this.g, this.fk(q), 0.02)) return false;
    }
    return true;
  }

  /** The arm's posture with the claw's hold point at `at`, pointing along aim, worked out directly: for each lean of
   *  the base, the elbow that puts the wrist where it must be (it bends one way only), then the wrist turned to aim.
   *  Of those within the joints' ranges, the one nearest the given posture (the map's own at the stage), so the arm
   *  turns least. Then
   *  its guards; null if that moves it off the spot or off aim, or any part comes near the boxes. */
  private aimPose(at: Vec, aim: number, avoid: readonly Keepout[], natural: readonly number[]): number[] | null {
    const { u, j0 } = this.g;
    const wx = at.x - Math.cos(aim) * CLAW.hold * u;
    const wy = at.y - Math.sin(aim) * CLAW.hold * u;
    const U = L.upper * u;
    const F = L.fore * u;
    const air = ROD_CLEAR * u;
    const edges = { low: CLAW_EDGE, high: edgeAt(ROD_GRIP) };
    // Every posture within the joints' ranges, cheapest first; then the guards and the boxes, in that order, until one
    // passes (most never need checking).
    const found: { q: number[]; cost: number }[] = [];
    for (let q0 = LIMITS[0]![0]; q0 <= LIMITS[0]![1] + 1e-9; q0 += 0.05) {
      const a0 = UP + q0;
      const j1x = j0.x + Math.cos(a0) * L.base * u;
      const j1y = j0.y + Math.sin(a0) * L.base * u;
      const dx = wx - j1x;
      const dy = wy - j1y;
      const d = Math.hypot(dx, dy);
      const c2 = (d * d - U * U - F * F) / (2 * U * F);
      if (c2 < -1 || c2 > 1) continue;
      const q2 = Math.acos(c2);
      const a1 = Math.atan2(dy, dx) - Math.atan2(F * Math.sin(q2), U + F * Math.cos(q2));
      const q = [q0, wrap(a1 - a0), q2, wrap(aim - a1 - q2)];
      if (q.some((v, i) => v < LIMITS[i]![0] || v > LIMITS[i]![1])) continue;
      found.push({ q, cost: q.reduce((sum, v, i) => sum + Math.abs(v - natural[i]!) * (i === 0 ? 2 : 1), 0) });
    }
    found.sort((x, y) => x.cost - y.cost);
    for (const { q } of found) {
      // A posture well into the bench, the wall, the base or the top is no use: the guards would move it off the spot.
      if (!clearOf(this.g, this.fk(q), 0.03)) continue;
      guard(this.g, q, edges);
      const k = this.fk(q);
      if (gap(k.tcp, at) > 0.04 * u || Math.abs(wrap(aim - k.a[3]!)) > 0.03) continue;
      const clear = colliders(k.j, k.a, ROD_GRIP, u).every((c) =>
        avoid.every((b) => Math.hypot(Math.max(b.x0 - c.x, 0, c.x - b.x1), Math.max(b.y0 - c.y, 0, c.y - b.y1)) > c.r + air),
      );
      if (clear) return q;
    }
    return null;
  }

  /** Whether the rod, out from `at` to just short of t, keeps off every box (its own switch is the one it ends at). */
  private rodClear(at: Vec, t: Vec, aim: number, avoid: readonly Keepout[]): boolean {
    const { u } = this.g;
    const end = { x: t.x - Math.cos(aim) * 0.1 * u, y: t.y - Math.sin(aim) * 0.1 * u };
    const n = Math.max(2, Math.ceil(gap(at, end) / (0.03 * u)));
    for (let i = 0; i <= n; i++) {
      const p = { x: at.x + ((end.x - at.x) * i) / n, y: at.y + ((end.y - at.y) * i) / n };
      if (avoid.some((b) => p.x > b.x0 - 0.03 * u && p.x < b.x1 + 0.03 * u && p.y > b.y0 - 0.03 * u && p.y < b.y1 + 0.03 * u)) return false;
    }
    return true;
  }

  /** Whether the claw can go straight from a to b with no sudden change of posture: every point on the way in reach,
   *  and the map's posture changing a little at a time along it. Across a seam, where the wrist must swing round, the
   *  claw circles before it settles, and a lever it pushes would be pushed from the side. */
  private smooth(a: Vec, b: Vec): boolean {
    const step = 0.05 * this.g.u;
    const n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / step));
    const q = [0, 0, 0, 0];
    const prev = [0, 0, 0, 0];
    for (let i = 0; i <= n; i++) {
      const p = { x: a.x + ((b.x - a.x) * i) / n, y: a.y + ((b.y - a.y) * i) / n };
      if (!this.field.reaches(p)) return false;
      this.field.pose(p, q);
      if (i > 0 && q.some((v, j) => Math.abs(v - prev[j]) > SEAM)) return false;
      prev.splice(0, 4, ...q);
    }
    return true;
  }

  /** Whether the claw's hold point can be put at t with the tool's grip: on the reach map, and the arm's own solver,
   *  from the map's posture there, with its guards (the top of the page, the wall), leaves it on t. */
  private settles(on: Vec, tool: Tool): boolean {
    if (!this.field.reaches(on)) return false;
    const q = [0, 0, 0, 0];
    this.field.pose(on, q);
    const start = [...q];
    const phi = this.fk(q).a[3];
    const edges = { low: CLAW_EDGE, high: edgeAt(PRESS_GRIP[tool]) };
    for (let it = 0; it < 4; it++) ikStep(this.g, q, on, phi, start, W_ANGLE, 0.1, edges);
    guard(this.g, q, edges);
    return gap(this.fk(q).tcp, on) < 0.05 * this.g.u;
  }

  /** Where the claw's hold point goes to press p with a tool (on) and where it starts from (off), along the axis the
   *  claw will have there: the field's own posture, found in a few rounds, since the axis depends on the spot. */
  private pressPoints(p: Vec, tool: Tool, from?: Vec): { on: Vec; off: Vec } {
    const { u } = this.g;
    const tip = PRESS_TIP[tool];
    const q = [0, 0, 0, 0];
    let on = { ...p };
    let a = 0;
    for (let i = 0; i < 4; i++) {
      this.field.pose(this.field.fit(this.clampT(on)), q);
      a = this.fk(q).a[3];
      const c = Math.cos(a);
      const s = Math.sin(a);
      on = { x: p.x - (tip.x * c - tip.y * s) * u, y: p.y - (tip.x * s + tip.y * c) * u };
    }
    const c = Math.cos(a);
    const s = Math.sin(a);
    if (from) return { on, off: { x: from.x - (tip.x * c - tip.y * s) * u, y: from.y - (tip.x * s + tip.y * c) * u } };
    const run = PRESS_RUN[tool] * u;
    return { on, off: { x: on.x - c * run, y: on.y - s * run } };
  }

  /** Where the tool's tip is while a press pushes (null otherwise, and while it lines up): for a page that moves a
   *  part with it, a lever the claw is pushing over. */
  get pressTip(): Vec | null {
    const pr = this.pressing;
    if (!pr || pr.phase === 0) return null;
    const { u } = this.g;
    const k = this.fk(this.q);
    const a = k.a[3];
    const tip = pr.tool === 'pin' ? { x: CLAW.pin * this.pin, y: 0 } : pr.tool === 'rod' ? { x: this.rod, y: 0 } : PRESS_TIP[pr.tool];
    return {
      x: k.tcp.x + (tip.x * Math.cos(a) - tip.y * Math.sin(a)) * u,
      y: k.tcp.y + (tip.x * Math.sin(a) + tip.y * Math.cos(a)) * u,
    };
  }

  /** Where the keyboard moves from: the pointer if there is one, else the claw. */
  get aimPoint(): Vec {
    return this.aim ?? this.fk(this.q).tcp;
  }

  /** Advance by dt seconds. idle: seconds since the last input. */
  step(dt: number, idle: number): void {
    this.idle = idle;
    this.acc += Math.min(dt, 0.1);
    while (this.acc >= STEP) {
      this.acc -= STEP;
      this.tick(STEP);
    }
  }

  frame(): Frame {
    const p = this.pose();
    const settled = this.settled();
    const still = this.speed() < 1e-4 && this.f.every((x) => Math.abs(x) < 2e-5) && this.fv.every((x) => Math.abs(x) < 2e-3);
    const ropes = Math.max(this.cable.motion, this.hose.motion) > 0.002 * this.g.u;
    const moving =
      !still ||
      !settled ||
      this.grip !== this.gripT ||
      !!this.cmd ||
      !!this.pressing ||
      this.rod !== this.rodT ||
      this.pin > 0 ||
      this.pinch > 0 ||
      this.seat.t < 1 ||
      (!this.held && !this.card.asleep) ||
      this.cv.x !== 0 ||
      this.cv.y !== 0 ||
      ropes;
    const status: Status = this.pressing
      ? 'press'
      : this.held
      ? 'holding'
      : this.reachAt && !this.cmd
        ? 'reach'
        : this.grip > 0.01 || this.gripT > 0
          ? 'grip'
          : this.mode === 'track'
            ? 'tracking'
            : still && settled
              ? 'parked'
              : 'parking';
    const c = this.card;
    return {
      g: this.g,
      q: p.q,
      a: p.a,
      j: p.j,
      tcp: p.tcp,
      grip: this.grip,
      pin: this.pin,
      rod: this.rod,
      // The pointer up among a page's hardware is not where the arm goes: no cross there.
      aim: this.aim && this.aim.y >= this.g.ceil ? this.aim : null,
      target: !this.cmd
        ? null
        : this.cmd.card && !this.held
          ? { x: c.x, y: c.y, a: c.a, hw: CARD.w / 2, hh: CARD.h / 2, t: this.cmd.t }
          : { x: this.cmd.at.x, y: this.cmd.at.y, a: 0, hw: SPOT, hh: SPOT, t: this.cmd.t },
      card: { x: c.x, y: c.y, a: c.a, held: this.held },
      hoses: [this.cable.pts, this.hose.pts],
      status,
      moving,
      t: this.time,
    };
  }

  /** Keep targets where the claw can work: off the wall, under the sheet's top, above the bench (higher with the card,
   *  so a grab lifts it clear). */
  private clampT(p: Vec): Vec {
    const { u, j0, w, bench } = this.g;
    return { x: clamp(p.x, j0.x + 0.5 * u, w - 0.1 * u), y: clamp(p.y, 0.15 * u, bench - (this.held ? LIFT : GRAB) * u) };
  }

  /** Where to go now: a queued grip (following the card if that is what it is for), a nav link, the pointer; else
   *  park, holding the card or not. */
  private goal(): Vec | null {
    const pr = this.pressing;
    if (pr) {
      // With the rod, the claw glides to its stage, turns into its aimed posture there (see follow) and holds still;
      // the rod does the rest.
      if (pr.plan) return pr.plan.stage;
      if (!pr.on || !pr.off) Object.assign(pr, this.pressPoints(pr.at, pr.tool, pr.from));
      // A flick or a tap moves onto the button and stays a beat; the pin does the travel while the claw holds still.
      const there = pr.tool === 'pin' ? pr.phase < 2 || pr.t < PRESS_DWELL : pr.phase === 1 || (pr.phase === 2 && pr.t < PRESS_DWELL);
      return (there ? pr.on : pr.off) ?? null;
    }
    const cmd = this.cmd;
    if (cmd) {
      if (cmd.card) {
        // Over the card first, then straight down: the claw closes round its top, its tips clear of the bench. Down means
        // as near the card as the claw can get (by the base, beside it), and over means above that, as high as the claw
        // can still come straight down from (OVER at most), so it never goes round what it cannot reach and comes at
        // the card sideways.
        const { u, bench } = this.g;
        const at = this.clampT({ x: this.card.x, y: Math.min(this.card.y, bench - GRAB * u) });
        const down = this.field.fit(at);
        const clear = this.field.straightAbove(down.x, down.y, down.y - OVER * u);
        const over = clear !== null && down.y - clear >= 0.35 * u ? clear : down.y - OVER * u;
        cmd.at = cmd.down ? at : this.clampT({ x: down.x, y: over });
      }
      return cmd.at;
    }
    if (this.reachAt) return this.reachAt;
    if (this.aim && this.idle < this.idleAfter) return this.clampT(this.aim);
    return null;
  }

  private fk(q: readonly number[]): Pose {
    return fkq(this.g, q);
  }

  /** The arm as drawn: the servos plus their springs. */
  private pose(): Pose {
    return this.fk(this.q.map((v, i) => v + this.f[i]));
  }

  /** The claw's target glides toward `to` (the goal, or the next turn on the way round it), `left` short of the goal:
   *  straight, capped in speed and acceleration, braking for the goal and not for the turns. */
  private glide(to: Vec, left: number, dt: number, vtop: number): void {
    const { u } = this.g;
    const dx = to.x - this.c.x;
    const dy = to.y - this.c.y;
    const d = Math.hypot(dx, dy);
    const speed = Math.min(vtop, Math.sqrt(2 * ALIN * u * left));
    let ax = (d > 1e-9 ? (dx / d) * speed : 0) - this.cv.x;
    let ay = (d > 1e-9 ? (dy / d) * speed : 0) - this.cv.y;
    const al = Math.hypot(ax, ay);
    const amax = ALIN * u * dt;
    if (al > amax) {
      ax *= amax / al;
      ay *= amax / al;
    }
    this.cv.x += ax;
    this.cv.y += ay;
    this.c.x += this.cv.x * dt;
    this.c.y += this.cv.y * dt;
    if (left < 0.003 * u && Math.hypot(this.cv.x, this.cv.y) < 0.05 * u) {
      this.c = { ...to };
      this.cv = { x: 0, y: 0 };
    }
  }

  /** Take joint targets from `field` from now on: the difference between `from` and its posture at the glide eases
   *  out as the claw goes, so nothing jumps. */
  private handOver(field: Field, from: readonly number[]): void {
    const at = [0, 0, 0, 0];
    field.pose(this.c, at);
    for (let i = 0; i < 4; i++) this.ease[i] = from[i] - at[i];
    this.posed = field;
    this.fieldQ = null;
  }

  /** The joint targets at the glide: the field's posture, eased in from the hand-over, then put exactly on it. */
  private follow(field: Field, dt: number): void {
    field.pose(this.c, this.qT);
    // Where neighbouring places are reached two different ways (a seam), the posture would jump faster than a joint
    // can follow: the jump goes into the easing instead, so the joints cross over at their own pace.
    const last = this.fieldQ;
    if (last && this.qT.some((v, i) => Math.abs(v - last[i]) > SHARE * VMAX[i] * dt * 1.5)) {
      for (let i = 0; i < 4; i++) this.ease[i] += last[i] - this.qT[i];
    }
    this.fieldQ = [...this.qT];
    // Lining up to push a lever, it waits for the blend to finish (see tick), so there it blends faster.
    const quick = !!this.pressing?.from;
    const fade = 1 - Math.exp(-dt / (quick ? EASE_QUICK : EASE));
    for (let i = 0; i < 4; i++) {
      const cap = (quick ? EASE_RATE_QUICK : EASE_RATE) * VMAX[i] * dt;
      this.ease[i] -= clamp(this.ease[i] * fade, -cap, cap);
      this.qT[i] += this.ease[i];
    }
    let phi = this.fk(this.qT).a[3];
    let w = W_ANGLE;
    let rounds = 2;
    let to = this.c;
    // Coming in to press with the rod, over the last of the way to its stage the arm turns joint by joint into its
    // aimed posture, at the plan's pace (and never ahead of the claw closing in), and the wrist turns to aim. Where the
    // aimed hold point is off the map, the claw leaves the stage for it as it turns. Then it holds the posture while
    // the rod goes out and back.
    const pr = this.pressing;
    const plan = pr?.plan;
    this.aimK = 0;
    if (pr && plan) {
      let k = 1;
      if (pr.phase === 0) {
        const near = smooth(0, 1, 1 - gap(this.c, plan.stage) / (ROD_BLEND * this.g.u));
        if (near > 0) pr.turned = (pr.turned ?? 0) + dt;
        k = Math.min(near, smooth(0, 1, (pr.turned ?? 0) / plan.turn));
      }
      this.aimK = k;
      for (let i = 0; i < 4; i++) this.qT[i] += (plan.q[i]! - this.qT[i]!) * k;
      phi += wrap(plan.aim - phi) * k;
      w += (W_AIM - W_ANGLE) * k;
      to = { x: this.c.x + (plan.at.x - this.c.x) * k, y: this.c.y + (plan.at.y - this.c.y) * k };
      if (k > 0) rounds = 6;
    }
    const start = [...this.qT];
    const edges = { low: CLAW_EDGE, high: edgeAt(this.gripT) };
    for (let it = 0; it < rounds; it++) ikStep(this.g, this.qT, to, phi, start, w, 0.1, edges);
    guard(this.g, this.qT, edges);
  }

  private tick(dt: number): void {
    const { u, bench } = this.g;
    this.time += dt;
    // Parked until the reach maps are built; anything asked of it in the meantime waits.
    const target = this.ready ? this.goal() : null;
    if (target) {
      const field = this.held ? this.carryField : this.field;
      if (this.mode === 'park') {
        // Take over from wherever the joints are: the glide starts at the claw.
        this.mode = 'track';
        this.resting = false;
        this.c = { ...this.fk(this.q).tcp };
        this.cv = { x: 0, y: 0 };
        this.handOver(field, this.q);
      } else if (field !== this.posed) this.handOver(field, this.qT);
      this.goalAt = field.fit(target);
      const way = field.route(this.c, this.goalAt);
      // No faster than the joints can follow, here and a little ahead; down onto the card at a slower, careful pace.
      let top = VLIN * u * (this.cmd?.card && this.cmd.down ? 0.4 : this.pressing?.phase === 1 ? PRESS_PACE : 1);
      const dx = way.at.x - this.c.x;
      const dy = way.at.y - this.c.y;
      const d = Math.hypot(dx, dy);
      if (d > 1e-6) {
        const ux = dx / d;
        const uy = dy / d;
        const ahead = { x: this.c.x + ux * 0.4 * u, y: this.c.y + uy * 0.4 * u };
        top = Math.min(top, field.speedAt(this.c, ux, uy), field.speedAt(ahead, ux, uy));
      }
      this.glide(way.at, way.left, dt, top);
      this.follow(field, dt);
      // Out of reach, or the joints behind, the glide waits just ahead of the claw instead of running off.
      const tcp = this.fk(this.q).tcp;
      const ex = this.c.x - tcp.x;
      const ey = this.c.y - tcp.y;
      const el = Math.hypot(ex, ey);
      if (el > 0.5 * u && this.aimK === 0) {
        this.c = { x: tcp.x + (ex / el) * 0.5 * u, y: tcp.y + (ey / el) * 0.5 * u };
        const out = (this.cv.x * ex + this.cv.y * ey) / el;
        if (out > 0) {
          this.cv.x -= (out * ex) / el;
          this.cv.y -= (out * ey) / el;
        }
      }
    } else if (this.mode === 'track') {
      this.mode = 'park';
      this.qT = [...this.park];
      this.cv = { x: 0, y: 0 };
    }
    this.servos(dt);
    // Parking into a card wedged against the base (the claw parks beside it): where the card holds the joints is
    // where the arm rests, its springs let go into the pose as drawn, so it settles and its loop stops, instead of
    // pressing on for ever.
    if (this.mode === 'park' && (this.resting || this.blocked > BLOCK_REST)) {
      if (!this.resting) {
        this.resting = true;
        this.q = this.q.map((v, i) => v + this.f[i]);
        this.f = [0, 0, 0, 0];
        this.fv = [0, 0, 0, 0];
        this.v = [0, 0, 0, 0];
      }
      this.qT = [...this.q];
    }
    this.grip += clamp(this.gripT - this.grip, -GRIP_RATE * dt, GRIP_RATE * dt);

    const p = this.pose();
    const settled = this.settled();
    // A click or a link waits, with the arm parked, until the reach maps are built: judged before that, the parked
    // claw counts as there and shuts on nothing, and the click is lost.
    const cmd = this.ready ? this.cmd : null;
    if (cmd) {
      cmd.t += dt;
      // There, and calm: the joints nearly still, so the card is taken or let go without a flick.
      const there = gap(p.tcp, this.goalAt) < 0.1 * u && Math.hypot(this.cv.x, this.cv.y) < 0.3 * u && this.speed() < 0.25;
      const stopped = settled && this.cv.x === 0 && this.cv.y === 0;
      if (cmd.card && !cmd.down) {
        // Over the card: now straight down onto it.
        if (there || stopped) {
          cmd.down = true;
          cmd.from = { x: this.card.x, y: this.card.y };
        }
      } else if (cmd.card && gap(this.card, cmd.from) > 0.15 * u) {
        // Knocked away on the way down: back up over it.
        cmd.down = false;
      } else if (there || stopped || this.blocked > BLOCK_REST || (cmd.card && cmd.down && this.wedged)) this.act(p);
      if (this.cmd && this.cmd.t > 5) this.act(p);
    }
    // A press: line up, push, a beat on the button, back off.
    const pr = this.ready ? this.pressing : null;
    if (pr) {
      pr.t += dt;
      const there = gap(p.tcp, this.goalAt) < 0.06 * u && Math.hypot(this.cv.x, this.cv.y) < 0.3 * u;
      // Whether the claw has stopped getting closer to where it is headed: the solver and the guards (the top of the
      // page, the wall) can settle it a little off the line, and then it goes on from there rather than hunt.
      const d = gap(p.tcp, pr.plan ? pr.plan.at : this.goalAt);
      if (pr.best === undefined || d < pr.best - 0.02 * u) {
        pr.best = d;
        pr.since = 0;
      } else pr.since = (pr.since ?? 0) + dt;
      const stalled = (s: number): boolean => (pr.since ?? 0) > PRESS_STALL && d < s * u;
      const next = (phase: 1 | 2): void => {
        pr.phase = phase;
        pr.t = 0;
        pr.best = undefined;
      };
      if (pr.plan) {
        // The rod: lined up, aimed and still, it slides out (as far as the switch along the way the claw really
        // points, and on by the stroke), done runs at the end of the stroke, and it goes back in.
        // (Its posture is the plan's own there, so a blend across a seam in the map does not hold it up.)
        const k = this.fk(this.q);
        const aimed = Math.abs(wrap(pr.plan.aim - k.a[3])) < 0.025;
        const calm = this.v.every((w) => Math.abs(w) < CALM);
        if (pr.phase === 0) {
          // Turned all the way, still, and on the spot (or as near as the guards let it come).
          const turned = this.aimK > 0.999 && Math.hypot(this.cv.x, this.cv.y) < 0.3 * u;
          if ((calm && aimed && turned && (d < 0.03 * u || stalled(0.12))) || pr.t > 4) {
            next(1);
            const dx = pr.plan.contact.x - k.tcp.x;
            const dy = pr.plan.contact.y - k.tcp.y;
            this.rodT = Math.min(ROD_MAX + 1, (dx * Math.cos(k.a[3]) + dy * Math.sin(k.a[3])) / u + pr.plan.stroke);
          }
        } else if (pr.phase === 1) {
          if (this.rod >= this.rodT - 1e-3 || pr.t > 2) {
            next(2);
            pr.done();
          }
        } else {
          if (pr.t > PRESS_DWELL) this.rodT = ROD_IN;
          if (pr.t > PRESS_DWELL && this.rod <= ROD_IN + 1e-3) {
            this.pressing = null;
            this.gripT = 0;
            // From the aimed posture back to the map's own at the easing's pace, not in one jump.
            const nat = [0, 0, 0, 0];
            (this.held ? this.carryField : this.field).pose(this.c, nat);
            for (let i = 0; i < 4; i++) this.ease[i] = this.qT[i]! - nat[i]!;
          }
        }
      } else if (pr.phase === 0) {
        // Lined up near enough, and slowing: the push takes it the rest of the way. A push along a line (a lever) lines
        // up closely, or it would come at the lever from the side; going round a place it cannot reach on the way, it
        // can be no nearer for a while, so only a stall close in counts.
        // It also waits for the joints to settle: crossing a seam on the way in, the joints blend across it over time
        // (see follow), and until they have, the claw sits off where it is headed and a push would go off the line.
        const line = !!pr.from;
        const calm = !line || (this.ease.every((e) => Math.abs(e) < CALM_EASE) && this.v.every((w) => Math.abs(w) < CALM));
        const near = calm && d < (line ? 0.04 : 0.12) * u && Math.hypot(this.cv.x, this.cv.y) < (line ? 0.4 : 0.8) * u;
        if (near || (calm && stalled(line ? 0.15 : 0.6)) || pr.t > 3) next(1);
      } else if (pr.phase === 1) {
        if (pr.tool === 'pin') this.pinT = 1;
        if (pr.tool === 'pin' ? this.pin >= 1 : there || stalled(0.25) || pr.t > 1) {
          next(2);
          pr.done();
        }
      } else {
        if (pr.t > PRESS_DWELL) this.pinT = 0;
        if (pr.t > PRESS_DWELL && this.pin <= 0 && (there || pr.t > 1)) {
          this.pressing = null;
          this.gripT = 0;
        }
      }
    }
    this.pin = clamp(this.pin + clamp(this.pinT - this.pin, -dt / PIN_TIME, dt / PIN_TIME), 0, 1);
    const rv = (this.rodT > this.rod ? ROD_OUT : ROD_BACK) * dt;
    this.rod = clamp(this.rod + clamp(this.rodT - this.rod, -rv, rv), ROD_IN, ROD_MAX + 1);

    // A nav link: the claw shuts to point at it on the way (shut, it is narrow enough to reach up under the top of
    // the page), and taps it once there, or as close as it can get: a quick open and shut.
    const pointing = this.ready && !!this.reachAt && !this.cmd && !this.held && !this.pressing;
    if (pointing && this.primed) this.gripT = PRESS_GRIP[this.primed];
    else if (pointing && this.pinch <= 0) {
      if (this.inJaws(p)) this.gripT = this.grip;
      else if (!this.tapped && settled && this.cv.x === 0 && this.cv.y === 0) {
        this.tapped = true;
        this.gripT = TAP_GRIP;
        this.pinch = TAP_HOLD;
      } else this.gripT = 1;
    }
    if (this.pinch > 0 && Math.abs(this.grip - this.gripT) < 1e-3) {
      this.pinch -= dt;
      if (this.pinch <= 0) this.gripT = pointing ? 1 : 0;
    }
    this.cardStep(dt, p);
    const [a, b, c, d] = this.ends(p);
    this.cable.step(dt, a, b, bench - 0.04 * u);
    this.hose.step(dt, c, d);
  }

  /** Each joint chases its target with its own limits; parking, they pace themselves to arrive together. */
  private servos(dt: number): void {
    // Pressing a wedged card: where the joints were, and how deep the arm was into the card.
    const was = this.wedged ? { q: [...this.q], f: [...this.f], fv: [...this.fv], d: this.depthInCard() } : null;
    const park = this.mode === 'park';
    const pace = park ? PARK_PACE : 1;
    const span = this.qT.map((t, i) => {
      const d = Math.abs(t - this.q[i]);
      const v = VMAX[i] * pace;
      const a = AMAX[i] * pace;
      return d > (v * v) / a ? d / v + v / a : 2 * Math.sqrt(d / a);
    });
    const longest = Math.max(...span, 1e-9);
    const e = this.qT.map((t, i) => t - this.q[i]);
    const next = e.map((ei, i) => {
      const vmax = VMAX[i] * pace * (park ? Math.max(0.05, span[i] / longest) : 1);
      const amax = AMAX[i] * pace;
      // As fast as the joint can go and still stop in time, softening near zero so it lands without buzzing.
      const vd = Math.sign(ei) * Math.min(vmax, Math.sqrt(2 * amax * Math.abs(ei)), GAIN * Math.abs(ei));
      return this.v[i] + clamp(vd - this.v[i], -amax * dt, amax * dt);
    });
    // The claw's own speed, from the joints' (each swings it about its axis): past CLAW_MAX, as when the joints catch
    // up after falling behind, every joint slows in the same proportion, so the claw keeps its line at its own pace.
    const p = this.fk(this.q);
    let vx = 0;
    let vy = 0;
    for (let i = 0; i < 4; i++) {
      vx -= (p.tcp.y - p.j[i].y) * next[i];
      vy += (p.tcp.x - p.j[i].x) * next[i];
    }
    const vc = Math.hypot(vx, vy);
    const cap = CLAW_MAX * this.g.u;
    if (vc > cap) for (let i = 0; i < 4; i++) next[i] *= cap / vc;
    for (let i = 0; i < 4; i++) {
      const dv = next[i] - this.v[i];
      this.v[i] = next[i];
      this.q[i] += this.v[i] * dt;
      if (Math.abs(e[i]) < 2e-4 && Math.abs(this.v[i]) < 0.03) {
        this.q[i] = this.qT[i];
        this.v[i] = 0;
      }
      this.fv[i] += (-OMEGA * OMEGA * this.f[i] - 2 * ZETA * OMEGA * this.fv[i] - FLEX[i] * (dv / dt)) * dt;
      this.f[i] += this.fv[i] * dt;
    }
    // The arm as drawn (servos and springs) stays out of the bench, the wall, its own base and the space above the page.
    guard(this.g, this.q, gripEdges(this.grip), this.f);
    // The force limit: a step that would press deeper into a wedged card is not taken, and the joints stop there.
    if (!was) {
      this.blocked = 0;
      return;
    }
    const lim = JAM * this.g.u;
    let d = this.depthInCard();
    if (d > lim && d > was.d + 1e-3) {
      this.q = was.q;
      this.f = was.f;
      this.fv = was.fv;
      this.v = this.v.map(() => 0);
      this.blocked += dt;
      d = was.d;
    } else this.blocked = 0;
    // Already deeper than that (the card, wedged, was pushed back into the claw): the joints ease out, a little a step.
    if (d > lim) this.backOff(d, lim / 2, dt);
  }

  /** Eases the joints out of a wedged card, from depth d (px) towards depth to, each no faster than BACK of its top
   *  speed: a Newton step along the depth's gradient over the joints, found by nudging each in turn. */
  private backOff(d: number, to: number, dt: number): void {
    const h = 1e-3;
    const grad = this.q.map((_, i) => {
      this.q[i] += h;
      const di = this.depthInCard();
      this.q[i] -= h;
      return (di - d) / h;
    });
    const n = grad.reduce((s, x) => s + x * x, 0);
    if (n < 1e-9) return;
    const k = (d - to) / n;
    for (let i = 0; i < 4; i++) this.q[i] -= clamp(k * grad[i], -BACK * VMAX[i] * dt, BACK * VMAX[i] * dt);
  }

  /** How deep the arm as drawn is into the free card, px. */
  private depthInCard(): number {
    const p = this.pose();
    return this.card.depth(colliders(p.j, p.a, this.grip, this.g.u));
  }

  /** Whether the card's centre lies between the open talons, where closing them takes it. */
  private betweenJaws(p: Pose): boolean {
    const at = unplace(basis(p.j[3], p.a[3], this.g.u), this.card);
    return at.x > CLAW.pivotX && at.x < JAWS.x && Math.abs(at.y) < JAWS.y;
  }

  /** Whether the free card lies between the talons, where shutting them would pinch it. */
  private inJaws(p: Pose): boolean {
    const at = unplace(basis(p.j[3], p.a[3], this.g.u), this.card);
    return at.x > CLAW.pivotX - CARD_R && at.x < JAWS.x + CARD_R && Math.abs(at.y) < JAWS.y + CARD_R;
  }

  /** The queued grip, now the claw is there: let go of the card, take it, or pinch the air. */
  private act(p: Pose): void {
    const forCard = !!this.cmd?.card;
    this.cmd = null;
    if (this.held) {
      this.release();
      return;
    }
    // At the card, or as near as the claw gets with the card between its talons (up against the base, say): closing
    // takes it, as a gripper takes whatever is between its jaws.
    if (gap(p.tcp, this.card) < 0.35 * this.g.u || (forCard && this.betweenJaws(p))) {
      this.take(p);
      return;
    }
    this.gripT = 1;
    this.pinch = 0.25;
  }

  /** Close on the card: it settles square between the talons, long side along the claw or across it, whichever is
   *  the smaller turn, and the talons close until they meet its sides. */
  private take(p: Pose): void {
    const c = this.card;
    const at = unplace(basis(p.j[3], p.a[3], this.g.u), c);
    const la = wrap(c.a - p.a[3]);
    const quarter = Math.round(la / (Math.PI / 2));
    Object.assign(this.seat, { fx: at.x, fy: at.y, fa: la, x: CLAW.hold, y: 0, a: quarter * (Math.PI / 2), t: 0 });
    this.held = true;
    this.last = null;
    this.gripT = quarter % 2 !== 0 ? HOLD.along : HOLD.across;
    this.pinch = 0;
  }

  /** Let go: the card leaves with the claw's motion, spin included. */
  private release(): void {
    this.held = false;
    this.gripT = 0;
    this.card.throw(this.cardV.x, this.cardV.y, this.cardV.w);
  }

  private cardStep(dt: number, p: Pose): void {
    const { u, j0, bench, wall, w } = this.g;
    const c = this.card;
    // The arm as moving circles: their speeds come from where they were a step ago.
    const now = colliders(p.j, p.a, this.grip, u);
    const prev = this.movers;
    this.movers = now.map((m, i) => ({
      ...m,
      vx: prev[i] ? (m.x - prev[i].x) / dt : 0,
      vy: prev[i] ? (m.y - prev[i].y) / dt : 0,
    }));
    if (this.held) {
      this.wedged = false;
      const s = this.seat;
      s.t = Math.min(1, s.t + dt / SEAT_TIME);
      const k = smooth(0, 1, s.t);
      const pos = place(basis(p.j[3], p.a[3], u), s.fx + (s.x - s.fx) * k, s.fy + (s.y - s.fy) * k);
      const a = p.a[3] + s.fa + wrap(s.a - s.fa) * k;
      if (this.last) {
        // Smoothed, so a release throws with the claw's motion, not one step's jitter.
        const blend = 0.3;
        this.cardV.x += ((pos.x - this.last.x) / dt - this.cardV.x) * blend;
        this.cardV.y += ((pos.y - this.last.y) / dt - this.cardV.y) * blend;
        this.cardV.w += (wrap(a - this.last.a) / dt - this.cardV.w) * blend;
      } else this.cardV = { x: 0, y: 0, w: 0 };
      this.last = { x: pos.x, y: pos.y, a };
      c.x = pos.x;
      c.y = pos.y;
      c.a = a;
      return;
    }
    const planes: Plane[] = [
      { nx: 0, ny: -1, d: -bench },
      { nx: 1, ny: 0, d: wall },
      { nx: -1, ny: 0, d: -Math.min(w, this.cardRight) },
      { nx: 0, ny: 1, d: this.g.ceil },
    ];
    const boxes: Box[] = PLATES.map((pl) => ({ x0: j0.x + pl.x0 * u, x1: j0.x + pl.x1 * u, y0: j0.y + pl.y0 * u, y1: bench }));
    // The base housing is as solid as the plates: the card never passes through the arm's base.
    const base = [{ x: j0.x, y: j0.y, r: HOUSING[0].r * u }];
    c.step(dt, planes, boxes, this.movers, base);
    this.wedged = c.depth(this.movers) > JAM * u && Math.hypot(c.vx, c.vy) < JAM_V * u;
  }

  /** Where the hoses attach: the cable from under J0 up the base link's outer side into J1, and the hose from J1's
   *  top over the upper arm into J2. Each end also sets the way the hose leaves it. */
  private ends(p: Pose): [End, End, End, End] {
    const { u } = this.g;
    const dirIn = (a: number, x: number, y: number): Vec => {
      const l = Math.hypot(x, y);
      const c = Math.cos(a);
      const s = Math.sin(a);
      return { x: (x * c - y * s) / l, y: (x * s + y * c) / l };
    };
    const b0 = basis(p.j[0], p.a[0], u);
    const b1 = basis(p.j[1], p.a[1], u);
    return [
      { p: place(basis(p.j[0], 0, u), 0.15, 0.48), t: dirIn(0, 1, -0.15) },
      { p: place(b0, L.base - 0.12, 0.36), t: dirIn(p.a[0], 1, -0.3) },
      { p: place(b1, 0.12, -0.42), t: dirIn(p.a[1], 0.5, -0.87) },
      { p: place(b1, L.upper - 0.28, -0.38), t: dirIn(p.a[1], 0.55, 0.83) },
    ];
  }

  private speed(): number {
    return Math.max(...this.v.map((v) => Math.abs(v)));
  }

  private settled(): boolean {
    return this.speed() < 0.05 && this.qT.every((t, i) => Math.abs(t - this.q[i]) < 0.01);
  }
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
