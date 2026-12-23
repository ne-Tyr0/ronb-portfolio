// The robot arm's rod: how it presses what the claw cannot reach (the switches along the top of the page).
import { CLAW_EDGE, colliders } from './parts';
import { clamp, gap, wrap, type Vec } from './math';
import { type Geometry, fkq, edgeAt, clearOf, guard, postures } from './pose';
import type { Field } from './field';

// The rod: a telescoping rod that slides out of the claw's centre, along its axis, to press what the claw cannot reach
// (the switches along the top of the page). Its tip, in u past the hold point, the most it reaches (in, it is inside
// the yoke: ROD_IN in parts.ts). The nearest the claw comes to a switch before the rod takes over; how fast it goes
// out and back, u/s; how far out the arm starts to turn into its aimed posture; how far from straight up it may come
// at a switch, and how much a slant counts against a plan, against a longer rod (u per rad); how hard the solver holds
// the aim; the gap kept between the arm and the switches; and how shut the claw is round it.
export const ROD_MAX = 3.6;
const ROD_MIN = 0.12;
export const ROD_OUT = 5.6;
export const ROD_BACK = 4.6;
export const ROD_BLEND = 1.2;
const ROD_CONE = 1.05;
const ROD_SLANT = 1.5;
export const W_AIM = 8;
const ROD_CLEAR = 0.08;
export const ROD_GRIP = 0.55;
// Turning into the aimed posture: the claw glides to the nearest place on the reach map (the stage), then the joints
// turn from the map's posture there to the aimed one, no faster than ROD_TURN rad/s for the joint that turns most,
// within ROD_TURN_MIN..MAX s. How much the turn counts against a plan, u per rad of all the joints together; and the
// farthest the aimed hold point may be from the stage, u.
const ROD_TURN = 2.2;
const ROD_TURN_MIN = 0.22;
const ROD_TURN_MAX = 0.9;
const ROD_SWING = 0.35;
const ROD_STAGE = 1.6;
// The step the rod's length is tried in, u (in threes first, then back over the last in ones).
const ROD_STEP = 0.04;
/** Everything the drawing needs for one moment of the arm. */
/** A box the arm keeps out of (sheet px): the bar along the top and the switches hanging from it. */
export interface Keepout {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}
/** How the arm presses a switch with the rod: where the claw holds still (its hold point), the way it points (the
 *  rod's way), and how far the rod reaches from there to the switch, u. */
/** A switch for the rod to push up (sheet px): the middle of its underside; how far up to push it; boxes the arm
 *  keeps clear of (the bar and the switches; the switch's own box ends at its underside); the most the rod may slant
 *  from straight up (rad; at most ROD_CONE); and how far to either side of the middle the rod may meet the face. */
export interface RodAsk {
  at: Vec;
  travel: number;
  avoid: readonly Keepout[];
  cone?: number;
  span?: number;
}
export interface RodPlan {
  at: Vec;
  aim: number;
  reach: number;
  /** Where the rod first meets the switch, and how far it goes on from there, u. */
  contact: Vec;
  stroke: number;
  /** The arm's posture there, aimed: near the top of the sheet the claw hangs pointing down, so to point the rod up
   *  the arm lifts its forearm and turns its wrist, a posture of its own that it turns into from the stage. */
  q: number[];
  /** Where the claw glides to on the reach map before it turns (at itself, when the map reaches it), and how long
   *  the turn takes, s. */
  stage: Vec;
  turn: number;
}

/** Works out how the rod presses each switch, for one size of the page: its reach map must be built. */
export class Rods {
  /** Plans already worked out, by switch. */
  private readonly plans = new Map<string, RodPlan | null>();

  constructor(
    private readonly g: Geometry,
    private readonly field: Field,
  ) {}

  /** How the rod pushes a switch up: where the claw holds still, turned to aim the rod, with the rod as short as it
   *  can be and as near straight up as it can come; the whole arm clear of the boxes to avoid (the bar and its
   *  switches) and the rod clear of all but its own switch; and a clean way in from where it parks. A slanted rod
   *  still pushes the switch straight up: it meets the switch's face a little to one side, so it slides across the
   *  face as it goes, and goes further to push it as far. Null if there is no way. Worked out once per switch. */
  plan(ask: RodAsk): RodPlan | null {
    const { at: t, avoid } = ask;
    const key = [t.x, t.y, ask.travel, (ask.cone ?? ROD_CONE) * 100, ask.span ?? 0, ...avoid.flatMap((b) => [b.x0, b.y0, b.x1, b.y1])]
      .map(Math.round)
      .join(',');
    let plan = this.plans.get(key);
    if (plan === undefined) {
      plan = this.solve(ask);
      this.plans.set(key, plan);
    }
    return plan;
  }

  private solve({ at: t, travel, avoid, cone = ROD_CONE, span = 0 }: RodAsk): RodPlan | null {
    const { u } = this.g;
    let best: RodPlan | null = null;
    let bestScore = Infinity;
    const devs = [0];
    for (let d = 0.05; d <= Math.min(cone, ROD_CONE) + 1e-9; d += 0.05) devs.push(d, -d);
    const qs = [0, 0, 0, 0];
    for (const dev of devs) {
      // Up at the switch from below, dev off straight up (the page's y runs down); it meets the face to one side.
      const aim = -Math.PI / 2 + dev;
      const ux = Math.cos(aim);
      const uy = Math.sin(aim);
      const contact = { x: t.x - Math.sign(dev) * Math.min((travel * Math.tan(Math.abs(dev))) / 2, span), y: t.y };
      const stroke = travel / Math.cos(dev) / u;
      // A plan with the rod r long, or null.
      const tryRod = (r: number): RodPlan | null => {
        const at = { x: contact.x - ux * r * u, y: contact.y - uy * r * u };
        if (!this.rodClear(at, contact, aim, avoid)) return null;
        // The stage: where the claw can glide to, and from where the arm turns into its aimed posture. (The way in may
        // cross a seam: the turn waits for the joints to settle, so unlike a lever, nothing is pushed off line.)
        const stage = this.field.stage(at, ROD_STAGE * u);
        if (!stage) return null;
        this.field.pose(stage, qs);
        const q = this.aimPose(at, aim, avoid, qs);
        if (!q || !this.turnClear(qs, q)) return null;
        const most = Math.max(...q.map((v, i) => Math.abs(v - qs[i]!)));
        return { at, aim, reach: r, q, contact, stroke, stage, turn: clamp(most / ROD_TURN, ROD_TURN_MIN, ROD_TURN_MAX) };
      };
      // The shortest rod: in coarse steps, then back over the last step in fine ones.
      for (let r = ROD_MIN; r <= ROD_MAX + 1e-9; r += ROD_STEP * 3) {
        if (r + ROD_SLANT * Math.abs(dev) >= bestScore) break;
        let plan = tryRod(r);
        if (!plan) continue;
        for (let f = Math.max(ROD_MIN, r - ROD_STEP * 2); f < r - 1e-9; f += ROD_STEP) {
          const finer = tryRod(f);
          if (finer) {
            plan = finer;
            break;
          }
        }
        // The turn counts against a plan: an aimed posture far from the map's own is a big swing near the switches.
        this.field.pose(plan.stage, qs);
        const swing = plan.q.reduce((sum, v, i) => sum + Math.abs(v - qs[i]!), 0);
        const full = plan.reach + ROD_SLANT * Math.abs(dev) + ROD_SWING * swing;
        if (full < bestScore) {
          best = plan;
          bestScore = full;
        }
        break;
      }
    }
    return best;
  }

  /** Whether the arm, turning joint by joint from posture a to b, keeps every part clear of the bench, the wall, its
   *  base and the top (the page's hardware there) all the way. */
  private turnClear(a: readonly number[], b: readonly number[]): boolean {
    const q = [0, 0, 0, 0];
    for (let s = 1; s < 8; s++) {
      for (let i = 0; i < 4; i++) q[i] = a[i]! + ((b[i]! - a[i]!) * s) / 8;
      if (!clearOf(this.g, fkq(this.g, q), 0.02)) return false;
    }
    return true;
  }

  /** The arm's posture with the claw's hold point at `at`, pointing along aim, worked out directly (see postures): the
   *  one nearest the given posture (the map's own at the stage), so the arm
   *  turns least. Then
   *  its guards; null if that moves it off the spot or off aim, or any part comes near the boxes. */
  private aimPose(at: Vec, aim: number, avoid: readonly Keepout[], natural: readonly number[]): number[] | null {
    const { u } = this.g;
    const air = ROD_CLEAR * u;
    const edges = { low: CLAW_EDGE, high: edgeAt(ROD_GRIP) };
    // Cheapest first; then the guards and the boxes, in that order, until one passes (most never need checking).
    const found = postures(this.g, at, aim).map((q) => ({
      q,
      cost: q.reduce((sum, v, i) => sum + Math.abs(v - natural[i]!) * (i === 0 ? 2 : 1), 0),
    }));
    found.sort((x, y) => x.cost - y.cost);
    for (const { q } of found) {
      // A posture well into the bench, the wall, the base or the top is no use: the guards would move it off the spot.
      if (!clearOf(this.g, fkq(this.g, q), 0.03)) continue;
      guard(this.g, q, edges);
      const k = fkq(this.g, q);
      if (gap(k.tcp, at) > 0.04 * u || Math.abs(wrap(aim - k.a[3]!)) > 0.03) continue;
      const clear = colliders(k.j, k.a, ROD_GRIP, u).every((c) =>
        avoid.every((b) => Math.hypot(Math.max(b.x0 - c.x, 0, c.x - b.x1), Math.max(b.y0 - c.y, 0, c.y - b.y1)) > c.r + air),
      );
      if (clear) return q;
    }
    return null;
  }

  /** Whether the rod, out from `at` to just short of t, keeps off every box (its own switch is the one it ends at). */
  private rodClear(at: Vec, t: Vec, aim: number, avoid: readonly Keepout[]): boolean {
    const { u } = this.g;
    const end = { x: t.x - Math.cos(aim) * 0.1 * u, y: t.y - Math.sin(aim) * 0.1 * u };
    const n = Math.max(2, Math.ceil(gap(at, end) / (0.03 * u)));
    for (let i = 0; i <= n; i++) {
      const p = { x: at.x + ((end.x - at.x) * i) / n, y: at.y + ((end.y - at.y) * i) / n };
      if (avoid.some((b) => p.x > b.x0 - 0.03 * u && p.x < b.x1 + 0.03 * u && p.y > b.y0 - 0.03 * u && p.y < b.y1 + 0.03 * u)) return false;
    }
    return true;
  }
}
