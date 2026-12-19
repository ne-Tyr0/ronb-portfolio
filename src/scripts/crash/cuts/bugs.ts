// C, the bugs eat through (DESIGN.md "Crash cuts", "Tear into the bugs", "C, smoother"; the site's cut into the game,
// from the torn blue screen the tear froze on): the crash screen is a sheet over the next one, and the bugs chew it away
// a cell of the dot grid at a time. Into: the bugs break out of the culprit's frame and fly their own way up into the
// formation (the game's entry, running under the sheet), each eating a clean tunnel as wide as itself along all of its
// way; the tunnel's walls are bites, a crumb of light for a moment. The blue burns back from every hole, a ragged front
// that goes slowly at first, so the tunnels show, then faster, until none is left; no cell goes on its own in the middle
// of the blue. The game is what was under it. Out:
// the bugs come out of the frame again and run a lap of the repair's screen, back into their box, the screen crumbling
// behind them to the page's dark, where the logo intro starts. Only the cells that change are painted.
import { time, token } from '../../tokens';
import type { Cut } from '../cut';
import type { Grid } from '../dots';
import { PER, ROWS, SPRITE, type Kind } from '../scene';
import { BEETLE } from '../bitmaps';
import { frames, gridOf, layer, pictures, type Pic } from './kit';

/** A bite shows as a crumb of light for this many frames, then the cell is gone. */
const CRUMB = 4;
/** How hungry: the share of a bug's cells it bites each frame. Besides the bugs' bites, the sheet goes on an even
 *  curve from `from` to `to` of the cut (a share of what is whole must be gone by each moment, so no frame has to eat
 *  much more than the last), most of each frame's share beside the holes, so they spread, the rest anywhere. */
const BITE = 0.65;
const EAT = { from: 0.18, to: 0.94, edge: 0.8 };
/** Into: the culprit's frame opens from its middle in this share of the cut. The blue burns back from the holes at
 *  BURN cells a second, from the first to the second between the shares of the cut in RAMP; whatever is left at LAST
 *  goes at once. */
const OPEN = 0.06;
const BURN = [8, 80] as const;
const RAMP = [0.12, 0.75] as const;
const LAST = 0.97;
/** Out: the bugs' lap takes this share of the cut, and runs this far in from the screen's edge (a share of its
 *  shorter side, in cells). */
const LAP = 0.55;
const INSET = 0.12;

/** The picture on the cut's canvas, eaten a cell at a time. */
class Sheet {
  /** Per cell: 0 whole, 1 to CRUMB a crumb that many frames old, 255 gone. */
  private readonly cell: Uint8Array;
  private crumbs: number[] = [];
  private gone: number[] = [];
  /** How many cells are whole, of all of them. */
  whole: number;
  readonly all: number;
  /** The burn, when on: the cells due to go, soonest first (a heap of when, in seconds, and which), each queued once,
   *  and the time and seconds a cell's burn takes now. */
  private burning = false;
  private readonly queued: Uint8Array;
  private dueT: number[] = [];
  private dueI: number[] = [];
  private now = 0;
  private step = 1;

  constructor(
    private readonly g: CanvasRenderingContext2D,
    private readonly pic: Pic,
    private readonly G: Grid,
  ) {
    this.cell = new Uint8Array(G.cols * G.rows);
    this.queued = new Uint8Array(this.cell.length);
    this.whole = this.all = this.cell.length;
    g.drawImage(pic.c, 0, 0, pic.w, pic.h);
  }

  /** The cell's square, out to the screen's edge where it is an edge cell. */
  private rect(i: number): [number, number, number, number] {
    const { G, pic } = this;
    const c = i % G.cols;
    const r = Math.floor(i / G.cols);
    const x0 = c === 0 ? 0 : G.ox + c * G.pitch;
    const y0 = r === 0 ? 0 : G.oy + r * G.pitch;
    const x1 = c === G.cols - 1 ? pic.w : G.ox + (c + 1) * G.pitch;
    const y1 = r === G.rows - 1 ? pic.h : G.oy + (r + 1) * G.pitch;
    return [x0, y0, x1 - x0, y1 - y0];
  }

  /** A bite: a crumb of light for a few frames where a bug bit, else the cell just goes. With the burn on, the cells
   *  round it are due to burn from at (seconds; now, unless it burnt itself), a little sooner or later each. */
  bite(i: number, crumb = true, at = this.now): void {
    if (this.cell[i] !== 0) return;
    this.whole--;
    if (crumb) {
      this.cell[i] = 1;
      this.crumbs.push(i);
    } else {
      this.cell[i] = 255;
      this.gone.push(i);
    }
    if (!this.burning) return;
    const { G, cell, queued } = this;
    const c = i % G.cols;
    const r = Math.floor(i / G.cols);
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        const x = c + dx;
        const y = r + dy;
        if ((!dx && !dy) || x < 0 || y < 0 || x >= G.cols || y >= G.rows) continue;
        const j = y * G.cols + x;
        if (cell[j] !== 0 || queued[j]) continue;
        queued[j] = 1;
        this.push(at + this.step * (dx && dy ? 1.41 : 1) * (0.4 + 1.2 * rag(j * 7 + 3)), j);
      }
    }
  }

  /** The burn on, at speed cells a second, now seconds into the cut: every cell due by now goes (and the cells round
   *  it are due in their turn, from when it went, so the front keeps its speed however long the frame). */
  burn(now: number, speed: number): void {
    this.burning = true;
    this.now = now;
    this.step = 1 / speed;
    while (this.dueT.length && (this.dueT[0] ?? Infinity) <= now) {
      const t = this.dueT[0] ?? now;
      const i = this.pop();
      this.bite(i, false, t);
    }
  }

  /** What is left, at once. */
  rest(): void {
    for (let i = 0; i < this.cell.length; i++) this.bite(i, false);
  }

  private push(t: number, i: number): void {
    const T = this.dueT;
    const I = this.dueI;
    let k = T.length;
    T.push(t);
    I.push(i);
    while (k > 0) {
      const up = (k - 1) >> 1;
      if ((T[up] ?? 0) <= t) break;
      T[k] = T[up] ?? 0;
      I[k] = I[up] ?? 0;
      k = up;
    }
    T[k] = t;
    I[k] = i;
  }

  private pop(): number {
    const T = this.dueT;
    const I = this.dueI;
    const top = I[0] ?? 0;
    const t = T.pop() ?? 0;
    const i = I.pop() ?? 0;
    const n = T.length;
    if (!n) return top;
    let k = 0;
    for (;;) {
      const a = 2 * k + 1;
      if (a >= n) break;
      const b = a + 1;
      const m = b < n && (T[b] ?? 0) < (T[a] ?? 0) ? b : a;
      if ((T[m] ?? 0) >= t) break;
      T[k] = T[m] ?? 0;
      I[k] = I[m] ?? 0;
      k = m;
    }
    T[k] = t;
    I[k] = i;
    return top;
  }

  /** Bite the cells in a box of the grid, each with a chance. */
  box(x: number, y: number, w: number, h: number, chance: number): void {
    const { G } = this;
    for (let r = Math.max(0, Math.floor(y)); r < Math.min(G.rows, Math.ceil(y + h)); r++) {
      for (let c = Math.max(0, Math.floor(x)); c < Math.min(G.cols, Math.ceil(x + w)); c++) {
        if (Math.random() < chance) this.bite(r * G.cols + c);
      }
    }
  }

  /** A bug's tunnel this frame, from where it was to where it is (w by h cells): first all it passed over goes at
   *  once, so it shows clean through the hole; then what is left beside and behind it is the tunnel's wall, bitten
   *  with a crumb, the outer ring only here and there, so the wall is ragged. Nothing ahead of it is bitten: it goes
   *  over that next, and a crumb there would lie on it. */
  tunnel(a: { x: number; y: number }, b: { x: number; y: number }, w: number, h: number): void {
    const { G } = this;
    const n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y)));
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const cx = b.x + w / 2;
    const cy = b.y + h / 2;
    for (const wall of [false, true]) {
      for (let q = wall ? 0 : 1; q <= n; q++) {
        const x0 = Math.round(a.x + ((b.x - a.x) * q) / n);
        const y0 = Math.round(a.y + ((b.y - a.y) * q) / n);
        const m = wall ? 2 : 0;
        for (let r = Math.max(0, y0 - m); r < Math.min(G.rows, y0 + h + m); r++) {
          for (let c = Math.max(0, x0 - m); c < Math.min(G.cols, x0 + w + m); c++) {
            const i = r * G.cols + c;
            if (!wall) this.bite(i, false);
            else if ((c + 0.5 - cx) * dx + (r + 0.5 - cy) * dy > 0) continue;
            else if (Math.max(x0 - c, c - (x0 + w - 1), y0 - r, r - (y0 + h - 1)) === 1 || rag(i) < 0.45) this.bite(i);
          }
        }
      }
    }
  }

  /** Bite whole cells until no more than keep are left: most of them beside a hole, the rest anywhere. */
  eat(keep: number): void {
    const { G, cell } = this;
    let over = this.whole - Math.max(0, Math.floor(keep));
    if (over <= 0) return;
    const edge: number[] = [];
    const rest: number[] = [];
    for (let i = 0; i < cell.length; i++) {
      if (cell[i] !== 0) continue;
      const c = i % G.cols;
      const open = (c > 0 && cell[i - 1] !== 0) || (c < G.cols - 1 && cell[i + 1] !== 0) || cell[i - G.cols] || cell[i + G.cols];
      (open ? edge : rest).push(i);
    }
    /** n cells of a list, at random. */
    const some = (list: number[], n: number): void => {
      for (let k = 0; k < n && k < list.length; k++) {
        const j = k + Math.floor(Math.random() * (list.length - k));
        const i = list[j] ?? 0;
        list[j] = list[k] ?? 0;
        this.bite(i, false);
      }
    };
    const fromEdge = Math.min(edge.length, Math.ceil(over * EAT.edge));
    some(edge, fromEdge);
    over -= fromEdge;
    some(rest, over);
    if (over > rest.length) some(edge.slice(fromEdge), over - rest.length);
  }

  /** Paint what changed: each crumb's cell cleared and its crumb drawn a frame older, or gone. The clears go as one
   *  shape, cut out of the picture. */
  paint(crumb: readonly string[]): void {
    const { g, G } = this;
    if (!this.crumbs.length && !this.gone.length) return;
    const paths = crumb.map(() => new Path2D());
    const clear = new Path2D();
    for (const i of this.gone) clear.rect(...this.rect(i));
    this.gone = [];
    const keep: number[] = [];
    for (const i of this.crumbs) {
      const age = this.cell[i] ?? CRUMB;
      clear.rect(...this.rect(i));
      if (age < CRUMB) {
        paths[Math.min(paths.length - 1, age - 1)]?.rect(G.ox + (i % G.cols) * G.pitch, G.oy + Math.floor(i / G.cols) * G.pitch, G.dot, G.dot);
        this.cell[i] = age + 1;
        keep.push(i);
      } else this.cell[i] = 255;
    }
    this.crumbs = keep;
    g.globalCompositeOperation = 'destination-out';
    g.fill(clear);
    g.globalCompositeOperation = 'source-over';
    paths.forEach((p, k) => {
      g.fillStyle = crumb[k] ?? '';
      g.fill(p);
    });
  }
}

/** A cell's own number in 0 to 1, the same every frame: where a tunnel's ragged outer wall falls. */
function rag(i: number): number {
  const s = Math.sin(i * 12.9898 + 78.233) * 43758.5453;
  return s - Math.floor(s);
}

/** How much of the sheet may still be whole at t: all of it, then less on an even curve, then none. */
function left(t: number, all: number): number {
  const u = Math.max(0, Math.min(1, (t - EAT.from) / (EAT.to - EAT.from)));
  return all * (1 - u * u * (3 - 2 * u));
}

/** A crumb is bright when bitten and dims as it goes: the text colour for a frame, then the blue screen's soft
 *  colour. */
const crumbs = (): string[] => [token('--c-text'), token('--crash-soft'), token('--crash-soft')];

const pics = pictures();

export const cut: Cut = {
  ready: pics.ready,
  async into(s, from) {
    const d = s.dots;
    const st = s.state;
    if (!d || !st) return;
    const T = time('--crash-cut');
    // The torn blue screen the tear froze on.
    const pic = from?.pic ?? pics.take(s, 'into');
    const { el, g } = layer(s);
    const G: Grid = { ...gridOf(s), pitch: d.pitch, cols: d.cols, rows: d.rows, ox: d.ox, oy: d.oy };
    const sheet = new Sheet(g, pic, G);
    const crumb = crumbs();
    const side = (BEETLE[0]?.w ?? 11) + 4;
    // Where each bug was last frame: its tunnel runs all the way from there, with no gaps between frames.
    const last: ({ x: number; y: number } | null)[] = st.bugs.map(() => null);
    await frames(T, s, (t, dt) => {
      // The game runs under the sheet: the bugs leave the frame for the formation. The blue burns back first, so
      // what the bugs eat this frame starts to burn from now.
      s.step(dt);
      const u = Math.max(0, Math.min(1, (t - RAMP[0]) / (RAMP[1] - RAMP[0])));
      sheet.burn((t * T) / 1000, BURN[0] + (BURN[1] - BURN[0]) * u * u * (3 - 2 * u));
      if (st.frame && t < OPEN * 2) {
        // The culprit's frame opens from its middle.
        const r = (side / 2) * Math.min(1, t / OPEN);
        sheet.box(st.frame.x - r, st.frame.y - r, r * 2, r * 2, 1);
      }
      st.bugs.forEach((b, k) => {
        const sp = SPRITE[b.kind][0];
        if (!b.alive || b.wait || !sp) return;
        sheet.tunnel(last[k] ?? b, b, sp.w, sp.h);
        last[k] = { x: b.x, y: b.y };
      });
      if (t >= LAST) sheet.rest();
      sheet.paint(crumb);
    });
    el.remove();
  },
  async out(s) {
    const T = time('--crash-cut-out');
    const pic = pics.take(s, 'out');
    const { el, g, w, h } = layer(s);
    const G = gridOf(s);
    const o = s.root.getBoundingClientRect();
    const sheet = new Sheet(g, pic, G);
    s.tube.style.visibility = 'hidden';
    // The bugs, on a canvas of their own over the sheet.
    const { el: over, g: b } = layer(s);
    // They come out of the culprit's frame, run a lap of the screen and go back in.
    const r = s.bsod.querySelector('.culprit')?.getBoundingClientRect();
    const start =
      r && r.width
        ? { x: (r.left + r.width / 2 - o.left - G.ox) / G.pitch, y: (r.top + r.height / 2 - o.top - G.oy) / G.pitch }
        : { x: G.cols * 0.1, y: G.rows * 0.85 };
    const m = Math.round(Math.min(G.cols, G.rows) * INSET);
    const lap = [start, { x: G.cols - m, y: start.y }, { x: G.cols - m, y: m }, { x: start.x, y: m }, start];
    const legs = lap.slice(1).map((p, k) => Math.hypot(p.x - (lap[k]?.x ?? 0), p.y - (lap[k]?.y ?? 0)));
    const length = legs.reduce((a, c) => a + c, 0);
    const along = (dist: number): { x: number; y: number } => {
      let k = 0;
      while (k < legs.length - 1 && dist > (legs[k] ?? 0)) dist -= legs[k++] ?? 0;
      const a = lap[k] ?? start;
      const z = lap[k + 1] ?? start;
      const u = Math.min(1, dist / Math.max(1e-6, legs[k] ?? 1));
      return { x: a.x + (z.x - a.x) * u, y: a.y + (z.y - a.y) * u };
    };
    const kinds: Kind[] = ROWS.flatMap((k) => Array<Kind>(PER).fill(k));
    const stagger = time('--crash-stagger');
    const fills = ['--dot-off', '--dot-dim', '--dot-mid', '--dot-on'].map(token);
    const crumb = crumbs();
    await frames(T, s, (t) => {
      const ms = t * T;
      const step = Math.floor((ms / 1000) * 2.5) % 2;
      const paths = [null, new Path2D(), new Path2D(), new Path2D()];
      kinds.forEach((k, i) => {
        const u = (ms - i * stagger) / (T * LAP);
        const sp = SPRITE[k][step];
        if (u <= 0 || u >= 1 || !sp) return;
        const p = along(u * length);
        const x = Math.round(p.x - sp.w / 2);
        const y = Math.round(p.y - sp.h / 2);
        sheet.box(x - 1, y - 1, sp.w + 2, sp.h + 2, BITE);
        for (let j = 0; j < sp.h; j++) {
          for (let q = 0; q < sp.w; q++) {
            const v = sp.px[j * sp.w + q] ?? 0;
            if (v) paths[v]?.rect(G.ox + (x + q) * G.pitch, G.oy + (y + j) * G.pitch, G.dot, G.dot);
          }
        }
      });
      sheet.eat(left(t, sheet.all));
      sheet.paint(crumb);
      if (t >= 1) g.clearRect(0, 0, w, h);
      b.clearRect(0, 0, w, h);
      if (t >= 1) return;
      for (let v = 1; v <= 3; v++) {
        const p = paths[v];
        if (!p) continue;
        b.fillStyle = fills[v] ?? '';
        b.fill(p);
      }
    });
    // The intro covers the dark; the bugs' canvas goes once it is up.
    setTimeout(() => {
      el.remove();
      over.remove();
    }, time('--crash-wait'));
  },
};
