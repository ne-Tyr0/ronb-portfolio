// The two machines out of view (DESIGN.md "Side arm designs", "Industrial and hydraulic mixed", "Work arm drafts"),
// drawn in the site's pen hand (the strip's helpers, src/scripts/strip/ink-svg.ts): every line twice, a little off the
// true line, hatching on the shaded side. Each part is drawn once in its own frame and then only moved, so the lines
// hold still as the arm moves; only the push rod is drawn again each frame, from a fixed seed. Both are the same
// kinematics (src/scripts/reach/jointed.ts): a shoulder, an upper arm, a forearm, and a tool pointing up with a rod
// that slides out of it. Sizes are in u, the arm's unit, px.
// - cast: the Lab's, from the right edge: the industrial robot's cast links and bolted housings, moved by hydraulic
//   rams instead of motors (the owner's pick of two mixes of the industrial and the hydraulic drafts).
// - ink: Work's, let down out of the bar, a cousin of the hero's arm.
import { rng, rough, ring, type Pt } from '../strip/ink-svg';
import type { Vec } from '../arm/math';

export type DesignName = 'cast' | 'ink';

/** Where the arm is: the shoulder, elbow and wrist on screen, the upper arm's, forearm's and tool's angles, and how
 *  far the rod is out of the tool, px. */
export interface Pose {
  s: Vec;
  e: Vec;
  w: Vec;
  a: readonly [number, number, number];
  rod: number;
}

export interface Design {
  /** The upper arm, the forearm, and the tool from the wrist to where the rod comes out, u. */
  l1: number;
  l2: number;
  tool: number;
  /** The most any part stands out from the shoulder's line at rest, u: the shoulder sits this far past the edge. */
  hide: number;
  /** Draws the parts into g, and gives back what moves them. */
  build(g: SVGGElement, u: number): (p: Pose) => void;
}

const NS = 'http://www.w3.org/2000/svg';
const f = (n: number): string => n.toFixed(1);
const deg = (a: number): string => ((a * 180) / Math.PI).toFixed(2);
const poly = (pts: readonly Pt[]): string => `M${pts.map(([x, y]) => `${f(x)} ${f(y)}`).join('L')}Z`;
export const el = <K extends keyof SVGElementTagNameMap>(tag: K, parent: Element, html = ''): SVGElementTagNameMap[K] => {
  const e = document.createElementNS(NS, tag);
  if (html) e.innerHTML = html;
  parent.append(e);
  return e;
};
export const put = (g: Element, p: Vec, a: number): void => g.setAttribute('transform', `translate(${f(p.x)} ${f(p.y)}) rotate(${deg(a)})`);
export const along = (p: Vec, len: number, a: number): Vec => ({ x: p.x + len * Math.cos(a), y: p.y + len * Math.sin(a) });
/** A point of a part's own frame (x along it, y across), on screen. */
export const local = (o: Vec, a: number, x: number, y: number): Vec => ({ x: o.x + x * Math.cos(a) - y * Math.sin(a), y: o.y + x * Math.sin(a) + y * Math.cos(a) });

let ids = 0;
export type J = (a: number) => number;
/** A part's outline: filled to hide what is under it, then inked. */
export const body = (j: J, pts: Pt[], jit = 0.6): string => `<path class="fill" d="${poly(pts)}"/><path class="line" d="${rough(j, pts, { closed: true, jit, over: 1.4 })}"/>`;
/** Slanted hatching inside a shape. */
export const shade = (j: J, pts: Pt[], gap: number): string => {
  const id = `ad${++ids}`;
  const xs = pts.map((p) => p[0]);
  const ys = pts.map((p) => p[1]);
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const h = y1 - y0;
  let d = '';
  for (let t = -h; t < x1 - x0 + h; t += gap) d += `M${f(x0 + t + j(0.4))} ${f(y1)}L${f(x0 + t + h + j(0.4))} ${f(y0)}`;
  return `<clipPath id="${id}"><path d="${poly(pts)}"/></clipPath><path class="hatch" clip-path="url(#${id})" d="${d}"/>`;
};
/** A round part: filled, and a pen loop round it. */
export const disc = (j: J, x: number, y: number, r: number, cls = 'line'): string =>
  `<circle class="fill" cx="${f(x)}" cy="${f(y)}" r="${f(r)}"/><path class="${cls}" d="${ring(j, x, y, r, Math.max(16, Math.round(r / 2.5)))}"/>`;
export const loop = (j: J, x: number, y: number, r: number, cls = 'fine'): string => `<path class="${cls}" d="${ring(j, x, y, r, Math.max(14, Math.round(r / 2.5)))}"/>`;
export const stroke = (j: J, pts: Pt[], cls = 'fine', jit = 0.4): string => `<path class="${cls}" d="${rough(j, pts, { jit, over: 0.6 })}"/>`;
export const rect = (x0: number, y0: number, x1: number, y1: number): Pt[] => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
/** A bolt ring: n bolts round (x, y) at r, each rb across. */
export const bolts = (j: J, x: number, y: number, r: number, n: number, rb: number): string => {
  let s = '';
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + 0.3;
    s += disc(j, x + Math.cos(a) * r, y + Math.sin(a) * r, rb, 'fine');
  }
  return s;
};
/** A hatched hub: a round, its hatching, and its ring. */
export const hub = (j: J, r: number): string => {
  const pts: Pt[] = [];
  for (let i = 0; i < 24; i++) pts.push([Math.cos((i / 24) * Math.PI * 2) * r, Math.sin((i / 24) * Math.PI * 2) * r]);
  return disc(j, 0, 0, r) + shade(j, pts, Math.max(2.6, r / 6));
};
/** The push rod: out of the tool's tip at p, along a, len px, w across, with a pad on its end. Drawn each frame from
 *  the same seed, so it holds still as it slides. */
export const rodPath = (seed: number, p: Vec, a: number, len: number, w: number): string => {
  if (len < 0.5) return '';
  const j = rng(seed);
  const pt = (x: number, y: number): Pt => {
    const q = local(p, a, x, y);
    return [q.x, q.y];
  };
  const shaft = [pt(0, -w / 2), pt(len, -w / 2), pt(len, w / 2), pt(0, w / 2)];
  const pad = [pt(len, -w), pt(len + w * 0.6, -w), pt(len + w * 0.6, w), pt(len, w)];
  return body(j, shaft, 0.3) + body(j, pad, 0.3);
};

// ---- The parts both machines are made from.

/** A ram: its barrel hung from one pin, its rod from the other, each pointing at the other pin, so it lengthens and
 *  shortens as the arm moves. Its groups go into g where it is made, so it is drawn under what comes after. */
function ram(g: SVGGElement, j: J, u: number, barrel: number, rodLen: number, wb: number): (a: Vec, b: Vec) => void {
  const r = el('g', g);
  const b = el('g', g);
  r.innerHTML = body(j, rect(-0.05 * u, -wb * 0.42, rodLen, wb * 0.42), 0.4) + stroke(j, [[0.1 * u, -wb * 0.15], [rodLen - 0.1 * u, -wb * 0.15]]) + disc(j, 0, 0, wb * 0.75);
  b.innerHTML =
    body(j, rect(-0.06 * u, -wb, barrel, wb), 0.5) +
    shade(j, rect(0, wb * 0.2, barrel - 0.04 * u, wb * 0.95), 0.04 * u) +
    body(j, rect(barrel - 0.08 * u, -wb * 1.15, barrel, wb * 1.15), 0.4) +
    body(j, rect(0.12 * u, -wb * 1.12, 0.2 * u, wb * 1.12), 0.4) +
    disc(j, 0, 0, wb * 0.9);
  return (a, bp) => {
    const ang = Math.atan2(bp.y - a.y, bp.x - a.x);
    put(b, a, ang);
    put(r, bp, ang + Math.PI);
  };
}
/** A round cast housing over a joint: the casting, its face ring, a ring of bolts, and a hatched hub. */
const housing = (j: J, u: number, r: number, n: number): string =>
  disc(j, 0, 0, r * u) + loop(j, 0, 0, r * 0.8 * u) + bolts(j, 0, 0, r * 0.9 * u, n, 0.028 * u) + hub(j, r * 0.43 * u);
/** The industrial wrist: a short cylinder that rolls (two rings), the tool flange, and the plunger's body, tapering. */
const wristParts = (j: J, u: number, T: number): string => {
  let s = body(j, rect(0, -0.17 * u, 0.36 * u, 0.17 * u)) + shade(j, rect(0.02 * u, 0.04 * u, 0.34 * u, 0.16 * u), 0.04 * u);
  for (const x of [0.12, 0.16]) s += stroke(j, [[x * u, -0.16 * u], [x * u, 0.16 * u]]);
  s += body(j, rect(0.36 * u, -0.25 * u, 0.43 * u, 0.25 * u));
  s += body(j, [[0.43 * u, -0.1 * u], [T, -0.06 * u], [T, 0.06 * u], [0.43 * u, 0.1 * u]]);
  return s + disc(j, 0, 0, 0.13 * u) + loop(j, 0, 0, 0.06 * u);
};
/** Hydraulic lines along a part, from x0 to x1 at y, two of them, held by clips. */
const lines = (j: J, u: number, pts: Pt[]): string => {
  let s = '';
  for (const k of [0, 0.045]) s += stroke(j, pts.map(([x, y]) => [x, y + k * u] as Pt));
  for (let i = 1; i < pts.length; i++) {
    const [x, y] = pts[i - 1]!;
    const [x2, y2] = pts[i]!;
    const m: Pt = [(x + x2) / 2, (y + y2) / 2];
    s += body(j, rect(m[0] - 0.03 * u, m[1] - 0.03 * u, m[0] + 0.03 * u, m[1] + 0.075 * u), 0.2);
  }
  return s;
};

// ---- 1. Cast, rams: the industrial robot's body, cast links and bolted housings, its joints driven by hydraulic rams
// instead of motors: one under the upper arm from below the shoulder, one over it to a heel behind the elbow, with
// their lines along the casting.
const cast: Design = {
  l1: 2.4,
  l2: 2.0,
  tool: 0.78,
  hide: 0.66,
  build(g, u) {
    const L1 = this.l1 * u;
    const L2 = this.l2 * u;
    const T = this.tool * u;
    const j = rng(7701);
    const w0 = 0.42 * u;
    const w1 = 0.3 * u;
    const lug1: Pt = [1.05 * u, w0 + 0.1 * u];
    const lug2: Pt = [L1 - 0.85 * u, -w1 - 0.26 * u];
    const heel: Pt = [-0.5 * u, -0.34 * u];
    const lift = ram(g, j, u, 1.0 * u, 1.0 * u, 0.09 * u);
    const upper = el('g', g);
    const reachRam = ram(g, j, u, 0.82 * u, 0.82 * u, 0.075 * u);
    const fore = el('g', g);
    const wrist = el('g', g);
    const rod = el('g', g);
    {
      const castPts: Pt[] = [[0, -w0], [L1, -w1], [L1, w1], [0, w0]];
      let s = body(j, [lug1, [lug1[0] - 0.18 * u, w0 - 0.05 * u], [lug1[0] + 0.18 * u, w0 - 0.06 * u]]);
      s += body(j, [lug2, [lug2[0] - 0.2 * u, -w1 + 0.02 * u], [lug2[0] + 0.2 * u, -w1 + 0.03 * u]]);
      s += body(j, castPts) + shade(j, [[0.5 * u, 0.06 * u], [L1 - 0.3 * u, 0.06 * u], [L1 - 0.3 * u, w1], [0.5 * u, w0 * 0.97]], 0.055 * u);
      s += stroke(j, [[0.6 * u, -0.12 * u], [L1 - 0.4 * u, -0.08 * u]]) + stroke(j, [[0.6 * u, -0.17 * u], [L1 - 0.4 * u, -0.12 * u]]);
      s += lines(j, u, [[0.7 * u, 0.2 * u], [1.6 * u, 0.17 * u], [L1 - 0.4 * u, 0.13 * u]]);
      s += disc(j, ...lug1, 0.05 * u) + disc(j, ...lug2, 0.05 * u);
      s += housing(j, u, 0.56, 10);
      upper.innerHTML = s;
    }
    {
      // The forearm: a heel out behind the elbow for the ram, a ribbed casting stepping down to a round sleeve.
      let s = body(j, [[-0.62 * u, -0.42 * u], [-0.34 * u, -0.44 * u], [0, -0.2 * u], [0, 0.2 * u], [-0.3 * u, 0.12 * u]]);
      s += disc(j, ...heel, 0.06 * u);
      const arm: Pt[] = [[0, -0.23 * u], [1.05 * u, -0.21 * u], [1.25 * u, -0.16 * u], [L2, -0.16 * u], [L2, 0.16 * u], [1.25 * u, 0.16 * u], [1.05 * u, 0.21 * u], [0, 0.23 * u]];
      s += body(j, arm) + shade(j, [[0.4 * u, 0.05 * u], [1.05 * u, 0.05 * u], [1.05 * u, 0.2 * u], [0.4 * u, 0.22 * u]], 0.05 * u);
      s += shade(j, rect(1.3 * u, 0.04 * u, L2 - 0.1 * u, 0.15 * u), 0.05 * u);
      for (const x of [1.4, 1.48, 1.56]) s += stroke(j, [[x * u, -0.15 * u], [x * u, 0.15 * u]]);
      s += housing(j, u, 0.38, 8);
      fore.innerHTML = s;
    }
    wrist.innerHTML = wristParts(j, u, T);
    return (p) => {
      lift({ x: p.s.x - 0.1 * u, y: p.s.y + 1.5 * u }, local(p.s, p.a[0], ...lug1));
      reachRam(local(p.s, p.a[0], ...lug2), local(p.e, p.a[1], ...heel));
      put(upper, p.s, p.a[0]);
      put(fore, p.e, p.a[1]);
      put(wrist, p.w, p.a[2]);
      rod.innerHTML = rodPath(7711, along(p.w, T, p.a[2]), p.a[2], p.rod, 0.06 * u);
    };
  },
};

// ---- Work's arm, hung from the bar: a cousin of the hero's arm, not its twin. The hero's round housings with their
// face rings, bolts and hatched hubs, its tapered upper arm with a hose arched over it, its forearm's neck, labelled
// sleeve and knurled cuff; but slimmer and longer, a hose of bands instead of a smooth one, and a plunger where the
// hero has its claw.
const ink: Design = {
  l1: 2.3,
  l2: 1.95,
  tool: 0.74,
  hide: 0.6,
  build(g, u) {
    const L1 = this.l1 * u;
    const L2 = this.l2 * u;
    const T = this.tool * u;
    const j = rng(9901);
    const upper = el('g', g);
    const fore = el('g', g);
    const wrist = el('g', g);
    const rod = el('g', g);
    const ringed = (r: number, n: number): string => disc(j, 0, 0, r * u) + loop(j, 0, 0, r * 0.8 * u) + bolts(j, 0, 0, r * 0.9 * u, n, 0.024 * u) + hub(j, r * 0.52 * u);
    {
      let s = body(j, [[0, -0.27 * u], [L1, -0.19 * u], [L1, 0.19 * u], [0, 0.27 * u]]);
      s += stroke(j, [[0.45 * u, -0.13 * u], [L1 - 0.35 * u, -0.09 * u]]);
      s += shade(j, [[0.45 * u, 0.09 * u], [L1 - 0.35 * u, 0.07 * u], [L1 - 0.35 * u, 0.18 * u], [0.45 * u, 0.25 * u]], 0.045 * u);
      // The hose: a banded tube arched over the upper arm, clamped at both ends.
      const arc: Pt[] = [];
      const [x0, x1] = [0.3 * u, L1 - 0.3 * u];
      for (let i = 0; i <= 16; i++) {
        const t = i / 16;
        arc.push([x0 + (x1 - x0) * t, -0.3 * u - 0.32 * u * Math.sin(Math.PI * t)]);
      }
      const off = (k: number): Pt[] => arc.map(([x, y]) => [x, y + k * u] as Pt);
      s += stroke(j, off(-0.05), 'line', 0.3) + stroke(j, off(0.05), 'line', 0.3);
      for (let i = 1; i < arc.length - 1; i++) {
        const [x, y] = arc[i]!;
        s += stroke(j, [[x, y - 0.05 * u], [x, y + 0.05 * u]], 'fine', 0.2);
      }
      for (const [x, y] of [arc[0]!, arc[arc.length - 1]!]) s += body(j, rect(x - 0.06 * u, y - 0.08 * u, x + 0.06 * u, y + 0.08 * u), 0.3);
      s += ringed(0.48, 8);
      upper.innerHTML = s;
    }
    {
      // The forearm: a neck, a sleeve with a label, a knurled cuff.
      const sl0 = 0.95 * u;
      const sl1 = L2 - 0.3 * u;
      let s = body(j, [[0.2 * u, -0.17 * u], [sl0, -0.13 * u], [sl0, 0.13 * u], [0.2 * u, 0.17 * u]]);
      s += body(j, rect(sl0, -0.27 * u, sl1, 0.27 * u)) + shade(j, rect(sl0 + 0.03 * u, 0.1 * u, sl1 - 0.03 * u, 0.26 * u), 0.04 * u);
      s += body(j, rect(sl0 + 0.22 * u, -0.12 * u, sl0 + 0.46 * u, 0.04 * u), 0.3);
      s += body(j, rect(sl1, -0.3 * u, L2 - 0.12 * u, 0.3 * u), 0.4);
      for (let x = sl1 + 0.035 * u; x < L2 - 0.14 * u; x += 0.035 * u) s += stroke(j, [[x, -0.29 * u], [x, 0.29 * u]], 'fine', 0.2);
      s += ringed(0.42, 8);
      fore.innerHTML = s;
    }
    {
      // The plunger: a small housing at the wrist, a mount with a label, a knurled collar, a tapered nozzle.
      let s = body(j, rect(0.12 * u, -0.17 * u, 0.36 * u, 0.17 * u)) + body(j, rect(0.18 * u, -0.08 * u, 0.3 * u, 0.06 * u), 0.2);
      s += body(j, rect(0.36 * u, -0.21 * u, 0.45 * u, 0.21 * u), 0.3);
      for (let x = 0.38 * u; x < 0.44 * u; x += 0.025 * u) s += stroke(j, [[x, -0.2 * u], [x, 0.2 * u]], 'fine', 0.15);
      s += body(j, [[0.45 * u, -0.13 * u], [T, -0.055 * u], [T, 0.055 * u], [0.45 * u, 0.13 * u]], 0.4);
      s += disc(j, 0, 0, 0.21 * u) + loop(j, 0, 0, 0.15 * u) + hub(j, 0.09 * u);
      wrist.innerHTML = s;
    }
    return (p) => {
      put(upper, p.s, p.a[0]);
      put(fore, p.e, p.a[1]);
      put(wrist, p.w, p.a[2]);
      rod.innerHTML = rodPath(9911, along(p.w, T, p.a[2]), p.a[2], p.rod, 0.055 * u);
    };
  },
};

export const designs: Record<DesignName, Design> = { cast, ink };
