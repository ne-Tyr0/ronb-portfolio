// The two machines out of view (DESIGN.md "Side arm designs", "Industrial and hydraulic mixed", "Work arm drafts",
// "One pen"), in the hero's pen (src/scripts/pen.ts): lines that swell and thin, heavier on the side away from the
// light, hatching there too. Each part is drawn once in its own frame, lit as it stands when the arm presses, and then
// only moved, so the lines hold still as the arm moves; only the push rod is drawn again each frame, from a fixed seed.
// Both are the same kinematics (src/scripts/reach/jointed.ts): a shoulder, an upper arm, a forearm, and a tool pointing
// up with a rod that slides out of it. Sizes are in u, the arm's unit, px.
// - cast: the Lab's, from the right edge: cast links and bolted housings, moved by hydraulic rams.
// - ink: Work's, let down out of the bar, a cousin of the hero's arm.
import { Pen, lightAt, rect, type Pt, type Vec } from '../pen';
import { px } from '../tokens';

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
  /** How far it stands out below the elbow, hanging folded, u. */
  foot: number;
  /** Draws the parts into g, and gives back what moves them. */
  build(g: SVGGElement, u: number): (p: Pose) => void;
}

const NS = 'http://www.w3.org/2000/svg';
const f = (n: number): string => n.toFixed(1);
export const el = <K extends keyof SVGElementTagNameMap>(tag: K, parent: Element): SVGElementTagNameMap[K] => {
  const e = document.createElementNS(NS, tag);
  parent.append(e);
  return e;
};
export const put = (g: Element, p: Vec, a: number): void =>
  g.setAttribute('transform', `translate(${f(p.x)} ${f(p.y)}) rotate(${((a * 180) / Math.PI).toFixed(2)})`);
/** A point of a part's own frame (x along it, y across), on screen. */
const local = (o: Vec, a: number, [x, y]: Pt): Vec => ({ x: o.x + x * Math.cos(a) - y * Math.sin(a), y: o.y + x * Math.sin(a) + y * Math.cos(a) });
/** The page's pen, for a part that stands at angle a when the arm presses. */
export const penAt = (seed: number, id: string, a: number): Pen => {
  const p = new Pen(seed, id, { w: px('--arm-ink-w'), amp: px('--arm-wobble') });
  p.light = lightAt(a);
  return p;
};
/** Shapes given in u, in px. */
const by = (u: number, pts: readonly Pt[]): Pt[] => pts.map(([x, y]) => [x * u, y * u]);

/** The push rod: out of the tool's tip, with a pad on its end. Drawn each frame from the same seed, so it holds still
 *  as it slides. */
const rod = (g: SVGGElement, u: number, tool: number): ((p: Pose) => void) => {
  const part = el('g', g);
  const w = 0.058 * u;
  return (p) => {
    put(part, p.w, p.a[2]);
    if (p.rod < 0.5) return void (part.innerHTML &&= '');
    const pen = penAt(77, 'rr', -Math.PI / 2);
    const [x0, x1] = [tool * u, tool * u + p.rod];
    part.innerHTML = pen.part(rect(x0, -w / 2, x1, w / 2), 0.9) + pen.part(rect(x1 - w * 0.6, -w, x1, w), 1);
  };
};
/** A ram: its barrel hung from one pin, its rod from the other, each pointing at the other pin, so it lengthens and
 *  shortens as the arm moves. Its groups go into g where it is made, so it is drawn under what comes after. */
function ram(g: SVGGElement, p: Pen, u: number, long: number, w: number): (a: Vec, b: Vec) => void {
  const r = el('g', g);
  const b = el('g', g);
  r.innerHTML = p.part(rect(0, -w * 0.42, long, w * 0.42), 0.9) + p.disc(0, 0, w * 0.8);
  b.innerHTML =
    p.part(rect(0, -w, long, w)) +
    p.hatch(rect(0.1 * u, w * 0.25, long - 0.1 * u, w)) +
    p.part(rect(long - 0.09 * u, -w * 1.2, long, w * 1.2), 0.9) +
    p.disc(0, 0, w * 0.95);
  return (from, to) => {
    const a = Math.atan2(to.y - from.y, to.x - from.x);
    put(b, from, a);
    put(r, to, a + Math.PI);
  };
}

// ---- 1. Cast, rams: the industrial robot's body, cast links and bolted housings, its joints driven by hydraulic rams
// instead of motors: one under the upper arm from below the shoulder, one over it to a heel behind the elbow.
const cast: Design = {
  l1: 2.4,
  l2: 2.0,
  tool: 0.78,
  hide: 0.66,
  foot: 0.75,
  build(g, u) {
    const lug1: Pt = [1.05 * u, 0.5 * u];
    const lug2: Pt = [1.55 * u, -0.54 * u];
    const heel: Pt = [-0.5 * u, -0.34 * u];
    const a = [penAt(7701, 'ca', -2.6), penAt(7702, 'cb', 2.6), penAt(7703, 'cc', -Math.PI / 2)] as const;
    const lift = ram(g, a[0], u, 1.0 * u, 0.09 * u);
    const upper = el('g', g);
    const reach = ram(g, a[0], u, 0.82 * u, 0.075 * u);
    const fore = el('g', g);
    const wrist = el('g', g);
    const push = rod(g, u, this.tool);
    {
      const p = a[0];
      const lug = ([x, y]: Pt, foot: number): string => p.part([[x, y], [x - 0.19 * u, foot], [x + 0.19 * u, foot]]) + p.disc(x, y, 0.055 * u, 0.9);
      upper.innerHTML =
        lug(lug1, 0.36 * u) +
        lug(lug2, -0.28 * u) +
        p.part(by(u, [[0, -0.42], [2.4, -0.3], [2.4, 0.3], [0, 0.42]]), 1.15) +
        p.hatch(by(u, [[0.5, -0.38], [2.1, -0.3], [2.1, -0.12], [0.5, -0.12]])) +
        p.line(by(u, [[0.62, 0.16], [2, 0.12]]), 0.7) +
        p.housing(0.56 * u, 0.44 * u, 0.25 * u, 6);
    }
    {
      // The forearm: a heel out behind the elbow for the ram, a casting stepping down to a round sleeve.
      const p = a[1];
      fore.innerHTML =
        p.part(by(u, [[-0.62, -0.42], [-0.34, -0.44], [0, -0.2], [0, 0.2], [-0.3, 0.12]])) +
        p.disc(...heel, 0.06 * u, 0.9) +
        p.part(by(u, [[0, -0.24], [1.05, -0.22], [1.25, -0.16], [2, -0.16], [2, 0.16], [1.25, 0.16], [1.05, 0.22], [0, 0.24]]), 1.1) +
        p.hatch(by(u, [[0.42, -0.23], [1.05, -0.21], [1.05, -0.06], [0.42, -0.06]])) +
        p.line(by(u, [[1.25, -0.15], [1.25, 0.15]]), 0.8) +
        p.line(by(u, [[1.36, -0.15], [1.36, 0.15]]), 0.7) +
        p.housing(0.38 * u, 0.29 * u, 0.17 * u, 6);
    }
    {
      // The wrist: a short cylinder, the tool's flange, and the plunger's body, tapering.
      const p = a[2];
      wrist.innerHTML =
        p.part(by(u, rect(0, -0.17, 0.36, 0.17))) +
        p.hatch(by(u, rect(0.14, 0.02, 0.36, 0.17))) +
        p.part(by(u, rect(0.36, -0.25, 0.44, 0.25)), 1.1) +
        p.part(by(u, [[0.44, -0.11], [0.78, -0.065], [0.78, 0.065], [0.44, 0.11]])) +
        p.disc(0, 0, 0.14 * u) +
        p.loop(0, 0, 0.06 * u, 0.8);
    }
    return (p) => {
      lift({ x: p.s.x - 0.1 * u, y: p.s.y + 1.5 * u }, local(p.s, p.a[0], lug1));
      reach(local(p.s, p.a[0], lug2), local(p.e, p.a[1], heel));
      put(upper, p.s, p.a[0]);
      put(fore, p.e, p.a[1]);
      put(wrist, p.w, p.a[2]);
      push(p);
    };
  },
};

// ---- 2. Work's arm, hung from the bar: a cousin of the hero's arm, not its twin. The hero's round housings, its
// tapered upper arm with a hose arched over it, its forearm's neck, labelled sleeve and knurled cuff; but slimmer and
// longer, and a plunger where the hero has its claw.
const ink: Design = {
  l1: 2.3,
  l2: 1.95,
  tool: 0.74,
  hide: 0.6,
  foot: 0.45,
  build(g, u) {
    const upper = el('g', g);
    const fore = el('g', g);
    const wrist = el('g', g);
    const push = rod(g, u, this.tool);
    {
      const p = penAt(9901, 'ia', Math.PI / 2);
      // The hose: arched over the upper arm, a band every so often, clamped at both ends.
      const arc = (off: number): Pt[] =>
        Array.from({ length: 15 }, (_, i): Pt => [(0.3 + (1.7 * i) / 14) * u, (off - 0.3 - 0.32 * Math.sin((Math.PI * i) / 14)) * u]);
      const [over, under] = [arc(-0.05), arc(0.05)];
      upper.innerHTML =
        p.part(by(u, [[0, -0.27], [2.3, -0.19], [2.3, 0.19], [0, 0.27]]), 1.15) +
        p.hatch(by(u, [[0.5, -0.26], [1.9, -0.2], [1.9, -0.05], [0.5, -0.07]])) +
        p.line(by(u, [[0.6, 0.12], [1.85, 0.08]]), 0.7) +
        p.cover([...over, ...[...under].reverse()]) +
        p.line(over, 1.3) +
        p.line(under, 0.9) +
        over.map((q, i) => (i > 0 && i < 14 ? p.line([q, under[i]!], 0.6, 0) : '')).join('') +
        [over[0]!, over[14]!].map(([x, y]) => p.part(rect(x - 0.07 * u, y - 0.03 * u, x + 0.07 * u, y + 0.13 * u))).join('') +
        p.housing(0.48 * u, 0.38 * u, 0.25 * u, 6);
    }
    {
      // The forearm: a neck, a sleeve with a label, a knurled cuff.
      const p = penAt(9902, 'ib', -Math.PI / 4);
      let s = p.part(by(u, [[0.2, -0.17], [0.95, -0.13], [0.95, 0.13], [0.2, 0.17]]));
      s += p.part(by(u, rect(0.95, -0.27, 1.65, 0.27)), 1.1) + p.hatch(by(u, rect(0.95, 0.12, 1.65, 0.27)), 0);
      s += p.part(by(u, rect(1.16, -0.13, 1.42, 0.02)), 0.8, 0);
      s += p.part(by(u, rect(1.65, -0.3, 1.83, 0.3)), 1.1);
      for (const y of [-0.2, -0.1, 0, 0.1, 0.2]) s += p.line(by(u, [[1.67, y], [1.81, y]]), 0.6, 0.3);
      fore.innerHTML = s + p.housing(0.42 * u, 0.33 * u, 0.22 * u, 6);
    }
    {
      // The plunger: a small housing at the wrist, a mount, a collar, a tapered nozzle.
      const p = penAt(9903, 'ic', -Math.PI / 2);
      wrist.innerHTML =
        p.part(by(u, rect(0.12, -0.17, 0.36, 0.17))) +
        p.part(by(u, rect(0.36, -0.21, 0.45, 0.21)), 1.1) +
        p.part(by(u, [[0.45, -0.13], [0.74, -0.06], [0.74, 0.06], [0.45, 0.13]])) +
        p.disc(0, 0, 0.21 * u) +
        p.loop(0, 0, 0.12 * u, 0.8);
    }
    return (p) => {
      put(upper, p.s, p.a[0]);
      put(fore, p.e, p.a[1]);
      put(wrist, p.w, p.a[2]);
      push(p);
    };
  },
};

export const designs: Record<DesignName, Design> = { cast, ink };
