// The canvases the patch after the game is made of (cuts/back.ts): the sheet over the game, which loses or gets back a
// cell of the dot grid at a time; its falling pieces and crumbs; and the bugs, drawn over everything, one by one, in
// dots, so each one can be watched at work.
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
