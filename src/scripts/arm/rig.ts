// The robot arm (DESIGN.md "Robot arm: the ink claw"): four joints in a plane, bolted to the wall at the sheet's left
// edge, as the owner drew it. This file is the machine: where the claw should go, the servos that drive the joints, the
// claw's grip and the hoses that ride along. The joint angles that put the claw somewhere are
// pose.ts, the map of them field.ts, and the rod's way to a switch rod.ts; ink.ts draws the Frame it hands over.
// How it moves: the arm's posture is mapped over the sheet once per size (Field): for every place the claw can reach,
// the joint angles that reach it, each solved from its neighbours', so the posture changes smoothly as the claw moves
// and never flips. The claw's target glides toward the pointer in a straight line, or round the places it cannot
// reach, never faster than the joints can follow; the joint angles are the field's posture there, put exactly on the
// target; each joint's servo drives toward its angle with its own speed and acceleration limits, braking in time so it
// never runs past. What is drawn is the link on the servo's stiff, well damped spring, so a push comes on and goes off
// smoothly however hard the motor switches. Parking is a joint move, every joint arriving together. The machine steps at 240 Hz and is drawn between its last two steps, wherever the screen's frame falls.
// Lengths are in u, a size in px that the stage sets. Angles are radians in screen space (y down): positive turns
// clockwise; the readouts flip them to the usual counterclockwise sense.
import { PUSH, load, resist } from '../weight';
import { HOLD, L, ROD_IN } from './parts';
import { along, basis, clamp, gap, place, smooth, wrap, type Vec } from './math';
import { Rope, type End } from './rope';
import { PARK, VMAX, AMAX, FLEX, OMEGA, ZETA, GRAB, type Geometry, geometry, fkq, parkPose, lift, gripEdges, guard, brake, exactly, type Pose } from './pose';
import { SHARE, Field } from './field';
import { ROD_MAX, ROD_OUT, ROD_BACK, ROD_BLEND, ROD_GRIP, type RodAsk, type RodPlan, Rods } from './rod';

export type { Vec } from './math';
export { geometry, type Geometry } from './pose';
export type { Keepout, RodAsk } from './rod';
export type Status = 'parked' | 'parking' | 'tracking' | 'reach' | 'grip' | 'press' | 'haul';

// The fastest the claw itself moves, u/s: catching up after a lag, every joint slows in proportion so the claw keeps
// to this instead of whipping.
const CLAW_MAX = 5;
const PARK_PACE = 0.55;
// Joint by joint, as the arms on Work and the Lab move (owner, 2026-12-22): on a long move each joint follows its
// target LAG seconds behind, base to wrist, so the base sets off, then the shoulder, the elbow and last the wrist, and
// they come to rest in the same order. Within LAG_NEAR (u) of where the claw is headed the lag runs out, so it still
// lands exactly on the spot, and near moves have none. LAG_UP and LAG_DOWN are how fast it comes and goes, per second:
// slow enough that a joint catching up stays within its speed.
const LAG = [0, 0.06, 0.13, 0.2];
const LAG_NEAR = [0.5, 1.8] as const;
const LAG_UP = 3;
const LAG_DOWN = 1.6;
/** Steps of joint targets kept, for the longest lag. */
const PAST = 80;
const GAIN = 24; // 1/s: how hard a servo closes the last of its gap
// The claw's straight-line glide: top speed u/s and acceleration u/s².
const VLIN = 3.7;
const ALIN = 8;
// How it closes the last of the way, 1/s: easing in, so it follows a moving pointer instead of catching it, stopping and
// setting off again.
const CLOSE = 5;
const GRIP_RATE = 5; // open to shut, per second
const CARRY = 0.82; // shut round the hook of a thing it carries
/** What a click may find for the claw to take: asked as it shuts there. The way to let go of it, or null. */
export type Take = () => (() => void) | null;
/** How long the rod stays on a switch once it is home, s. */
const PRESS_DWELL = 0.2;
/** How far each joint gives under the full load of a button, or of a load it hauls, rad: always downward. */
const GIVE = [0.006, 0.016, 0.022, 0];
/** Hauling: the share of the glide's top speed and acceleration a load leaves, and how hard it hangs on the arm. */
const HAUL_PACE = 0.4;
const HAUL_LOAD = 0.8;
/** The postures of a lift, this far apart, u; how near the lug the arm turns into them. */
const LIFT_STEP = 0.16;
const LIFT_NEAR = 1.1;
/** Seconds without getting closer that end the line-up. */
const PRESS_STALL = 0.12;
// Still enough to put the rod out: every joint turning slower than this, rad/s.
const CALM = 0.55;
/** The half size of the square that marks a spot the claw is headed for, u. */
const SPOT = 0.14;
const STEP = 1 / 240;
// The posture: the map's own at the claw, followed at FLOW (rad/s, critically damped), so where neighbouring places are
// reached two different ways, or the arm takes over from parking, the joints pass from one to the other in one calm
// move while the claw itself keeps to its path (see follow).
const FLOW = 14;
/** A load on rails the arm hauls up from under the floor and lets down again: where its lug is held (x, y), between rest
 *  (down) and top, where it is wanted, and whether the claw has it. Let go, it stays where it is: the rails have a pawl. */
interface Hoist {
  x: number;
  /** The load's sides. */
  x0: number;
  x1: number;
  y: number;
  rest: number;
  top: number;
  want: number;
  held: boolean;
  /** Home at an end, up or down. */
  home: boolean;
  /** The arm's postures up the lift, LIFT_STEP apart from the bottom (see lift). */
  way: number[][];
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
  /** The rod's tip, u past the hold point; ROD_IN when it is in. */
  rod: number;
  /** The pointer, drawn as a cross. */
  aim: Vec | null;
  /** The spot a queued grip is headed for, until the claw gets there: its centre, its half size (u), and how long ago
   *  it was asked for (s). */
  target: { x: number; y: number; hw: number; hh: number; t: number } | null;
  /** The hoses' points: the base cable, then the hose over the upper arm. */
  hoses: Vec[][];
  status: Status;
  moving: boolean;
  /** Simulated seconds. */
  t: number;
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
  /** The joint targets of the last PAST steps, newest at pastAt; how much of the lag is in now, 0..1; and the targets
   *  the servos chase, each joint its own way behind. */
  private readonly past = Array.from({ length: PAST }, () => [...PARK]);
  private pastAt = 0;
  private lag = 0;
  private qS = [...PARK];
  /** The claw's glide: where it is headed now, and its speed. */
  private c: Vec = { x: 0, y: 0 };
  private cv: Vec = { x: 0, y: 0 };
  private grip = 0;
  private gripT = 0;
  private pinch = 0;
  private aim: Vec | null = null;
  private reachAt: Vec | null = null;
  /** A press under way, with the rod: how (the plan), the phase (0 lining up, 1 the rod going out, 2 pushing it
   *  in, 3 home and going back in), the seconds in that phase, and what to run at the end of the stroke. */
  private pressing: {
    plan: RodPlan;
    phase: 0 | 1 | 2 | 3;
    t: number;
    /** How far out the rod meets the switch, u. */
    touch: number;
    done: () => void;
    /** Lining up: the nearest the claw has come, and how long ago; the seconds spent turning into the aimed posture. */
    best?: number;
    since?: number;
    turned: number;
  } | null = null;
  /** How far into its aimed posture the arm has turned, 0..1 (see follow). */
  private aimK = 0;
  /** The rod's tip, u past the hold point (ROD_IN: in), and where it is headed. */
  private rod = ROD_IN;
  private rodT = ROD_IN;
  /** A queued grip. */
  private cmd: { at: Vec; t: number; take?: Take } | null = null;
  /** What it carries: how to let go of it. */
  private holding: (() => void) | null = null;
  private idle = Infinity;
  private time = 0;
  private acc = 0;
  /** The step before, as drawn: the joints and the hoses, for the frames that fall between two steps. */
  private was: { q: number[]; rod: number; hoses: Vec[][] } | null = null;
  private field = new Field(this.g);
  private rods = new Rods(this.g, this.field);
  /** The posture as it flows, and its speed. */
  private flow = [...PARK];
  private flowV = [0, 0, 0, 0];
  /** The goal, moved into reach. */
  private goalAt: Vec = { x: 0, y: 0 };
  private hoist: Hoist | null = null;
  /** The load came home, up (true) or down. */
  onLatch: ((up: boolean) => void) | null = null;
  /** How far the claw is turned straight down for the load, 0..1; how hard something bears on the arm, 0..1. */
  private plumb = 0;
  private load = 0;
  private readonly cable = new Rope(13, 2, 0.55);
  private readonly hose = new Rope(15, 3, 0.6);

  /** idleAfter: seconds without input before the arm parks. */
  constructor(idleAfter: number) {
    this.idleAfter = idleAfter;
  }

  resize(g: Geometry): void {
    const first = this.g.w === 1;
    this.g = g;
    const { u, bench } = g;
    this.park = parkPose(g);
    // The first time, it starts parked (later, it moves there from where it was).
    if (first) this.q = [...this.park];
    this.aim = null;
    this.reachAt = null;
    this.cmd = null;
    this.mode = 'park';
    this.was = null;
    this.qT = [...this.park];
    for (const row of this.past) row.splice(0, 4, ...this.q);
    // A press cut short by the resize still counts, so whatever waits on it goes ahead.
    const pressed = this.pressing?.phase === 3 ? null : this.pressing?.done;
    this.pressing = null;
    this.rod = this.rodT = ROD_IN;
    pressed?.();
    this.field = new Field(g);
    this.rods = new Rods(g, this.field);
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
    return this.field.ready;
  }

  /** Build the reach map for up to ms milliseconds (Infinity: to the end). True once it is built. */
  work(ms: number): boolean {
    return this.ready || this.field.work(ms);
  }

  /** The pointer, or null when it leaves. */
  point(p: Vec | null): void {
    this.aim = p;
  }

  /** A click or tap: go there and grip. A click on the spot it is already headed for does nothing, so rapid clicks never
   *  restart a move halfway. */
  click(p: Vec, take?: Take): boolean {
    if (this.pressing || this.hauling) return false;
    if (this.cmd && gap(this.clampT(p), this.cmd.at) < 0.3 * this.g.u) return true;
    this.aim = p;
    this.cmd = { at: this.clampT(p), t: 0, take };
    return true;
  }
  /** Let go of what it carries. */
  drop(): void {
    const free = this.holding;
    if (!free) return;
    this.holding = null;
    this.gripT = 0;
    free();
  }

  /** The load to haul: where its lug may be (the first place it can be lifted the whole way from, else the one it gets
   *  highest from), its sides, and the lug's y down and up. Returns the lug's x. */
  setHoist(xs: readonly number[], x0: number, x1: number, rest: number, top: number): number {
    const step = LIFT_STEP * this.g.u;
    let x = xs[0]!;
    let way: number[][] = [];
    for (const at of xs) {
      const w = lift(this.g, at, rest, top, step);
      if (w.length > way.length) {
        way = w;
        x = at;
      }
      if (rest - (w.length - 1) * step <= top) break;
    }
    const up = Math.max(top, rest - Math.max(0, way.length - 1) * step);
    const y = this.hoist && this.hoist.want < this.hoist.rest ? up : rest;
    this.hoist = { x, x0, x1, y, rest, top: up, want: y, held: false, home: true, way };
    return x;
  }
  /** How high the load gets: the lug's hold point there. */
  get hoistTop(): number {
    return this.hoist?.top ?? 0;
  }
  /** Where the load should be, 0 down to 1 up. now: put it there, without the arm. */
  hoistTo(k: number, now = false): void {
    const h = this.hoist;
    if (!h) return;
    h.want = h.rest + (h.top - h.rest) * k;
    if (!now) return;
    h.y = h.want;
    h.home = true;
    if (h.held) this.gripT = 0;
    h.held = false;
  }
  /** On the load, or close to its lug: the arm moves by the lift's own postures. */
  private get lifting(): boolean {
    const h = this.hoist;
    return !!h && !this.pressing && h.way.length > 1 && this.hauling && (h.held || gap(this.c, h) < LIFT_NEAR * this.g.u);
  }
  /** A small arm has as far to lift as a big one, in more of its own lengths: it goes faster for its size. */
  private get haulPace(): number {
    return HAUL_PACE * clamp(130 / this.g.u, 1, 1.7);
  }
  /** The fastest the load may go here, px/s, so every joint keeps to its servo. */
  private liftSpeed(): number {
    const { rest, way } = this.hoist!;
    const step = LIFT_STEP * this.g.u;
    const i = clamp(Math.floor((rest - this.c.y) / step), 0, way.length - 2);
    let least = Infinity;
    for (let k = Math.max(0, i - 1); k <= Math.min(way.length - 2, i + 1); k++) {
      for (let n = 0; n < 4; n++) least = Math.min(least, (SHARE * VMAX[n]! * step) / Math.max(1e-6, Math.abs(way[k + 1]![n]! - way[k]![n]!)));
    }
    return least;
  }
  /** Where the load's lug is, px. */
  get hoistY(): number {
    return this.hoist?.y ?? 0;
  }
  /** The load is the arm's business: up, or on the way. Up, the arm keeps hold of it, but for a switch. */
  private get hauling(): boolean {
    const h = this.hoist;
    if (!h) return false;
    const moving = !h.home || Math.abs(h.want - h.y) > 0.2 * this.g.u;
    if (this.reachAt && !moving) return false;
    return moving || h.held || h.want < h.rest;
  }

  /** A place to wait lined up at, or null: the claw takes the rod's grip, and opens again when the wait ends. */
  private reach(p: Vec | null): void {
    this.reachAt = p && this.clampT(p);
    if (!p && !this.cmd && !this.pressing) {
      this.gripT = this.holding ? CARRY : 0;
      this.pinch = 0;
    }
  }

  /** Push a switch up with the rod (see RodAsk): the claw goes to where it can hold still under it (see rodPlan),
   *  turns to aim, the rod slides out to the switch and on, done runs at the end of its stroke, and the rod goes back
   *  in. One press at a time: false if one is under way, or the arm has no way to it. */
  pressRod(ask: RodAsk, done: () => void): boolean {
    if (this.pressing) return false;
    const plan = this.rodPlan(ask);
    if (!plan) return false;
    this.drop();
    // A load it was hauling stays on its rails.
    if (this.hoist) this.hoist.held = false;
    this.cmd = null;
    this.reachAt = null;
    this.pinch = 0;
    this.pressing = { plan, phase: 0, t: 0, done, turned: 0, touch: 0 };
    this.gripT = ROD_GRIP;
    return true;
  }

  /** The pointer is over a switch the rod presses: the claw goes to where it would hold still for it and waits. */
  primeRod(ask: RodAsk | null): void {
    this.reach((ask && this.rodPlan(ask)?.stage) ?? null);
  }

  /** How the rod would push a switch up (see Rods.plan); null until the reach maps are built. */
  rodPlan(ask: RodAsk): RodPlan | null {
    return this.ready ? this.rods.plan(ask) : null;
  }

  /** Where the rod's tip is while a press pushes (null otherwise, and while it lines up): for a page that moves a part
   *  with it. */
  get pressTip(): Vec | null {
    if (!this.pressing?.phase) return null;
    const k = this.fk(this.q);
    return along(k.tcp, this.rod * this.g.u, k.a[3]);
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
      if (this.acc < STEP) this.was = this.now();
      this.tick(STEP);
    }
  }

  /** The machine as drawn at this step. */
  private now(): NonNullable<Arm['was']> {
    return { q: this.q.map((v, i) => v + this.f[i]!), rod: this.rod, hoses: [this.cable.pts, this.hose.pts].map((l) => l.map((p) => ({ x: p.x, y: p.y }))) };
  }
  /** The machine as drawn on this frame: between the last two steps, as far as the frame has got past the first. */
  private shown(): NonNullable<Arm['was']> {
    const b = this.now();
    const a = this.was;
    if (!a) return b;
    const k = this.acc / STEP;
    const mix = (x: number, y: number): number => x + (y - x) * k;
    return {
      q: b.q.map((v, i) => mix(a.q[i]!, v)),
      rod: mix(a.rod, b.rod),
      hoses: b.hoses.map((l, n) => l.map((p, i) => ({ x: mix(a.hoses[n]![i]!.x, p.x), y: mix(a.hoses[n]![i]!.y, p.y) }))),
    };
  }

  frame(): Frame {
    const s = this.shown();
    const p = this.fk(s.q);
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
      this.pinch > 0 ||
      this.cv.x !== 0 ||
      this.cv.y !== 0 ||
      ropes;
    const status: Status = this.pressing
      ? 'press'
      : this.hauling
      ? 'haul'
      : this.reachAt && !this.cmd
        ? 'reach'
        : this.grip > 0.01 || this.gripT > 0
          ? 'grip'
          : this.mode === 'track'
            ? 'tracking'
            : still && settled
              ? 'parked'
              : 'parking';
    return {
      g: this.g,
      q: p.q,
      a: p.a,
      j: p.j,
      tcp: p.tcp,
      grip: this.grip,
      rod: s.rod + this.taken(p),
      // The pointer up among a page's hardware is not where the arm goes: no cross there.
      aim: this.aim && this.aim.y >= this.g.ceil ? this.aim : null,
      target: this.cmd && { x: this.cmd.at.x, y: this.cmd.at.y, hw: SPOT, hh: SPOT, t: this.cmd.t },
      hoses: s.hoses,
      status,
      moving,
      t: this.time,
    };
  }

  /** Pressing, the arm gives under the load and the claw drops back; the rod stays against the switch, so that much more
   *  of it shows, u. */
  private taken(p: Pose): number {
    if (!this.pressing?.phase) return 0;
    const k = this.fk(this.q);
    return Math.max(0, (k.tcp.x - p.tcp.x) * Math.cos(p.a[3]) + (k.tcp.y - p.tcp.y) * Math.sin(p.a[3])) / this.g.u;
  }

  /** Keep targets where the claw can work: off the wall, under the sheet's top, above the bench. */
  private clampT(p: Vec): Vec {
    const { u, j0, w, bench } = this.g;
    return { x: clamp(p.x, j0.x + 0.5 * u, w - 0.1 * u), y: clamp(p.y, 0.15 * u, bench - GRAB * u) };
  }

  /** Where to go now: a queued grip, a switch, the pointer; else park. */
  private goal(): Vec | null {
    // Pressing, the claw glides to its stage, turns into its aimed posture there (see follow) and holds still; the rod
    // does the rest.
    if (this.pressing) return this.pressing.plan.stage;
    const h = this.hoist;
    if (h && this.hauling) return { x: h.x, y: h.held ? h.want : h.y };
    if (this.cmd) return this.cmd.at;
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
    const acc = ALIN * (this.hoist?.held ? this.haulPace : 1);
    const dx = to.x - this.c.x;
    const dy = to.y - this.c.y;
    const d = Math.hypot(dx, dy);
    const speed = Math.min(vtop, Math.sqrt(1.2 * acc * u * left), CLOSE * left);
    let ax = (d > 1e-9 ? (dx / d) * speed : 0) - this.cv.x;
    let ay = (d > 1e-9 ? (dy / d) * speed : 0) - this.cv.y;
    const al = Math.hypot(ax, ay);
    const amax = acc * u * dt;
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

  /** Take the posture from the map from now on, starting at `from`, so nothing jumps. */
  private handOver(from: readonly number[]): void {
    this.flow = [...from];
    this.flowV = [0, 0, 0, 0];
    this.qT = [...from];
  }

  /** The joint targets at the glide: the field's posture as it flows, put exactly on the glide. */
  private follow(field: Field, dt: number): void {
    const at = [0, 0, 0, 0];
    field.pose(this.c, at);
    for (let i = 0; i < 4; i++) {
      this.flowV[i]! += (FLOW * FLOW * (at[i]! - this.flow[i]!) - 2 * FLOW * this.flowV[i]!) * dt;
      this.flow[i]! += this.flowV[i]! * dt;
    }
    // The posture gives the base's lean and the way the claw points; with those, one elbow puts the claw on the glide.
    const start = [...this.flow];
    let phi = this.fk(start).a[3];
    let to = this.c;
    // Coming in to press with the rod, over the last of the way to its stage the arm turns joint by joint into its
    // aimed posture, at the plan's pace (and never ahead of the claw closing in), and the wrist turns to aim. Where the
    // aimed hold point is off the map, the claw leaves the stage for it as it turns. Then it holds the posture while
    // the rod goes out and back.
    const pr = this.pressing;
    this.aimK = 0;
    if (pr) {
      const { plan } = pr;
      let k = 1;
      if (pr.phase === 0) {
        const near = smooth(0, 1, 1 - gap(this.c, plan.stage) / (ROD_BLEND * this.g.u));
        if (near > 0) pr.turned += dt;
        k = Math.min(near, smooth(0, 1, pr.turned / plan.turn));
      }
      this.aimK = k;
      for (let i = 0; i < 4; i++) start[i]! += (plan.q[i]! - start[i]!) * k;
      phi += wrap(plan.aim - phi) * k;
      to = { x: this.c.x + (plan.at.x - this.c.x) * k, y: this.c.y + (plan.at.y - this.c.y) * k };
    }
    // On a load the arm takes the lift's own postures, the claw hanging straight down: turned into over the last of the
    // way to the lug, and let go of the same way.
    const h = this.hoist;
    this.plumb = clamp(this.plumb + (this.lifting ? 2.4 : -2.4) * dt, 0, 1);
    if (h && this.plumb > 0 && !pr) {
      const k = smooth(0, 1, this.plumb);
      const up = clamp((h.rest - this.c.y) / (LIFT_STEP * this.g.u), 0, h.way.length - 1);
      const i = Math.min(Math.floor(up), h.way.length - 2);
      const a = h.way[Math.max(0, i)]!;
      const b = h.way[Math.max(0, i) + 1] ?? a;
      const t = up - Math.max(0, i);
      for (let n = 0; n < 4; n++) start[n]! += (a[n]! + (b[n]! - a[n]!) * t - start[n]!) * k;
      phi += wrap(Math.PI / 2 - phi) * k;
    }
    this.qT = exactly(this.g, to, start[0]!, phi);
  }

  private tick(dt: number): void {
    const { u, bench } = this.g;
    this.time += dt;
    // Parked until the reach maps are built; anything asked of it in the meantime waits.
    const target = this.ready ? this.goal() : null;
    let left = 0;
    if (target) {
      const { field } = this;
      if (this.mode === 'park') {
        // Take over from wherever the joints are: the glide starts at the claw.
        this.mode = 'track';
        this.c = { ...this.fk(this.q).tcp };
        this.cv = { x: 0, y: 0 };
        this.handOver(this.q);
      }
      // On the lift, straight along it; else by the map, round what it cannot reach.
      const lift = this.lifting && this.plumb > 0.98;
      this.goalAt = this.lifting ? target : field.fit(target);
      const way = lift ? { at: target, left: gap(this.c, target) } : field.route(this.c, this.goalAt);
      left = way.left;
      // No faster than the joints can follow, here and a little ahead.
      let top = VLIN * u * (this.hoist?.held ? this.haulPace : 1);
      const dx = way.at.x - this.c.x;
      const dy = way.at.y - this.c.y;
      const d = Math.hypot(dx, dy);
      if (d > 1e-6) {
        const ux = dx / d;
        const uy = dy / d;
        const ahead = { x: this.c.x + ux * 0.4 * u, y: this.c.y + uy * 0.4 * u };
        top = Math.min(top, lift ? this.liftSpeed() : Math.min(field.speedAt(this.c, ux, uy), field.speedAt(ahead, ux, uy)));
      }
      // The joints behind, the glide slows down for them.
      const reach = (0.5 + 0.7 * this.lag) * u;
      top *= 1 - smooth(0.4 * reach, 1.3 * reach, gap(this.c, this.fk(this.q).tcp));
      this.glide(way.at, way.left, dt, top);
      this.follow(field, dt);
      // Out of reach, or the joints behind, the glide waits just ahead of the claw instead of running off.
      const tcp = this.fk(this.q).tcp;
      const ex = this.c.x - tcp.x;
      const ey = this.c.y - tcp.y;
      const el = Math.hypot(ex, ey);
      const ahead = 1.4 * reach;
      if (el > ahead && this.aimK === 0) {
        this.c = { x: tcp.x + (ex / el) * ahead, y: tcp.y + (ey / el) * ahead };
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
      this.lag = 1;
    }
    this.stagger(dt, left);
    this.servos(dt);
    this.grip += clamp(this.gripT - this.grip, -GRIP_RATE * dt, GRIP_RATE * dt);

    const p = this.pose();
    const settled = this.settled();
    // A click or a link waits, with the arm parked, until the reach maps are built: judged before that, the parked
    // claw counts as there and shuts on nothing, and the click is lost.
    if (this.ready) this.haulStep(p, settled);
    const cmd = this.ready && !this.hauling ? this.cmd : null;
    if (cmd) {
      cmd.t += dt;
      // There, and calm: the joints nearly still, so it shuts without a flick.
      const there = gap(p.tcp, this.goalAt) < 0.1 * u && Math.hypot(this.cv.x, this.cv.y) < 0.3 * u && this.speed() < 0.25;
      const stopped = settled && this.cv.x === 0 && this.cv.y === 0;
      if (there || stopped || cmd.t > 5) this.act();
    }
    if (this.ready && this.pressing) this.pressStep(this.pressing, p, dt);
    const rv = (this.rodT > this.rod ? ROD_OUT : ROD_BACK) * dt;
    this.rod = clamp(this.rod + clamp(this.rodT - this.rod, -rv, rv), ROD_IN, ROD_MAX + 1);

    // Waiting under a switch: the claw takes the rod's grip.
    const waiting = this.ready && !this.hauling && !!this.reachAt && !this.cmd && !this.pressing && !this.holding;
    if (waiting) this.gripT = ROD_GRIP;
    if (this.pinch > 0 && Math.abs(this.grip - this.gripT) < 1e-3) {
      this.pinch -= dt;
      if (this.pinch <= 0) this.gripT = waiting ? ROD_GRIP : 0;
    }
    const [a, b, c, d] = this.ends(p);
    this.cable.step(dt, a, b, bench - 0.04 * u);
    this.hose.step(dt, c, d);
  }

  /** The load: the claw goes to its lug and shuts on it; from there the load goes with the claw, up or down its rails, and
   *  at either end it locks and the claw lets go. */
  private haulStep(p: Pose, settled: boolean): void {
    const h = this.hoist;
    if (!h || this.pressing || !this.hauling) {
      if (h) h.held = false;
      if (!this.pressing) this.load = 0;
      return;
    }
    const { u } = this.g;
    const calm = Math.hypot(this.cv.x, this.cv.y) < 0.12 * u && this.speed() < 0.2;
    const stopped = settled && this.cv.x === 0 && this.cv.y === 0;
    if (!h.held) {
      this.load = 0;
      const there = gap(p.tcp, h) < 0.07 * u && calm;
      this.gripT = there || (stopped && gap(p.tcp, h) < 0.4 * u) || this.gripT === HOLD.along ? HOLD.along : 0;
      if (this.gripT === HOLD.along && this.grip === HOLD.along) h.held = true;
      return;
    }
    this.load = HAUL_LOAD;
    h.y = clamp(p.tcp.y, h.top, h.rest);
    const end = h.want === h.top || h.want === h.rest;
    // There when the arm's own aim is: the arm sags a little under the load, and springs up as the rails take it.
    const there = (Math.abs(this.c.y - h.want) < 1 && calm) || stopped;
    if (!end || Math.abs(h.y - h.want) > 0.2 * u) h.home = false;
    else if (there && !h.home) {
      h.home = true;
      this.onLatch?.(h.want === h.top);
    }
    if (!h.home) return;
    // Up, locked: the rails have the weight, and the arm keeps hold. Down, it lets go.
    this.load = 0.15;
    if (h.want === h.rest) {
      h.y = h.want;
      h.held = false;
      this.gripT = 0;
      this.load = 0;
    }
  }

  /** A press: line up, aim and hold still; the rod slides out along the way the claw really points until it meets the
   *  switch; the load comes on, and it goes in against its spring (src/scripts/weight.ts), the arm giving under it; home,
   *  done runs; a beat on the switch, and the rod goes back in. */
  private pressStep(pr: NonNullable<Arm['pressing']>, p: Pose, dt: number): void {
    const { u } = this.g;
    const { plan } = pr;
    pr.t += dt;
    // Whether the claw has stopped getting closer to where it is headed: the solver and the guards (the top of the
    // page, the wall) can settle it a little off the spot, and then it goes on from there rather than hunt.
    const d = gap(p.tcp, plan.at);
    if (pr.best === undefined || d < pr.best - 0.02 * u) {
      pr.best = d;
      pr.since = 0;
    } else pr.since = (pr.since ?? 0) + dt;
    const next = (phase: 1 | 2 | 3): void => {
      pr.phase = phase;
      pr.t = 0;
      pr.best = undefined;
    };
    const k = this.fk(this.q);
    if (pr.phase === 0) {
      // Turned all the way, still, and on the spot (or as near as the guards let it come). (Its posture is the plan's
      // own there, so a blend across a seam in the map does not hold it up.)
      const aimed = Math.abs(wrap(plan.aim - k.a[3])) < 0.04 && this.v.every((w) => Math.abs(w) < CALM);
      const turned = this.aimK > 0.999 && Math.hypot(this.cv.x, this.cv.y) < 0.3 * u;
      const there = d < 0.05 * u || ((pr.since ?? 0) > PRESS_STALL && d < 0.12 * u);
      if ((aimed && turned && there) || pr.t > 4) {
        next(1);
        const dx = plan.contact.x - k.tcp.x;
        const dy = plan.contact.y - k.tcp.y;
        pr.touch = Math.min(ROD_MAX + 1, (dx * Math.cos(k.a[3]) + dy * Math.sin(k.a[3])) / u);
        this.rodT = pr.touch;
      }
    } else if (pr.phase === 1) {
      if (this.rod >= this.rodT - 1e-3 || pr.t > 2) next(2);
    } else if (pr.phase === 2) {
      const t = pr.t / PUSH;
      this.rod = this.rodT = pr.touch + plan.stroke * resist(t);
      this.load = load(t);
      if (t >= 1) {
        next(3);
        pr.done();
      }
    } else if (pr.t > PRESS_DWELL) {
      this.load = 0;
      this.rodT = ROD_IN;
      if (this.rod > ROD_IN + 1e-3) return;
      this.pressing = null;
      this.gripT = 0;
      // From the aimed posture back to the map's own at its pace, not in one jump.
      this.handOver(this.qT);
    }
  }

  /** The targets the servos chase: qT, each joint LAG behind the one before it while a long move is under way, left px
   *  still to go. */
  private stagger(dt: number, left: number): void {
    this.pastAt = (this.pastAt + 1) % PAST;
    const now = this.past[this.pastAt]!;
    for (let i = 0; i < 4; i++) now[i] = this.qT[i]!;
    const { u } = this.g;
    const want = this.aimK > 0 || this.lifting ? 0 : smooth(LAG_NEAR[0] * u, LAG_NEAR[1] * u, left);
    this.lag += clamp(want - this.lag, -LAG_DOWN * dt, LAG_UP * dt);
    for (let i = 0; i < 4; i++) {
      const back = (LAG[i]! * this.lag) / STEP;
      const n = Math.floor(back);
      const a = this.past[(this.pastAt - n + PAST) % PAST]![i]!;
      const b = this.past[(this.pastAt - n - 1 + PAST) % PAST]![i]!;
      this.qS[i] = a + (b - a) * (back - n);
    }
  }

  /** Each joint chases its target with its own limits; parking, they pace themselves to arrive together. */
  private servos(dt: number): void {
    const park = this.mode === 'park';
    const pace = park ? PARK_PACE : 1;
    const span = this.qS.map((t, i) => {
      const d = Math.abs(t - this.q[i]);
      const v = VMAX[i] * pace;
      const a = AMAX[i] * pace;
      return d > (v * v) / a ? d / v + v / a : 2 * Math.sqrt(d / a);
    });
    const longest = Math.max(...span, 1e-9);
    const e = this.qS.map((t, i) => t - this.q[i]);
    const next = e.map((ei, i) => {
      const vmax = VMAX[i]! * pace * (park ? Math.max(0.05, span[i]! / longest) : 1);
      const amax = AMAX[i]! * pace;
      // As fast as the joint can go and still stop in time, softening near zero so it lands without buzzing.
      const vd = Math.sign(ei) * Math.min(vmax, Math.sqrt(2 * amax * Math.abs(ei)), GAIN * Math.abs(ei));
      return this.v[i]! + clamp(vd - this.v[i]!, -amax * dt, amax * dt);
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
    brake(this.g, this.q, next, gripEdges(this.grip), this.f);
    for (let i = 0; i < 4; i++) {
      const dv = next[i] - this.v[i];
      this.v[i] = next[i];
      this.q[i] += this.v[i] * dt;
      if (Math.abs(e[i]) < 2e-4 && Math.abs(this.v[i]) < 0.03) {
        this.q[i] = this.qS[i]!;
        this.v[i] = 0;
      }
      // Its spring, bent down by whatever bears on it.
      const bent = this.load * GIVE[i]! * Math.sign(Math.cos(p.a[i]!));
      this.fv[i] += (-OMEGA * OMEGA * (this.f[i] - bent) - 2 * ZETA * OMEGA * this.fv[i] - FLEX * (dv / dt)) * dt;
      this.f[i] += this.fv[i] * dt;
    }
    // The arm as drawn (servos and springs) stays out of the bench, the wall, its own base and the space above the page.
    guard(this.g, this.q, gripEdges(this.grip), this.f);
  }

  /** The queued grip, now the claw is there: it shuts on the spot, and opens again. */
  private act(): void {
    const take = this.cmd?.take;
    this.cmd = null;
    // Carrying: put it down here, and take up what was clicked, if anything.
    const had = !!this.holding;
    this.drop();
    const free = take?.() ?? null;
    if (free) {
      this.holding = free;
      this.gripT = CARRY;
      this.pinch = 0;
      return;
    }
    if (had) return;
    this.gripT = 1;
    this.pinch = 0.25;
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
