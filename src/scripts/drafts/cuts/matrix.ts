// Draft B, the screen turns to dots (/drafts/crash/, DESIGN.md "Crash cuts"): the crash screen is taken down to the
// game's own dot grid, so the game is the same screen. Into: the blue screen drops its resolution in steps until each
// block is one cell of the grid; a refresh bar runs down it, and behind the bar every block is a dot on the dark, the
// words lit dot by dot and the blue gone to grey; then a wave of light spreads from the bug's frame across the whole
// grid, and the words go out behind it, each dot stepping down through its levels, and what is left is the game's
// first frame, dot for dot. Out: the repair's screen goes the same way, the wave spreading from the cursor, and a last
// bar runs down switching the grid off to the page's dark, where the logo intro starts. The work is done while the
// screen before holds still (ready), and each frame paints only what changed: the steps of the mosaic, the rows the
// bar passed, the dots the wave passed.
import { easing, time, token } from '../../tokens';
import type { Cut, Stage } from '../../crash/cut';
import type { Grid } from '../../crash/dots';
import { canvasOf, frames, gridOf, hash, rgb, snapBsod, snapRepair, unlit, type Pic } from '../../crash/cuts/kit';

/** The cut's steps, as shares of it: the resolution drops, the bar converts, the wave (and, out, the grid goes). */
const INTO = { mosaic: 0.25, scan: 0.5 };
const OUT = { mosaic: 0.22, scan: 0.45, ring: 0.82 };
/** A cell's ink, 0 to 1, at which it lights dim, mid and full. */
const LIGHT = [0.1, 0.24, 0.42] as const;
/** The wave: how far a dot's start may stray, how far behind it each level step comes, and how deep its light is, in
 *  cells (mid at the front, then dim). */
const STRAY = 3;
const STEP = 1.5;
const FRONT = [1.2, 3] as const;

type Spot = { x: number; y: number };

/** A picture shrunk to dw by dh, halving as it goes so every pixel is an even average of what it covers. */
function shrink(src: HTMLCanvasElement, sx: number, sy: number, sw: number, sh: number, dw: number, dh: number): HTMLCanvasElement {
  let c = src;
  let r = { x: sx, y: sy, w: sw, h: sh };
  for (;;) {
    const last = r.w / 2 < dw || r.h / 2 < dh;
    const n = document.createElement('canvas');
    n.width = last ? dw : Math.round(r.w / 2);
    n.height = last ? dh : Math.round(r.h / 2);
    const g = n.getContext('2d', { willReadFrequently: last });
    if (!g) return n;
    g.imageSmoothingQuality = 'high';
    g.drawImage(c, r.x, r.y, r.w, r.h, 0, 0, n.width, n.height);
    if (last) return n;
    c = n;
    r = { x: 0, y: 0, w: n.width, h: n.height };
  }
}

const luma = (r: number, g: number, b: number): number => (0.299 * r + 0.587 * g + 0.114 * b) / 255;
const same = (a: Grid, b: Grid): boolean => a.pitch === b.pitch && a.cols === b.cols && a.rows === b.rows && a.ox === b.ox && a.oy === b.oy;

interface Plan {
  G: Grid;
  pic: Pic;
  /** The picture at one pixel a cell, and coarser steps on the way there. */
  cells: HTMLCanvasElement;
  steps: HTMLCanvasElement[];
  /** Each cell's level, from its ink; the cells lit, in order. */
  from: Uint8Array;
  /** Out: where the ring starts (the cursor), in cells. */
  at: Spot | null;
}

/** The picture worked out on the grid. dark: above this (CSS px) the screen's ground is the page's dark, not the blue. */
function plan(pic: Pic, G: Grid, dark: number, at: Spot | null): Plan {
  const { c, w, h, dpr } = pic;
  const cells = shrink(c, G.ox * dpr, G.oy * dpr, G.cols * G.pitch * dpr, G.rows * G.pitch * dpr, G.cols, G.rows);
  const coarse = [...new Set([Math.max(2, Math.round(G.pitch / 3)), Math.max(2, Math.round(G.pitch / 2))])].filter((b) => b < G.pitch);
  const steps = coarse.map((b) => shrink(c, 0, 0, c.width, c.height, Math.ceil(w / b), Math.ceil(h / b)));
  const px = cells.getContext('2d')?.getImageData(0, 0, G.cols, G.rows).data;
  const ink = luma(...rgb(token('--c-text')));
  const low = [luma(...rgb(token('--c-ground'))), luma(...rgb(token('--crash-blue')))];
  const from = new Uint8Array(G.cols * G.rows);
  if (px) {
    for (let i = 0; i < from.length; i++) {
      const y = G.oy + (Math.floor(i / G.cols) + 0.5) * G.pitch;
      const l0 = low[y < dark ? 0 : 1] ?? 0;
      const k = (luma(px[i * 4] ?? 0, px[i * 4 + 1] ?? 0, px[i * 4 + 2] ?? 0) - l0) / Math.max(0.01, ink - l0);
      from[i] = k >= LIGHT[2] ? 3 : k >= LIGHT[1] ? 2 : k >= LIGHT[0] ? 1 : 0;
    }
  }
  return { G, pic, cells, steps, from, at };
}

/** The screen before the cut, worked out: ahead, while it holds still, or now. */
function prepare(s: Stage, part: 'into' | 'out', G = gridOf(s)): Plan {
  if (part === 'into') return plan(snapBsod(s), G, 0, null);
  const o = s.root.getBoundingClientRect();
  const cur = s.text.querySelector('b:last-of-type')?.getBoundingClientRect();
  const at = cur ? { x: (cur.left + cur.width / 2 - o.left - G.ox) / G.pitch, y: (cur.top + cur.height / 2 - o.top - G.oy) / G.pitch } : { x: 0, y: 0 };
  return plan(snapRepair(s), G, s.edge.getBoundingClientRect().top - o.top, at);
}
let ahead: { part: 'into' | 'out'; P: Plan } | null = null;
function take(s: Stage, part: 'into' | 'out', G: Grid): Plan {
  const a = ahead;
  ahead = null;
  return a && a.part === part && same(a.P.G, G) && Math.abs(a.P.pic.w - s.root.getBoundingClientRect().width) < 1 ? a.P : prepare(s, part, G);
}

/** The cells lit in either picture, in order. */
function litList(a: Uint8Array, b: Uint8Array | null): Int32Array {
  const out: number[] = [];
  for (let i = 0; i < a.length; i++) if (a[i] || b?.[i]) out.push(i);
  return Int32Array.from(out);
}

/** Paints the cut on its canvas, only what changed since the last frame. */
class Painter {
  private readonly ground = token('--c-ground');
  private readonly fills = ['--dot-off', '--dot-dim', '--dot-mid', '--dot-on'].map(token);
  private readonly grid: CanvasPattern | null;
  private readonly bar: CanvasPattern | null;
  private step = -1;
  /** Rows converted to dots, and (out) switched off; the next lit cell to convert. */
  private conv = 0;
  private dark = 0;
  private next = 0;
  /** The level each lit cell shows. */
  private readonly shown: Uint8Array;

  constructor(
    private readonly g: CanvasRenderingContext2D,
    private readonly P: Plan,
    private readonly list: Int32Array,
    dpr: number,
  ) {
    this.grid = unlit(g, P.G, dpr);
    this.bar = unlit(g, P.G, dpr, this.ground, this.fills[3]);
    this.shown = Uint8Array.from(P.from);
  }

  /** The top and the foot of rows a to b, CSS px: the first and the last reach the screen's edges. */
  private span(a: number, b: number): [number, number] {
    const { G, pic } = this.P;
    return [a === 0 ? 0 : G.oy + a * G.pitch, b >= G.rows ? pic.h : G.oy + b * G.pitch];
  }

  /** The resolution drops: the picture, then each coarser step, then one block a cell. */
  mosaic(u: number): void {
    const { g, P } = this;
    const n = P.steps.length + 2;
    const k = Math.min(n - 1, Math.floor(u * n));
    if (k === this.step) return;
    this.step = k;
    g.imageSmoothingEnabled = false;
    g.drawImage(P.pic.c, 0, 0, P.pic.w, P.pic.h);
    const s = k > 0 && k <= P.steps.length ? P.steps[k - 1] : null;
    if (s) g.drawImage(s, 0, 0, P.pic.w, P.pic.h);
    if (k === n - 1) g.drawImage(P.cells, P.G.ox, P.G.oy, P.G.cols * P.G.pitch, P.G.rows * P.G.pitch);
  }

  /** The refresh bar at row r: the rows it passed are dots on the dark, the words lit; the bar; below, the blocks. */
  scan(r: number): void {
    const { g, P, list } = this;
    const { G, pic } = P;
    this.mosaic(1);
    const row = Math.min(G.rows, Math.floor(r));
    if (row > this.conv) {
      const [y0, y1] = this.span(this.conv, row);
      g.fillStyle = this.ground;
      g.fillRect(0, y0, pic.w, y1 - y0);
      if (this.grid) {
        g.fillStyle = this.grid;
        g.fillRect(G.ox, G.oy + this.conv * G.pitch, G.cols * G.pitch, (row - this.conv) * G.pitch);
      }
      const paths = [null, new Path2D(), new Path2D(), new Path2D()];
      const end = row * G.cols;
      for (; this.next < list.length && (list[this.next] ?? end) < end; this.next++) {
        const i = list[this.next] ?? 0;
        const v = P.from[i] ?? 0;
        if (v) paths[v]?.rect(G.ox + (i % G.cols) * G.pitch, G.oy + Math.floor(i / G.cols) * G.pitch, G.dot, G.dot);
      }
      this.fill(paths);
      this.conv = row;
    }
    if (row < G.rows) this.barAt(row);
  }

  private barAt(row: number): void {
    const { g, P } = this;
    const { G } = P;
    const [y0, y1] = this.span(row, row + 1);
    g.fillStyle = this.ground;
    g.fillRect(0, y0, P.pic.w, y1 - y0);
    if (this.bar) {
      g.fillStyle = this.bar;
      g.fillRect(G.ox, G.oy + row * G.pitch, G.cols * G.pitch, G.pitch);
    }
  }

  private fill(paths: (Path2D | null)[]): void {
    paths.forEach((p, v) => {
      if (!p) return;
      this.g.fillStyle = this.fills[v] ?? '';
      this.g.fill(p);
    });
  }

  /** Each cell at its level now: the ones that changed are painted again. */
  levels(level: (i: number) => number): void {
    const { P, shown } = this;
    const { G } = P;
    if (this.conv < G.rows) this.scan(G.rows);
    const clear = new Path2D();
    const paths = [new Path2D(), new Path2D(), new Path2D(), new Path2D()];
    let any = false;
    for (let i = 0; i < shown.length; i++) {
      const v = level(i);
      if (v === shown[i]) continue;
      shown[i] = v;
      any = true;
      const x = G.ox + (i % G.cols) * G.pitch;
      const y = G.oy + Math.floor(i / G.cols) * G.pitch;
      clear.rect(x, y, G.pitch, G.pitch);
      paths[v]?.rect(x, y, G.dot, G.dot);
    }
    if (!any) return;
    this.g.fillStyle = this.ground;
    this.g.fill(clear);
    this.fill(paths);
  }

  /** The last bar (out): the rows it passed are the page's dark, the grid switched off. */
  off(r: number): void {
    const { g, P } = this;
    const row = Math.min(P.G.rows, Math.floor(r));
    if (row > this.dark) {
      const [y0, y1] = this.span(this.dark, row);
      g.fillStyle = this.ground;
      g.fillRect(0, y0, P.pic.w, y1 - y0);
      this.dark = row;
    }
    if (row < P.G.rows) this.barAt(row);
  }
}

/** A wave spreading from a cell, r cells out: every dot lights as its front passes, mid then dim, and each lit dot
 *  steps from one level to another behind it, a level a step. */
function ring(P: Plan, at: Spot, to: Uint8Array | null): { reach: number; level: (i: number, r: number) => number } {
  const { G } = P;
  const reach = Math.hypot(Math.max(at.x, G.cols - at.x), Math.max(at.y, G.rows - at.y)) + STRAY + Math.max(STEP * 4, FRONT[1]);
  const dist = new Float32Array(G.cols * G.rows);
  for (let i = 0; i < dist.length; i++) dist[i] = Math.hypot((i % G.cols) - at.x, Math.floor(i / G.cols) - at.y) + hash(i) * STRAY;
  return {
    reach,
    level(i, r) {
      const a = P.from[i] ?? 0;
      const b = to?.[i] ?? 0;
      const past = r - (dist[i] ?? 0);
      if (past < 0) return a;
      const k = Math.floor(past / STEP);
      const v = a === b ? a : a > b ? Math.max(b, a - 1 - k) : Math.min(b, a + 1 + k);
      return past < FRONT[0] ? Math.max(v, 2) : past < FRONT[1] ? Math.max(v, 1) : v;
    },
  };
}

export const cut: Cut = {
  ready(s, part) {
    ahead = { part, P: prepare(s, part) };
  },
  async into(s) {
    const d = s.dots;
    if (!d) return;
    const T = time('--crash-cut');
    const ease = easing('--ease-in-out');
    const G: Grid = { ...gridOf(s), pitch: d.pitch, cols: d.cols, rows: d.rows, ox: d.ox, oy: d.oy };
    const P = take(s, 'into', G);
    const { g, dpr } = canvasOf(s);
    // The game's first frame, dot for dot: where the ring leaves every dot.
    const to = Uint8Array.from(d.buf);
    const list = litList(P.from, to);
    const paint = new Painter(g, P, list, dpr);
    paint.mosaic(0);
    const f = s.state?.frame;
    const R = ring(P, f ? { x: f.x, y: f.y } : { x: G.cols * 0.1, y: G.rows * 0.85 }, to);
    await frames(T, s, (t) => {
      if (t < INTO.mosaic) return paint.mosaic(t / INTO.mosaic);
      if (t < INTO.scan) return paint.scan(ease((t - INTO.mosaic) / (INTO.scan - INTO.mosaic)) * (G.rows + 1));
      // The wave moves at one speed, as a wave does.
      const r = ((t - INTO.scan) / (1 - INTO.scan)) * R.reach;
      paint.levels((i) => R.level(i, r));
    });
    s.fx.hidden = true;
  },
  async out(s) {
    const T = time('--crash-cut-out');
    const ease = easing('--ease-in-out');
    const G = gridOf(s);
    const P = take(s, 'out', G);
    const { g, dpr } = canvasOf(s);
    const list = litList(P.from, null);
    const paint = new Painter(g, P, list, dpr);
    paint.mosaic(0);
    s.tube.style.visibility = 'hidden';
    const R = ring(P, P.at ?? { x: 0, y: 0 }, null);
    await frames(T, s, (t) => {
      if (t < OUT.mosaic) return paint.mosaic(t / OUT.mosaic);
      if (t < OUT.scan) return paint.scan(ease((t - OUT.mosaic) / (OUT.scan - OUT.mosaic)) * (G.rows + 1));
      if (t < OUT.ring) {
        const r = ((t - OUT.scan) / (OUT.ring - OUT.scan)) * R.reach;
        return paint.levels((i) => R.level(i, r));
      }
      paint.levels(() => 0);
      paint.off(ease((t - OUT.ring) / (1 - OUT.ring)) * (G.rows + 1));
    });
  },
};
