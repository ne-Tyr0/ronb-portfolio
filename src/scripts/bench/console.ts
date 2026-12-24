// The Ronsole on the Lab's mat (DESIGN.md "A console for Ronsole"): a handheld after the retro ones, our own machine, drawn at
// build time in the hand for paper. Every part is filled, so it hides what is behind it; which fill it takes (.a to .e) is
// the page's to colour (components/Handheld.astro). The cartridge is a part of its own, in a slot that hides what has gone
// in, and the screen is left open for the tour laid over it.
import type { Pt } from '../pen';
import { rng } from '../rough';
import { ronsole, wordmark } from '../../data/ronsole';

const f = (n: number): string => n.toFixed(1);
type J = ReturnType<typeof rng>;
export interface Machine {
  w: number;
  h: number;
  ink: string;
  /** Where the screen is, and how round its corners are. */
  screen: { x: number; y: number; w: number; h: number; r: number };
}
const area = (pts: readonly Pt[]): string => `M${pts.map(([x, y]) => `${f(x)} ${f(y)}`).join('L')}Z`;

/** A box with a round for each corner: top left, top right, bottom right, bottom left. */
function round(x: number, y: number, w: number, h: number, r: number | [number, number, number, number]): Pt[] {
  const q = typeof r === 'number' ? [r, r, r, r] : r;
  const c: [number, number, number, number][] = [
    [x + q[0]!, y + q[0]!, q[0]!, Math.PI],
    [x + w - q[1]!, y + q[1]!, q[1]!, Math.PI * 1.5],
    [x + w - q[2]!, y + h - q[2]!, q[2]!, 0],
    [x + q[3]!, y + h - q[3]!, q[3]!, Math.PI / 2],
  ];
  return c.flatMap(([cx, cy, k, a]) => {
    const n = Math.max(1, Math.ceil(k / 3));
    return Array.from({ length: n + 1 }, (_, i): Pt => [cx + Math.cos(a + (i / n) * (Math.PI / 2)) * k, cy + Math.sin(a + (i / n) * (Math.PI / 2)) * k]);
  });
}
const oval = (x: number, y: number, rx: number, ry = rx, n = 36): Pt[] => Array.from({ length: n }, (_, i): Pt => [x + Math.cos((i / n) * Math.PI * 2) * rx, y + Math.sin((i / n) * Math.PI * 2) * ry]);
const spin = (pts: Pt[], cx: number, cy: number, a: number): Pt[] => pts.map(([x, y]) => [cx + (x - cx) * Math.cos(a) - (y - cy) * Math.sin(a), cy + (x - cx) * Math.sin(a) + (y - cy) * Math.cos(a)]);

class Hand {
  private n = 0;
  readonly j: J;
  constructor(seed: number, private readonly id: string) {
    this.j = rng(seed);
  }
  /** Points inked twice in one stroke each, both a little off the true line. */
  line(pts: readonly Pt[], cls = 'line', closed = false): string {
    // Long sides get points of their own, to bend at.
    const P: Pt[] = [];
    const src = closed ? [...pts, pts[0]!] : pts;
    src.forEach(([x, y], i) => {
      const [u, v] = src[i - 1] ?? [x, y];
      const k = Math.max(1, Math.round(Math.hypot(x - u, y - v) / 34));
      for (let s = i ? 1 : k; s <= k; s++) P.push([u + ((x - u) * s) / k, v + ((y - v) * s) / k]);
    });
    let d = '';
    // Points close together stray less, or a small circle comes out with corners.
    const near = P.length > 1 ? Math.hypot(P[1]![0] - P[0]![0], P[1]![1] - P[0]![1]) : 9;
    const calm = Math.min(1, 0.25 + near / 14);
    for (const amp of [0.25, 0.75]) d += P.map(([x, y], i) => `${i ? 'L' : 'M'}${f(x + this.j(amp * calm))} ${f(y + this.j(amp * calm))}`).join('');
    return `<path class="${cls}" d="${d}"/>`;
  }
  part(pts: readonly Pt[], fill = 'a', cls = 'line'): string {
    return `<path class="fill ${fill}" d="${area(pts)}"/>${this.line(pts, cls, true)}`;
  }
  /** Hatching over a shape: its shade. */
  shade(pts: readonly Pt[], gap = 5, slope = 1): string {
    const xs = pts.map((p) => p[0]);
    const ys = pts.map((p) => p[1]);
    const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
    const h = (y1 - y0) * slope;
    let d = '';
    for (let x = x0 - h; x < x1; x += gap) d += `M${f(x + this.j(0.3))} ${f(y1)}L${f(x + h + this.j(0.3))} ${f(y0)}`;
    const c = `${this.id}${++this.n}`;
    return `<clipPath id="${c}"><path d="${area(pts)}"/></clipPath><path class="hatch" clip-path="url(#${c})" d="${d}"/>`;
  }
  /** What is in here shows only inside the box. */
  slot(x: number, y: number, w: number, h: number, inside: string): string {
    const c = `${this.id}${++this.n}`;
    return `<clipPath id="${c}"><rect x="${x}" y="${y}" width="${w}" height="${h}"/></clipPath><g clip-path="url(#${c})">${inside}</g>`;
  }
  /** A button with a side to it: up off the face by d. */
  key(pts: Pt[], fill: string, d = 4): string {
    const low = pts.map(([x, y]): Pt => [x + d * 0.5, y + d]);
    return this.part(low, 'dark', 'fine') + this.shade(low, 3) + this.part(pts, fill);
  }
  pad(x: number, y: number, r: number): string {
    const t = r * 0.34;
    const cross: Pt[] = [[-t, -r], [t, -r], [t, -t], [r, -t], [r, t], [t, t], [t, r], [-t, r], [-t, t], [-r, t], [-r, -t], [-t, -t]].map(([a, b]): Pt => [x + a!, y + b!]);
    return this.key(cross, 'dark', Math.max(3, r * 0.13)) + this.line(oval(x, y, t * 0.62, t * 0.62, 12), 'fine', true);
  }
  /** The cartridge: ribs, and a label with the title on it, this wide. */
  cartridge(x: number, y: number, w: number, h: number, size: number): string {
    const body = round(x, y, w, h, [8, 8, 2, 2]);
    let s = this.part(body, 'c') + this.shade(round(x + w - 9, y + 4, 9, h - 4, 0), 4);
    for (const side of [x + 7, x + w - 21]) for (let i = 0; i < 4; i++) s += this.line([[side, y + 9 + i * 6], [side + 12, y + 9 + i * 6]], 'fine');
    s += this.part(round(x + 25, y + 9, w - 50, h * 0.5, 4), 'paper', 'fine');
    return s + title(x + w / 2, y + 9 + (h * 0.5 - 4) / 2, size);
  }
}
/** The name as a maker prints it on a case: small, flat, one ink, in the site's own type (components/Handheld.astro). From
    its left edge, about its middle, this wide. Ronsole's bubble letters made a toy of it, and the cut letters' N read as M. */
const name = (x: number, y: number, w: number): string =>
  `<text class="name" x="${f(x)}" y="${f(y + w * 0.062)}" font-size="${f(w * 0.175)}" textLength="${w}">${ronsole.name.toUpperCase()}</text>`;
/** The title on the cartridge's label: Ronsole's own wordmark, printed flat in the cartridge's colour. About its middle. */
const title = (x: number, y: number, w: number): string => {
  const k = w / wordmark.w;
  return `<g class="title" transform="translate(${f(x - w / 2)} ${f(y - (wordmark.h * k) / 2)}) scale(${k.toFixed(4)})">${wordmark.ink}</g>`;
};

export function handheld(): Machine {
  const h = new Hand(9101, 'hh');
  const [x, y, w, t] = [6, 58, 300, 476];
  const corners: [number, number, number, number] = [14, 14, 76, 14];
  const side = round(x + 13, y + 15, w, t, corners);
  let back = h.part(side, 'dark') + h.shade(side, 4);
  // The cartridge's bay, cut out of its back: the far wall seen over the front one.
  back += h.part(round(x + 40, y - 12, w - 80, 34, 5), 'dark') + h.shade(round(x + 40, y - 12, w - 80, 34, 5), 3.4);
  const cart = h.slot(0, -30, 330, y + 31, `<g data-cart style="--in: 40px">${h.cartridge(x + 48, 8, w - 96, 92, 104)}</g>`);
  let s = h.part(round(x, y, w, t, corners), 'a');
  s += h.line([[x + 4, y + 26], [x + w - 4, y + 26]], 'fine') + h.line([[x + 26, y + 3], [x + 26, y + 25]], 'fine') + h.line([[x + w - 26, y + 3], [x + w - 26, y + 25]], 'fine');
  s += h.shade(round(x + w - 13, y + 30, 13, t - 110, 0), 4);
  const bezel = round(x + 22, y + 42, w - 44, 216, [12, 12, 44, 12]);
  const screen = { x: x + 48, y: y + 62, w: 216, h: 162, r: 5 };
  s += h.part(bezel, 'b') + h.line(round(screen.x - 4, screen.y - 4, screen.w + 8, screen.h + 8, 7), 'fine', true);
  s += `<circle class="led" cx="${x + 35}" cy="${y + 112}" r="4.5"/>` + h.line(oval(x + 35, y + 112, 6, 6, 14), 'fine', true);
  s += name(x + 24, y + 280, 92);
  s += h.line(oval(x + 74, y + 350, 47, 47, 40), 'fine', true) + h.pad(x + 74, y + 350, 38);
  const pill = spin(round(x + 164, y + 312, 124, 58, 29), x + 226, y + 341, -0.42);
  s += h.line(pill, 'fine', true);
  for (const [bx, by] of [[200, 353], [252, 330]] as const) s += h.key(oval(x + bx, y + by, 21), 'd', 5);
  for (const [bx, by] of [[104, 432], [152, 432]] as const) s += h.key(spin(round(x + bx - 17, y + by - 5, 34, 10, 5), x + bx, y + by, -0.42), 'e', 2.5);
  for (let i = 0; i < 6; i++) s += h.part(spin(round(x + 196 + i * 13, y + 396 + (5 - i) * 3, 5, 50, 2.5), x + 198 + i * 13, y + 421, 0.42), 'dark', 'fine');
  return { w: 326, h: 556, ink: back + cart + s, screen };
}
