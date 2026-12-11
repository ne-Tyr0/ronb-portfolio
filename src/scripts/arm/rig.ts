// The robot arm (DESIGN.md "Redesign brief: the engineering workshop"): four joints in a plane, bolted to the wall at
// the sheet's left edge, as the owner drew it. This file is the machine: its geometry, inverse kinematics and servos,
// and the card it can carry. The four looks only draw the Frame it hands them.
// Lengths are in u, a size in px that the stage sets. Angles are radians in screen space (y down), so a positive angle
// turns clockwise; the readouts flip them to the usual counterclockwise sense.

export interface Vec {
  x: number;
  y: number;
}
export type Tool = 'gripper' | 'claw' | 'hand';
export const TOOLS: readonly Tool[] = ['gripper', 'claw', 'hand'];
export type Status = 'parked' | 'parking' | 'tracking' | 'reach' | 'grip' | 'holding' | 'tool';

/** Link lengths in u: the base link (J0 to J1), the upper arm (J1 to J2) and the forearm (J2 to the wrist, J3). */
export const L = { base: 1.05, upper: 2.2, fore: 1.45 } as const;
/** Radii in u: the joint housings and their hubs, and each link at its two ends. */
export const R = {
  j0: 0.5,
  hub0: 0.2,
  j1: 0.46,
  hub1: 0.18,
  j2: 0.38,
  hub2: 0.15,
  wrist: 0.22,
  base0: 0.36,
  base1: 0.32,
  upper1: 0.27,
  upper2: 0.21,
  fore: 0.16,
} as const;
/** Where each tool holds things (its tool centre point), out from the wrist, in u. */
export const TCP: Record<Tool, number> = { gripper: 0.82, claw: 0.9, hand: 0.78 };
/** How far each tool closes on the card: 0 open, 1 shut. */
const HOLD: Record<Tool, number> = { gripper: 0.18, claw: 0.55, hand: 0.5 };
/** The card the arm can carry, an SD card from the owner's board: width, height and the cut corner, in u. */
export const CARD = { w: 0.34, h: 0.46, cut: 0.09 } as const;

// Servo limits per joint, base to wrist: top speed (rad/s) and acceleration (rad/s²), so every move is a trapezoid, as
// a real controller makes it. Each joint also rides on a stiff spring (the arm's give), kicked by acceleration, so
// starts and stops land with a short settle instead of a dead halt.
const VMAX = [1.4, 2.1, 2.9, 4.4];
const AMAX = [5, 8, 12, 20];
const FLEX = [3, 2.5, 2, 1];
const OMEGA = 2 * Math.PI * 7;
const ZETA = 0.22;
const GRIP_RATE = 6; // open to shut, per second
const EXT_RATE = 4; // a tool change: retract, swap, extend
const STEP = 1 / 240;
const GRAVITY = 26; // u/s², for the card

export const UP = -Math.PI / 2;
export const DOWN = Math.PI / 2;
const TAU = Math.PI * 2;
/** The park pose, from the owner's sketch: base link up, upper arm up and out, forearm and tool hanging down. */
const PARK = [0, -0.5 - UP, DOWN + 0.5, 0];

export const wrap = (a: number): number => a - TAU * Math.floor((a + Math.PI) / TAU);
const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));
const smooth = (e0: number, e1: number, x: number): number => {
  const t = clamp((x - e0) / (e1 - e0), 0, 1);
  return t * t * (3 - 2 * t);
};
export const along = (p: Vec, len: number, a: number): Vec => ({ x: p.x + len * Math.cos(a), y: p.y + len * Math.sin(a) });
export const gap = (a: Vec, b: Vec): number => Math.hypot(a.x - b.x, a.y - b.y);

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
  /** The furthest along the bench the card's centre may rest and still be in reach. */
  shelf: number;
}

export function geometry(w: number, h: number, top: number, bench: number): Geometry {
  const drawH = Math.max(1, bench - top);
  const u = clamp(Math.min(w * (w < 600 ? 0.15 : 0.12), drawH / 4.7), 30, 170);
  const wall = 0.24 * u;
  const j0 = { x: wall + 0.95 * u, y: Math.max(top + 2.75 * u, bench - 2 * u) };
  // With the base leaning out and the tool pointing down, the wrist has to reach a tool length above the card.
  const j1 = { x: j0.x + 0.68 * u, y: j0.y - 0.8 * u };
  const wristY = bench - (CARD.h / 2 + 0.82) * u;
  const r = (L.upper + L.fore) * u * 0.96;
  const shelf = Math.min(w - u, j1.x + Math.sqrt(Math.max(0, r * r - (wristY - j1.y) ** 2)));
  return { w, h, u, top, bench, wall, j0, shelf };
}

export interface Card {
  x: number;
  y: number;
  a: number;
  held: boolean;
}

/** Everything a look needs to draw one moment of the arm. */
export interface Frame {
  g: Geometry;
  /** Joint angles as drawn (servo plus flex), each relative to the link before. */
  q: number[];
  /** Absolute link angles: base link, upper arm, forearm, tool. */
  a: number[];
  /** J0 to J3 (J3 is the wrist). */
  j: Vec[];
  /** The tool centre point. */
  tcp: Vec;
  tool: Tool;
  /** 0 open, 1 shut. */
  grip: number;
  /** The tool's extension: 1 out, 0 retracted for a change. */
  ext: number;
  /** The pointer, shown as a crosshair. */
  aim: Vec | null;
  /** Where the arm is going; null while it parks. */
  target: Vec | null;
  /** A queued grip, until the arm gets there. */
  cmd: Vec | null;
  /** The furthest the tool centre gets from J1, px. */
  reach: number;
  card: Card;
  status: Status;
  moving: boolean;
  /** Simulated seconds. */
  t: number;
}

/** A way of drawing the arm. */
export interface Look {
  el: Element;
  size(g: Geometry): void;
  draw(f: Frame): void;
}

interface CardState extends Card {
  vx: number;
  vy: number;
  va: number;
  rest: boolean;
  /** Where it sits in the tool's frame while held, in u. */
  lx: number;
  ly: number;
  la: number;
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
  private q = [...PARK];
  private v = [0, 0, 0, 0];
  private f = [0, 0, 0, 0];
  private fv = [0, 0, 0, 0];
  private qT = [...PARK];
  private branch = 1;
  private tool: Tool = 'gripper';
  private next: Tool | null = null;
  private grip = 0;
  private gripT = 0;
  private ext = 1;
  private extT = 1;
  private aim: Vec | null = null;
  private reachAt: Vec | null = null;
  private tapped = false;
  private cmd: { at: Vec; t: number } | null = null;
  private grab = false;
  private pinch = 0;
  private idle = Infinity;
  private hold: Vec | null = null;
  private target: Vec | null = null;
  private time = 0;
  private acc = 0;
  private lastTcp: Vec | null = null;
  private tcpV: Vec = { x: 0, y: 0 };
  private card: CardState = { x: 0, y: 0, a: 0, vx: 0, vy: 0, va: 0, held: false, rest: true, lx: 0, ly: 0, la: 0 };

  /** idleAfter: seconds without input before the arm parks. */
  constructor(idleAfter: number) {
    this.idleAfter = idleAfter;
  }

  resize(g: Geometry): void {
    this.g = g;
    this.aim = null;
    this.reachAt = null;
    this.cmd = null;
    this.hold = null;
    this.lastTcp = null;
    if (this.card.held) return; // it moves with the tool
    this.grab = false;
    Object.assign(this.card, {
      x: Math.min(g.j0.x + 2.4 * g.u, g.shelf),
      y: g.bench - (CARD.h / 2) * g.u,
      a: 0,
      vx: 0,
      vy: 0,
      va: 0,
      rest: true,
    });
  }

  /** The pointer, or null when it leaves. */
  point(p: Vec | null): void {
    this.aim = p;
  }

  /** A click or tap: go there, then grip (or let go of the card). */
  click(p: Vec): void {
    this.aim = p;
    this.cmd = { at: this.clampT(p), t: 0 };
  }

  /** A nav link to reach for, or null. */
  reach(p: Vec | null): void {
    this.reachAt = p && this.clampT(p);
    this.tapped = false;
  }

  /** Change the tool: retract, swap, extend. now swaps at once (the still version). */
  setTool(t: Tool, now = false): void {
    if (t === (this.next ?? this.tool)) return;
    if (this.card.held) this.release();
    this.grab = false;
    this.pinch = 0;
    this.gripT = 0;
    if (now) {
      this.tool = t;
      this.next = null;
      this.grip = 0;
      return;
    }
    this.next = t;
    this.extT = 0;
  }

  /** Where the keyboard moves from: the pointer if there is one, else the tool. */
  get aimPoint(): Vec {
    return this.aim ?? this.pose().tcp;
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
    const c = this.card;
    const settled = this.settled();
    const still =
      this.speed() < 1e-4 && this.f.every((x) => Math.abs(x) < 2e-5) && this.fv.every((x) => Math.abs(x) < 2e-3);
    const moving =
      !still ||
      !settled ||
      this.grip !== this.gripT ||
      this.ext !== this.extT ||
      !!this.next ||
      !!this.cmd ||
      this.grab ||
      this.pinch > 0 ||
      (!c.rest && !c.held);
    const status: Status =
      this.next || this.ext < 1
        ? 'tool'
        : c.held
          ? 'holding'
          : this.grab || this.grip > 0.01 || this.gripT > 0
            ? 'grip'
            : this.reachAt
              ? 'reach'
              : this.target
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
      tool: this.tool,
      grip: this.grip,
      ext: this.ext,
      aim: this.aim,
      target: this.target,
      cmd: this.cmd?.at ?? null,
      reach: (L.upper + L.fore + TCP[this.tool]) * this.g.u,
      card: { x: c.x, y: c.y, a: c.a, held: c.held },
      status,
      moving,
      t: this.time,
    };
  }

  private clampT(p: Vec): Vec {
    const { u, j0, w, bench } = this.g;
    return { x: clamp(p.x, j0.x + 0.4 * u, w), y: clamp(p.y, 0, bench - 0.24 * u) };
  }

  /** Where to go now: a queued grip, a nav link, the pointer, or (holding the card) the last place; else park. */
  private goal(): Vec | null {
    if (this.cmd) return this.cmd.at;
    if (this.reachAt) return this.reachAt;
    if (this.aim && this.idle < this.idleAfter) return (this.hold = this.clampT(this.aim));
    return this.card.held || this.grab ? this.hold : null;
  }

  /** Joint angles that put the tool centre on t. */
  private solve(t: Vec): number[] {
    const { u, j0, bench } = this.g;
    const tcp = TCP[this.tool] * u;
    // The base leans a little toward the target.
    const lean = clamp(0.35 * wrap(Math.atan2(t.y - j0.y, t.x - j0.x) - UP), -0.7, 0.7);
    const a0 = UP + lean;
    const j1 = along(j0, L.base * u, a0);
    const dx = t.x - j1.x;
    const dy = t.y - j1.y;
    // The tool's approach: straight down near the bench, pointing at far or high targets, between the two elsewhere.
    const far = Math.max(smooth(0.5, 0.92, Math.hypot(dx, dy) / ((L.upper + L.fore) * u + tcp)), smooth(0.2 * u, -1.2 * u, dy));
    const low = smooth(bench - 1.6 * u, bench - 0.7 * u, t.y);
    let turn = wrap(Math.atan2(dy, dx) - DOWN);
    if (turn > Math.PI / 2) turn -= TAU; // swing out through the open side, never through the wall
    const phi = DOWN + turn * (0.3 + 0.7 * far) * (1 - low);
    // The wrist sits one tool length back from the target; two links reach it from J1.
    const A = L.upper * u;
    const B = L.fore * u;
    const wx = t.x - tcp * Math.cos(phi) - j1.x;
    const wy = t.y - tcp * Math.sin(phi) - j1.y;
    const c = clamp(Math.hypot(wx, wy), Math.abs(A - B) + 1, (A + B) * 0.9995);
    const beta = Math.atan2(wy, wx);
    const alpha = Math.acos(clamp((A * A + c * c - B * B) / (2 * A * c), -1, 1));
    // Two elbows; keep the current one unless the other is clearly better (higher and further out).
    const score = (s: number): number => {
      const e = along(j1, A, beta - s * alpha);
      return (0.5 * e.x - e.y) / u;
    };
    if (score(-this.branch) > score(this.branch) + 0.25) this.branch = -this.branch;
    const a1 = beta - this.branch * alpha;
    const e = along(j1, A, a1);
    const a2 = Math.atan2(j1.y + c * Math.sin(beta) - e.y, j1.x + c * Math.cos(beta) - e.x);
    return [lean, wrap(a1 - a0), wrap(a2 - a1), clamp(wrap(phi - a2), -2.3, 2.3)];
  }

  private tick(dt: number): void {
    const { u } = this.g;
    this.time += dt;
    this.target = this.goal();
    this.qT = this.target ? this.solve(this.target) : [...PARK];
    for (let i = 0; i < 4; i++) {
      const e = this.qT[i] - this.q[i];
      const vd = Math.sign(e) * Math.min(VMAX[i], Math.sqrt(2 * AMAX[i] * Math.abs(e)));
      const dv = clamp(vd - this.v[i], -AMAX[i] * dt, AMAX[i] * dt);
      this.v[i] += dv;
      this.q[i] += this.v[i] * dt;
      if (Math.abs(this.qT[i] - this.q[i]) < 2e-4 && Math.abs(this.v[i]) < 0.03) {
        this.q[i] = this.qT[i];
        this.v[i] = 0;
      }
      this.fv[i] += (-OMEGA * OMEGA * this.f[i] - 2 * ZETA * OMEGA * this.fv[i] - FLEX[i] * (dv / dt)) * dt;
      this.f[i] += this.fv[i] * dt;
    }
    this.grip += clamp(this.gripT - this.grip, -GRIP_RATE * dt, GRIP_RATE * dt);
    this.ext += clamp(this.extT - this.ext, -EXT_RATE * dt, EXT_RATE * dt);
    if (this.next && this.ext <= 0) {
      this.tool = this.next;
      this.next = null;
      this.extT = 1;
    }
    const p = this.pose();
    if (this.lastTcp) this.tcpV = { x: (p.tcp.x - this.lastTcp.x) / dt, y: (p.tcp.y - this.lastTcp.y) / dt };
    this.lastTcp = p.tcp;
    const settled = this.settled();
    if (this.cmd && !this.next && this.ext >= 1) {
      this.cmd.t += dt;
      if ((gap(p.tcp, this.cmd.at) < 0.15 * u && this.speed() < 0.25) || settled || this.cmd.t > 2.5) this.act(p);
    }
    // A nav link: tap it once the tool gets there, or as close as it can.
    if (this.reachAt && !this.tapped && !this.cmd && !this.card.held && !this.next && settled) {
      this.tapped = true;
      this.gripT = 1;
      this.pinch = 0.2;
    }
    const shut = Math.abs(this.grip - this.gripT) < 1e-3;
    if (this.grab && shut) this.attach(p);
    if (this.pinch > 0 && shut) {
      this.pinch -= dt;
      if (this.pinch <= 0) this.gripT = 0;
    }
    this.cardStep(dt, p);
  }

  /** The queued grip, now the tool is there: let go of the card, close on it, or pinch the air. */
  private act(p: Pose): void {
    const c = this.card;
    this.hold = this.cmd?.at ?? null;
    this.cmd = null;
    if (c.held) {
      this.release();
      return;
    }
    if (gap(p.tcp, c) < 0.32 * this.g.u) {
      this.grab = true;
      this.gripT = HOLD[this.tool];
      this.pinch = 0;
      return;
    }
    this.gripT = 1;
    this.pinch = 0.25;
  }

  private attach(p: Pose): void {
    const c = this.card;
    const { u } = this.g;
    const a = p.a[3];
    const dx = c.x - p.tcp.x;
    const dy = c.y - p.tcp.y;
    c.lx = (dx * Math.cos(a) + dy * Math.sin(a)) / u;
    c.ly = (-dx * Math.sin(a) + dy * Math.cos(a)) / u;
    c.la = c.a - a;
    c.held = true;
    c.rest = false;
    this.grab = false;
  }

  private release(): void {
    const c = this.card;
    const { u } = this.g;
    c.held = false;
    c.rest = false;
    c.vx = clamp(this.tcpV.x, -6 * u, 6 * u);
    c.vy = clamp(this.tcpV.y, -6 * u, 6 * u);
    c.va = 0;
    this.gripT = 0;
    this.grab = false;
  }

  /** The card rides in the tool while held; let go, it falls, settles onto a flat side and rests on the bench. */
  private cardStep(dt: number, p: Pose): void {
    const c = this.card;
    const { u, bench, j0, shelf } = this.g;
    if (c.held) {
      const a = p.a[3];
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      c.x = p.tcp.x + (c.lx * ca - c.ly * sa) * u;
      c.y = p.tcp.y + (c.lx * sa + c.ly * ca) * u;
      c.a = a + c.la;
      return;
    }
    if (c.rest) return;
    c.vy += GRAVITY * u * dt;
    c.x += c.vx * dt;
    c.y += c.vy * dt;
    const flat = Math.round(c.a / (Math.PI / 2)) * (Math.PI / 2);
    c.va += ((flat - c.a) * 70 - c.va * 9) * dt;
    c.a += c.va * dt;
    const half = (a: number, w: number, h: number): number =>
      ((Math.abs(Math.cos(a)) * h + Math.abs(Math.sin(a)) * w) * u) / 2;
    const hh = half(c.a, CARD.w, CARD.h);
    const hw = half(c.a, CARD.h, CARD.w);
    const left = j0.x + 0.55 * u + hw;
    if (c.x < left) {
      c.x = left;
      c.vx = Math.abs(c.vx) * 0.4;
    }
    if (c.x > shelf) {
      c.x = shelf;
      c.vx = -Math.abs(c.vx) * 0.4;
    }
    if (c.y + hh < bench) return;
    c.y = bench - hh;
    c.vy = c.vy > 3 * u ? -c.vy * 0.3 : 0;
    c.vx *= Math.max(0, 1 - 8 * dt);
    if (c.vy === 0 && Math.abs(c.vx) < 0.05 * u && Math.abs(flat - c.a) < 0.01 && Math.abs(c.va) < 0.2) {
      c.a = flat;
      c.vx = 0;
      c.va = 0;
      c.y = bench - half(flat, CARD.w, CARD.h);
      c.rest = true;
    }
  }

  private pose(): Pose {
    const { u, j0 } = this.g;
    const q = this.q.map((v, i) => v + this.f[i]);
    const a0 = UP + q[0];
    const a1 = a0 + q[1];
    const a2 = a1 + q[2];
    const a3 = a2 + q[3];
    const j1 = along(j0, L.base * u, a0);
    const j2 = along(j1, L.upper * u, a1);
    const j3 = along(j2, L.fore * u, a2);
    return { q, a: [a0, a1, a2, a3], j: [j0, j1, j2, j3], tcp: along(j3, TCP[this.tool] * u * (0.15 + 0.85 * this.ext), a3) };
  }

  private speed(): number {
    return Math.max(...this.v.map((v) => Math.abs(v)));
  }

  private settled(): boolean {
    return this.speed() < 0.05 && this.qT.every((t, i) => Math.abs(t - this.q[i]) < 0.01);
  }
}
