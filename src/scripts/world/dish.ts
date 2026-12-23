// A satellite dish in the round (DESIGN.md "The dish in the round"): a real paraboloid, turned in three dimensions and
// drawn again each time it turns. You look into its bowl: metal panels, each as light as the light on it, their seams, and
// a feed horn that stands over them on three legs. The one on About's floor (src/scripts/world/antenna.ts) and the small
// one that hears it (src/scripts/reach/signal.ts) are both this. x is right, y down, z toward you; the pivot is at 0, 0.
import { noise, type Vec } from '../pen';

type P3 = readonly [number, number, number];
const dot = (a: P3, b: P3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: P3, b: P3): P3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a: P3): P3 => {
  const l = Math.hypot(...a) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};
const clamp = (v: number): number => Math.min(1, Math.max(0, v));
const TAU = Math.PI * 2;
/** Where the light is, as everywhere on the site: over the left shoulder. */
const LIGHT = unit([-0.32, -0.62, 0.72]);

/** In parts of the rim's radius: how deep the bowl is, how far its back is from the pivot, and where the horn stands. */
export const BOWL = { deep: 0.44, hub: 0.16, feed: 0.9 } as const;
export interface Turn {
  /** Which way it looks, across the screen: the longer, the more from the side (under 1). */
  look: Vec;
  /** The rim's radius, and the pen's width. */
  r: number;
  w: number;
  /** How far open it is, like an umbrella, and how far its horn is driven in, 0 to 1. */
  open?: number;
  punch?: number;
  /** Bands from its middle to its rim, and panels round it. */
  rings: number;
  panels: number;
}
/** How many greys its metal has. */
const TONES = 14;
export interface Part {
  cls: string;
  /** How light, of 100, if it is metal. */
  tone?: number;
  d: string;
}

const n1 = (v: number): number => Math.round(v * 10) / 10;
/** A pen's stroke through pts, as wide as w says at each, as path data. Its unevenness goes by the point, not by the
 *  length, so it holds still on the thing as that turns. */
function stroke(pts: readonly Vec[], w: (i: number) => number, loop = false): string {
  const n = pts.length;
  if (n < 2) return '';
  const [left, right]: string[][] = [[], []];
  for (let i = 0; i < n; i++) {
    const a = pts[loop ? (i + n - 2) % (n - 1) : Math.max(0, i - 1)]!;
    const b = pts[loop ? (i + 1) % (n - 1) : Math.min(n - 1, i + 1)]!;
    const l = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    const h = w(i) / 2;
    const [x, y] = [(-(b.y - a.y) / l) * h, ((b.x - a.x) / l) * h];
    const p = pts[i]!;
    left!.push(`${n1(p.x + x)} ${n1(p.y + y)}`);
    right!.push(`${n1(p.x - x)} ${n1(p.y - y)}`);
  }
  return loop ? `M${left!.join('L')}ZM${right!.reverse().join('L')}Z` : `M${left!.join('L')}L${right!.reverse().join('L')}Z`;
}
const shape = (pts: readonly Vec[]): string => `M${pts.map((p) => `${n1(p.x)} ${n1(p.y)}`).join('L')}Z`;
/** The outline of all these points. */
function hull(pts: readonly Vec[]): Vec[] {
  const s = [...pts].sort((a, b) => a.x - b.x || a.y - b.y);
  const half = (l: readonly Vec[]): Vec[] => {
    const h: Vec[] = [];
    for (const p of l) {
      while (h.length > 1 && (h.at(-1)!.x - h.at(-2)!.x) * (p.y - h.at(-2)!.y) - (h.at(-1)!.y - h.at(-2)!.y) * (p.x - h.at(-2)!.x) <= 0) h.pop();
      h.push(p);
    }
    return h.slice(0, -1);
  };
  return [...half(s), ...half(s.reverse())];
}

/** How much it faces you, 0 to 1, looking that way. */
export const facing = (look: Vec): number => Math.sqrt(Math.max(0, 1 - look.x ** 2 - look.y ** 2));

/** The dish, turned: its parts, back to front, always the same number of them. */
export function dish({ look, r: size, w, open = 1, punch = 0, rings, panels }: Turn): Part[] {
  const n: P3 = [look.x, look.y, facing(look)];
  const a = unit(cross([0, 1, 0], n));
  const b = cross(n, a);
  // Shut like an umbrella: narrower, and deeper for it.
  const R = size * (0.2 + 0.8 * open);
  const D = size * BOWL.deep * (1 + 0.9 * (1 - open));
  const hub = size * BOWL.hub;
  /** r out from the axis at angle t, h along it from the pivot, on the screen. */
  const at = (r: number, t: number, h: number): Vec => {
    const [c, s] = [r * Math.cos(t), r * Math.sin(t)];
    return { x: n[0] * h + a[0] * c + b[0] * s, y: n[1] * h + a[1] * c + b[1] * s };
  };
  const on = (r: number, t: number): Vec => at(r, t, hub + D * (r / R) ** 2);
  /** The way the inside faces there. */
  const faces = (r: number, t: number): P3 => {
    const k = (2 * D * r) / (R * R);
    const [c, s] = [Math.cos(t) * k, Math.sin(t) * k];
    return unit([n[0] - a[0] * c - b[0] * s, n[1] - a[1] * c - b[1] * s, n[2] - a[2] * c - b[2] * s]);
  };
  const round = (r: number, h: number, m = 24): Vec[] => Array.from({ length: m }, (_, i) => at(r, (i / m) * TAU, h));
  const rough = (i: number, id: number): number => 0.72 + 0.56 * noise(id * 7.7 + i * 0.23);

  const out: Part[] = [];
  const ink = (d: string, cls = 'p-ink'): void => void out.push({ cls, d });
  /** A solid between two rounds on the axis: covered, its outline, and the end that faces you. */
  const solid = (h0: number, r0: number, h1: number, r1: number, k: number, id: number): void => {
    const o = hull([...round(r0, h0), ...round(r1, h1)]);
    ink(shape(o), 'p-cover');
    const cap = round(r1, h1, 32);
    ink(stroke([...o, o[0]!], (i) => w * k * rough(i, id), true) + stroke([...cap, cap[0]!], () => w * k * 0.7, true));
  };

  // Its hub, back to the pivot.
  solid(-hub * 0.7, size * 0.16, hub + D * 0.12, size * 0.3, 1, 3);
  // The bowl: all of it covered, then the back of it, where that shows past the rim.
  const M = 72;
  const rim = Array.from({ length: M + 1 }, (_, i) => on(R, (i / M) * TAU));
  const side = Math.sqrt(1 - n[2] ** 2);
  const c = (n[2] * R * R) / (2 * D * (side || 1e-6));
  const belly: Vec[] = [];
  if (c < R) {
    // Where the back turns out of sight: a flat cut through the bowl, c from its axis toward you.
    const t0 = Math.atan2(b[2], a[2]);
    const m = Math.sqrt(R * R - c * c);
    for (let i = 0; i <= 32; i++) {
      const y = m * (i / 16 - 1);
      belly.push(on(Math.hypot(c, y), t0 + Math.atan2(y, c)));
    }
  }
  ink(shape(hull([...rim, ...belly])), 'p-cover');
  ink(stroke(belly, (i) => w * 1.5 * rough(i, 11)));
  // Its metal, a panel's piece at a time: the inside where that faces you, then the outside of the near wall, which hides
  // what is behind it. Pieces of one grey go in one path, and its line in that grey closes the gaps between them.
  const [inner, outer]: string[][] = [Array<string>(TONES).fill(''), Array<string>(TONES).fill('')];
  const per = Math.max(1, Math.round(48 / panels));
  const net = Array.from({ length: rings + 1 }, (_, j) =>
    Array.from({ length: panels * per + 1 }, (_, i) => {
      const p = on((R * j) / rings, (i / (panels * per)) * TAU);
      return `${n1(p.x)} ${n1(p.y)}`;
    }),
  );
  for (let j = 0; j < rings; j++) {
    const grey = (i: number): number => {
      const f = faces((R * (j + 0.5)) / rings, ((i + 0.5) / panels) * TAU);
      if (f[2] > 0) return Math.min(TONES - 1, Math.floor((0.07 + 0.62 * clamp(dot(f, LIGHT)) ** 1.7) * TONES));
      return -1 - Math.floor((0.05 + 0.2 * clamp(-dot(f, LIGHT))) * TONES);
    };
    // Neighbours of one grey are one piece.
    let from = 0;
    let was = grey(0);
    for (let i = 1; i <= panels; i++) {
      const now = i < panels ? grey(i) : NaN;
      if (now === was) continue;
      const d = `M${net[j + 1]!.slice(from * per, i * per + 1).join('L')}L${net[j]!.slice(from * per, i * per + 1).reverse().join('L')}Z`;
      if (was < 0) outer![-1 - was] += d;
      else inner![was] += d;
      [from, was] = [i, now];
    }
  }
  const metal = (l: readonly string[]): void => l.forEach((d, i) => out.push({ cls: 'p-metal', d, tone: Math.round(((i + 0.5) / TONES) * 100) }));
  metal(inner!);
  metal(outer!);
  // The panels' seams, from the middle to the rim.
  let seams = '';
  for (let i = 0; i < panels; i++) seams += `M${Array.from({ length: 7 }, (_, k) => on(R * (0.13 + (0.85 * k) / 6), (i / panels) * TAU)).map((p) => `${n1(p.x)} ${n1(p.y)}`).join('L')}`;
  ink(seams, 'p-cut');
  const eye = Array.from({ length: 25 }, (_, i) => on(R * 0.12, (i / 24) * TAU));
  ink(shape(eye), 'p-cover');
  ink(stroke(eye, () => w * 0.9, true));
  // The rim, heavier away from the light.
  const lip = (i: number): number => {
    const p = rim[i % M]!;
    const o = at(0, 0, hub + D);
    const l = Math.hypot(p.x - o.x, p.y - o.y) || 1;
    return w * (1.5 + 1.5 * clamp((0.6 * (p.x - o.x) + 0.8 * (p.y - o.y)) / l)) * rough(i % M < M / 2 ? i % M : M - (i % M), 23);
  };
  ink(stroke(rim, lip, true));
  // The horn, on three legs from the rim, looking into the bowl.
  const F = hub + size * BOWL.feed - punch * size * 0.1;
  const legs = [0.25, 0.25 + 1 / 3, 0.25 + 2 / 3].map((t) => stroke([on(R, t * TAU), at(size * 0.05, t * TAU, F - size * 0.04)], () => w * 1.9)).join('');
  ink(legs);
  solid(F - size * 0.13, size * 0.125, F + size * 0.1, size * 0.08, 1.4, 31);
  return out;
}

/** A signal's ring there, wide px across, seen as the dish is: nearer you heavier. */
export function wave(c: Vec, look: Vec, wide: number, w: number): string {
  const l = Math.hypot(look.x, look.y) || 1;
  const [x, y] = [look.x / l, look.y / l];
  const f = facing(look);
  const pts = Array.from({ length: 49 }, (_, i): Vec => {
    const [p, q] = [Math.cos((i / 48) * TAU) * wide * f, Math.sin((i / 48) * TAU) * wide];
    return { x: c.x + x * p - y * q, y: c.y + y * p + x * q };
  });
  return stroke(pts, (i) => w * (0.75 - 0.6 * Math.cos((i / 48) * TAU)), true);
}
/** The parts as markup, and put into a group that has them already. */
export const markup = (parts: readonly Part[]): string => parts.map((p) => `<path class="${p.cls}"${p.tone === undefined ? '' : ` style="--tone:${p.tone}%"`} d="${p.d}"/>`).join('');
export const paint = (g: Element, parts: readonly Part[]): void => {
  if (g.childElementCount !== parts.length) g.innerHTML = markup(parts);
  else
    parts.forEach((p, i) => {
      const at = g.children[i]!;
      if (at.getAttribute('d') !== p.d) at.setAttribute('d', p.d);
    });
};
