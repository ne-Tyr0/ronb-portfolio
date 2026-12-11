// The robot arm (DESIGN.md "Robot arm: the ink claw"): four joints in a plane, bolted to the wall at the sheet's left
// edge, as the owner drew it. This file is the machine: where the claw should go, the joint angles that put it there,
// the servos that drive them, the claw's grip, the card it can carry and the hoses that ride along. ink.ts draws the
// Frame it hands over.
// How it moves: the claw's target glides toward the pointer in a straight line (a speed and acceleration limit, like a
// robot's linear move); every step, inverse kinematics finds the joint angles that put the claw there, starting from
// where the joints are, so the arm never flips between two ways of reaching the same place, and a joint that lags is
// covered by the others; each joint's servo drives toward its angle with its own speed and acceleration limits, braking
// in time so it never runs past, and rides on a little spring. Parking is a joint move, every joint arriving together.
// Lengths are in u, a size in px that the stage sets. Angles are radians in screen space (y down): positive turns
// clockwise; the readouts flip them to the usual counterclockwise sense.
import { Card, type Box, type Mover, type Plane } from './card';
import { Rope, type End } from './rope';
import { CARD, CLAW, HOLD, HOUSING, J0_HIGH, L, PLATES, colliders } from './parts';
import { UP, along, basis, clamp, gap, place, smooth, unplace, wrap, type Vec } from './math';

export type { Vec } from './math';
export type Status = 'parked' | 'parking' | 'tracking' | 'reach' | 'grip' | 'holding';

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
// controller makes it. Each joint also rides on a stiff spring (the arm's give), kicked by acceleration.
const VMAX = [2.4, 3.2, 4.2, 7];
const AMAX = [14, 20, 28, 45];
const FLEX = [1.6, 1.4, 1.1, 0.6];
const OMEGA = 2 * Math.PI * 6;
const ZETA = 0.24;
const PARK_PACE = 0.55;
const GAIN = 36; // 1/s: how hard a servo closes the last of its gap
// The claw's straight-line glide: top speed u/s and acceleration u/s².
const VLIN = 5.2;
const ALIN = 24;
const GRIP_RATE = 5; // open to shut, per second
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
const MU = 0.035;
const W_ANGLE = 0.5;
const W_KEEP = 6;
const PHI_RATE = 3; // rad/s: the fastest the claw's wanted angle turns, so the arm never whips round to follow it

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
}

export function geometry(w: number, h: number, top: number, bench: number): Geometry {
  const drawH = Math.max(1, bench - top);
  // As big as the sheet allows: the parked arm stands about 3.35u above the bench.
  const u = clamp(Math.min(w * (w < 600 ? 0.19 : 0.15), drawH / 3.6), 26, 200);
  const wall = 0.24 * u;
  return { w, h, u, top, bench, wall, j0: { x: wall + 0.95 * u, y: bench - J0_HIGH * u } };
}

/** The way the claw should point at t, with the shoulder at j1: straight down near the bench, ready to pick up; out at
 *  far or high targets, so the arm reaches with it. Carrying the card it stays nearly level, leaning out only a little
 *  for far reaches. Blended as directions, never as raw angles, so it never swings the long way round. */
function toolAngle(g: Geometry, t: Vec, j1: Vec, carry: boolean): number {
  const { u, bench, top } = g;
  const dx = t.x - j1.x;
  const dy = t.y - j1.y;
  const d = Math.hypot(dx, dy) || 1;
  const far = smooth(0.55, 0.95, d / ((L.upper + L.fore + CLAW.hold) * u));
  const high = smooth(top + 1.3 * u, top + 0.3 * u, t.y);
  const low = smooth(bench - 1.8 * u, bench - 0.8 * u, t.y);
  const s = (carry ? 0.5 * far : Math.max(far, high)) * (1 - low);
  return Math.atan2(1 - s + s * (dy / d), s * (dx / d + 0.2));
}

/** A target moved into reach, with the claw angle and base lean that reach it most comfortably. */
interface Fit {
  at: Vec;
  phi: number;
  lean: number;
}

/** Where the claw can get to: a grid over the sheet, built once per size, marking the places the claw reaches with a
 *  natural angle (elbow up, elbow inside the sheet, wrist and claw off the bench and the wall), each with the angle
 *  and lean that do it closest to the natural ones. A target outside moves to the nearest place inside, so the arm
 *  goes as close as it can instead of contorting. Carrying, the angle may stray less, so the card stays level and the
 *  arm stops short where it could only reach by tipping the card. */
class Reach {
  private readonly x0: number;
  private readonly y0: number;
  private readonly cell: number;
  private readonly cols: number;
  private readonly rows: number;
  private readonly ok: Uint8Array;
  private readonly phi: Float32Array;
  private readonly lean: Float32Array;
  private readonly near: Int32Array;

  constructor(
    private readonly g: Geometry,
    carry: boolean,
  ) {
    const { u, j0, w, bench, wall } = g;
    const spread = carry ? 0.45 : 0.8;
    this.cell = 0.2 * u;
    this.x0 = j0.x + 0.5 * u;
    this.y0 = 0.15 * u;
    this.cols = Math.max(1, Math.ceil((w - 0.1 * u - this.x0) / this.cell) + 1);
    this.rows = Math.max(1, Math.ceil((bench - GRAB * u - this.y0) / this.cell) + 1);
    const n = this.cols * this.rows;
    this.ok = new Uint8Array(n);
    this.phi = new Float32Array(n);
    this.lean = new Float32Array(n);
    this.near = new Int32Array(n).fill(-1);
    const A = L.upper * u;
    const B = L.fore * u;
    const T = CLAW.hold * u;
    for (let i = 0; i < n; i++) {
      const t = this.centre(i);
      const rest = clamp(0.45 * wrap(Math.atan2(t.y - j0.y, t.x - j0.x) - UP), -0.2, 0.9);
      let best = Infinity;
      for (let qi = 0; qi < 12; qi++) {
        const q0 = LIMITS[0][0] + ((LIMITS[0][1] - LIMITS[0][0]) * qi) / 11;
        const a0 = UP + q0;
        const j1 = along(j0, L.base * u, a0);
        const want = toolAngle(g, t, j1, carry);
        for (let pi = 0; pi < 15; pi++) {
          const phi = want + ((pi - 7) / 7) * spread;
          const cost = (phi - want) ** 2 + 0.5 * (q0 - rest) ** 2;
          if (cost >= best) continue;
          const wx = t.x - T * Math.cos(phi);
          const wy = t.y - T * Math.sin(phi);
          const ex = wx - j1.x;
          const ey = wy - j1.y;
          const e = Math.hypot(ex, ey);
          if (e > (A + B) * 0.998 || e < Math.abs(A - B) * 1.002) continue;
          const a1 = Math.atan2(ey, ex) - Math.acos(clamp((A * A + e * e - B * B) / (2 * A * e), -1, 1));
          const j2 = along(j1, A, a1);
          const a2 = Math.atan2(wy - j2.y, wx - j2.x);
          const q = [q0, wrap(a1 - a0), wrap(a2 - a1), wrap(phi - a2)];
          if (q.some((v, k) => v < LIMITS[k][0] || v > LIMITS[k][1])) continue;
          const r2 = HOUSING[2].r * u;
          if (j2.y < r2 * 0.9 || j2.y > bench - r2 || j2.x < wall + r2 + 0.1 * u) continue;
          if (wy > bench - 0.32 * u || wx < wall + 0.42 * u || t.y + (1.1 - CLAW.hold) * u * Math.sin(phi) > bench - 0.04 * u) continue;
          best = cost;
          this.ok[i] = 1;
          this.phi[i] = phi;
          this.lean[i] = q0;
        }
      }
    }
    // For each place out of reach, the nearest place in it.
    for (let i = 0; i < n; i++) {
      if (this.ok[i]) continue;
      let d = Infinity;
      const ci = i % this.cols;
      const ri = (i / this.cols) | 0;
      for (let k = 0; k < n; k++) {
        if (!this.ok[k]) continue;
        const dd = ((k % this.cols) - ci) ** 2 + (((k / this.cols) | 0) - ri) ** 2;
        if (dd < d) {
          d = dd;
          this.near[i] = k;
        }
      }
    }
  }

  private centre(i: number): Vec {
    const { u, w, bench } = this.g;
    return {
      x: Math.min(w - 0.1 * u, this.x0 + (i % this.cols) * this.cell),
      y: Math.min(bench - GRAB * u, this.y0 + ((i / this.cols) | 0) * this.cell),
    };
  }

  fit(t: Vec): Fit {
    const gx = clamp((t.x - this.x0) / this.cell, 0, this.cols - 1);
    const gy = clamp((t.y - this.y0) / this.cell, 0, this.rows - 1);
    let i = Math.round(gy) * this.cols + Math.round(gx);
    let at = t;
    if (!this.ok[i]) {
      const k = this.near[i];
      if (k < 0) return { at: t, phi: Math.PI / 2, lean: 0 };
      // Just inside the nearest reachable place, on the side toward the target.
      const p = this.centre(k);
      const d = Math.hypot(t.x - p.x, t.y - p.y) || 1;
      const s = Math.min(1, (0.45 * this.cell) / d);
      at = { x: p.x + (t.x - p.x) * s, y: p.y + (t.y - p.y) * s };
      i = k;
    }
    // The angle and lean, blended across the reachable places round the point, so they change smoothly.
    const fx = clamp((at.x - this.x0) / this.cell, 0, this.cols - 1);
    const fy = clamp((at.y - this.y0) / this.cell, 0, this.rows - 1);
    const c0 = Math.min(this.cols - 2, Math.floor(fx));
    const r0 = Math.min(this.rows - 2, Math.floor(fy));
    let wsum = 0;
    let phi = 0;
    let lean = 0;
    for (const [dc, dr] of [
      [0, 0],
      [1, 0],
      [0, 1],
      [1, 1],
    ]) {
      const c = c0 + dc;
      const r = r0 + dr;
      if (c < 0 || r < 0) continue;
      const k = r * this.cols + c;
      if (!this.ok[k]) continue;
      const wgt = (1 - Math.abs(fx - c)) * (1 - Math.abs(fy - r));
      if (wgt <= 0) continue;
      wsum += wgt;
      phi += wgt * this.phi[k];
      lean += wgt * this.lean[k];
    }
    return wsum > 1e-6 ? { at, phi: phi / wsum, lean: lean / wsum } : { at, phi: this.phi[i], lean: this.lean[i] };
  }
}

/** Everything the drawing needs for one moment of the arm. */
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
  /** The pointer, drawn as a cross. */
  aim: Vec | null;
  /** A queued grip, until the claw gets there. */
  cmd: Vec | null;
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
  private q = [...PARK];
  private v = [0, 0, 0, 0];
  private f = [0, 0, 0, 0];
  private fv = [0, 0, 0, 0];
  private qT = [...PARK];
  /** The claw's glide: where it is headed now, its speed, and the angle it should point. */
  private c: Vec = { x: 0, y: 0 };
  private cv: Vec = { x: 0, y: 0 };
  private phi = 0;
  private grip = 0;
  private gripT = 0;
  private pinch = 0;
  private aim: Vec | null = null;
  private reachAt: Vec | null = null;
  private tapped = false;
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
  private reachMap = new Reach(this.g, false);
  private carryMap = new Reach(this.g, true);
  /** The goal, moved into reach. */
  private goalAt: Vec = { x: 0, y: 0 };
  private readonly cable = new Rope(13, 2, 0.55);
  private readonly hose = new Rope(15, 3, 0.6);

  /** idleAfter: seconds without input before the arm parks. */
  constructor(idleAfter: number) {
    this.idleAfter = idleAfter;
  }

  resize(g: Geometry): void {
    this.g = g;
    const { u, j0, bench, w } = g;
    this.aim = null;
    this.reachAt = null;
    this.cmd = null;
    this.mode = 'park';
    this.qT = [...PARK];
    this.movers = [];
    this.reachMap = new Reach(g, false);
    this.carryMap = new Reach(g, true);
    this.card.size(u);
    if (!this.held) this.card.place(clamp(j0.x + 4.6 * u, j0.x + 2 * u, w - 0.5 * u), bench - (CARD.w / 2) * u, Math.PI / 2);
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

  /** The pointer, or null when it leaves. */
  point(p: Vec | null): void {
    this.aim = p;
  }

  /** A click or tap: go there and grip. On or near the card, go for the card; holding it, put it down there. */
  click(p: Vec): void {
    const { u } = this.g;
    this.aim = p;
    const forCard = !this.held && gap(p, this.card) < 0.6 * u;
    this.cmd = { at: this.clampT(forCard ? this.card : p), t: 0, card: forCard, down: false, from: { x: this.card.x, y: this.card.y } };
  }

  /** A nav link to reach for, or null. */
  reach(p: Vec | null): void {
    this.reachAt = p && this.clampT(p);
    this.tapped = false;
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
      this.pinch > 0 ||
      this.seat.t < 1 ||
      (!this.held && !this.card.asleep) ||
      this.cv.x !== 0 ||
      this.cv.y !== 0 ||
      ropes;
    const status: Status = this.held
      ? 'holding'
      : this.grip > 0.01 || this.gripT > 0
        ? 'grip'
        : this.reachAt
          ? 'reach'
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
      aim: this.aim,
      cmd: this.cmd?.at ?? null,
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
    const cmd = this.cmd;
    if (cmd) {
      if (cmd.card) {
        // Over the card first, then straight down: the claw closes round its top, its tips clear of the bench.
        const { u, bench } = this.g;
        const at = this.clampT({ x: this.card.x, y: Math.min(this.card.y, bench - GRAB * u) });
        cmd.at = cmd.down ? at : this.clampT({ x: at.x, y: at.y - OVER * u });
      }
      return cmd.at;
    }
    if (this.reachAt) return this.reachAt;
    if (this.aim && this.idle < this.idleAfter) return this.clampT(this.aim);
    return null;
  }

  private fk(q: readonly number[]): Pose {
    const { u, j0 } = this.g;
    const a0 = UP + q[0];
    const a1 = a0 + q[1];
    const a2 = a1 + q[2];
    const a3 = a2 + q[3];
    const j1 = along(j0, L.base * u, a0);
    const j2 = along(j1, L.upper * u, a1);
    const j3 = along(j2, L.fore * u, a2);
    return { q: [...q], a: [a0, a1, a2, a3], j: [j0, j1, j2, j3], tcp: along(j3, CLAW.hold * u, a3) };
  }

  /** The arm as drawn: the servos plus their springs. */
  private pose(): Pose {
    return this.fk(this.q.map((v, i) => v + this.f[i]));
  }

  /** The claw's target glides toward the goal: straight, capped in speed and acceleration. */
  private glide(goal: Vec, dt: number, pace = 1): void {
    const { u } = this.g;
    const dx = goal.x - this.c.x;
    const dy = goal.y - this.c.y;
    const d = Math.hypot(dx, dy);
    const speed = Math.min(VLIN * pace * u, Math.sqrt(2 * ALIN * u * d));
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
    if (d < 0.003 * u && Math.hypot(this.cv.x, this.cv.y) < 0.05 * u) {
      this.c = { ...goal };
      this.cv = { x: 0, y: 0 };
    }
  }

  /** Joint angles that put the claw on t, pointing along phi: damped least squares, continued from the last answer,
   *  with the joint limits and soft walls that keep the elbow, wrist and claw off the bench, the wall and the top. */
  private ik(t: Vec, phi: number, lean: number): void {
    const { u, bench, wall } = this.g;
    const q = this.qT;
    // A comfortable pose to lean toward, with the base turned as the reach map found best.
    const rest = [lean, 1.0, 1.4, 0];
    for (let it = 0; it < 2; it++) {
      const p = this.fk(q);
      const A = new Array<number>(16).fill(0);
      const b = [0, 0, 0, 0];
      const row = (J: readonly number[], e: number, w: number): void => {
        for (let i = 0; i < 4; i++) {
          b[i] += w * J[i] * e;
          for (let k = 0; k < 4; k++) A[i * 4 + k] += w * J[i] * J[k];
        }
      };
      // d(point)/d(joint i) for a point carried by joints 0..k: the point swung about joint i.
      const jac = (P: Vec, k: number, axis: 'x' | 'y'): number[] =>
        p.j.map((J, i) => (i > k ? 0 : axis === 'x' ? -(P.y - J.y) / u : (P.x - J.x) / u));
      row(jac(p.tcp, 3, 'x'), (t.x - p.tcp.x) / u, 1);
      row(jac(p.tcp, 3, 'y'), (t.y - p.tcp.y) / u, 1);
      row([1, 1, 1, 1], wrap(phi - p.a[3]), W_ANGLE);
      const tip = along(p.j[3], 1.1 * u, p.a[3]);
      const keep: [Vec, number, number][] = [
        [p.j[2], 1, HOUSING[2].r],
        [p.j[3], 2, 0.32],
        [p.tcp, 3, 0.12],
        [tip, 3, 0.04],
      ];
      for (const [P, k, m] of keep) {
        const floor = bench - m * u;
        if (P.y > floor) row(jac(P, k, 'y'), (floor - P.y) / u, W_KEEP);
        const side = wall + (m + 0.1) * u;
        if (P.x < side) row(jac(P, k, 'x'), (side - P.x) / u, W_KEEP);
      }
      const ceiling = HOUSING[2].r * u * 0.9;
      if (p.j[2].y < ceiling) row(jac(p.j[2], 1, 'y'), (ceiling - p.j[2].y) / u, W_KEEP);
      for (let i = 0; i < 4; i++) {
        A[i * 4 + i] += LAMBDA * LAMBDA * EFFORT[i] + MU * MU;
        b[i] += MU * MU * (rest[i] - q[i]);
      }
      let dq = solve4(A, b);
      // A joint against its stop drops out, so the others make up the difference.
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
      for (let i = 0; i < 4; i++) q[i] = clamp(q[i] + clamp(dq[i], -0.3, 0.3), LIMITS[i][0], LIMITS[i][1]);
    }
  }

  private tick(dt: number): void {
    const { u, bench } = this.g;
    this.time += dt;
    const target = this.goal();
    if (target) {
      if (this.mode === 'park') {
        // Take over from wherever the joints are, so nothing jumps.
        const p = this.fk(this.q);
        this.mode = 'track';
        this.c = { ...p.tcp };
        this.cv = { x: 0, y: 0 };
        this.phi = p.a[3];
      }
      const map = this.held ? this.carryMap : this.reachMap;
      this.goalAt = map.fit(target).at;
      // Down onto the card at a slower, careful pace.
      this.glide(this.goalAt, dt, this.cmd?.card && this.cmd.down ? 0.4 : 1);
      const fit = map.fit(this.c);
      const turn = wrap(fit.phi - this.phi) * (1 - Math.exp(-12 * dt));
      this.phi += clamp(turn, -PHI_RATE * dt, PHI_RATE * dt);
      // The joint angles that put the claw there, solved from where the joints are now.
      this.qT = [...this.q];
      this.ik(this.c, this.phi, fit.lean);
      // Out of reach, or the joints behind, the glide waits just ahead of the claw instead of running off.
      const tcp = this.fk(this.q).tcp;
      const ex = this.c.x - tcp.x;
      const ey = this.c.y - tcp.y;
      const el = Math.hypot(ex, ey);
      if (el > 0.5 * u) {
        this.c = { x: tcp.x + (ex / el) * 0.5 * u, y: tcp.y + (ey / el) * 0.5 * u };
        const out = (this.cv.x * ex + this.cv.y * ey) / el;
        if (out > 0) {
          this.cv.x -= (out * ex) / el;
          this.cv.y -= (out * ey) / el;
        }
      }
    } else if (this.mode === 'track') {
      this.mode = 'park';
      this.qT = [...PARK];
      this.cv = { x: 0, y: 0 };
    }
    this.servos(dt);
    this.grip += clamp(this.gripT - this.grip, -GRIP_RATE * dt, GRIP_RATE * dt);

    const p = this.pose();
    const settled = this.settled();
    const cmd = this.cmd;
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
      } else if (there || stopped) this.act(p);
      if (this.cmd && this.cmd.t > 5) this.act(p);
    }
    // A nav link: tap it once the claw gets there, or as close as it can.
    if (this.reachAt && !this.tapped && !this.cmd && !this.held && settled && this.cv.x === 0 && this.cv.y === 0) {
      this.tapped = true;
      this.gripT = 1;
      this.pinch = 0.2;
    }
    if (this.pinch > 0 && Math.abs(this.grip - this.gripT) < 1e-3) {
      this.pinch -= dt;
      if (this.pinch <= 0) this.gripT = 0;
    }
    this.cardStep(dt, p);
    const [a, b, c, d] = this.ends(p);
    this.cable.step(dt, a, b, bench - 0.04 * u);
    this.hose.step(dt, c, d);
  }

  /** Each joint chases its target with its own limits; parking, they pace themselves to arrive together. */
  private servos(dt: number): void {
    const park = this.mode === 'park';
    const pace = park ? PARK_PACE : 1;
    const span = this.qT.map((t, i) => {
      const d = Math.abs(t - this.q[i]);
      const v = VMAX[i] * pace;
      const a = AMAX[i] * pace;
      return d > (v * v) / a ? d / v + v / a : 2 * Math.sqrt(d / a);
    });
    const longest = Math.max(...span, 1e-9);
    for (let i = 0; i < 4; i++) {
      const e = this.qT[i] - this.q[i];
      const vmax = VMAX[i] * pace * (park ? Math.max(0.05, span[i] / longest) : 1);
      const amax = AMAX[i] * pace;
      // As fast as the joint can go and still stop in time, softening near zero so it lands without buzzing.
      const vd = Math.sign(e) * Math.min(vmax, Math.sqrt(2 * amax * Math.abs(e)), GAIN * Math.abs(e));
      const dv = clamp(vd - this.v[i], -amax * dt, amax * dt);
      this.v[i] += dv;
      this.q[i] += this.v[i] * dt;
      if (Math.abs(e) < 2e-4 && Math.abs(this.v[i]) < 0.03) {
        this.q[i] = this.qT[i];
        this.v[i] = 0;
      }
      this.fv[i] += (-OMEGA * OMEGA * this.f[i] - 2 * ZETA * OMEGA * this.fv[i] - FLEX[i] * (dv / dt)) * dt;
      this.f[i] += this.fv[i] * dt;
    }
  }

  /** The queued grip, now the claw is there: let go of the card, take it, or pinch the air. */
  private act(p: Pose): void {
    this.cmd = null;
    if (this.held) {
      this.release();
      return;
    }
    if (gap(p.tcp, this.card) < 0.35 * this.g.u) {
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
      { nx: -1, ny: 0, d: -w },
      { nx: 0, ny: 1, d: 0 },
    ];
    const boxes: Box[] = PLATES.map((pl) => ({ x0: j0.x + pl.x0 * u, x1: j0.x + pl.x1 * u, y0: j0.y + pl.y0 * u, y1: bench }));
    c.step(dt, planes, boxes, this.movers);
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
