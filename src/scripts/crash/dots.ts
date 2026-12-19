// The dot-matrix screen the crash game runs on (DESIGN.md "Crash screen"): a grid of square dots with a gap between
// them, every dot drawn, the unlit ones faint, as on an LCD. A frame is a level per dot (0 to 3); sprites, type and
// shapes are drawn into it, then it is painted: only the dots that changed since the last frame, one fill colour per
// level, so a frame costs what moved, not the screen.
import { ADVANCE, FONT, type Bitmap } from './bitmaps';
import { token } from '../tokens';

export interface Grid {
  /** The pitch, CSS px; the columns and rows; where the grid starts, CSS px (it is centred, so the leftover is even on
   *  both sides); a dot's side, CSS px (the pitch less the gap). */
  pitch: number;
  cols: number;
  rows: number;
  ox: number;
  oy: number;
  dot: number;
}

/** The grid for a screen of w by h CSS px: the pitch from the shorter side, so a ship is as big on a phone held either
 *  way, within the pitch tokens. */
export function grid(w: number, h: number): Grid {
  const min = parseFloat(token('--dot-pitch-min')) || 4;
  const max = parseFloat(token('--dot-pitch-max')) || 9;
  const across = parseFloat(token('--dot-across')) || 170;
  const pitch = Math.max(min, Math.min(max, Math.round(Math.min(w, h * 1.4) / across)));
  const cols = Math.floor(w / pitch);
  const rows = Math.floor(h / pitch);
  return {
    pitch,
    cols,
    rows,
    ox: Math.floor((w - cols * pitch) / 2),
    oy: Math.floor((h - rows * pitch) / 2),
    dot: Math.max(1, pitch - Math.max(1, Math.round(pitch * 0.2))),
  };
}

export class Dots {
  cols = 0;
  rows = 0;
  /** The grid's pitch, CSS px. */
  pitch = 0;
  /** Where the grid starts, CSS px: it is centred, so the leftover is even on both sides. */
  ox = 0;
  oy = 0;
  buf = new Uint8Array(0);
  /** What is on the canvas now. */
  private shown = new Uint8Array(0);
  private readonly ctx: CanvasRenderingContext2D;
  private fills: string[] = [];
  private dpr = 1;

  constructor(private readonly canvas: HTMLCanvasElement) {
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) throw new Error('no 2d context');
    this.ctx = ctx;
  }

  /** Size the grid to the canvas's box (grid()). */
  fit(): void {
    const r = this.canvas.getBoundingClientRect();
    const w = Math.max(1, r.width);
    const h = Math.max(1, r.height);
    ({ pitch: this.pitch, cols: this.cols, rows: this.rows, ox: this.ox, oy: this.oy } = grid(w, h));
    this.buf = new Uint8Array(this.cols * this.rows);
    this.dpr = Math.min(2, window.devicePixelRatio || 1);
    this.canvas.width = Math.round(w * this.dpr);
    this.canvas.height = Math.round(h * this.dpr);
    this.fills = ['--dot-off', '--dot-dim', '--dot-mid', '--dot-on'].map(token);
    // The unlit grid, once per size; from here on only changed dots are painted.
    const g = this.ctx;
    g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    g.fillStyle = token('--c-ground');
    g.fillRect(0, 0, w, h);
    this.shown = new Uint8Array(this.cols * this.rows);
    this.shown.fill(255);
    this.buf.fill(0);
    this.paint();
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

  /** Paint the dots that changed: each is opaque and covers its own square, so it is painted over in its new level. */
  paint(): void {
    const { ctx, pitch, cols, buf, shown, ox, oy } = this;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    const s = this.dot();
    const paths = [new Path2D(), new Path2D(), new Path2D(), new Path2D()];
    const used = [false, false, false, false];
    for (let i = 0; i < buf.length; i++) {
      const v = buf[i] ?? 0;
      if (v === shown[i]) continue;
      shown[i] = v;
      paths[v]!.rect(ox + (i % cols) * pitch, oy + Math.floor(i / cols) * pitch, s, s);
      used[v] = true;
    }
    for (let level = 0; level < 4; level++) {
      if (!used[level]) continue;
      ctx.fillStyle = this.fills[level] ?? '#fff';
      ctx.fill(paths[level]!);
    }
  }
}
