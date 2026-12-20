// A jointed arm out of view (DESIGN.md "Side arm designs", "Work arm drafts"): a shoulder, an upper arm, a forearm,
// and a tool that turns to point up with a rod that slides out of it. Mounted either off the screen's right edge
// ('side', the Lab's) or up in the bar ('top', Work's). Up in the bar it always comes out of the same place: it hangs
// folded on a post over one spot, the post lowers it straight down out of the bar's foot, and only then does it unfold
// and reach for the switch; going back it folds up, and the post draws it back up into the bar. The drawing is a
// Design (src/scripts/reach/designs.ts).
import { designs, el, put, body, shade, stroke, rect, type DesignName, type Design, type Pose } from './designs';
import type { Vec } from '../arm/math';
import { rng } from '../strip/ink-svg';
import { UP, DOWN, clamp, near, tween, servo, staged, PACE, shake, extent, type Ctx, type Machine } from './motion';

export type Mount = 'side' | 'top';

export function jointed(name: DesignName, mount: Mount): Machine {
  const design: Design = designs[name];
  const { l1: L1, l2: L2, tool: T } = design;
  // Parked: off the side, the arm hangs down past the edge, folded on itself; up in the bar it hangs from its post,
  // the forearm folded back up along the upper arm and the tool pointing up, all of it up inside the bar.
  const REST: readonly number[] = mount === 'side' ? [DOWN, Math.PI - 0.04, 0] : [DOWN, Math.PI - 0.04, 0.04];
  let u = 100;
  let S: Vec = { x: 0, y: 0 };
  /** Up in the bar: the shoulder's height parked, and lowered out of the bar. */
  let parked = 0;
  let lowered = 0;
  let post: SVGGElement | null = null;
  let q: number[] = [...REST];
  let rodLen = 0;
  let move: (p: Pose) => void = () => {};

  const pose = (): Pose => {
    const a: [number, number, number] = [q[0]!, q[0]! + q[1]!, q[0]! + q[1]! + q[2]!];
    const e = { x: S.x + L1 * u * Math.cos(a[0]), y: S.y + L1 * u * Math.sin(a[0]) };
    const w = { x: e.x + L2 * u * Math.cos(a[1]), y: e.y + L2 * u * Math.sin(a[1]) };
    return { s: S, e, w, a, rod: rodLen };
  };
  const draw = (): void => {
    if (post) put(post, S, 0);
    move(pose());
  };
  const tip = (): Vec => {
    const p = pose();
    const len = T * u + rodLen;
    return { x: p.w.x + len * Math.cos(p.a[2]), y: p.w.y + len * Math.sin(p.a[2]) };
  };

  async function swing(to: readonly number[], ms: number, order: readonly number[]): Promise<void> {
    const from = [...q];
    const end = to.map((v, i) => near(from[i]!, v));
    await tween(ms, (t) => {
      q = from.map((v, i) => v + (end[i]! - v) * staged(t, order.indexOf(i)));
      draw();
    });
  }

  return {
    setUp(g, layer, ctx: Ctx) {
      const { W, targets } = ctx;
      const xs = targets.map((p) => p.x);
      const [xmin, xmax] = [Math.min(...xs), Math.max(...xs)];
      const ty = Math.max(...targets.map((p) => p.y));
      if (mount === 'side') {
        u = clamp((W - xmin) / (0.9 * (L1 + L2) - design.hide - 0.15), 56, 240);
        S = { x: W + design.hide * u + 2, y: ty + 1.7 * u };
      } else {
        // Up in the bar, halfway along the switches; as big as the others, and big enough to reach them all from
        // just under the bar.
        u = clamp(W * 0.085, 56, 150);
        for (let i = 0; i < 4; i++) {
          const far = Math.hypot((xmax - xmin) / 2, ty - ctx.bar + (T + 0.2) * u);
          u = clamp(Math.max(u, far / (0.78 * (L1 + L2))), 56, 150);
        }
        lowered = ctx.bar + 0.5 * u;
        S = { x: (xmin + xmax) / 2, y: ctx.bar - (L1 + 0.5) * u };
        // The post: a square slide down from the ceiling to the shoulder, a clamp where it holds it.
        const j = rng(9921);
        post = el('g', g);
        post.innerHTML =
          body(j, rect(-0.16 * u, -7 * u, 0.16 * u, 0)) +
          shade(j, rect(0.02 * u, -7 * u, 0.15 * u, -0.05 * u), 0.045 * u) +
          stroke(j, [[-0.08 * u, -7 * u], [-0.08 * u, -0.1 * u]]) +
          body(j, rect(-0.25 * u, -0.62 * u, 0.25 * u, -0.4 * u), 0.3);
      }
      move = design.build(g, u);
      q = [...REST];
      rodLen = 0;
      draw();
      // Folded, some parts stand out further than the drawing's own sizes say (a ram is longest when the arm is
      // folded): whatever still shows, the shoulder moves on out of sight until it is gone, and a hair more.
      const { left, bottom } = extent(layer);
      if (mount === 'side' && left < W + 2) S = { x: S.x + W + 4 - left, y: S.y };
      if (mount === 'top' && bottom > ctx.bar - 2) S = { x: S.x, y: S.y - (bottom - ctx.bar + 4) };
      parked = S.y;
      draw();
    },

    async out(at) {
      if (mount === 'top') {
        // Straight down out of the bar, folded, always at the same spot.
        await tween(PACE.drop, (t) => {
          S = { x: S.x, y: parked + (lowered - parked) * servo(t) };
          draw();
        });
      }
      const l1 = L1 * u;
      const l2 = L2 * u;
      const reach = l1 + l2;
      // The rod a little out, unless that puts the wrist out of reach or the arm too folded: then as far as brings
      // the wrist back in.
      let r = 0.7 * u;
      const wristY = (rr: number): number => at.y + T * u + rr;
      const h = at.x - S.x;
      const v = wristY(r) - S.y;
      const d = Math.hypot(h, v);
      const fit = d > 0.93 * reach ? 0.93 * reach : d < 0.5 * reach ? 0.5 * reach : 0;
      if (fit && fit > Math.abs(h)) r = clamp(S.y + Math.sign(v || 1) * Math.sqrt(fit * fit - h * h) - at.y - T * u, 0.2 * u, 3 * u);
      const wr = { x: at.x, y: wristY(r) };
      const dx = wr.x - S.x;
      const dy = wr.y - S.y;
      const dd = clamp(Math.hypot(dx, dy), Math.abs(l1 - l2) + 1e-3, reach - 1e-3);
      const base = Math.atan2(dy, dx);
      const turn = Math.acos(clamp((l1 * l1 + dd * dd - l2 * l2) / (2 * l1 * dd), -1, 1));
      // Of the two elbows, the lower one: from the side it comes in under the switches, not over the bar; from the
      // bar it drops down into the page and comes back up under them.
      const e1 = { x: S.x + l1 * Math.cos(base + turn), y: S.y + l1 * Math.sin(base + turn) };
      const e2 = { x: S.x + l1 * Math.cos(base - turn), y: S.y + l1 * Math.sin(base - turn) };
      const e = e1.y > e2.y ? e1 : e2;
      const a0 = Math.atan2(e.y - S.y, e.x - S.x);
      const a1 = Math.atan2(wr.y - e.y, wr.x - e.x);
      await swing([a0, a1 - a0, UP - a1], mount === 'top' ? PACE.reach : PACE.out, [0, 1, 2]);
      // It stops with a small shake that dies away, the forearm and the tool most.
      const still = [...q];
      const amp = [0.004, 0.008, 0.012];
      await tween(PACE.settle, (t) => {
        const k = shake((t * PACE.settle) / 1000);
        q = still.map((v, i) => v + amp[i]! * k);
        draw();
      });
      q = still;
      draw();
      return r;
    },

    rod(len) {
      rodLen = len;
      draw();
      return tip();
    },

    async back() {
      rodLen = 0;
      if (mount === 'side') return swing(REST, PACE.back, [2, 1, 0]);
      await swing(REST, PACE.fold, [2, 1, 0]);
      await tween(PACE.lift, (t) => {
        S = { x: S.x, y: lowered + (parked - lowered) * servo(t) };
        draw();
      });
    },
  };
}
