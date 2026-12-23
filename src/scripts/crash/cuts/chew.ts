// The canvases the patch after the game is made of (cuts/back.ts): the sheet over the game, which gets the blue screen
// back a cell of the dot grid at a time; and the bugs, drawn over everything, one by one, in dots, so each one can be
// watched at work.
import { token } from '../../tokens';
import type { Grid } from '../dots';
import type { Stage } from '../cut';
import { SPRITE, formation, type Kind } from '../scene';
import { cellRect, gridFor, layer, type Pic } from './kit';

type Layer = ReturnType<typeof layer>;
export interface Spot {
  x: number;
  y: number;
}

export const inOut = (t: number): number => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
/** Where t (0 to 1) is between a and b, clamped. */
export const span = (t: number, a: number, b: number): number => Math.max(0, Math.min(1, (t - a) / Math.max(1e-6, b - a)));
/** A point on the curve from a to b that bows through c. */
export const bow = (a: Spot, c: Spot, b: Spot, t: number): Spot => {
  const m = 1 - t;
  return { x: m * m * a.x + 2 * m * t * c.x + t * t * b.x, y: m * m * a.y + 2 * m * t * c.y + t * t * b.y };
};

/** A bug's size, cells. */
export const size = (k: Kind): { w: number; h: number } => ({ w: SPRITE[k][0]?.w ?? 11, h: SPRITE[k][0]?.h ?? 8 });

/** The picture laid back over the game a cell at a time. Paints only what changed. */
class Sheet {
  private readonly laid: Uint8Array;
  private fresh: number[] = [];

  constructor(
    readonly L: Layer,
    readonly pic: Pic,
    readonly G: Grid,
  ) {
    this.laid = new Uint8Array(G.cols * G.rows);
  }

  /** Lay a cell. */
  put(i: number): void {
    if (this.laid[i] !== 0) return;
    this.laid[i] = 1;
    this.fresh.push(i);
  }

  /** Every cell not laid yet. */
  rest(): void {
    for (let i = 0; i < this.laid.length; i++) this.put(i);
  }

  /** Paint the cells laid since last time, from the picture, as one shape: a rectangle for each row's run of them. */
  paint(): void {
    if (!this.fresh.length) return;
    const { cols } = this.G;
    const sorted = Int32Array.from(this.fresh).sort();
    const p = new Path2D();
    let a = sorted[0] ?? 0;
    let b = a;
    const run = (): void => {
      const [x, y, , h] = cellRect(this.G, this.pic, a);
      const [xb, , wb] = cellRect(this.G, this.pic, b);
      p.rect(x, y, xb + wb - x, h);
    };
    for (const i of sorted.subarray(1)) {
      if (i !== b + 1 || i % cols === 0) {
        run();
        a = i;
      }
      b = i;
    }
    run();
    const { g } = this.L;
    g.save();
    g.clip(p);
    g.drawImage(this.pic.c, 0, 0, this.pic.w, this.pic.h);
    g.restore();
    this.fresh = [];
  }
}

/** A bug of the cut's own: its kind, its top left (cells) and whether it shows. */
interface Bug extends Spot {
  kind: Kind;
  on: boolean;
}

/** The bugs, drawn in dots on their own canvas over everything, each where it is. */
class Swarm {
  readonly list: Bug[];
  private readonly fills = ['--dot-off', '--dot-dim', '--dot-mid', '--dot-on'].map(token);

  constructor(
    readonly L: Layer,
    readonly G: Grid,
    kinds: readonly Kind[],
  ) {
    this.list = kinds.map((kind) => ({ kind, x: 0, y: 0, on: false }));
  }

  /** Draw them all, at time t (seconds): their legs step 2.5 times a second. */
  draw(t: number): void {
    const { g, w, h } = this.L;
    const { G } = this;
    g.clearRect(0, 0, w, h);
    const paths = [new Path2D(), new Path2D(), new Path2D(), new Path2D()];
    const walk = Math.floor(t * 2.5) % 2;
    for (const b of this.list) {
      const sp = SPRITE[b.kind][walk];
      if (!b.on || !sp) continue;
      const x = Math.round(b.x);
      const y = Math.round(b.y);
      for (let j = 0; j < sp.h; j++) {
        for (let q = 0; q < sp.w; q++) {
          const v = sp.px[j * sp.w + q] ?? 0;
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

/** What the patch works with: the grid; the sheet over the game and the bugs, on canvases of their own in that order;
 *  and the middle of the culprit's frame (cells), where it was on the blue screen (was, CSS px) if it does not show.
 *  gone(): the canvases go. */
export function scene(s: Stage, pic: Pic, was?: Spot | null) {
  const G = gridFor(s);
  const sheet = new Sheet(layer(s), pic, G);
  const swarm = new Swarm(layer(s), G, s.dots ? formation(s.dots).map((b) => b.kind) : []);
  const o = s.root.getBoundingClientRect();
  const r = s.bsod.querySelector('.culprit')?.getBoundingClientRect();
  const at = r && r.width ? { x: r.left + r.width / 2 - o.left, y: r.top + r.height / 2 - o.top } : was;
  return {
    G,
    sheet,
    swarm,
    from: at ? { x: (at.x - G.ox) / G.pitch, y: (at.y - G.oy) / G.pitch } : { x: G.cols * 0.1, y: G.rows * 0.85 },
    gone(): void {
      sheet.L.el.remove();
      swarm.L.el.remove();
    },
  };
}
