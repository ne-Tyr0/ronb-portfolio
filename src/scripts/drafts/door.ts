// The blast door (DESIGN.md "Blast door stills", "Blast doors, second pass", "Vault, modern", "Vault, four looks").
// The owner: "I'm not fond of the circle with three claws. Can we just have it as two lines that connect with a
// slanted line"; then a short, steep slant in the middle, the slant wedges shut, no sign, drawn in the arm's hand.
// - The door: two leaves; their seam is a vertical line at the top and one at the bottom, joined by a short, steep
//   slant at mid-height. The slant comes back in the design: each top panel's inner corner is cut along it.
// - The motion: the header and the sill slide in; the leaves close on a long, cushioned curve and stop a hair apart;
//   then they wedge home along the slant, quick and heavy, and the door settles once. The page changes behind it
//   then. Opening: the leaves unseat, part, and the header and sill go. Nothing appears: every part is on the door
//   from the start and only moves, in from beyond the screen's edge and back.
// - The look: the arm's ink hand (the owner picked it over Modern, Blueprint and Dot-matrix, and with it the site's
//   one style). Every line twice, a little off true; hatching on the side away from the light.
// Each moving part is its own layer (an <svg>): drawn once, then only moved.
// Light from the top left, as on the arm. Times are in ms from the start of a run.
import { ink, ring, rng, rough, type Pt } from '../strip/ink-svg';

export interface Built {
  /** One layer per moving part. */
  html: string;
  /** The whole run, ms. */
  T: number;
  /** When it is sealed: the page may change behind it from here. */
  swap: number;
  /** Pose the door (the element holding html) at t ms into the run (0 and T: open, out of sight). */
  apply(root: HTMLElement, t: number): void;
}

const f = (n: number): string => n.toFixed(1);
const poly = (pts: Pt[]): string => `M${pts.map(([x, y]) => `${f(x)} ${f(y)}`).join('L')}Z`;
const line = (pts: Pt[]): string => `M${pts.map(([x, y]) => `${f(x)} ${f(y)}`).join('L')}`;
const clamp = (v: number, a = 0, b = 1): number => Math.max(a, Math.min(b, v));
const seg = (t: number, [a, b]: readonly [number, number]): number => clamp((t - a) / (b - a));
const shift = (pts: Pt[], dx: number, dy = 0): Pt[] => pts.map(([x, y]): Pt => [x + dx, y + dy]);
const box = (pts: Pt[]): { x0: number; y0: number; x1: number; y1: number } => {
  const xs = pts.map((p) => p[0]);
  const ys = pts.map((p) => p[1]);
  return { x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs), y1: Math.max(...ys) };
};

/** A CSS cubic-bezier as a function of x. */
function bezier(x1: number, y1: number, x2: number, y2: number): (x: number) => number {
  const cx = 3 * x1;
  const bx = 3 * (x2 - x1) - cx;
  const ax = 1 - cx - bx;
  const cy = 3 * y1;
  const by = 3 * (y2 - y1) - cy;
  const ay = 1 - cy - by;
  const X = (s: number): number => ((ax * s + bx) * s + cx) * s;
  return (x) => {
    if (x <= 0) return 0;
    if (x >= 1) return 1;
    let lo = 0;
    let hi = 1;
    let s = x;
    for (let i = 0; i < 22; i++) {
      const v = X(s);
      if (Math.abs(v - x) < 1e-5) break;
      if (v < x) lo = s;
      else hi = s;
      s = (lo + hi) / 2;
    }
    return ((ay * s + by) * s + cy) * s;
  };
}
// The page's own curves (tokens.css --ease-in-out, --ease-out); an ease-in for the wedge and for parts that leave.
const easeInOut = bezier(0.77, 0, 0.175, 1);
const easeOut = bezier(0.23, 1, 0.32, 1);
const easeIn = (x: number): number => x ** 2.2;
/** A settle: one damped sway, u ms after the leaves wedge home. */
const settle = (u: number): number => (u < 0 ? 0 : Math.exp(-u / 95) * Math.sin((2 * Math.PI * u) / 230));

let uidN = 0;
const uid = (p: string): string => `${p}${uidN++}`;

const chamfer = (x0: number, y0: number, x1: number, y1: number, c: number): Pt[] => [
  [x0 + c, y0],
  [x1 - c, y0],
  [x1, y0 + c],
  [x1, y1 - c],
  [x1 - c, y1],
  [x0 + c, y1],
  [x0, y1 - c],
  [x0, y0 + c],
];
/** The part of P on keep's side of the line through A and B. */
function clipHalf(P: Pt[], A: Pt, B: Pt, keep: Pt): Pt[] {
  const side = (p: Pt): number => (B[0] - A[0]) * (p[1] - A[1]) - (B[1] - A[1]) * (p[0] - A[0]);
  const k = Math.sign(side(keep));
  const out: Pt[] = [];
  for (let i = 0; i < P.length; i++) {
    const a = P[i] as Pt;
    const b = P[(i + 1) % P.length] as Pt;
    const sa = side(a) * k;
    const sb = side(b) * k;
    if (sa >= 0) out.push(a);
    if (sa >= 0 !== sb >= 0) {
      const t = sa / (sa - sb);
      out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
    }
  }
  return out;
}
// ---- The door's shape, the same in every look.
interface Geo {
  w: number;
  h: number;
  m: number;
  sx: number;
  cy: number;
  g: number;
  s: number;
  E: number;
  M: number;
  c: number;
  dd: number;
  xa: number;
  xb: number;
  SW: number;
  gap: number;
}
function geo(w: number, h: number): Geo {
  const m = Math.min(w, h);
  const sx = w / 2;
  const s = clamp(w * 0.03, 14, 40); // the slant's half-width
  return {
    w,
    h,
    m,
    sx,
    cy: h / 2,
    g: clamp(h * 0.045, 18, 40), // header and sill
    s,
    E: clamp(w * 0.045, 26, 60), // the stile along each leaf's edge
    M: clamp(m * 0.03, 14, 36), // the margin round each panel
    c: clamp(m * 0.03, 8, 22), // the panels' chamfers
    dd: clamp(h * 0.09, 34, 90), // the slant's half-height
    xa: sx + s,
    xb: sx - s,
    SW: clamp(m * 0.03, 12, 28), // the left leaf's shadow
    gap: clamp(w * 0.012, 6, 16), // how far apart the leaves stop before they wedge home
  };
}
/** One leaf's parts, on the screen. The right leaf is the left one turned half round the middle. */
interface Side {
  lit: boolean;
  outline: Pt[];
  seam: Pt[];
  inner: Pt[];
  stile: Pt[];
  channel: Pt[];
  panels: Pt[][];
  insets: Pt[][];
  vents: Pt[][];
  plate: Pt[];
  plateScrews: Pt[];
  plateLine: Pt[];
  arrows: Pt[][];
  screws: Pt[];
  band: Pt[];
  screwR: number;
}
function sideOf(G: Geo, which: 'L' | 'R'): Side {
  const { h, m, sx, cy, g, E, M, c, dd, xa, xb, SW } = G;
  const S: Pt[] = [[xa, -80], [xa, cy - dd], [xb, cy + dd], [xb, h + 80]];
  const P = which === 'L' ? (p: Pt): Pt => p : ([x, y]: Pt): Pt => [2 * sx - x, 2 * cy - y];
  const map = (pts: Pt[]): Pt[] => pts.map(P);
  const tx1 = xa - E - M;
  const bx1 = xb - E - M;
  // The top panel's inner corner is cut along the slant.
  const cutTop = (pts: Pt[], d: number): Pt[] => clipHalf(pts, [tx1 - d, cy - dd], [bx1 - d, cy + dd], [M, cy - dd]);
  const top = cutTop(chamfer(M, g + M, tx1, cy - M * 0.5, c), 0);
  const bot = chamfer(M, cy + M * 0.5, bx1, h - g - M, c);
  const i = M * 0.45;
  const topIn = cutTop(chamfer(M + i, g + M + i, tx1 - i, cy - M * 0.5 - i, c * 0.7), i * 1.15);
  const botIn = chamfer(M + i, cy + M * 0.5 + i, bx1 - i, h - g - M - i, c * 0.7);
  const vw = Math.min((tx1 - M) * 0.3, 140);
  const vh = clamp(m * 0.006, 3, 5);
  const vents = Array.from({ length: 5 }, (_, k): Pt[] => {
    const vx = M + M * 1.3;
    const vy = g + M + M * 1.5 + k * vh * 3.2;
    return [[vx, vy], [vx + vw, vy], [vx + vw, vy + vh], [vx, vy + vh]];
  });
  const pw = Math.min((bx1 - M) * 0.3, 150);
  const ph = Math.min(pw * 0.42, 60);
  const px0 = M + M * 1.3;
  const py1 = h - g - M - M * 1.3;
  const ay = g + M + clamp(m * 0.04, 16, 34);
  const ax = tx1 - clamp(m * 0.03, 12, 30);
  const k = clamp(m * 0.008, 3.5, 7);
  const sp = clamp(h / 9, 46, 110);
  const screws: Pt[] = [];
  for (let y = g + M * 0.8; y < h - g - M * 0.5; y += sp) {
    const x = (y < cy - dd ? xa : y > cy + dd ? xb : xa + ((xb - xa) * (y - cy + dd)) / (2 * dd)) - E * 0.76;
    screws.push([x, y]);
  }
  return {
    lit: which === 'R',
    outline: map([[-90, -80], ...S, [-90, h + 80]]),
    seam: map(S),
    inner: map(shift(S, -E)),
    stile: map([...S, ...shift(S, -E).reverse()]),
    channel: map([...shift(S, -E * 0.18), ...shift(S, -E * 0.5).reverse()]),
    panels: [map(top), map(bot)],
    insets: [map(topIn), map(botIn)],
    vents: vents.map(map),
    plate: map(chamfer(px0, py1 - ph, px0 + pw, py1, Math.min(6, ph * 0.15))),
    plateScrews: map([[px0 + ph * 0.2, py1 - ph * 0.8], [px0 + pw - ph * 0.2, py1 - ph * 0.8], [px0 + ph * 0.2, py1 - ph * 0.2], [px0 + pw - ph * 0.2, py1 - ph * 0.2]]),
    plateLine: map([[px0 + ph * 0.45, py1 - ph * 0.5], [px0 + pw - ph * 0.45, py1 - ph * 0.5]]),
    arrows: [0, 1, 2].map((n): Pt[] => map([[ax - n * k * 2.2 - k, ay - k], [ax - n * k * 2.2, ay], [ax - n * k * 2.2 - k, ay + k]])),
    screws: map(screws),
    band: which === 'L' ? [...S, ...shift(S, SW).reverse()] : [],
    screwR: clamp(E * 0.09, 2.2, 4.5),
  };
}
const railRect = (G: Geo, top: boolean): Pt[] => {
  const { w, h, g } = G;
  return top ? [[-90, -80], [w + 90, -80], [w + 90, g], [-90, g]] : [[-90, h - g], [w + 90, h - g], [w + 90, h + 80], [-90, h + 80]];
};
const railGroove = (G: Geo, top: boolean): number => (top ? G.g - Math.max(5, G.g * 0.22) : G.h - G.g + Math.max(5, G.g * 0.22));
const railScrews = (G: Geo, top: boolean): Pt[] => {
  const n = Math.max(4, Math.round(G.w / 150));
  return Array.from({ length: n + 1 }, (_, i): Pt => [G.M + ((G.w - 2 * G.M) * i) / n, top ? G.g * 0.42 : G.h - G.g * 0.42]);
};

// ---- The drawing: the arm's ink hand.
const BIG = { jit: 1.2, over: 5 };
const MID = { jit: 0.7, over: 2.5 };
const FINE = { jit: 0.4, over: 1 };
type J = (a: number) => number;
function hatchIn(j: J, pts: Pt[], gap: number, a = -Math.PI / 4, cls = 'hatch'): string {
  if (pts.length < 3) return '';
  const b = box(pts);
  const cx = (b.x0 + b.x1) / 2;
  const cy = (b.y0 + b.y1) / 2;
  const R = Math.hypot(b.x1 - b.x0, b.y1 - b.y0) / 2 + gap;
  const ux = Math.cos(a);
  const uy = Math.sin(a);
  let d = '';
  for (let t = -R; t <= R; t += gap) {
    const ox = cx - uy * t + j(0.4);
    const oy = cy + ux * t + j(0.4);
    d += `M${f(ox - ux * R)} ${f(oy - uy * R)}L${f(ox + ux * R)} ${f(oy + uy * R)}`;
  }
  const id = uid('h');
  return `<clipPath id="${id}"><path d="${poly(pts)}"/></clipPath><path class="${cls}" clip-path="url(#${id})" d="${d}"/>`;
}
function stripes(j: J, pts: Pt[], period: number): string {
  const b = box(pts);
  const hh = b.y1 - b.y0;
  let d = '';
  for (let x0 = b.x0 - hh - period; x0 < b.x1 + period; x0 += period) {
    for (let k = 0; k < period / 2; k += 1.6) {
      const x = x0 + k + j(0.2);
      d += `M${f(x)} ${f(b.y1)}L${f(x + hh)} ${f(b.y0)}`;
    }
  }
  const id = uid('s');
  return `<clipPath id="${id}"><path d="${poly(pts)}"/></clipPath><path class="stripe" clip-path="url(#${id})" d="${d}"/>`;
}
function bolt(j: J, [x, y]: Pt, r: number): string {
  const a = j(Math.PI);
  const c = Math.cos(a) * r * 0.6;
  const s = Math.sin(a) * r * 0.6;
  return `<circle class="fill" cx="${f(x)}" cy="${f(y)}" r="${f(r)}"/>${ink(ring(j, x, y, r, 14), 'fine')}${ink(rough(j, [[x - c, y - s], [x + c, y + s]], { jit: 0.2, over: 0.2 }), 'fine')}`;
}
/** Shade inside a recess: hatching along its top and left inside edges. */
function recess(j: J, pts: Pt[], wdt: number): string {
  const b = box(pts);
  const strip: Pt[] = [[b.x0, b.y0], [b.x1, b.y0], [b.x1, b.y0 + wdt], [b.x0 + wdt, b.y0 + wdt], [b.x0 + wdt, b.y1], [b.x0, b.y1]];
  const id = uid('c');
  return `<clipPath id="${id}"><path d="${poly(pts)}"/></clipPath><g clip-path="url(#${id})">${hatchIn(j, strip, 2.2)}</g>`;
}
function sketchLeaf(G: Geo, sd: Side): string {
  const j = rng(sd.lit ? 7121 : 4409);
  let o = sd.lit ? '' : hatchIn(j, sd.band, 4.2, -Math.PI / 4, 'shade');
  o += `<path class="plate" d="${poly(sd.outline)}"/>`;
  sd.panels.forEach((pp, i) => {
    o += recess(j, pp, 7) + ink(rough(j, pp, { closed: true, ...MID })) + ink(rough(j, sd.insets[i] ?? [], { closed: true, ...FINE }), 'fine');
  });
  for (const v of sd.vents) o += hatchIn(j, v, 1.8) + ink(rough(j, v, { closed: true, ...FINE }), 'fine');
  o += `<g transform="translate(4 5)">${hatchIn(j, sd.plate, 3.4, -Math.PI / 4, 'shade')}</g><path class="plate" d="${poly(sd.plate)}"/>` + ink(rough(j, sd.plate, { closed: true, ...MID }));
  for (const q of sd.plateScrews) o += bolt(j, q, Math.max(2.2, G.m * 0.0035));
  o += ink(rough(j, sd.plateLine, FINE), 'fine');
  for (const a of sd.arrows) o += ink(rough(j, a, FINE));
  // The stile: raised; shade down its right-hand side (the left leaf's seam, the right leaf's inner edge).
  const far = sd.lit ? sd.inner : sd.seam;
  o += `<path class="plate" d="${poly(sd.stile)}"/>` + hatchIn(j, [...far, ...shift(far, -6).reverse()], 2.4);
  o += stripes(j, sd.channel, clamp(G.E * 0.42, 9, 20)) + ink(rough(j, sd.channel, { closed: true, ...FINE }), 'fine');
  o += ink(rough(j, sd.inner, MID));
  for (const q of sd.screws) o += bolt(j, q, sd.screwR);
  o += ink(rough(j, sd.seam, BIG));
  if (sd.lit) o += ink(rough(j, shift(sd.seam, 3), FINE), 'fine');
  return o;
}
function sketchRail(G: Geo, top: boolean): string {
  const j = rng(top ? 3301 : 3307);
  const { w, h, g } = G;
  const pts = railRect(G, top);
  let o = top ? hatchIn(j, [[-90, g], [w + 90, g], [w + 90, g + 9], [-90, g + 9]], 3.8, -Math.PI / 4, 'shade') : '';
  o += `<path class="plate" d="${poly(pts)}"/>`;
  const gy = railGroove(G, top);
  o += ink(rough(j, [[-90, gy], [w + 90, gy]], MID), 'fine') + hatchIn(j, [[-90, gy], [w + 90, gy], [w + 90, gy + (top ? -4 : 4)], [-90, gy + (top ? -4 : 4)]], 2);
  o += ink(rough(j, [[-90, top ? g : h - g], [w + 90, top ? g : h - g]], BIG));
  if (!top) o += ink(rough(j, [[-90, h - g + 3], [w + 90, h - g + 3]], FINE), 'fine');
  for (const q of railScrews(G, top)) o += bolt(j, q, Math.max(2.4, g * 0.12));
  return o;
}

// ---- Layers and motion.
const layer = (w: number, h: number, p: string, body: string): string => `<svg data-p="${p}" viewBox="0 0 ${w} ${h}">${body}</svg>`;
function parts(root: HTMLElement): Record<string, HTMLElement> {
  const out: Record<string, HTMLElement> = {};
  for (const el of root.querySelectorAll<HTMLElement>('[data-p]')) out[el.dataset.p ?? ''] = el;
  return out;
}
const move = (el: HTMLElement | undefined, v: string): void => {
  if (el) el.style.transform = v;
};

/** The door over a screen w by h (CSS px). */
export function build(w: number, h: number): Built {
  uidN = 0;
  const G = geo(w, h);
  const html =
    layer(w, h, 'R', sketchLeaf(G, sideOf(G, 'R'))) +
    layer(w, h, 'L', sketchLeaf(G, sideOf(G, 'L'))) +
    layer(w, h, 'head', sketchRail(G, true)) +
    layer(w, h, 'sill', sketchRail(G, false));

  const IN = [0, 300] as const;
  const SHUT = [100, 780] as const;
  const SEAT = [900, 1010] as const;
  const UNSEAT = [1320, 1420] as const;
  const OPEN = [1460, 2160] as const;
  const OUT = [2080, 2340] as const;
  const Tall = 2340;
  const reachL = G.xa + G.SW + 40;
  const reachR = w - G.xb + 40;
  const railOff = G.g + 110;
  const tr = (x: number, y: number): string => `translate3d(${f(x)}px,${f(y)}px,0)`;
  let cache: Record<string, HTMLElement> | null = null;
  return {
    html,
    T: Tall,
    swap: 1150,
    apply(root, t) {
      const el = (cache ??= parts(root));
      root.style.visibility = t <= 0 || t >= Tall ? 'hidden' : '';
      const rin = t < OUT[0] ? easeOut(seg(t, IN)) : 1 - easeIn(seg(t, OUT));
      const u = t < OPEN[0] ? easeInOut(seg(t, SHUT)) : 1 - easeInOut(seg(t, OPEN));
      const seat = easeIn(seg(t, SEAT)) * (1 - easeOut(seg(t, UNSEAT)));
      const half = (G.gap / 2) * (1 - seat);
      move(el.L, tr(-reachL * (1 - u) - half, 0));
      move(el.R, tr(reachR * (1 - u) + half, 0));
      move(el.head, tr(0, -railOff * (1 - rin)));
      move(el.sill, tr(0, railOff * (1 - rin)));
      // It wedges home: one small, slow sway.
      move(root, `translate3d(0,${f(settle(t - SEAT[1]) * 2.5)}px,0)`);
    },
  };
}
