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
/** The pace, ms: the folded arm brought out (down out of the bar, or in along the rail), the reach from there, the
 *  settle, the rod out to the switch (the push itself is PUSH in src/scripts/weight.ts), the rod back, the fold, and the
 *  folded arm taken back out of sight. */
export const PACE = { drop: 660, reach: 1040, settle: 260, rodOut: 280, rodBack: 520, fold: 1100, lift: 740 } as const;
/** How far past its stop a stopping arm gives, s seconds after: once, softly, and back (2026-12-23, owner: "not
 *  jittery"; it was a quick shake). 0 at both ends of the settle. */
export const shake = (s: number): number => Math.sin(Math.PI * clamp(s / (PACE.settle / 1000), 0, 1)) ** 2;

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
 *  point, pointing up, clear of keep, the view's title (and says how far the rod must go to touch it); slides the rod,
 *  its joints giving under the load (0 to 1) on it; and goes back. */
export interface Machine {
  setUp(g: SVGGElement, layer: SVGSVGElement, ctx: Ctx): void;
  out(at: Vec, keep: readonly DOMRect[]): Promise<number>;
  rod(len: number, load?: number): Vec;
  back(): Promise<void>;
}
