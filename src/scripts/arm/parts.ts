// The arm's parts, measured off the owner's sketch (design/refs/2026-12-11/07-arm-sketch-owner.jpg) and stretched for
// reach: a stepped base block on the wall, three round joint housings with hatched hubs, a tapered upper arm, a forearm
// with a sleeve and a knurled cuff, and the claw. Sizes are in u, the arm's unit. The machine (rig.ts) collides with
// these shapes and the drawing (ink.ts) draws them, so what you see is what the card bumps into.
import { place, type Basis, type Vec } from './math';

/** Link lengths: the base link (J0 to J1), the upper arm (J1 to J2) and the forearm (J2 to the wrist, J3). */
export const L = { base: 1.0, upper: 2.6, fore: 1.7 } as const;

/** The joint housings, J0 to J2: the outer loop, the face ring and the hatched hub. */
export const HOUSING = [
  { r: 0.46, face: 0.37, hub: 0.25 },
  { r: 0.42, face: 0.34, hub: 0.23 },
  { r: 0.5, face: 0.41, hub: 0.29 },
] as const;

/** Link half-widths: the base link at J0 and J1, the upper arm at J1 and J2. */
export const LINK = { base0: 0.36, base1: 0.31, upper1: 0.19, upper2: 0.24 } as const;

/** The forearm, along from J2: a neck, a sleeve (a cylinder with a label), a knurled cuff, then the wrist. */
export const FORE = {
  neck0: 0.3,
  neck1: 0.9,
  neckW0: 0.19,
  neckW1: 0.15,
  sleeve1: 1.42,
  sleeveW: 0.28,
  cuff1: 1.57,
  cuffW: 0.3,
} as const;

/** The claw, along from the wrist, after the sketch: a mount cylinder with a label, a knurled collar, a yoke with
 *  rivets, and two curved talons on pivots. hold is where the card's centre sits; open and shut are talon angles. */
export const CLAW = {
  mount1: 0.3,
  mountW: 0.2,
  collar1: 0.37,
  collarW: 0.22,
  yoke1: 0.46,
  yokeW: 0.34,
  arm1: 0.58,
  armIn: 0.2,
  pivotX: 0.52,
  pivotY: 0.27,
  hold: 0.88,
  /** The press pin: it slides out of the yoke, along the claw, this far past the hold point at full stroke. */
  pin: 0.38,
  open: 0.75,
  shut: -0.04,
} as const;

/** The rod's tip when it is in (inside the yoke), u past the hold point: see the rod in rig.ts. */
export const ROD_IN = -(CLAW.hold - CLAW.yoke1 - 0.04);

/** The SIM card from the owner's mood board: width, height and the cut corner. */
export const CARD = { w: 0.3, h: 0.5, cut: 0.07 } as const;

/** How high J0 sits above the bench. */
export const J0_HIGH = 0.6;
/** The base block's plates, from the wall out, relative to J0: x0, x1, y0, and down to the bench. */
export const PLATES = [
  { x0: -0.95, x1: -0.7, y0: -0.74 },
  { x0: -0.7, x1: -0.43, y0: -0.62 },
  { x0: -0.43, x1: -0.2, y0: -0.5 },
] as const;

// The talon: a spine from its pivot that bulges out, then hooks in to the tip, and a width that tapers to a point.
const SPINE: readonly Vec[] = [
  { x: 0, y: 0 },
  { x: 0.22, y: 0.1 },
  { x: 0.42, y: 0.03 },
  { x: 0.5, y: -0.26 },
];
const spine = (t: number): Vec => {
  const s = 1 - t;
  const [a, b, c, d] = [s * s * s, 3 * s * s * t, 3 * s * t * t, t * t * t];
  return {
    x: a * SPINE[0].x + b * SPINE[1].x + c * SPINE[2].x + d * SPINE[3].x,
    y: a * SPINE[0].y + b * SPINE[1].y + c * SPINE[2].y + d * SPINE[3].y,
  };
};
export const talonHalf = (t: number): number => 0.075 * (1 - t) ** 0.8 + 0.008;
const TALON_N = 16;

/** One talon in the claw's frame (u): its outer and inner edges from pivot to tip. side 1 is the clockwise talon,
 *  -1 its mirror; angle opens it (CLAW.open) or shuts it (CLAW.shut). */
export function talon(side: 1 | -1, angle: number): { outer: Vec[]; inner: Vec[]; spine: Vec[] } {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  const put = (p: Vec): Vec => ({ x: CLAW.pivotX + p.x * c - p.y * s, y: side * (CLAW.pivotY + p.x * s + p.y * c) });
  const outer: Vec[] = [];
  const inner: Vec[] = [];
  const mid: Vec[] = [];
  for (let i = 0; i <= TALON_N; i++) {
    const t = i / TALON_N;
    const p = spine(t);
    const q = spine(Math.min(1, t + 0.01));
    const r = spine(Math.max(0, t - 0.01));
    const dx = q.x - r.x;
    const dy = q.y - r.y;
    const dl = Math.hypot(dx, dy) || 1;
    const nx = -dy / dl;
    const ny = dx / dl;
    const h = talonHalf(t);
    outer.push(put({ x: p.x + nx * h, y: p.y + ny * h }));
    inner.push(put({ x: p.x - nx * h, y: p.y - ny * h }));
    mid.push(put(p));
  }
  return { outer, inner, spine: mid };
}

export const talonAngle = (grip: number): number => CLAW.open + (CLAW.shut - CLAW.open) * grip;

export interface Edge {
  x: number;
  y: number;
  r: number;
}
/** The claw's outer points in its own frame (u), with their radii, at a grip: each talon's pivot, then along it to
 *  its tip. What keeps these clear of the bench and the top keeps the claw clear. (A point on the claw's centre line
 *  does not: an open talon curves out past it, and a shut one reaches farther along.) */
export function clawEdge(grip: number): Edge[] {
  return ([1, -1] as const).flatMap((side) => {
    const { spine } = talon(side, talonAngle(grip));
    return [
      { x: CLAW.pivotX, y: side * CLAW.pivotY, r: 0.07 },
      ...[0.2, 0.4, 0.58, 0.74, 0.87, 0.97].map((t) => ({ ...spine[Math.round(t * TALON_N)], r: talonHalf(t) + 0.01 })),
    ];
  });
}
/** The claw's outer points at every grip it takes (open, part shut and shut), for places it must be able to work. */
export const CLAW_EDGE: readonly Edge[] = [0, 0.35, 0.7, 1].flatMap(clawEdge);

/** How far the talons close on the card: the most they can shut without biting into it, held with its long side
 *  along the claw (along) or across it. */
function holdGrip(along: boolean): number {
  const hx = (along ? CARD.h : CARD.w) / 2;
  const hy = (along ? CARD.w : CARD.h) / 2;
  let ok = 0;
  for (let g = 0; g <= 1.0001; g += 0.01) {
    const { outer, inner } = talon(1, talonAngle(g));
    const bites = [...outer, ...inner].some((p) => Math.abs(p.x - CLAW.hold) < hx && Math.abs(p.y) < hy);
    if (bites) break;
    ok = g;
  }
  return ok;
}
export const HOLD = { along: holdGrip(true), across: holdGrip(false) } as const;

/** The card's outline in its own frame (u): a rectangle, long side vertical at angle 0, top right corner cut. */
export const cardOutline = (): Vec[] => {
  const w = CARD.w / 2;
  const h = CARD.h / 2;
  return [
    { x: -w, y: -h },
    { x: w - CARD.cut, y: -h },
    { x: w, y: -h + CARD.cut },
    { x: w, y: h },
    { x: -w, y: h },
  ];
};

/** A collision circle on the sheet, px. */
export interface Circle {
  x: number;
  y: number;
  r: number;
}

/** The arm as circles for the card to collide with: housings, links, the forearm and every part of the claw. Always
 *  the same count in the same order, so the machine can difference them into velocities. */
export function colliders(j: readonly Vec[], a: readonly number[], grip: number, u: number): Circle[] {
  const out: Circle[] = [];
  const add = (b: Basis, x: number, y: number, r: number): void => {
    const p = place(b, x, y);
    out.push({ x: p.x, y: p.y, r: r * u });
  };
  const b0 = { o: j[0], a: a[0], u };
  const b1 = { o: j[1], a: a[1], u };
  const b2 = { o: j[2], a: a[2], u };
  const b3 = { o: j[3], a: a[3], u };
  add(b0, 0, 0, HOUSING[0].r);
  add(b0, L.base * 0.5, 0, (LINK.base0 + LINK.base1) / 2);
  add(b1, 0, 0, HOUSING[1].r);
  for (let x = 0.45; x <= L.upper - 0.45; x += 0.16) add(b1, x, 0, LINK.upper1 + (LINK.upper2 - LINK.upper1) * (x / L.upper));
  add(b2, 0, 0, HOUSING[2].r);
  for (const x of [0.6, 0.8]) add(b2, x, 0, FORE.neckW1 + 0.02);
  for (const x of [1.02, 1.2, 1.36]) add(b2, x, 0, FORE.sleeveW);
  add(b2, (FORE.sleeve1 + FORE.cuff1) / 2, 0, FORE.cuffW);
  add(b3, 0.1, 0, CLAW.mountW);
  add(b3, 0.28, 0, CLAW.collarW);
  for (const y of [-0.28, -0.14, 0, 0.14, 0.28]) add(b3, (CLAW.collar1 + CLAW.yoke1) / 2, y, 0.055);
  for (const side of [1, -1] as const) {
    add(b3, CLAW.pivotX, side * CLAW.pivotY, 0.07);
    const { spine } = talon(side, talonAngle(grip));
    for (const t of [0.2, 0.4, 0.58, 0.74, 0.87, 0.97]) {
      const p = spine[Math.round(t * TALON_N)];
      add(b3, p.x, p.y, talonHalf(t) + 0.01);
    }
  }
  return out;
}
