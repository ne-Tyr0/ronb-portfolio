// The site's one pen (DESIGN.md "One pen"): the hero arm's hand, from the owner's sketch. A stroke swells and thins with
// pressure, tapers at both ends and strays a little from the true line; a part's side away from the light (top left)
// carries the heavier line, and hatching. The hero draws with it live on its canvas (src/scripts/arm/ink.ts); pen()
// draws SVG with it, once, for everything else in ink: the nav strip's switches, the arms out of view, the blast door.
export interface Vec {
  x: number;
  y: number;
}
export type Pt = [number, number];

export const hash = (n: number): number => {
  const s = Math.sin(n * 12.9898 + 78.233) * 43758.5453;
  return s - Math.floor(s);
};
// The noise only ever hashes whole numbers, and along a stroke the same few over and over (a pen line takes a point
// every few px, each a small step along the noise), so it remembers them: the same values, a sine fewer each time.
const HASHED = 1024;
const hashedAt = new Float64Array(HASHED).fill(Number.NaN);
const hashed = new Float64Array(HASHED);
const hashWhole = (i: number): number => {
  const k = i & (HASHED - 1);
  if (hashedAt[k] === i) return hashed[k]!;
  const v = hash(i);
  hashedAt[k] = i;
  hashed[k] = v;
  return v;
};
export const noise = (x: number): number => {
  const i = Math.floor(x);
  const f = x - i;
  const t = f * f * (3 - 2 * f);
  return hashWhole(i) * (1 - t) + hashWhole(i + 1) * t;
};
export const wob = (x: number): number => noise(x) * 2 - 1;
const smooth = (e0: number, e1: number, x: number): number => {
  const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
};

/** Toward the light: top left. */
export const LIGHT = { x: -0.6, y: -0.8 };
/** How far a side faces away from the light, 0 to 1, from its outward normal. */
export const shade = (n: Vec, light: Vec = LIGHT): number => smooth(0.25, -0.55, n.x * light.x + n.y * light.y);

/** Points every step px along a polyline. */
export function resample(pts: readonly Vec[], step: number): Vec[] {
  const out: Vec[] = [{ ...pts[0]! }];
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1]!;
    const b = pts[i]!;
    const n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / step));
    for (let k = 1; k <= n; k++) out.push({ x: a.x + ((b.x - a.x) * k) / n, y: a.y + ((b.y - a.y) * k) / n });
  }
  return out;
}

/** Points round an ellipse (centre c, radii rx and ry in px, turned by rot) from angle t0 to t1. */
export function ellipse(c: Vec, rx: number, ry: number, rot: number, t0: number, t1: number, step = 4): Vec[] {
  const n = Math.max(6, Math.ceil((Math.max(rx, ry) * Math.abs(t1 - t0)) / step));
  const cr = Math.cos(rot);
  const sr = Math.sin(rot);
  const out: Vec[] = [];
  for (let k = 0; k <= n; k++) {
    const t = t0 + ((t1 - t0) * k) / n;
    const x = rx * Math.cos(t);
    const y = ry * Math.sin(t);
    out.push({ x: c.x + x * cr - y * sr, y: c.y + x * sr + y * cr });
  }
  return out;
}

/** A loose loop round an ellipse: it starts anywhere, goes round once and runs on a little past its start. */
export const looped = (c: Vec, rx: number, ry: number, rot: number, id: number, seed: number, turn: number, wander: number, step?: number): Vec[] => {
  const t0 = hash(id * 1.7 + seed * 0.013) * Math.PI * 2;
  return ellipse(c, rx, ry, rot, t0, t0 + turn * Math.PI * 2, step).map((p, k) => {
    const s = 1 + wander * wob(id * 3.1 + k * 0.21 + seed * 0.05);
    return { x: c.x + (p.x - c.x) * s, y: c.y + (p.y - c.y) * s };
  });
};

let cum = new Float64Array(256);
let xs = new Float64Array(512);
let ys = new Float64Array(512);
/** A pen stroke's outline through pts, w px wide, straying up to amp px, its noise from base: told to to as points
 *  round it (first: the first one). Every stroke is wound the same way, so overlapping ones add up under nonzero fill. */
export function nib(pts: readonly Vec[], w: number, base: number, amp: number, to: (x: number, y: number, first: boolean) => void): boolean {
  const n = pts.length;
  if (n < 2) return false;
  if (cum.length < n) {
    cum = new Float64Array(n * 2);
    xs = new Float64Array(n * 4);
    ys = new Float64Array(n * 4);
  }
  cum[0] = 0;
  for (let i = 1; i < n; i++) cum[i] = cum[i - 1]! + Math.hypot(pts[i]!.x - pts[i - 1]!.x, pts[i]!.y - pts[i - 1]!.y);
  const total = cum[n - 1]!;
  if (total < 0.5) return false;
  // The left edge forward (0 to n - 1), then the right edge back (n to 2n - 1).
  const m = n * 2;
  for (let i = 0; i < n; i++) {
    const a = pts[Math.max(0, i - 1)]!;
    const b = pts[Math.min(n - 1, i + 1)]!;
    const tl = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    const nx = -(b.y - a.y) / tl;
    const ny = (b.x - a.x) / tl;
    const s = cum[i]!;
    const t = s / total;
    const off = amp * (0.75 * wob(base + s / 46) + 0.25 * wob(base * 1.9 + s / 11));
    const press = 0.72 + 0.5 * noise(base * 0.7 + s / 64);
    const end = smooth(0, 1, Math.min(1, t / 0.12, (1 - t) / 0.18));
    const h = (w * press * (0.22 + 0.78 * end)) / 2;
    const cx = pts[i]!.x + nx * off;
    const cy = pts[i]!.y + ny * off;
    xs[i] = cx + nx * h;
    ys[i] = cy + ny * h;
    xs[m - 1 - i] = cx - nx * h;
    ys[m - 1 - i] = cy - ny * h;
  }
  let area = 0;
  for (let i = 0; i < m; i++) {
    const j = (i + 1) % m;
    area += xs[i]! * ys[j]! - xs[j]! * ys[i]!;
  }
  for (let i = 0; i < m; i++) {
    const k = area < 0 ? m - 1 - i : i;
    to(xs[k]!, ys[k]!, i === 0);
  }
  return true;
}

// ---- The pen for SVG.

export interface PenOptions {
  /** The main line's width, how far it strays, how close its points are, and the gap between hatching lines, all in the
   *  drawing's units; the decimals its numbers keep. */
  w?: number;
  amp?: number;
  step?: number;
  gap?: number;
  dp?: number;
}
/** Draws in the pen's hand, from a fixed seed: the same drawing every time. id makes its clip paths unique on the page.
 *  Everything it gives back is markup; its classes (.p-ink, .p-echo, .p-hatch, .p-cover, .p-raised) are styled in
 *  base.css. */
export class Pen {
  /** Toward the light, in the part's own frame. */
  light: Vec = LIGHT;
  private n = 0;
  private clips = 0;
  readonly w: number;
  readonly amp: number;
  readonly step: number;
  readonly gap: number;
  private readonly dp: number;

  constructor(
    private readonly seed: number,
    private readonly id: string,
    { w = 1.6, amp = 1.2, step = 6, gap = 4.6, dp = 1 }: PenOptions = {},
  ) {
    this.w = w;
    this.amp = amp;
    this.step = step;
    this.gap = gap;
    this.dp = dp;
  }

  private f(v: number): string {
    return String(Number(v.toFixed(this.dp)));
  }
  poly(pts: readonly Pt[]): string {
    return `M${pts.map(([x, y]) => `${this.f(x)} ${this.f(y)}`).join('L')}Z`;
  }
  /** A stroke's outline as path data. */
  private trace(pts: readonly Vec[], k: number, stray: number): string {
    let d = '';
    const some = nib(pts, this.w * k, ++this.n * 13.37 + this.seed, this.amp * stray, (x, y, first) => {
      d += `${first ? 'M' : 'L'}${this.f(x)} ${this.f(y)}`;
    });
    return some ? `${d}Z` : '';
  }
  private inked(d: string, cls = 'p-ink'): string {
    return d && `<path class="${cls}" d="${d}"/>`;
  }

  /** A line through points, k times the main width. */
  line(pts: readonly Pt[], k = 1, stray = 1): string {
    return this.inked(this.trace(resample(pts.map(([x, y]) => ({ x, y })), this.step), k, stray));
  }
  /** A shape's sides, a line each, run on a little past its corners; those away from the light heavier, by up to dark. */
  sides(pts: readonly Pt[], k = 1, dark = 1.4, over = 1.5): string {
    let area = 0;
    pts.forEach(([x, y], i) => {
      const [x2, y2] = pts[(i + 1) % pts.length]!;
      area += x * y2 - x2 * y;
    });
    const turn = Math.sign(area) || 1;
    let d = '';
    pts.forEach(([x1, y1], i) => {
      const [x2, y2] = pts[(i + 1) % pts.length]!;
      const l = Math.hypot(x2 - x1, y2 - y1) || 1;
      const ux = (x2 - x1) / l;
      const uy = (y2 - y1) / l;
      const heavy = 1 + dark * shade({ x: uy * turn, y: -ux * turn }, this.light);
      d += this.trace(resample([{ x: x1 - ux * over, y: y1 - uy * over }, { x: x2 + ux * over, y: y2 + uy * over }], this.step), k * heavy, 0.7);
    });
    return this.inked(d);
  }
  /** What hides what is behind it. */
  cover(pts: readonly Pt[], cls = 'p-cover'): string {
    return this.inked(this.poly(pts), cls);
  }
  /** A flat part: covered, then its sides. */
  part(pts: readonly Pt[], k = 1, dark?: number): string {
    return this.cover(pts) + this.sides(pts, k, dark);
  }
  /** Hatching inside a shape, at an angle, gap apart. */
  hatch(pts: readonly Pt[], angle = -Math.PI / 4, gap = this.gap, cls = 'p-hatch'): string {
    const px = pts.map((p) => p[0]);
    const py = pts.map((p) => p[1]);
    const [x0, x1, y0, y1] = [Math.min(...px), Math.max(...px), Math.min(...py), Math.max(...py)];
    const cx = (x0 + x1) / 2;
    const cy = (y0 + y1) / 2;
    const ux = Math.cos(angle);
    const uy = Math.sin(angle);
    // Only as far as the shape goes, along the hatching and across it.
    const long = (Math.abs(ux) * (x1 - x0) + Math.abs(uy) * (y1 - y0)) / 2 + gap;
    const wide = (Math.abs(uy) * (x1 - x0) + Math.abs(ux) * (y1 - y0)) / 2;
    const base = ++this.n * 1.3 + this.seed;
    const f = (v: number): string => this.f(v);
    let d = '';
    for (let o = -wide, i = 0; o <= wide; o += gap, i++) {
      const at = o + gap * 0.22 * wob(base + i * 0.71);
      const bow = gap * 0.4 * wob(base * 1.7 + i * 0.53);
      const ox = cx - uy * at;
      const oy = cy + ux * at;
      d += `M${f(ox - ux * long)} ${f(oy - uy * long)}Q${f(ox - uy * bow)} ${f(oy + ux * bow)} ${f(ox + ux * long)} ${f(oy + uy * long)}`;
    }
    const clip = `${this.id}${++this.clips}`;
    return `<clipPath id="${clip}"><path d="${this.poly(pts)}"/></clipPath><path class="${cls}" clip-path="url(#${clip})" d="${d}"/>`;
  }
  /** A loose loop round (x, y). */
  loop(x: number, y: number, r: number, k = 1, wander = 0.012): string {
    const id = this.n + 1;
    return this.inked(this.trace(looped({ x, y }, r, r, 0, id, this.seed, 1.08, wander, Math.min(this.step, r * 0.45)), k, r < 8 * this.w ? 0 : 0.4));
  }
  /** A round part: covered, a loop, and a heavier arc on the side away from the light. */
  disc(x: number, y: number, r: number, k = 1, dark = 1.2): string {
    const a = Math.atan2(-this.light.y, -this.light.x);
    const arc = dark ? this.inked(this.trace(ellipse({ x, y }, r * 0.985, r * 0.985, 0, a - 1.1, a + 1.1, Math.min(this.step, r * 0.4)), k * (1 + dark), 0.3)) : '';
    return `<circle class="p-cover" cx="${this.f(x)}" cy="${this.f(y)}" r="${this.f(r)}"/>${this.loop(x, y, r, k)}${arc}`;
  }
  /** Slanted warning bands, filled, inside a shape. */
  bands(pts: readonly Pt[], period: number): string {
    const px = pts.map((p) => p[0]);
    const py = pts.map((p) => p[1]);
    const [x0, x1, y0, y1] = [Math.min(...px), Math.max(...px), Math.min(...py), Math.max(...py)];
    const tall = y1 - y0;
    let d = '';
    for (let x = x0 - tall; x < x1; x += period) d += this.poly([[x, y1], [x + period / 2, y1], [x + period / 2 + tall, y0], [x + tall, y0]]);
    const clip = `${this.id}${++this.clips}`;
    return `<clipPath id="${clip}"><path d="${this.poly(pts)}"/></clipPath><path class="p-band" clip-path="url(#${clip})" d="${d}"/>`;
  }
  /** A joint's housing, as the hero's: the outer loop with its shadow, the face ring, n bolts between them, the hatched
   *  hub. */
  housing(r: number, face: number, hub: number, n: number): string {
    let s = this.disc(0, 0, r, 1.15) + this.loop(0, 0, face, 0.9);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + 0.3;
      s += this.loop(Math.cos(a) * ((r + face) / 2), Math.sin(a) * ((r + face) / 2), r * 0.045, 0.75, 0);
    }
    return s + this.hatch(round(hub)) + this.loop(0, 0, hub, 1, 0.008);
  }
}
/** The light, as a part turned by a sees it in its own frame. */
export const lightAt = (a: number): Vec => ({ x: LIGHT.x * Math.cos(a) + LIGHT.y * Math.sin(a), y: LIGHT.y * Math.cos(a) - LIGHT.x * Math.sin(a) });
/** A circle's points round the origin. */
export const round = (r: number, n = 28): Pt[] => Array.from({ length: n }, (_, i): Pt => [Math.cos((i / n) * Math.PI * 2) * r, Math.sin((i / n) * Math.PI * 2) * r]);
export const rect = (x0: number, y0: number, x1: number, y1: number): Pt[] => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
/** A box with its corners cut by c. */
export const cut = (x0: number, y0: number, x1: number, y1: number, c: number): Pt[] => [
  [x0 + c, y0], [x1 - c, y0], [x1, y0 + c], [x1, y1 - c], [x1 - c, y1], [x0 + c, y1], [x0, y1 - c], [x0, y0 + c],
];
