// The blast door (DESIGN.md "Blast door stills", "Blast doors, second pass", "Vault, modern", "Vault, four looks").
// The owner: "I'm not fond of the circle with three claws. Can we just have it as two lines that connect with a
// slanted line"; then a short, steep slant in the middle, the slant wedges shut, no sign, drawn in the arm's hand.
// - The door: two leaves; their seam is a vertical line at the top and one at the bottom, joined by a short, steep
//   slant at mid-height. The slant comes back in the design: each top panel's inner corner is cut along it.
// - The motion: the header and the sill slide in; the leaves close slowly and stop a hair apart;
//   then they wedge home along the slant, quick and heavy, and the door settles once. The page changes behind it
//   then. Opening: the leaves unseat, part, and the header and sill go. Nothing appears: every part is on the door
//   from the start and only moves, in from beyond the screen's edge and back.
// - The look: the arm's ink hand (the owner picked it over Modern, Blueprint and Dot-matrix, and with it the site's
//   one style), the hero's pen (src/scripts/pen.ts). Kept plain ("One pen"): on each leaf two panels, a line down the
//   stile, one hazard stripe and a few bolts.
// Each moving part is its own layer (an <svg>): drawn once, then only moved.
// Light from the top left, as on the arm. Times are in ms from the start of a run.
import { Pen, type Pt } from './pen';
import { easing, px } from './tokens';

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
const clamp = (v: number, a = 0, b = 1): number => Math.max(a, Math.min(b, v));
const seg = (t: number, [a, b]: readonly [number, number]): number => clamp((t - a) / (b - a));
const shift = (pts: Pt[], dx: number, dy = 0): Pt[] => pts.map(([x, y]): Pt => [x + dx, y + dy]);
/** An ease-in, for the wedge and for parts that leave. */
const easeIn = (x: number): number => x ** 2.2;
/** A settle: one damped sway, u ms after the leaves wedge home. */
const settle = (u: number): number => (u < 0 ? 0 : Math.exp(-u / 120) * Math.sin((2 * Math.PI * u) / 260));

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
// ---- The door's shape.
const geo = (w: number, h: number) => {
  const m = Math.min(w, h);
  const s = clamp(w * 0.03, 14, 40); // the slant's half-width
  return {
    w,
    h,
    cy: h / 2,
    sx: w / 2,
    g: clamp(h * 0.045, 18, 40), // header and sill
    E: clamp(w * 0.045, 26, 60), // the stile along each leaf's edge
    M: clamp(m * 0.03, 14, 36), // the margin round each panel
    c: clamp(m * 0.03, 8, 22), // the panels' chamfers
    dd: clamp(h * 0.09, 34, 90), // the slant's half-height
    xa: w / 2 + s,
    xb: w / 2 - s,
    SW: clamp(m * 0.03, 12, 28), // the left leaf's shadow
    gap: clamp(w * 0.012, 6, 16), // how far apart the leaves stop before they wedge home
  };
};
type Geo = ReturnType<typeof geo>;

/** Lines the length of the screen: points further apart than the arm's. */
const penFor = (seed: number, id: string): Pen => new Pen(seed, id, { w: px('--arm-ink-w'), amp: px('--arm-wobble'), step: 14 });

/** One leaf. The right one is the left one turned half round the middle, but lit from the same side. */
function leaf(G: Geo, right: boolean): string {
  const { h, sx, cy, g, E, M, c, dd, xa, xb, SW } = G;
  const p = penFor(right ? 712 : 440, right ? 'dr' : 'dl');
  const map = (pts: Pt[]): Pt[] => (right ? pts.map(([x, y]): Pt => [2 * sx - x, 2 * cy - y]) : pts);
  const seam: Pt[] = [[xa, -80], [xa, cy - dd], [xb, cy + dd], [xb, h + 80]];
  const stripe: Pt[] = [...shift(seam, -E * 0.2), ...shift(seam, -E * 0.52).reverse()];
  const [tx, bx] = [xa - E - M, xb - E - M];
  // The top panel's inner corner is cut along the slant.
  const top = clipHalf(chamfer(M, g + M, tx, cy - M * 0.5, c), [tx, cy - dd], [bx, cy + dd], [M, cy - dd]);
  const bottom = chamfer(M, cy + M * 0.5, bx, h - g - M, c);
  // A bolt by each corner of the seam and near each end, down the stile.
  const r = clamp(E * 0.1, 2.6, 5);
  const bolts = map([[xa, g + M * 1.4], [xa, cy - dd - M], [xb, cy + dd + M], [xb, h - g - M * 1.4]].map(([x, y]): Pt => [x! - E * 0.76, y!]));
  return (
    (right ? '' : p.hatch([...seam, ...shift(seam, SW).reverse()])) +
    p.cover(map([[-90, -80], ...seam, [-90, h + 80]]), 'p-raised') +
    p.sides(map(top), 1.1) +
    p.sides(map(bottom), 1.1) +
    p.line(map(shift(seam, -E)), 0.9) +
    p.bands(map(stripe), clamp(E * 0.62, 16, 34)) +
    bolts.map(([x, y]) => p.loop(x, y, r, 0.9) + p.line([[x - r * 0.5, y + r * 0.5], [x + r * 0.5, y - r * 0.5]], 0.7, 0)).join('') +
    p.line(map(seam), right ? 1.2 : 2)
  );
}
/** The header or the sill: a beam across the screen, its edge a heavy line. */
function rail({ w, h, g }: Geo, top: boolean): string {
  const p = penFor(top ? 330 : 337, top ? 'dh' : 'ds');
  const y = top ? g : h - g;
  const inner = top ? g * 0.72 : h - g * 0.72;
  const beam: Pt[] = [[-90, y], [w + 90, y], [w + 90, top ? -80 : h + 80], [-90, top ? -80 : h + 80]];
  return p.cover(beam, 'p-raised') + p.line([[-90, inner], [w + 90, inner]], 0.7) + p.line([[-90, y], [w + 90, y]], top ? 2 : 1.2);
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

/** The run's beats, ms: the header and sill in, the leaves shut, seated, the page changed behind them, unseated, open,
 *  the header and sill out, the end. The leaves weigh tons: slow to start, slow to stop. */
const B = { in: [0, 360], shut: [120, 1050], seat: [1110, 1210], swap: 1360, unseat: [1540, 1650], open: [1680, 2620], out: [2500, 2800], T: 2800 } as const;

/** The door over a screen w by h (CSS px). */
export function build(w: number, h: number): Built {
  const G = geo(w, h);
  const html = layer(w, h, 'R', leaf(G, true)) + layer(w, h, 'L', leaf(G, false)) + layer(w, h, 'head', rail(G, true)) + layer(w, h, 'sill', rail(G, false));
  // The leaves roll like something heavy on rails, evenly up to speed and down again.
  const roll = (x: number): number => 0.5 - 0.5 * Math.cos(Math.PI * x);
  const easeOut = easing('--ease-out');
  const reachL = G.xa + G.SW + 40;
  const reachR = w - G.xb + 40;
  const railOff = G.g + 110;
  const tr = (x: number, y: number): string => `translate3d(${f(x)}px,${f(y)}px,0)`;
  let cache: Record<string, HTMLElement> | null = null;
  return {
    html,
    T: B.T,
    swap: B.swap,
    apply(root, t) {
      const el = (cache ??= parts(root));
      root.style.visibility = t <= 0 || t >= B.T ? 'hidden' : '';
      const rin = t < B.out[0] ? easeOut(seg(t, B.in)) : 1 - easeIn(seg(t, B.out));
      const u = t < B.open[0] ? roll(seg(t, B.shut)) : 1 - roll(seg(t, B.open));
      const seat = easeIn(seg(t, B.seat)) * (1 - easeOut(seg(t, B.unseat)));
      const half = (G.gap / 2) * (1 - seat);
      move(el.L, tr(-reachL * (1 - u) - half, 0));
      move(el.R, tr(reachR * (1 - u) + half, 0));
      move(el.head, tr(0, -railOff * (1 - rin)));
      move(el.sill, tr(0, railOff * (1 - rin)));
      // It wedges home, and the blow shakes the whole door.
      move(root, `translate3d(0,${f(settle(t - B.seat[1]) * 6)}px,0)`);
    },
  };
}
