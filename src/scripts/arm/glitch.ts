// The arm behind ARANETA (DESIGN.md "Whole parts, four ways to press"): the name is a screen, and a part of the arm that
// touches it is on that screen, all of it. The arm is six parts: base, axis 1, axis 2, axis 3, claw connector, claw. Each
// one touched is drawn on a sheet of its own and put back broken up, its own way: torn into bands, in coarse squares, its
// colours apart, rows held and smeared, or combed. It comes on with how far in the part is, so it neither snaps on nor
// stops at a line. It changes as the arm moves, and a letter running through its shapes sets the parts behind it another
// way; the arm still, it holds still.
import type { Frame } from './rig';
import { CLAW, FORE, HOUSING, L, LINK, PLATES, clawEdge, type Circle } from './parts';
import { basis, clamp, place, smooth, type Basis } from './math';
import { hash } from '../pen';
import { token } from '../color';

/** A letter's box on the sheet, px. */
export interface Cell {
  x: number;
  y: number;
  w: number;
  h: number;
}
/** Changes a second; how far in a part is before it is all broken up, u; how far it may throw its pieces, u. */
const RATE = 7;
const DEEP = 0.22;
const THROW = 0.4;
const WAYS = 5;
export const PARTS = 6;

/** The parts as circles on the sheet, px, in the order they are drawn. */
function shapes({ g: { u }, j, a, grip }: Frame): Circle[][] {
  const at = (b: Basis, x: number, y: number, r: number): Circle => ({ ...place(b, x, y), r: r * u });
  const along = (b: Basis, x0: number, x1: number, r: number): Circle[] => {
    const n = Math.ceil((x1 - x0) / r);
    return Array.from({ length: n + 1 }, (_, i) => at(b, x0 + ((x1 - x0) * i) / n, 0, r));
  };
  const [b0, b1, b2, b3] = [0, 1, 2, 3].map((i) => basis(j[i]!, a[i]!, u)) as [Basis, Basis, Basis, Basis];
  const wall = basis(j[0]!, 0, u);
  return [
    PLATES.flatMap(({ x0, x1, h }) => [-1, 0, 1].map((s) => at(wall, (x0 + x1) / 2, s * (h - 0.13), 0.13))),
    [at(b0, 0, 0, HOUSING[0].r), at(b0, L.base / 2, 0, LINK.base1)],
    [at(b1, 0, 0, HOUSING[1].r), ...along(b1, 0.4, L.upper - 0.3, LINK.upper1)],
    [at(b2, 0, 0, HOUSING[2].r), ...along(b2, 0.6, FORE.neck1, FORE.neckW1), ...along(b2, FORE.neck1 + 0.2, FORE.cuff1 - 0.2, FORE.sleeveW)],
    [at(b3, CLAW.mountW / 2, 0, CLAW.mountW), at(b3, CLAW.collar1, -0.24, 0.14), at(b3, CLAW.collar1, 0.24, 0.14)],
    clawEdge(grip).map((e) => at(b3, e.x, e.y, e.r)),
  ];
}

interface Part {
  /** 0 clear of the name, 1 well in it. */
  level: number;
  /** What it covers, whole device px, with room for its pieces to go. */
  x: number;
  y: number;
  w: number;
  h: number;
  way: number;
  nudged: number;
}

export class Glitch {
  private cells: readonly Cell[] = [];
  private readonly parts: Part[] = Array.from({ length: PARTS }, (_, i) => ({ level: 0, x: 0, y: 0, w: 0, h: 0, way: (i * 2) % WAYS, nudged: 0 }));
  private readonly sheet = document.createElement('canvas');
  private readonly s = this.sheet.getContext('2d')!;
  private readonly bit = document.createElement('canvas');
  private readonly b = this.bit.getContext('2d')!;
  private readonly tints = [token('--fringe-warm'), token('--fringe-cold')];
  private dpr = 1;
  private u = 1;
  private t = 0;

  set(letters: readonly Cell[]): void {
    this.cells = letters;
  }
  /** Letter i takes a step through its shapes: the parts behind it break up another way. */
  stir(i: number): void {
    const c = this.cells[i];
    if (!c) return;
    for (const p of this.parts) if (p.level && p.x < (c.x + c.w) * this.dpr && p.x + p.w > c.x * this.dpr) this.turn(p);
  }
  /** Another way, one no other part has just now. */
  private turn(p: Part): void {
    p.nudged++;
    const taken = this.parts.filter((o) => o !== p && o.level).map((o) => o.way);
    const free = [0, 1, 2, 3, 4].filter((w) => w !== p.way && !taken.includes(w));
    if (free.length) p.way = free[Math.floor(hash(p.nudged * 7.3 + p.way) * free.length)]!;
  }
  /** Where the parts are now, and how far into the name each is. */
  look(f: Frame, dpr: number): void {
    const { cells } = this;
    this.dpr = dpr;
    this.u = f.g.u;
    this.t = f.t;
    if (!cells.length) return;
    const last = cells.at(-1)!;
    const [x0, y0, x1, y1] = [cells[0]!.x, cells[0]!.y, last.x + last.w, last.y + last.h];
    const all = shapes(f);
    // The hose over the upper arm is its own.
    const hose: Circle[] = (f.hoses[1] ?? []).map((p) => ({ x: p.x, y: p.y, r: 0.06 * this.u }));
    all.forEach((circles, i) => {
      const p = this.parts[i]!;
      let deep = 0;
      for (const { x, y, r } of circles) {
        const dx = Math.max(x0 - x, x - x1);
        const dy = Math.max(y0 - y, y - y1);
        deep = Math.max(deep, r - (dx > 0 && dy > 0 ? Math.hypot(dx, dy) : Math.max(dx, dy)));
      }
      const level = smooth(0, DEEP * this.u, deep);
      if (level && !p.level) this.turn(p);
      p.level = level;
      if (!level) return;
      const own = i === 2 ? [...circles, ...hose] : circles;
      const m = (THROW + 0.12) * this.u;
      const lo = (k: 'x' | 'y', most: number): number => clamp(Math.floor((Math.min(...own.map((c) => c[k] - c.r)) - m) * dpr), 0, most);
      const hi = (k: 'x' | 'y', most: number): number => clamp(Math.ceil((Math.max(...own.map((c) => c[k] + c.r)) + m) * dpr), 0, most);
      const [W, H] = [f.g.w * dpr, f.g.h * dpr].map(Math.round) as [number, number];
      [p.x, p.y] = [lo('x', W), lo('y', H)];
      [p.w, p.h] = [hi('x', W) - p.x, hi('y', H) - p.y];
    });
  }
  /** The sheet to draw part i on, or null: it is whole. */
  begin(i: number): CanvasRenderingContext2D | null {
    const { sheet, s, dpr } = this;
    const p = this.parts[i]!;
    if (!p.level || p.w < 2 || p.h < 2) return null;
    if (sheet.width < p.w || sheet.height < p.h) [sheet.width, sheet.height] = [Math.max(sheet.width, p.w), Math.max(sheet.height, p.h)];
    s.setTransform(1, 0, 0, 1, 0, 0);
    s.clearRect(0, 0, p.w, p.h);
    s.setTransform(dpr, 0, 0, dpr, -p.x, -p.y);
    return s;
  }
  /** Part i, drawn on its sheet, put back on the page broken up. */
  end(i: number, ctx: CanvasRenderingContext2D): void {
    const p = this.parts[i]!;
    const { sheet, bit, b } = this;
    const { w, h, level: k } = p;
    const u = this.u * this.dpr;
    const seed = i * 31.7 + Math.floor(this.t * RATE + i * 0.37) + p.nudged * 3.1;
    const r = (n: number): number => hash(seed * 1.3 + n * 3.7);
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, p.x, p.y);
    const band = (y: number, tall: number, dx: number): void => {
      const t = Math.min(tall, h - y);
      if (t > 0) ctx.drawImage(sheet, 0, y, w, t, dx, y, w, t);
    };
    if (p.way === 0) {
      // Torn: bands of different heights, each thrown its own way, a few of them far.
      for (let y = 0, n = 0; y < h; n++) {
        const tall = Math.ceil(u * (0.05 + 0.17 * r(n)));
        const v = r(n + 50) * 2 - 1;
        band(y, tall, THROW * u * k * v * Math.abs(v));
        y += tall;
      }
    } else if (p.way === 1) {
      // In squares, as the page breaks up on its way to the message; in the colder colour, or a square beside a letter
      // reads as a piece of it.
      const s = Math.max(1.5, u * k * (r(1) > 0.5 ? 0.042 : 0.06));
      const [bw, bh] = [Math.ceil(w / s), Math.ceil(h / s)];
      this.tint(1, w, h, bw, bh, k);
      // Fine lines come out faint in squares this big: laid on again, they come up.
      b.globalCompositeOperation = 'lighter';
      b.globalAlpha = k;
      b.drawImage(bit, 0, 0, bw, bh, 0, 0, bw, bh);
      b.globalAlpha = 1;
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(bit, 0, 0, bw, bh, 0, 0, bw * s, bh * s);
    } else if (p.way === 2) {
      // Its two colours apart, and the picture between them, a slice of it out of place.
      const d = u * k * (0.045 + 0.06 * r(1));
      for (const n of [0, 1]) {
        this.tint(n, w, h, w, h, 1);
        ctx.drawImage(bit, 0, 0, w, h, n ? d : -d, n ? d * 0.25 : -d * 0.25, w, h);
        ctx.globalCompositeOperation = 'lighten';
      }
      ctx.globalAlpha = 1 - 0.35 * k;
      band(0, h, 0);
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'source-over';
      band(h * r(2) * 0.8, u * 0.2, THROW * u * k * (r(3) - 0.5));
    } else if (p.way === 3) {
      // Held: a row now and then is kept, and smeared down over the ones after it.
      for (let y = 0, n = 0; y < h; n++) {
        const tall = Math.ceil(u * (0.08 + 0.2 * r(n)));
        if (r(n + 50) > 0.5) band(y, tall, 0);
        else {
          const own = Math.round(tall * (1 - k));
          band(y, own, 0);
          ctx.drawImage(sheet, 0, Math.min(h - 1, y + own), w, 1, 0, y + own, w, Math.min(tall - own, h - y - own));
        }
        y += tall;
      }
    } else {
      // Combed: its lines by turns one way and the other, some rows of them farther.
      const tall = Math.max(2, Math.round(u * 0.022));
      for (let y = 0, n = 0; y < h; y += tall, n++) band(y, tall, (n % 2 ? 1 : -1) * u * k * (r(Math.floor(n / 9)) > 0.6 ? 0.13 : 0.04));
    }
    ctx.restore();
  }
  /** The sheet's picture toward one of the two colours, bw by bh, on the spare canvas. */
  private tint(n: number, w: number, h: number, bw: number, bh: number, much: number): void {
    const { b, sheet, bit } = this;
    if (bit.width < bw || bit.height < bh) [bit.width, bit.height] = [Math.max(bit.width, bw), Math.max(bit.height, bh)];
    b.globalAlpha = 1;
    b.globalCompositeOperation = 'source-over';
    b.clearRect(0, 0, bw + 1, bh + 1);
    b.drawImage(sheet, 0, 0, w, h, 0, 0, bw, bh);
    b.globalCompositeOperation = 'multiply';
    b.globalAlpha = much;
    b.fillStyle = this.tints[n]!;
    b.fillRect(0, 0, bw, bh);
    b.globalAlpha = 1;
    b.globalCompositeOperation = 'destination-in';
    b.drawImage(sheet, 0, 0, w, h, 0, 0, bw, bh);
  }
}
