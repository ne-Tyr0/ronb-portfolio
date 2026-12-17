// What the crash game shows (DESIGN.md "Crash screen"): its state, and one frame of it drawn into the dot-matrix
// screen. As on the green reference, the play is a tall column down the middle: the bugs that crashed the site hold a
// formation at its top, the ship (the white ship's silhouette) holds its foot, a speech bubble over it says how many
// bugs are loose, and the readouts sit either side, the hits left and the bugs fixed. A screen too narrow for sides
// keeps the readouts along the foot.
import { BEETLE, CAP, FLAME, HEART, HEART_OFF, MITE, SHIP, SHOT, SPIT, STAR, type Bitmap } from './bitmaps';
import { Dots } from './dots';
import { px } from '../../tokens';

export type Kind = 'beetle' | 'mite';
export interface Bug {
  /** Its place in the formation: column and row. */
  i: number;
  j: number;
  /** Where it is now, its top left, dots. */
  x: number;
  y: number;
  kind: Kind;
  alive: boolean;
  /** Still in the frame behind the one about to leave it: not drawn. */
  wait?: boolean;
}
export interface Spot {
  x: number;
  y: number;
}
export interface Burst extends Spot {
  /** 0 to 1, its life. */
  t: number;
  seed: number;
}
export interface Star extends Spot {
  phase: number;
}
export interface Game {
  /** Seconds since the wave began. */
  t: number;
  shipX: number;
  bugs: Bug[];
  shots: Spot[];
  spits: Spot[];
  bursts: Burst[];
  stars: Star[];
  hits: number;
  /** The bubble's words. */
  say: string;
  /** Whether the ship shows: it blinks while its shield recovers, and is gone when it is down. */
  ship: boolean;
  /** The frame the bugs break out of, while they do: its centre, dots, and how bright. */
  frame: (Spot & { level: number }) | null;
}

export const HITS = 3;
export const SPRITE: Record<Kind, readonly Bitmap[]> = { beetle: BEETLE, mite: MITE };
/** The formation: six to a row, four rows, beetles behind and mites in front; the pitch between them, dots. */
export const PER = 6;
export const ROWS: readonly Kind[] = ['beetle', 'beetle', 'mite', 'mite'];
export const GX = 15;
export const GY = 11;
/** The formation's size, dots. */
export const FORM_W = (PER - 1) * GX + BEETLE[0]!.w;
export const FORM_H = (ROWS.length - 1) * GY + MITE[0]!.h;
/** The readouts either side want this many dots of margin. */
const SIDE = 34;

export interface Layout {
  /** The play column: its left edge and width, dots. */
  x0: number;
  w: number;
  /** The bubble's top, the formation's top row, the ship's top, and the foot's readouts. */
  say: number;
  top: number;
  shipY: number;
  foot: number;
  /** Whether the readouts sit either side (else along the foot). */
  sides: boolean;
}

export function layout(d: Dots): Layout {
  const w = Math.min(d.cols - 4, Math.round(d.rows * 0.82));
  const sides = d.cols - w >= SIDE * 2;
  // The page's own controls sit over the screen: the hint along the foot, and Skip at the top right, which a
  // column as wide as the screen would run under, so there the bubble starts below it.
  const hint = Math.ceil(px('--space-6') / d.pitch);
  const say = sides ? 2 : Math.ceil((px('--touch') + px('--space-5')) / d.pitch);
  const foot = d.rows - hint - CAP - 1;
  const shipY = (sides ? d.rows - hint - 2 : foot - 5) - SHIP.h - 2;
  return { x0: Math.round((d.cols - w) / 2), w, say, top: say + CAP + 12, shipY, foot, sides };
}

/** A small hash, for the bursts and the stars: the same every frame. */
const hash = (n: number): number => {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};

export function draw(d: Dots, g: Game): void {
  d.clear();
  const L = layout(d);
  const step = Math.floor(g.t * 2.5) % 2;
  for (const s of g.stars) {
    const tw = (Math.sin(g.t * 1.7 + s.phase) + 1) / 2;
    const star = STAR[tw > 0.85 ? 1 : 0] as Bitmap;
    d.blit(star, s.x - (star.w >> 1), s.y - (star.h >> 1), tw > 0.85 ? 2 : 1);
  }
  for (const b of g.bugs) if (b.alive && !b.wait) d.blit(SPRITE[b.kind][step] as Bitmap, b.x, b.y);
  for (const s of g.shots) d.blit(SHOT, s.x - 1, s.y);
  for (const s of g.spits) d.blit(SPIT, s.x, s.y, 2);
  for (const b of g.bursts) burst(d, b);
  if (g.frame) {
    const f = g.frame;
    const side = BEETLE[0]!.w + 4;
    d.box(Math.round(f.x - side / 2), Math.round(f.y - side / 2), side, side, f.level);
  }
  if (g.ship) {
    const sx = Math.round(g.shipX - (SHIP.w >> 1));
    d.blit(SHIP, sx, L.shipY);
    d.blit(FLAME[Math.floor(g.t * 12) % 2] as Bitmap, sx + 6, L.shipY + SHIP.h);
  }
  bubble(d, L, g.say);
  // The readouts light once the bugs are in place and the wave is on.
  if (!g.frame) readouts(d, L, g);
}

/** The hits left and the bugs fixed: either side of the column, low, as on the reference; or along the foot. */
function readouts(d: Dots, L: Layout, g: Game): void {
  const fixed = g.bugs.filter((b) => !b.alive).length;
  const count = `${String(fixed).padStart(2, '0')}/${g.bugs.length}`;
  const hearts = (x: number, y: number): void => {
    for (let i = 0; i < HITS; i++) d.blit(i < HITS - g.hits ? HEART : HEART_OFF, x + i * 9, y);
  };
  if (L.sides) {
    const y = L.shipY - 6;
    const lx = Math.round(L.x0 / 2);
    d.text('SHIELD', lx - (Dots.measure('SHIELD') >> 1), y, 2);
    hearts(lx - 13, y + CAP + 4);
    const rx = Math.round(L.x0 + L.w + (d.cols - L.x0 - L.w) / 2);
    d.text('FIXED', rx - (Dots.measure('FIXED') >> 1), y, 2);
    d.text(count, rx - (Dots.measure(count) >> 1), y + CAP + 4, 3);
    return;
  }
  hearts(3, L.foot);
  d.text(count, d.cols - 3 - Dots.measure(count), L.foot, 2);
}

/** A bug going off: three puffs of smoke that swell and thin, and sparks thrown past them. */
export function burst(d: Dots, b: Burst): void {
  const level = b.t < 0.35 ? 3 : b.t < 0.7 ? 2 : 1;
  if (b.t < 0.25) for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) d.set(b.x + i, b.y + j, 3);
  const puffs: readonly (readonly [number, number, number])[] = [
    [-3, -1, 2.2],
    [3, -2, 1.8],
    [0.5, 2.5, 2.6],
  ];
  for (const [px, py, r0] of puffs) {
    const r = r0 + b.t * 2.2;
    const cx = b.x + px * (0.6 + b.t);
    const cy = b.y + py * (0.6 + b.t);
    const n = Math.max(8, Math.round(r * 6));
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      if (hash(b.seed + i * 13 + r0) < b.t * 0.7) continue;
      d.set(cx + Math.cos(a) * r, cy + Math.sin(a) * r, level);
    }
  }
  for (let i = 0; i < 7; i++) {
    const a = hash(b.seed * 5 + i) * Math.PI * 2;
    const k = 4 + b.t * 7 + hash(b.seed + i * 3) * 2;
    d.set(b.x + Math.cos(a) * k, b.y + Math.sin(a) * k, b.t < 0.5 ? 2 : 1);
  }
}

/** The speech bubble over the column: a rounded box round the words, its tail down and to the right. */
function bubble(d: Dots, L: Layout, say: string): void {
  const w = Dots.measure(say) + 10;
  const x = Math.round(L.x0 + (L.w - w) / 2);
  const y = L.say;
  const h = CAP + 6;
  d.box(x, y, w, h, 3);
  d.text(say, x + 5, y + 3);
  const tx = x + Math.round(w * 0.66);
  d.set(tx, y + h, 3);
  d.set(tx + 1, y + h + 1, 3);
}

/** Where a bug's place in the formation is, with the formation's top left at (x, y). */
export function slot(b: Bug, x: number, y: number): Spot {
  return { x: x + b.i * GX + (b.kind === 'mite' ? 1 : 0), y: y + b.j * GY };
}

/** The formation's top left, at rest: centred in the column, at its top. */
export function home(L: Layout): Spot {
  return { x: Math.round(L.x0 + (L.w - FORM_W) / 2), y: L.top };
}

/** The bugs' formation, in place. */
export function formation(d: Dots): Bug[] {
  const o = home(layout(d));
  const out: Bug[] = [];
  ROWS.forEach((kind, j) => {
    for (let i = 0; i < PER; i++) {
      const b: Bug = { i, j, x: 0, y: 0, kind, alive: true };
      Object.assign(b, slot(b, o.x, o.y));
      out.push(b);
    }
  });
  return out;
}

/** A few stars, placed by hash so they are the same each time; none on the bubble, in the formation's band or on the
 *  readouts. */
export function sky(d: Dots): Star[] {
  const L = layout(d);
  const band = [L.top - 3, L.top + ROWS.length * GY + 2];
  const out: Star[] = [];
  const n = Math.round((d.cols * d.rows) / 1400);
  for (let i = 0; out.length < n && i < n * 6; i++) {
    const x = 3 + Math.floor(hash(i * 2 + 1) * (d.cols - 6));
    const y0 = L.say + CAP + 10;
    const y = y0 + Math.floor(hash(i * 2 + 2) * (L.foot - y0 - 4));
    const inBand = y > band[0]! && y < band[1]! && x > L.x0 - 3 && x < L.x0 + L.w + 3;
    const onReadout = L.sides ? y > L.shipY - 10 && y < L.shipY + 16 && (x < L.x0 || x > L.x0 + L.w) : y > L.foot - 3;
    if (!inBand && !onReadout) out.push({ x, y, phase: hash(i + 99) * 6.28 });
  }
  return out;
}

/** A moment mid-wave, for the stills: seven bugs fixed, one going off, two shots up, a bug's spit coming down, one
 *  hit taken. */
export function sample(d: Dots): Game {
  const bugs = formation(d);
  const L = layout(d);
  for (const i of [PER * 2 + 1, PER * 2 + 2, PER * 3 + 4, PER + 3, PER * 3 + 0, PER * 3 + 1, 0]) {
    const b = bugs[i];
    if (b) b.alive = false;
  }
  const shipX = Math.round(L.x0 + L.w * 0.44);
  const target = bugs[PER + 2] as Bug;
  const going = bugs[PER + 3] as Bug;
  const spitter = bugs[PER * 3 + 3] as Bug;
  return {
    t: 12.3,
    shipX,
    bugs,
    shots: [
      { x: shipX, y: L.shipY - 9 },
      { x: shipX, y: Math.round((target.y + L.shipY) / 2) },
    ],
    spits: [{ x: spitter.x + 4, y: Math.round(spitter.y + (L.shipY - spitter.y) * 0.45) }],
    bursts: [{ x: going.x + 5, y: going.y + 4, t: 0.3, seed: 7 }],
    stars: sky(d),
    hits: 1,
    say: `${bugs.filter((b) => b.alive).length} BUGS LOOSE`,
    ship: true,
    frame: null,
  };
}
