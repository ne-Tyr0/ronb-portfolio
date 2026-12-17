// The dot-matrix screen the crash game runs on (DESIGN.md "Crash screen"): a grid of square dots with a gap between
// them, every dot drawn, the unlit ones faint, as on an LCD. A frame is a level per dot (0 to 3); sprites, type and
// shapes are drawn into it, then it is painted in one pass, one fill colour per level.
import { ADVANCE, FONT, type Bitmap } from './bitmaps';
import { token } from '../../tokens';

export class Dots {
  cols = 0;
  rows = 0;
  /** The grid's pitch, CSS px. */
  pitch = 0;
  /** Where the grid starts, CSS px: it is centred, so the leftover is even on both sides. */
  ox = 0;
  oy = 0;
  buf = new Uint8Array(0);
  private readonly ctx: CanvasRenderingContext2D;
  private grid: HTMLCanvasElement | null = null;
  private fills: string[] = [];
  private dpr = 1;

  constructor(private readonly canvas: HTMLCanvasElement) {
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) throw new Error('no 2d context');
    this.ctx = ctx;
  }

  /** Size the grid to the canvas's box: the pitch from the shorter side, so a ship is as big on a phone held either
   *  way, within the pitch tokens. */
  fit(): void {
    const r = this.canvas.getBoundingClientRect();
    const w = Math.max(1, r.width);
    const h = Math.max(1, r.height);
    const min = parseFloat(token('--dot-pitch-min')) || 4;
    const max = parseFloat(token('--dot-pitch-max')) || 9;
    const across = parseFloat(token('--dot-across')) || 170;
    this.pitch = Math.max(min, Math.min(max, Math.round(Math.min(w, h * 1.4) / across)));
    this.cols = Math.floor(w / this.pitch);
    this.rows = Math.floor(h / this.pitch);
    this.ox = Math.floor((w - this.cols * this.pitch) / 2);
    this.oy = Math.floor((h - this.rows * this.pitch) / 2);
    this.buf = new Uint8Array(this.cols * this.rows);
    this.dpr = Math.min(2, window.devicePixelRatio || 1);
    this.canvas.width = Math.round(w * this.dpr);
    this.canvas.height = Math.round(h * this.dpr);
    this.fills = ['--dot-off', '--dot-dim', '--dot-mid', '--dot-on'].map(token);
    this.grid = this.drawGrid(w, h);
  }

  /** The unlit grid, drawn once per size. */
  private drawGrid(w: number, h: number): HTMLCanvasElement {
    const c = document.createElement('canvas');
    c.width = this.canvas.width;
    c.height = this.canvas.height;
    const g = c.getContext('2d');
    if (!g) return c;
    g.scale(this.dpr, this.dpr);
    g.fillStyle = token('--c-ground');
    g.fillRect(0, 0, w, h);
    g.fillStyle = this.fills[0] ?? '#000';
    const s = this.dot();
    for (let y = 0; y < this.rows; y++) {
      for (let x = 0; x < this.cols; x++) g.fillRect(this.ox + x * this.pitch, this.oy + y * this.pitch, s, s);
    }
    return c;
  }

  /** A dot's side, CSS px: the pitch less the gap. */
  private dot(): number {
    return Math.max(1, this.pitch - Math.max(1, Math.round(this.pitch * 0.2)));
  }

  clear(): void {
    this.buf.fill(0);
  }

  set(x: number, y: number, level: number): void {
    x = Math.round(x);
    y = Math.round(y);
    if (x < 0 || y < 0 || x >= this.cols || y >= this.rows) return;
    const i = y * this.cols + x;
    if (level > (this.buf[i] ?? 0)) this.buf[i] = level;
  }

  /** A bitmap with its top left at (x, y); level caps how bright it is drawn. */
  blit(b: Bitmap, x: number, y: number, level = 3): void {
    x = Math.round(x);
    y = Math.round(y);
    for (let j = 0; j < b.h; j++) {
      for (let i = 0; i < b.w; i++) {
        const v = b.px[j * b.w + i] ?? 0;
        if (v) this.set(x + i, y + j, Math.min(v, level));
      }
    }
  }

  /** Type, its top left at (x, y). Unknown characters are spaces. */
  text(s: string, x: number, y: number, level = 3): void {
    for (const ch of s) {
      const g = FONT.get(ch === '×' ? 'x' : ch.toUpperCase());
      if (g) this.blit(g, x, y, level);
      x += ADVANCE;
    }
  }

  /** How wide a line of type is, dots. */
  static measure(s: string): number {
    return s.length * ADVANCE - 1;
  }

  /** An outline box with rounded corners, (x, y) to (x + w - 1, y + h - 1). */
  box(x: number, y: number, w: number, h: number, level = 3): void {
    for (let i = 1; i < w - 1; i++) {
      this.set(x + i, y, level);
      this.set(x + i, y + h - 1, level);
    }
    for (let j = 1; j < h - 1; j++) {
      this.set(x, y + j, level);
      this.set(x + w - 1, y + j, level);
    }
  }

  paint(): void {
    const { ctx, pitch, cols, rows, buf, ox, oy } = this;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    if (this.grid) {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.drawImage(this.grid, 0, 0);
      ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    }
    const s = this.dot();
    for (let level = 1; level <= 3; level++) {
      ctx.fillStyle = this.fills[level] ?? '#fff';
      ctx.beginPath();
      for (let y = 0; y < rows; y++) {
        const row = y * cols;
        for (let x = 0; x < cols; x++) if (buf[row + x] === level) ctx.rect(ox + x * pitch, oy + y * pitch, s, s);
      }
      ctx.fill();
    }
  }
}
