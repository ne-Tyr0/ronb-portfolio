// C, the bugs eat through (DESIGN.md "Crash cuts"; the site's cut into the game): the crash screen is a sheet over the next
// one, and the bugs chew it away a cell of the dot grid at a time, each bite a crumb of light for a moment. Into: the
// bugs break out of the culprit's frame and fly their own way to the formation (the game's entry, running under the
// sheet), eating a path; the holes spread and the rest of the blue crumbles, and the game is what was under it. Out:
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

  constructor(
    private readonly g: CanvasRenderingContext2D,
    private readonly pic: Pic,
    private readonly G: Grid,
  ) {
    this.cell = new Uint8Array(G.cols * G.rows);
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

  /** A bite: a crumb of light for a few frames where a bug bit, else the cell just goes. */
  bite(i: number, crumb = true): void {
    if (this.cell[i] !== 0) return;
    this.whole--;
    if (crumb) {
      this.cell[i] = 1;
      this.crumbs.push(i);
    } else {
      this.cell[i] = 255;
      this.gone.push(i);
    }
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

/** How much of the sheet may still be whole at t: all of it, then less on an even curve, then none. */
function left(t: number, all: number): number {
  const u = Math.max(0, Math.min(1, (t - EAT.from) / (EAT.to - EAT.from)));
  return all * (1 - u * u * (3 - 2 * u));
}

/** A crumb is bright when bitten and dims as it goes: the text colour, then the blue screen's soft colour. */
const crumbs = (): string[] => [token('--c-text'), token('--c-text'), token('--crash-soft')];

const pics = pictures();

export const cut: Cut = {
  ready: pics.ready,
  async into(s) {
    const d = s.dots;
    const st = s.state;
    if (!d || !st) return;
    const T = time('--crash-cut');
    const pic = pics.take(s, 'into');
    const { el, g } = layer(s);
    const G: Grid = { ...gridOf(s), pitch: d.pitch, cols: d.cols, rows: d.rows, ox: d.ox, oy: d.oy };
    const sheet = new Sheet(g, pic, G);
    const crumb = crumbs();
    const side = (BEETLE[0]?.w ?? 11) + 4;
    await frames(T, s, (t, dt) => {
      // The game runs under the sheet: the bugs leave the frame for the formation.
      s.step(dt);
      if (st.frame && t < EAT.from * 2) sheet.box(st.frame.x - side / 2, st.frame.y - side / 2, side, side, 0.18);
      for (const b of st.bugs) {
        if (!b.alive || b.wait) continue;
        const sp = SPRITE[b.kind][0];
        if (sp) sheet.box(b.x - 1, b.y - 1, sp.w + 2, sp.h + 2, BITE);
      }
      sheet.eat(left(t, sheet.all));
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
