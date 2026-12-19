// What the eating bugs share (DESIGN.md "Tear into the bugs"; the drafts E to H on /drafts/crash/, and the patch after
// the game, cuts/back.ts). The owner on the first bugs: "nice but it feels off": the blue went to speckle everywhere,
// and the bugs came out as one trail. So here the sheet over the game loses a cell of the dot grid only where a bug
// eats it; and the bugs are drawn over everything, one by one, in dots, so each one can be watched at work. Then the
// owner: "make it affect the entire blue screen instead of consuming only a part then making it do a drop animation".
// So every cell of the screen is some bug's to eat (Forager), and the bugs eat all of it. Three canvases of the cut's
// own: the sheet, its crumbs, and the bugs.
import { token } from '../../tokens';
import type { Grid } from '../dots';
import type { Stage } from '../cut';
import { SPRITE, formation, type Kind } from '../scene';
import { gridOf, layer, type Pic } from './kit';

export type Layer = ReturnType<typeof layer>;
export interface Spot {
  x: number;
  y: number;
}

export const ease = {
  in: (t: number): number => t * t * t,
  out: (t: number): number => 1 - (1 - t) ** 3,
  inOut: (t: number): number => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2),
};
export const clamp01 = (t: number): number => Math.max(0, Math.min(1, t));
/** Where t (0 to 1) is between a and b, clamped. */
export const span = (t: number, a: number, b: number): number => clamp01((t - a) / Math.max(1e-6, b - a));
/** A point on the curve from a to b that bows through c. */
export const bow = (a: Spot, c: Spot, b: Spot, t: number): Spot => {
  const m = 1 - t;
  return { x: m * m * a.x + 2 * m * t * c.x + t * t * b.x, y: m * m * a.y + 2 * m * t * c.y + t * t * b.y };
};

/** The game's dot grid, as the cut lays its cells on it. */
export function gridFor(s: Stage): Grid {
  const G = gridOf(s);
  const d = s.dots;
  return d ? { ...G, pitch: d.pitch, cols: d.cols, rows: d.rows, ox: d.ox, oy: d.oy } : G;
}

/** A bug's size, cells. */
export const size = (k: Kind): { w: number; h: number } => ({ w: SPRITE[k][0]?.w ?? 11, h: SPRITE[k][0]?.h ?? 8 });

/** The cells of the picture that are words or drawings (near the text colour), not the ground. */
export function inked(pic: Pic, G: Grid): Uint8Array {
  const out = new Uint8Array(G.cols * G.rows);
  const g = pic.c.getContext('2d', { willReadFrequently: true });
  if (!g) return out;
  // A pixel a word (red in the low byte): light where red, green and blue are each over 140.
  const d = new Uint32Array(g.getImageData(0, 0, pic.c.width, pic.c.height).data.buffer);
  const W = pic.c.width;
  const light = (p: number): boolean => (p & 0xff) > 140 && ((p >>> 8) & 0xff) > 140 && ((p >>> 16) & 0xff) > 140;
  const k = pic.dpr;
  for (let r = 0; r < G.rows; r++) {
    const y0 = Math.floor((G.oy + r * G.pitch) * k);
    const y1 = Math.min(pic.c.height, Math.floor((G.oy + (r + 1) * G.pitch) * k));
    for (let c = 0; c < G.cols; c++) {
      const x0 = Math.floor((G.ox + c * G.pitch) * k);
      const x1 = Math.min(W, Math.floor((G.ox + (c + 1) * G.pitch) * k));
      let hit = 0;
      for (let y = y0; y < y1 && hit < 2; y++) {
        for (let x = x0; x < x1; x++) {
          if (light(d[y * W + x] ?? 0) && ++hit >= 2) break;
        }
      }
      if (hit >= 2) out[r * G.cols + c] = 1;
    }
  }
  return out;
}

/** The picture over the game, eaten a cell at a time (or laid back down, for the patch). Paints only what changed. */
export class Sheet {
  /** Per cell: 0 whole, 1 gone. */
  readonly cell: Uint8Array;
  whole: number;
  readonly all: number;
  private gone: number[] = [];
  private flash: number[] = [];
  private lit: number[] = [];
  private back: number[] = [];

  constructor(
    readonly L: Layer,
    readonly pic: Pic,
    readonly G: Grid,
    full = true,
  ) {
    this.all = G.cols * G.rows;
    this.cell = new Uint8Array(this.all);
    if (full) {
      this.whole = this.all;
      L.g.drawImage(pic.c, 0, 0, pic.w, pic.h);
    } else {
      this.cell.fill(1);
      this.whole = 0;
    }
  }

  /** The cell's square, out to the screen's edge where it is an edge cell. */
  rect(i: number): [number, number, number, number] {
    const { G, pic } = this;
    const c = i % G.cols;
    const r = Math.floor(i / G.cols);
    const x0 = c === 0 ? 0 : G.ox + c * G.pitch;
    const y0 = r === 0 ? 0 : G.oy + r * G.pitch;
    const x1 = c === G.cols - 1 ? pic.w : G.ox + (c + 1) * G.pitch;
    const y1 = r === G.rows - 1 ? pic.h : G.oy + (r + 1) * G.pitch;
    return [x0, y0, x1 - x0, y1 - y0];
  }

  has(c: number, r: number): boolean {
    return c >= 0 && r >= 0 && c < this.G.cols && r < this.G.rows && this.cell[r * this.G.cols + c] === 0;
  }

  /** Eat a cell; flash: a dot of light where it was, for a frame. */
  eat(i: number, flash = false): boolean {
    if (this.cell[i] !== 0) return false;
    this.cell[i] = 1;
    this.whole--;
    (flash ? this.flash : this.gone).push(i);
    return true;
  }

  /** Lay a cell back down. */
  put(i: number): boolean {
    if (this.cell[i] !== 1) return false;
    this.cell[i] = 0;
    this.whole++;
    this.back.push(i);
    return true;
  }

  /** Every cell within r of (x, y) (cells), the rim ragged by rim(angle), a factor of r from 0.5 to 1.5: eaten, or
   *  laid back (put). How many changed. */
  disc(x: number, y: number, r: number, rim?: (a: number) => number, o: { put?: boolean; flash?: number } = {}): number {
    const { G } = this;
    const R = r * (rim ? 1.5 : 1);
    let n = 0;
    for (let row = Math.max(0, Math.floor(y - R)); row <= Math.min(G.rows - 1, Math.ceil(y + R)); row++) {
      for (let c = Math.max(0, Math.floor(x - R)); c <= Math.min(G.cols - 1, Math.ceil(x + R)); c++) {
        const dx = c + 0.5 - x;
        const dy = row + 0.5 - y;
        const lim = rim ? r * rim(Math.atan2(dy, dx)) : r;
        if (dx * dx + dy * dy > lim * lim) continue;
        const i = row * G.cols + c;
        if (o.put ? this.put(i) : this.eat(i, !!o.flash && Math.random() < o.flash)) n++;
      }
    }
    return n;
  }

  /** The cells in a box (cells), eaten. */
  box(x: number, y: number, w: number, h: number, flash = 0): number {
    const { G } = this;
    let n = 0;
    for (let r = Math.max(0, Math.floor(y)); r < Math.min(G.rows, Math.ceil(y + h)); r++) {
      for (let c = Math.max(0, Math.floor(x)); c < Math.min(G.cols, Math.ceil(x + w)); c++) {
        if (this.eat(r * G.cols + c, flash > 0 && Math.random() < flash)) n++;
      }
    }
    return n;
  }

  /** Cells as one shape, a rectangle for each row's run of them: a cave-in cuts out thousands of cells in a frame, as
   *  few rectangles as the rows they span, near enough. */
  shape(cells: ArrayLike<number>, p = new Path2D()): Path2D {
    if (!cells.length) return p;
    const sorted = Int32Array.from(cells).sort();
    const { cols } = this.G;
    let a = sorted[0] ?? 0;
    let b = a;
    const run = (): void => {
      const [x, y, , h] = this.rect(a);
      const [xb, , wb] = this.rect(b);
      p.rect(x, y, xb + wb - x, h);
    };
    for (let k = 1; k < sorted.length; k++) {
      const i = sorted[k] ?? 0;
      if (i === b) continue;
      if (i === b + 1 && i % cols !== 0) {
        b = i;
        continue;
      }
      run();
      a = b = i;
    }
    run();
    return p;
  }

  /** The whole cells in groups joined side to side: the pieces the sheet is in. */
  islands(): number[][] {
    const { G, cell } = this;
    const seen = new Uint8Array(this.all);
    const out: number[][] = [];
    const stack: number[] = [];
    for (let i = 0; i < this.all; i++) {
      if (cell[i] !== 0 || seen[i]) continue;
      const group: number[] = [];
      seen[i] = 1;
      stack.push(i);
      while (stack.length) {
        const j = stack.pop() ?? 0;
        group.push(j);
        const c = j % G.cols;
        const near = [c > 0 ? j - 1 : -1, c < G.cols - 1 ? j + 1 : -1, j - G.cols, j + G.cols];
        for (const k of near) {
          if (k < 0 || k >= this.all || seen[k] || cell[k] !== 0) continue;
          seen[k] = 1;
          stack.push(k);
        }
      }
      out.push(group);
    }
    return out;
  }

  /** Paint what changed: eaten cells cut out of the picture, as one shape; last frame's flashes gone with them; this
   *  frame's flashes a dot of light; cells laid back drawn from the picture. */
  paint(light = token('--c-text')): void {
    const { g } = this.L;
    const { G } = this;
    if (this.gone.length || this.flash.length || this.lit.length) {
      const clear = this.shape(this.gone);
      this.shape(this.flash, clear);
      this.shape(this.lit.filter((i) => this.cell[i] === 1), clear);
      g.globalCompositeOperation = 'destination-out';
      g.fill(clear);
      g.globalCompositeOperation = 'source-over';
      if (this.flash.length) {
        const dots = new Path2D();
        for (const i of this.flash) dots.rect(G.ox + (i % G.cols) * G.pitch, G.oy + Math.floor(i / G.cols) * G.pitch, G.dot, G.dot);
        g.fillStyle = light;
        g.fill(dots);
      }
      this.lit = this.flash;
      this.flash = [];
      this.gone = [];
    }
    if (this.back.length) {
      const p = this.shape(this.back);
      g.save();
      g.clip(p);
      g.drawImage(this.pic.c, 0, 0, this.pic.w, this.pic.h);
      g.restore();
      this.back = [];
    }
  }
}

interface Piece {
  c: HTMLCanvasElement;
  x: number;
  y: number;
  w: number;
  h: number;
  vx: number;
  vy: number;
  r: number;
  vr: number;
  /** Seconds until it lets go; it sags a row for the last of them. */
  wait: number;
}
interface Crumb {
  x: number;
  y: number;
  vx: number;
  vy: number;
  ink: number;
}

/** What falls off the sheet: pieces of it, and crumbs (a dot each, in the picture's colour there), under their own
 *  weight. gravity: CSS px per second per second. */
export class Debris {
  private pieces: Piece[] = [];
  private crumbs: Crumb[] = [];
  private drawn = false;
  /** A piece sags a row this long before it lets go. */
  static readonly SAG = 0.08;

  constructor(
    readonly L: Layer,
    readonly G: Grid,
    readonly gravity: number,
    private readonly inks: readonly string[],
  ) {}

  get busy(): boolean {
    return this.pieces.length > 0 || this.crumbs.length > 0;
  }

  /** Cut cells out of the sheet as one piece, to let go after wait seconds. */
  drop(sheet: Sheet, cells: readonly number[], wait = 0, push: { vx?: number; vy?: number; vr?: number } = {}): void {
    if (!cells.length) return;
    let x0 = Infinity;
    let y0 = Infinity;
    let x1 = -Infinity;
    let y1 = -Infinity;
    for (const i of cells) {
      const [x, y, w, h] = sheet.rect(i);
      x0 = Math.min(x0, x);
      y0 = Math.min(y0, y);
      x1 = Math.max(x1, x + w);
      y1 = Math.max(y1, y + h);
    }
    const dpr = sheet.pic.dpr;
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.ceil((x1 - x0) * dpr));
    c.height = Math.max(1, Math.ceil((y1 - y0) * dpr));
    const g = c.getContext('2d');
    if (!g) return;
    g.setTransform(dpr, 0, 0, dpr, -x0 * dpr, -y0 * dpr);
    g.clip(sheet.shape(cells));
    g.drawImage(sheet.pic.c, 0, 0, sheet.pic.w, sheet.pic.h);
    for (const i of cells) sheet.eat(i);
    this.pieces.push({ c, x: x0, y: y0, w: x1 - x0, h: y1 - y0, vx: push.vx ?? 0, vy: push.vy ?? 0, r: 0, vr: push.vr ?? 0, wait });
  }

  /** A crumb at (x, y), CSS px, thrown at (vx, vy) px a second, in ink (an index into the inks). */
  crumb(x: number, y: number, vx: number, vy: number, ink = 0): void {
    this.crumbs.push({ x, y, vx, vy, ink });
  }

  step(dt: number): void {
    const { h } = this.L;
    for (const p of this.pieces) {
      if (p.wait > 0) {
        p.wait -= dt;
        continue;
      }
      p.vy += this.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.r += p.vr * dt;
    }
    this.pieces = this.pieces.filter((p) => p.y - Math.hypot(p.w, p.h) / 2 < h);
    for (const c of this.crumbs) {
      c.vy += this.gravity * dt;
      c.x += c.vx * dt;
      c.y += c.vy * dt;
    }
    this.crumbs = this.crumbs.filter((c) => c.y < h + this.G.pitch);
  }

  draw(): void {
    const { g, w, h } = this.L;
    if (!this.busy && !this.drawn) return;
    g.clearRect(0, 0, w, h);
    this.drawn = this.busy;
    const { G } = this;
    for (const p of this.pieces) {
      const sag = p.wait > 0 && p.wait < Debris.SAG ? G.pitch : 0;
      if (!p.r && !p.vr) {
        g.drawImage(p.c, p.x, p.y + sag, p.w, p.h);
        continue;
      }
      g.save();
      g.translate(p.x + p.w / 2, p.y + p.h / 2 + sag);
      g.rotate(p.r);
      g.drawImage(p.c, -p.w / 2, -p.h / 2, p.w, p.h);
      g.restore();
    }
    if (!this.crumbs.length) return;
    // A crumb is a dot of the grid, so it falls a row at a time, as the screen's own dots would.
    const paths = this.inks.map(() => new Path2D());
    for (const c of this.crumbs) {
      const x = G.ox + Math.round((c.x - G.ox) / G.pitch) * G.pitch;
      const y = G.oy + Math.round((c.y - G.oy) / G.pitch) * G.pitch;
      paths[c.ink]?.rect(x, y, G.dot, G.dot);
    }
    paths.forEach((p, k) => {
      g.fillStyle = this.inks[k] ?? '';
      g.fill(p);
    });
  }
}

/** A bug of the cut's own: its kind, its top left (cells), whether it shows, how bright it is at most, and whether it
 *  is chewing (its legs go faster). */
export interface Bug {
  kind: Kind;
  x: number;
  y: number;
  on: boolean;
  cap: number;
  chew: boolean;
}

/** The bugs, drawn in dots on their own canvas over everything, each where it is. */
export class Swarm {
  readonly list: Bug[];
  private readonly fills: string[];

  constructor(
    readonly L: Layer,
    readonly G: Grid,
    kinds: readonly Kind[],
  ) {
    this.list = kinds.map((kind) => ({ kind, x: 0, y: 0, on: false, cap: 3, chew: false }));
    this.fills = ['--dot-off', '--dot-dim', '--dot-mid', '--dot-on'].map(token);
  }

  /** Draw them all, at time t (seconds): their legs step 2.5 times a second, 12 while they chew. */
  draw(t: number): void {
    const { g, w, h } = this.L;
    const { G } = this;
    g.clearRect(0, 0, w, h);
    const paths = [new Path2D(), new Path2D(), new Path2D(), new Path2D()];
    const walk = Math.floor(t * 2.5) % 2;
    const chew = Math.floor(t * 12) % 2;
    for (const b of this.list) {
      if (!b.on) continue;
      const sp = SPRITE[b.kind][b.chew ? chew : walk];
      if (!sp) continue;
      const x = Math.round(b.x);
      const y = Math.round(b.y);
      for (let j = 0; j < sp.h; j++) {
        for (let q = 0; q < sp.w; q++) {
          const v = Math.min(sp.px[j * sp.w + q] ?? 0, b.cap);
          if (v) paths[v]?.rect(G.ox + (x + q) * G.pitch, G.oy + (y + j) * G.pitch, G.dot, G.dot);
        }
      }
    }
    for (let v = 1; v <= 3; v++) {
      g.fillStyle = this.fills[v] ?? '';
      g.fill(paths[v] as Path2D);
    }
  }
}

/** The screen shared out between bugs, each its cells: the cells nearest each seed, where a step up or down counts
 *  grain times a step along. */
export function shares(G: Grid, seeds: readonly Spot[], grain = 1): number[][] {
  const out = seeds.map((): number[] => []);
  for (let i = 0; i < G.cols * G.rows; i++) {
    const x = (i % G.cols) + 0.5;
    const y = Math.floor(i / G.cols) + 0.5;
    let best = Infinity;
    let k = 0;
    seeds.forEach((p, j) => {
      const d = (x - p.x) ** 2 + ((y - p.y) * grain) ** 2;
      if (d < best) {
        best = d;
        k = j;
      }
    });
    out[k]?.push(i);
  }
  return out;
}

/** The cells in n parts of as near the same count as can be, each part a block: cut in two across their longer side
 *  (a step up or down counting grain steps along), in the ratio of the parts each side, and again, down to one part
 *  each. */
export function bisect(cells: readonly number[], n: number, G: Grid, grain = 1): number[][] {
  if (n <= 1 || cells.length < 2) return [Array.from(cells), ...Array.from({ length: Math.max(0, n - 1) }, (): number[] => [])];
  let x0 = Infinity;
  let x1 = -Infinity;
  let y0 = Infinity;
  let y1 = -Infinity;
  for (const i of cells) {
    const x = i % G.cols;
    const y = Math.floor(i / G.cols);
    x0 = Math.min(x0, x);
    x1 = Math.max(x1, x);
    y0 = Math.min(y0, y);
    y1 = Math.max(y1, y);
  }
  const across = x1 - x0 >= (y1 - y0) * grain;
  const key = (i: number): number => (across ? (i % G.cols) * G.rows + Math.floor(i / G.cols) : Math.floor(i / G.cols) * G.cols + (i % G.cols));
  const sorted = [...cells].sort((a, b) => key(a) - key(b));
  const a = Math.floor(n / 2);
  const at = Math.round((sorted.length * a) / n);
  return [...bisect(sorted.slice(0, at), a, G, grain), ...bisect(sorted.slice(at), n - a, G, grain)];
}

/** n seeds spread over the screen, a grid of them in the screen's shape, each moved a little off its place. */
export function spread(G: Grid, n: number, seed = 1): Spot[] {
  let nx = 1;
  let worst = Infinity;
  for (let a = 1; a <= n; a++) {
    if (n % a) continue;
    const off = Math.abs(Math.log(G.cols / a / (G.rows / (n / a))));
    if (off < worst) {
      worst = off;
      nx = a;
    }
  }
  const ny = n / nx;
  const out: Spot[] = [];
  for (let j = 0; j < ny; j++) {
    for (let i = 0; i < nx; i++) {
      const k = out.length;
      out.push({ x: ((i + 0.5 + (hash01(k * 3.1 + seed) - 0.5) * 0.5) / nx) * G.cols, y: ((j + 0.5 + (hash01(k * 7.3 + seed) - 0.5) * 0.5) / ny) * G.rows });
    }
  }
  return out;
}

/** Each row matched to a column of its own, the sum of the costs as small as it can be (the Hungarian method; rows no
 *  more than columns): the column for each row. */
export function assign(cost: readonly (readonly number[])[]): number[] {
  const n = cost.length;
  const m = cost[0]?.length ?? 0;
  const at = (i: number, j: number): number => cost[i - 1]?.[j - 1] ?? Infinity;
  const u = new Float64Array(n + 1);
  const v = new Float64Array(m + 1);
  const p = new Int32Array(m + 1);
  const way = new Int32Array(m + 1);
  for (let i = 1; i <= n; i++) {
    p[0] = i;
    let j0 = 0;
    const low = new Float64Array(m + 1).fill(Infinity);
    const used = new Uint8Array(m + 1);
    do {
      used[j0] = 1;
      const i0 = p[j0] ?? 0;
      let delta = Infinity;
      let j1 = 0;
      for (let j = 1; j <= m; j++) {
        if (used[j]) continue;
        const cur = at(i0, j) - (u[i0] ?? 0) - (v[j] ?? 0);
        if (cur < (low[j] ?? Infinity)) {
          low[j] = cur;
          way[j] = j0;
        }
        if ((low[j] ?? Infinity) < delta) {
          delta = low[j] ?? Infinity;
          j1 = j;
        }
      }
      for (let j = 0; j <= m; j++) {
        if (used[j]) {
          const r = p[j] ?? 0;
          u[r] = (u[r] ?? 0) + delta;
          v[j] = (v[j] ?? 0) - delta;
        } else low[j] = (low[j] ?? 0) - delta;
      }
      j0 = j1;
    } while (p[j0] !== 0);
    do {
      const j1 = way[j0] ?? 0;
      p[j0] = p[j1] ?? 0;
      j0 = j1;
    } while (j0);
  }
  const out = Array.from({ length: n }, () => -1);
  for (let j = 1; j <= m; j++) if (p[j]) out[(p[j] ?? 1) - 1] = j - 1;
  return out;
}

/** Each bug matched to a share it can get to and clear in the time it has: from where it starts (cells), with how
 *  long it has (seconds), eating a disc of radius r. The share's index for each bug. */
export function hand(starts: readonly Spot[], have: readonly number[], parts: readonly (readonly number[])[], G: Grid, r: number): number[] {
  const mids = parts.map((c): Spot => {
    let x = 0;
    let y = 0;
    for (const i of c) {
      x += (i % G.cols) + 0.5;
      y += Math.floor(i / G.cols) + 0.5;
    }
    return { x: x / Math.max(1, c.length), y: y / Math.max(1, c.length) };
  });
  // Going at about 150 cells a second, clearing about r times that in cells a second.
  const cost = starts.map((a, k) =>
    mids.map((b, j) => {
      const go = Math.hypot(a.x - b.x, a.y - b.y) / 150;
      const clear = (parts[j]?.length ?? 0) / (r * 150);
      return ((go + clear) / Math.max(0.05, have[k] ?? 0)) ** 2;
    }),
  );
  return assign(cost);
}

const hash01 = (n: number): number => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};

/** Each bug its share of the screen, eaten by that bug: it goes for the nearest of its cells still whole (a little
 *  ahead counts nearer, so it does not turn on the spot), eating a disc round itself, and as fast as it must to finish
 *  its share by the time it is given. So every cell of the screen goes to a bug, and nothing is left to fall. */
/** A share's last this many cells are its tail, which a bug takes with a wider bite. A bug goes at TOP cells a second
 *  at most. */
const TAIL = 60;
const TOP = 200;
export class Forager {
  private readonly list: number[][];
  private readonly aim: number[];
  private readonly head: Spot[];

  constructor(
    private readonly sheet: Sheet,
    n: number,
  ) {
    this.list = Array.from({ length: n }, (): number[] => []);
    this.aim = Array.from({ length: n }, () => -1);
    this.head = Array.from({ length: n }, () => ({ x: 0, y: -1 }));
  }

  /** Give bug k these cells (the whole ones among them) as its share. */
  give(k: number, cells: Iterable<number>): void {
    const { cell } = this.sheet;
    this.list[k] = [...cells].filter((i) => cell[i] === 0);
    this.aim[k] = -1;
  }

  /** The cells of k's share still whole. */
  cells(k: number): number[] {
    const { cell } = this.sheet;
    const l = this.list[k] ?? [];
    let j = 0;
    for (const i of l) if (cell[i] === 0) l[j++] = i;
    l.length = j;
    return l;
  }

  /** One frame of bug k at its share: dt seconds; by, seconds left to finish it; r, the disc it eats, cells; rim, the
   *  disc's ragged edge; grain, how much more a step up or down costs than one along; fast and slow, cells a second.
   *  False when its share is gone. */
  step(k: number, bug: Bug, dt: number, by: number, r: number, o: { rim?: (a: number) => number; grain?: number; fast?: number; slow?: number; flash?: number } = {}): boolean {
    const l = this.cells(k);
    if (!l.length) return false;
    const { G, cell } = this.sheet;
    const { w, h } = size(bug.kind);
    const cx = bug.x + w / 2;
    const cy = bug.y + h / 2;
    const grain = o.grain ?? 1;
    const hd = this.head[k] ?? { x: 0, y: -1 };
    let aim = this.aim[k] ?? -1;
    if (aim < 0 || cell[aim] !== 0) {
      const px = cx + hd.x * r;
      const py = cy + hd.y * r;
      let best = Infinity;
      for (const i of l) {
        const dx = (i % G.cols) + 0.5 - px;
        const dy = (Math.floor(i / G.cols) + 0.5 - py) * grain;
        const d = dx * dx + dy * dy;
        if (d < best) {
          best = d;
          aim = i;
        }
      }
      this.aim[k] = aim;
    }
    const dx = (aim % G.cols) + 0.5 - cx;
    const dy = Math.floor(aim / G.cols) + 0.5 - cy;
    const d = Math.hypot(dx, dy);
    // As fast as it must go to get to its cells and clear them by then: a disc of radius r clears a swath 2r wide, and
    // going over its own ground and between its cells it goes about three times as far as that. Never slower than
    // slow: a bug at work does not crawl.
    // On its way to cells far off it may go at the top speed, whatever its speed at work.
    const top = d > 3 * r ? Math.max(o.fast ?? TOP, TOP) : (o.fast ?? TOP);
    const v = Math.max(o.slow ?? 45, Math.min(top, (d + (3 * l.length) / (2 * r)) / Math.max(0.05, by)));
    if (d > 1e-3) {
      const go = Math.min(d, v * dt);
      this.head[k] = { x: dx / d, y: dy / d };
      bug.x += (dx / d) * go;
      bug.y += (dy / d) * go;
    }
    // The last of a share is bits its ragged bite went round: it opens wider, and round, to take them.
    const tail = clamp01(1 - l.length / TAIL);
    this.sheet.disc(bug.x + w / 2, bug.y + h / 2, r * (1 + 0.8 * tail), tail > 0 ? undefined : o.rim, { flash: o.flash ?? 0 });
    return true;
  }

  /** Bug k, its own share done, goes to help: it takes the half nearer it of what is left of the share with most left
   *  that it can get to with time to work (reach: seconds it has at most), nearer ones first. Whether there was any to
   *  take (shares with no more than least left are left to their own bugs). */
  help(k: number, bugs: readonly Bug[], reach: number, least = 24): boolean {
    const me = bugs[k];
    if (!me) return false;
    let j = -1;
    let best = 0;
    for (let q = 0; q < this.list.length; q++) {
      const o = bugs[q];
      if (q === k || !o) continue;
      const n = this.cells(q).length;
      const far = Math.hypot(o.x - me.x, o.y - me.y);
      // Getting there at about 150 cells a second takes no more than half the time it has.
      if (n <= least || far / 150 > reach * 0.5) continue;
      const score = n / (1 + far / 40);
      if (score > best) {
        best = score;
        j = q;
      }
    }
    const a = bugs[j];
    const b = bugs[k];
    if (j < 0 || !a || !b) return false;
    const { G } = this.sheet;
    const sa = size(a.kind);
    const sb = size(b.kind);
    let dx = b.x + sb.w / 2 - (a.x + sa.w / 2);
    let dy = b.y + sb.h / 2 - (a.y + sa.h / 2);
    const d = Math.hypot(dx, dy) || 1;
    dx /= d;
    dy /= d;
    const ax = a.x + sa.w / 2;
    const ay = a.y + sa.h / 2;
    const sorted = this.cells(j)
      .map((i): [number, number] => [((i % G.cols) + 0.5 - ax) * dx + (Math.floor(i / G.cols) + 0.5 - ay) * dy, i])
      .sort((u, v) => u[0] - v[0])
      .map((u) => u[1]);
    const half = Math.floor(sorted.length / 2);
    this.list[j] = sorted.slice(0, half);
    this.list[k] = sorted.slice(half);
    this.aim[j] = -1;
    this.aim[k] = -1;
    return true;
  }

  /** Any cell still whole, of anyone's share or none, eaten now: at the last moment, nothing is left. */
  sweep(): void {
    const { cell } = this.sheet;
    for (let i = 0; i < cell.length; i++) if (cell[i] === 0) this.sheet.eat(i);
  }

  /** What is left of k's share, eaten now. */
  finish(k: number): void {
    for (const i of this.cells(k)) this.sheet.eat(i);
    this.list[k] = [];
  }
}

/** What is still falling falls on, at most this long, once the bugs are home. */
export async function settle(s: Stage, d: Debris, most: number): Promise<void> {
  const t0 = performance.now();
  let last = t0;
  while (d.busy && s.live() && performance.now() - t0 < most) {
    const now = await new Promise<number>((r) => requestAnimationFrame(r));
    d.step(Math.max(0, Math.min(0.05, (now - last) / 1000)));
    last = now;
    d.draw();
  }
}

/** The end of a cut of bugs: the game's own bugs in their places where the cut's are; what is still falling falls
 *  off; the canvases go. */
export async function land(s: Stage, c: { swarm: Swarm; debris: Debris; gone(): void }, done: boolean): Promise<void> {
  if (done) {
    s.bugs('home');
    c.swarm.L.el.remove();
    await settle(s, c.debris, 450);
  }
  c.gone();
}

/** Where each bug goes in the formation, at rest, in the game's order: its top left, cells. */
export function homes(s: Stage): (Spot & { kind: Kind })[] {
  return s.dots ? formation(s.dots).map((b) => ({ x: b.x, y: b.y, kind: b.kind })) : [];
}

/** The culprit's frame on the blue screen: its middle, cells; from the blue screen as it shows, or where it was (CSS
 *  px), when it is not shown. */
export function frameAt(s: Stage, G: Grid, was?: Spot | null): Spot {
  const o = s.root.getBoundingClientRect();
  const r = s.bsod.querySelector('.culprit')?.getBoundingClientRect();
  const at = r && r.width ? { x: r.left + r.width / 2 - o.left, y: r.top + r.height / 2 - o.top } : was;
  return at ? { x: (at.x - G.ox) / G.pitch, y: (at.y - G.oy) / G.pitch } : { x: G.cols * 0.1, y: G.rows * 0.85 };
}

/** What a cut of bugs works with: the grid; the sheet over the game, its pieces falling, and the bugs, on canvases of
 *  their own in that order; the cells that are words; where the bugs go in the formation; and where the culprit's
 *  frame is. Falling: a screen's height from rest in fall ms. gone(): the canvases go. */
export function scene(s: Stage, pic: Pic, fall: number, full = true, was?: Spot | null) {
  const G = gridFor(s);
  const sheet = new Sheet(layer(s), pic, G, full);
  const L = layer(s);
  const debris = new Debris(L, G, (2 * L.h) / (fall / 1000) ** 2, [token('--crash-blue'), token('--c-text'), token('--crash-soft')]);
  const to = homes(s);
  const swarm = new Swarm(layer(s), G, to.map((b) => b.kind));
  return {
    G,
    sheet,
    debris,
    swarm,
    to,
    from: frameAt(s, G, was),
    gone(): void {
      for (const el of [sheet.L.el, debris.L.el, swarm.L.el]) el.remove();
    },
  };
}
