// A jointed arm out of view (DESIGN.md "Side arm designs", "Work arm drafts"): a shoulder, an upper arm, a forearm,
// and a tool that turns to point up with a rod that slides out of it. Mounted either off the screen's right edge
// ('side', the Lab's) or up in the bar ('top', Work's). Either way it always comes out the same way, folded, and only
// then unfolds: up in the bar it hangs on a post over one spot, between the last section and Kill, and the post lowers
// it straight down out of the bar's foot; from the side it hangs from a carriage on a rail, which runs it in from the
// edge to one spot. Then it unfolds and reaches for the switch, the carriage running on along the rail as far as it has
// to, so the arm stays off the view's title; going back it folds up, and the post or the rail takes it back out of
// sight. The drawing is a Design (src/scripts/reach/designs.ts).
import { rect, type Vec } from '../pen';
import { designs, el, penAt, put, type DesignName, type Design, type Pose } from './designs';
import { UP, DOWN, SPAN, STAGGER, clamp, near, tween, servo, PACE, shake, extent, type Ctx, type Machine } from './motion';

/** A way from folded to pressing: where each joint ends, where the shoulder does, and when each joint sets off (each
 *  over SPAN of the move; the shoulder goes last). */
interface Way {
  to: readonly number[];
  at: Vec;
  off: readonly number[];
}
/** How deep a limb from a to b, half thick, lies over these boxes. */
const over = (boxes: readonly DOMRect[], a: Vec, b: Vec, half: number, n = 8): number => {
  let sum = 0;
  for (const k of boxes)
    for (let i = 0; i <= n; i++) {
      const x = a.x + ((b.x - a.x) * i) / n;
      const y = a.y + ((b.y - a.y) * i) / n;
      sum += Math.max(0, Math.min(x + half - k.left, k.right - x + half, y + half - k.top, k.bottom - y + half));
    }
  return sum;
};

export type Mount = 'side' | 'top';
/** The biggest the arm's unit gets, px, and how much of its full stretch it works at. */
const MOST = 150;
const REACH = 0.82;
/** How far the arm swells out round its elbow, housing, heel and hose, u: under the switches, and to the page's edges. */
const SWELL = 0.7;
const SIDES = 0.84;
/** How far the shoulder's own housings stand out to the side, u: the nearest its carriage stops to the page's edge. */
const SHOULDER = 0.8;
/** How far the shoulder and the elbow give under the full load of a button, rad: always downward. */
const GIVE = [0.012, 0.018, 0] as const;

export function jointed(name: DesignName, mount: Mount): Machine {
  const design: Design = designs[name];
  const { l1: L1, l2: L2, tool: T } = design;
  // Folded: the upper arm hanging down, the forearm folded back up along it and the tool pointing up; parked, all of
  // it out of sight, up inside the bar or past the right edge.
  const REST: readonly number[] = mount === 'side' ? [DOWN, Math.PI - 0.04, 0] : [DOWN, Math.PI - 0.04, 0.04];
  let u = 100;
  let W = 0;
  let H = 0;
  let S: Vec = { x: 0, y: 0 };
  /** Where the shoulder is parked, and where the post or the rail brings it, folded, before it unfolds. */
  let parked: Vec = { x: 0, y: 0 };
  let ready: Vec = { x: 0, y: 0 };
  let post: SVGGElement | null = null;
  let q: number[] = [...REST];
  let rodLen = 0;
  let move: (p: Pose) => void = () => {};

  const pose = (j: readonly number[] = q, s: Vec = S): Pose => {
    const a: [number, number, number] = [j[0]!, j[0]! + j[1]!, j[0]! + j[1]! + j[2]!];
    const e = { x: s.x + L1 * u * Math.cos(a[0]), y: s.y + L1 * u * Math.sin(a[0]) };
    const w = { x: e.x + L2 * u * Math.cos(a[1]), y: e.y + L2 * u * Math.sin(a[1]) };
    return { s, e, w, a, rod: rodLen };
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

  /** The folded arm at ready, t of the way to where w ends. */
  const along = (w: Way, t: number): { q: number[]; s: Vec } => {
    const k = servo((t - STAGGER * 2) / SPAN);
    return {
      q: REST.map((v, i) => v + (w.to[i]! - v) * servo((t - w.off[i]!) / SPAN)),
      s: { x: ready.x + (w.at.x - ready.x) * k, y: ready.y },
    };
  };
  let way: Way = { to: REST, at: ready, off: [0, 0, 0] };
  const swing = (ms: number, out: boolean): Promise<void> =>
    tween(ms, (t) => {
      ({ q, s: S } = along(way, out ? t : 1 - t));
      draw();
    });
  /** The way there that sweeps least over the title, the arm all on the page and under the switches: which joint sets
   *  off when, and which way round the elbow opens. Without a title to keep off, joint by joint from the shoulder. */
  const plan = (to: readonly number[], at: Vec, foot: number, keep: readonly DOMRect[], H: number): Way => {
    let best: Way = { to, at, off: [0, STAGGER, STAGGER * 2] };
    if (!keep.length) return best;
    let least = Infinity;
    const offs = [0, 0.1, 0.2, 0.3];
    const round = [to, [to[0]!, to[1]! + (to[1]! > REST[1]! ? -1 : 1) * Math.PI * 2, to[2]!]];
    for (const end of round)
      for (const a of offs)
        for (const b of offs)
          for (const c of offs) {
            const w: Way = { to: end, at, off: [a, b, c] };
            let sum = 0;
            for (let i = 0; i <= 40 && sum < least; i++) {
              const p = along(w, i / 40);
              const { s, e, w: wr, a: ang } = pose(p.q, p.s);
              const tp = { x: wr.x + T * u * Math.cos(ang[2]), y: wr.y + T * u * Math.sin(ang[2]) };
              sum += over(keep, s, e, 0.38 * u, 6) + over(keep, e, wr, 0.2 * u, 6) + over(keep, wr, tp, 0.15 * u, 3);
              for (const [v, h] of [[e, SIDES], [wr, 0.35], [tp, 0.3]] as const)
                sum += 3 * Math.max(0, v.x + h * u - W, h * u - v.x, v.y + h * u - H, foot - v.y + 0.2 * u);
            }
            if (sum < least - 0.01 * u) {
              least = sum;
              best = w;
            }
          }
    return best;
  };

  return {
    setUp(g, layer, ctx: Ctx) {
      const { targets } = ctx;
      W = ctx.W;
      H = ctx.H;
      const ty = Math.max(...targets.map((p) => p.y));
      // As big as the others (the hero's arm, each other's), big enough to reach every switch from where it unfolds,
      // with the wrist a little under the switch, and never so big that it hangs past the foot of the screen: drop is
      // how far under the switches it hangs folded, with room to spare. The side arm cut short that way runs further
      // in along its rail as it reaches.
      const drop = mount === 'side' ? 2.1 : 0.5;
      const most = Math.min(MOST, (ctx.H - ty - 12) / (drop + L1 + design.foot));
      const from = (): Vec => (mount === 'side' ? { x: W - 1.3 * u, y: ty + drop * u } : { x: ctx.spot, y: ctx.bar + drop * u });
      u = Math.min(most, Math.max(W * 0.085, 56));
      for (let i = 0; i < 5; i++) {
        const o = from();
        const far = Math.max(...targets.map((p) => Math.hypot(p.x - o.x, p.y + (T + 0.6) * u - o.y)));
        u = Math.min(most, Math.max(u, far / (REACH * (L1 + L2))));
      }
      ready = from();
      if (mount === 'side') ready.x = W - u;
      post = el('g', g);
      if (mount === 'side') {
        // The rail: a square beam in from past the right edge to the shoulder, a carriage where it holds it.
        S = { x: W + design.hide * u + 2, y: ready.y };
        const p = penAt(9921, 'rl', 0);
        const len = W + u;
        post.innerHTML =
          p.part(rect(0, -0.16 * u, len, 0.16 * u), 1.1) +
          p.hatch(rect(0, 0.04 * u, len, 0.16 * u)) +
          p.part(rect(0.4 * u, -0.25 * u, 0.64 * u, 0.25 * u), 1.1);
      } else {
        // The post: a square slide down from the ceiling to the shoulder, a clamp where it holds it.
        S = { x: ready.x, y: ctx.bar - (L1 + 0.5) * u };
        const p = penAt(9921, 'rl', 0);
        post.innerHTML =
          p.part(rect(-0.16 * u, -7 * u, 0.16 * u, 0), 1.1) +
          p.hatch(rect(0.04 * u, -7 * u, 0.16 * u, 0)) +
          p.part(rect(-0.25 * u, -0.64 * u, 0.25 * u, -0.4 * u), 1.1);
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
      parked = { ...S };
      draw();
    },

    async out(at, keep) {
      // Folded, straight down out of the bar or straight in along the rail, always to the same spot.
      await tween(PACE.drop, (t) => {
        const k = servo(t);
        S = { x: parked.x + (ready.x - parked.x) * k, y: parked.y + (ready.y - parked.y) * k };
        draw();
      });
      const l1 = L1 * u;
      const l2 = L2 * u;
      const reach = l1 + l2;
      // Where the carriage stops along its rail (the side arm's), how far below the switch the wrist does (the rod
      // slides the rest, r), and which way the elbow bends: the whole elbow on the page and under the switches, and
      // the limbs, the tool and the rail off the title first; then the rod about 0.7u out, the carriage near where it came in,
      // and the lower elbow, so from the bar the arm drops into the page and back up.
      let best = { cost: Infinity, r: 0, s: S, e: S, w: S };
      const stops = mount === 'side' ? Math.floor((W - 2 * SHOULDER * u) / (0.1 * u)) : 0;
      for (let k = 0; k <= stops; k++) {
        const s = mount === 'side' ? { x: W - (SHOULDER + 0.1 * k) * u, y: ready.y } : ready;
        const rail = mount === 'side' ? 3 * over(keep, s, { x: W, y: s.y }, 0.25 * u) : 0;
        for (let r = 0.2 * u; r <= 2.6 * u; r += 0.1 * u) {
          const w = { x: at.x, y: at.y + T * u + r };
          const d = Math.hypot(w.x - s.x, w.y - s.y);
          const full = Math.max(0, d - 0.93 * reach) + Math.max(0, 0.15 * reach - d);
          const dd = clamp(d, Math.abs(l1 - l2) + 1e-3, reach - 1e-3);
          const base = Math.atan2(w.y - s.y, w.x - s.x);
          const turn = Math.acos(clamp((l1 * l1 + dd * dd - l2 * l2) / (2 * l1 * dd), -1, 1));
          for (const side of [turn, -turn]) {
            const e = { x: s.x + l1 * Math.cos(base + side), y: s.y + l1 * Math.sin(base + side) };
            const past = Math.max(0, SIDES * u - e.x, e.x + SIDES * u - W) + Math.max(0, at.y + SWELL * u - e.y) + full;
            // The heel, out behind the elbow, counts too.
            const heel = { x: e.x + ((e.x - w.x) / l2) * 0.5 * u, y: e.y + ((e.y - w.y) / l2) * 0.5 * u };
            const hid = keep.length
              ? rail +
                over(keep, s, e, 0.5 * u) +
                over(keep, e, w, 0.3 * u) +
                over(keep, e, heel, 0.35 * u) +
                over(keep, w, { x: w.x, y: w.y - T * u }, 0.3 * u) +
                over(keep, w, at, 0.1 * u)
              : 0;
            const cost = (20 * (past + hid) + Math.abs(r - 0.7 * u) + 0.4 * Math.abs(ready.x - s.x) - 0.3 * e.y) / u;
            if (cost < best.cost) best = { cost, r, s, e, w };
          }
        }
      }
      const { r, s, e, w } = best;
      const a0 = Math.atan2(e.y - s.y, e.x - s.x);
      const a1 = Math.atan2(w.y - e.y, w.x - e.x);
      const to = [a0, a1 - a0, UP - a1].map((v, i) => near(REST[i]!, v));
      way = plan(to, s, at.y - 20, keep, H);
      await swing(PACE.reach, true);
      // It gives once past its stop and comes back, the forearm and the tool most.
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

    rod(len, load = 0) {
      // Under load the joints give a little, the arm sinks, and the rod stays against the switch.
      rodLen = len;
      const at = tip();
      const held = q;
      const a = pose(held).a;
      q = held.map((v, i) => v + GIVE[i]! * load * Math.sign(Math.cos(a[i]!)));
      rodLen += Math.max(0, tip().y - at.y);
      draw();
      q = held;
      return at;
    },

    async back() {
      rodLen = 0;
      await swing(PACE.fold, false);
      await tween(PACE.lift, (t) => {
        const k = servo(t);
        S = { x: ready.x + (parked.x - ready.x) * k, y: ready.y + (parked.y - ready.y) * k };
        draw();
      });
    },
  };
}
