// The arm behind ARANETA (DESIGN.md "Light, glass and a solid"): the name is a screen, and what shows of the arm between
// its letters is what that screen makes of it. Each letter's cell breaks it up its own way: torn into bands, in coarse
// squares, its colours apart, a row held and smeared, rolled out of step. It changes as the arm moves and as a letter runs
// through its shapes, a cell at a time; the arm still, it holds still. Outside the letters' box the arm is whole.
import { hash } from '../pen';
import { token } from '../color';

/** A letter's box on the sheet, px. */
export interface Cell {
  x: number;
  y: number;
  w: number;
  h: number;
}
/** Changes a second, a cell; how strongly the arm shows there, so the letters stay the brighter. */
const RATE = 7;
const DIM = 0.72;
const WAYS = 5;

export class Glitch {
  private cells: Cell[] = [];
  private way: number[] = [];
  private nudged: number[] = [];
  private readonly off = document.createElement('canvas');
  private readonly o = this.off.getContext('2d')!;
  private readonly bit = document.createElement('canvas');
  private readonly b = this.bit.getContext('2d')!;
  private readonly tints = [token('--fringe-warm'), token('--fringe-cold')];

  /** The letters, left to right: each cell runs on to the next letter, so the box is whole. */
  set(letters: readonly Cell[]): void {
    this.cells = letters.map((c, i) => ({ ...c, w: letters[i + 1] ? letters[i + 1]!.x - c.x : c.w }));
    if (this.way.length !== letters.length) {
      this.way = letters.map((_, i) => (i * 2 + 1) % WAYS);
      this.nudged = letters.map(() => 0);
    }
  }
  /** Letter i takes a step through its shapes: its cell breaks up another way. */
  stir(i: number): void {
    if (i in this.way) this.way[i] = (this.way[i]! + 1 + Math.floor(hash(++this.nudged[i]! * 7.3 + i) * (WAYS - 1))) % WAYS;
  }
  /** Breaks up what is drawn on the canvas inside the box, t seconds in; foot: how far down the arm comes, px. */
  over(ctx: CanvasRenderingContext2D, dpr: number, t: number, foot: number): void {
    const { cells, off, o } = this;
    if (!cells.length || foot < cells[0]!.y) return;
    const [x0, y0, h] = [cells[0]!.x, cells[0]!.y, cells[0]!.h];
    const last = cells.at(-1)!;
    const w = last.x + last.w - x0;
    const [W, H] = [Math.ceil(w * dpr), Math.ceil(h * dpr)];
    if (off.width !== W || off.height !== H) [off.width, off.height] = [W, H];
    else o.clearRect(0, 0, W, H);
    o.drawImage(ctx.canvas, x0 * dpr, y0 * dpr, w * dpr, h * dpr, 0, 0, W, H);
    ctx.clearRect(x0, y0, w, h);
    cells.forEach((c, i) => {
      ctx.save();
      ctx.beginPath();
      ctx.rect(c.x, y0, c.w, h);
      ctx.clip();
      ctx.globalAlpha = DIM;
      this.cell(ctx, dpr, c, (c.x - x0) * dpr, this.way[i]!, i * 31.7 + Math.floor(t * RATE + i * 0.37) + this.nudged[i]! * 3.1);
      ctx.restore();
    });
  }
  /** A cell's picture in one of the two colours, bw by bh, on the spare canvas. */
  private tint(n: number, sx: number, sw: number, sh: number, bw: number, bh: number): void {
    const { b, off, bit } = this;
    const lay = (): void => b.drawImage(off, sx, 0, sw, sh, 0, 0, bw, bh);
    b.globalCompositeOperation = 'source-over';
    b.clearRect(0, 0, bit.width, bit.height);
    lay();
    b.globalCompositeOperation = 'multiply';
    b.fillStyle = this.tints[n]!;
    b.fillRect(0, 0, bw, bh);
    b.globalCompositeOperation = 'destination-in';
    lay();
  }
  private cell(ctx: CanvasRenderingContext2D, dpr: number, { x, y, w, h }: Cell, sx: number, way: number, seed: number): void {
    const { off, bit } = this;
    const sw = w * dpr;
    const sh = h * dpr;
    /** A band of the cell, from its own place in the picture, dx and dy away from it. */
    const band = (top: number, tall: number, dx: number, dy = 0): void =>
      ctx.drawImage(off, sx - w * dpr, top * dpr, sw * 3, tall * dpr, x - w + dx, y + top + dy, w * 3, tall);
    if (way === 0) {
      // Torn: bands of different heights, each thrown its own way, some of them lost.
      for (let top = 0, n = 0; top < h; n++) {
        const tall = h * (0.05 + 0.14 * hash(seed + n * 3.7));
        const throw_ = hash(seed * 1.3 + n * 1.9) * 2 - 1;
        if (hash(seed * 0.7 + n * 5.1) > 0.12) band(top, Math.min(tall, h - top), w * 0.38 * throw_ * Math.abs(throw_));
        top += tall;
      }
    } else if (way === 1) {
      // In squares, as the page breaks up on its way to the message.
      const s = h / (hash(seed) > 0.5 ? 14 : 20);
      const [bw, bh] = [Math.max(1, Math.round(w / s)), Math.round(h / s)];
      [bit.width, bit.height] = [bw, bh];
      // In the colder colour, or a square beside a letter reads as a piece of it.
      this.tint(1, sx, sw, sh, bw, bh);
      ctx.imageSmoothingEnabled = false;
      // Fine lines come out faint in squares this big: laid on again, they come up.
      ctx.globalCompositeOperation = 'lighter';
      for (let n = 0; n < 2; n++) ctx.drawImage(bit, 0, 0, bw, bh, x, y, w, h);
    } else if (way === 2) {
      // Its two colours apart, and the picture between them.
      const d = h * (0.03 + 0.05 * hash(seed));
      [bit.width, bit.height] = [Math.ceil(sw), Math.ceil(sh)];
      ctx.globalCompositeOperation = 'lighter';
      for (const n of [0, 1]) {
        this.tint(n, sx, sw, sh, sw, sh);
        ctx.drawImage(bit, 0, 0, sw, sh, x + (n ? d : -d), y, w, h);
      }
      ctx.globalAlpha = DIM * 0.6;
      band(0, h, 0);
    } else if (way === 3) {
      // Held: a row now and then is kept, and smeared down over the ones after it.
      for (let top = 0, n = 0; top < h; n++) {
        const tall = h * (0.1 + 0.2 * hash(seed + n * 2.3));
        if (hash(seed * 1.1 + n * 4.3) > 0.45) ctx.drawImage(off, sx, Math.min(sh - 1, top * dpr), sw, 1, x, y + top, w, tall);
        else band(top, Math.min(tall, h - top), 0);
        top += tall;
      }
    } else {
      // Out of step: rolled, the bar between two frames showing, every other line gone.
      const roll = h * (0.2 + 0.6 * hash(seed));
      band(roll, h - roll, 0, -roll);
      band(0, roll, w * 0.1, h - roll);
      const gap = Math.max(3, h / 32);
      for (let top = 0; top < h; top += gap * 2) ctx.clearRect(x, y + top, w, gap * 0.8);
    }
  }
}
