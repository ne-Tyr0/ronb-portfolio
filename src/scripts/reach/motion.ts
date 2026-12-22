// What every machine out of view shares (DESIGN.md "Side arm designs", "Work arm drafts"): the servo's pace, the
// tween, and the measure that keeps a parked machine out of sight. The machine is src/scripts/reach/jointed.ts; the
// switches it presses, src/scripts/reach/index.ts.
import type { Vec } from '../arm/math';

export const UP = -Math.PI / 2;
export const DOWN = Math.PI / 2;
const TAU = Math.PI * 2;
export const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));
/** to, moved by whole turns into the half turn either side of from. */
export const near = (from: number, to: number): number => from + ((((to - from + Math.PI) % TAU) + TAU) % TAU) - Math.PI;
export const wait = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));
export const tween = (ms: number, draw: (t: number) => void): Promise<void> =>
  new Promise((done) => {
    const t0 = performance.now();
    const step = (now: number): void => {
      const t = ms > 0 ? Math.min(1, (now - t0) / ms) : 1;
      draw(t);
      if (t < 1) requestAnimationFrame(step);
      else done();
    };
    requestAnimationFrame(step);
  });
/** A servo's move: it eases out of rest and into its stop, no faster in the middle than it must be. */
export const servo = (t: number): number => 0.5 - 0.5 * Math.cos(Math.PI * clamp(t, 0, 1));
/** Several joints moved over one move, one after another: each over SPAN of it, the next starting STAGGER later. */
export const SPAN = 0.7;
export const STAGGER = 0.15;
export const staged = (t: number, k: number): number => servo((t - k * STAGGER) / SPAN);
/** The pace, ms: the folded arm brought out (down out of the bar, or in along the rail), the reach from there, the rod
 *  out, held and back, the settle, the fold, and the folded arm taken back out of sight. */
export const PACE = { drop: 760, reach: 1250, rodOut: 520, hold: 150, rodBack: 440, settle: 380, fold: 1000, lift: 680 } as const;
/** The settle's shake at s seconds after stopping, from 1 down to nothing. */
export const shake = (s: number): number => Math.exp(-s / 0.1) * Math.sin(2 * Math.PI * 6 * s);

/** How far the drawing in layer reaches on screen, left and bottom, clip paths left out. */
export const extent = (layer: SVGSVGElement): { left: number; bottom: number } => {
  let left = Infinity;
  let bottom = -Infinity;
  for (const p of layer.querySelectorAll<SVGGraphicsElement>('path, circle')) {
    if (p.closest('clipPath')) continue;
    const b = p.getBoundingClientRect();
    if (!b.width && !b.height) continue;
    left = Math.min(left, b.left);
    bottom = Math.max(bottom, b.bottom);
  }
  return { left, bottom };
};

/** What a machine is told about the screen: its size, the points it will press, the bar's foot, under which nothing
 *  of a parked machine may show, and the spot along the bar where a machine let down out of it comes out (between
 *  the last section and Kill). */
export interface Ctx {
  W: number;
  H: number;
  targets: Vec[];
  bar: number;
  spot: number;
}
/** A machine out of view: it builds itself into g, parked out of sight; comes out to put its rod's tip just under a
 *  point, pointing up (and says how far the rod must go to touch it); slides the rod; and goes back. */
export interface Machine {
  setUp(g: SVGGElement, layer: SVGSVGElement, ctx: Ctx): void;
  out(at: Vec): Promise<number>;
  rod(len: number): Vec;
  back(): Promise<void>;
}
