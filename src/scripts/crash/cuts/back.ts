// The patch (DESIGN.md "Tear into the bugs", "C, smoother"): after the game, the way in played back. The owner: "a
// transition from the bug game back to blue screen since the immediate cut feels too sudden", picking "the way in,
// reversed"; then "make it generate a non-glitchy blue-screen instead of the glitchy one". The bugs the player fixed
// come back (each one's burst runs backwards into it), and with the ones still loose they spread out along the top of
// the screen, a lane each, and come down it, pulling a clean blue screen (as it was before it tore) back down behind
// them like blinds; then they run along the foot back into the culprit's frame, one behind the other, the way they
// came out. The blue screen is whole, with no tear left in it, and lift() hands it back to the blue screen itself.
import type { Stage } from '../cut';
import type { Torn } from './tear';
import { bow, ease, scene, size, span, type Spot } from './chew';
import { canvasOf, frames, hash } from './kit';

/** Shares of the patch: a fixed bug's burst runs back into it in BURST, from when its turn comes; a bug goes up to
 *  the top of its lane in UP and comes down it in DOWN; then the run home along the foot, one HOME behind another. */
const BURST = 0.1;
const UP = 0.13;
const DOWN = 0.34;
const HOME = 0.13;
/** Lanes overlap by this much, so the blinds leave no gap. */
const OVERLAP = 1.4;

interface Plan {
  k: number;
  lane: number;
  at: Spot;
  dead: boolean;
  back: number;
  up: number;
  down: number;
  home: number;
}

/** The bugs patch the blue screen back over the game in T ms, clean (torn.base, as it was before it tore); then it is
 *  on the crash screen's canvas, whole. Whether it ran to its end. */
export async function patch(s: Stage, torn: Torn, T: number): Promise<boolean> {
  const st = s.state;
  if (!st || !s.dots) return false;
  const c = scene(s, torn.base, T, false, torn.frame);
  const { G, sheet, swarm } = c;
  const n = swarm.list.length;
  const lane = G.cols / n;
  // The bugs as the game left them, a lane each in the order they stand across the screen; they come back, and down
  // their lanes, in no order, so each strip of blue comes down on its own, a bug at its foot.
  const order = st.bugs.map((b, k) => ({ k, x: b.x })).sort((a, b) => a.x - b.x);
  const turn = order.map((_, i) => i).sort((a, b) => hash(a * 5.1 + 2) - hash(b * 5.1 + 2));
  const plans: Plan[] = order.map(({ k }, i) => {
    const b = st.bugs[k];
    const dead = !b?.alive;
    const rank = turn.indexOf(i);
    const back = dead ? 0.02 + rank * 0.003 : 0;
    const up = Math.max(back + (dead ? BURST : 0), 0.1 + hash(k * 3.3) * 0.04);
    return { k, lane: i, at: { x: b?.x ?? 0, y: b?.y ?? 0 }, dead, back, up, down: up + UP, home: 0.68 + i * 0.008 };
  });
  // A fixed bug's burst, run backwards on the game's screen: the smoke draws in, and the bug is there.
  const bursts = plans.filter((p) => p.dead).map((p) => ({ p, b: { x: p.at.x + 5, y: p.at.y + 4, t: 1, seed: p.k * 7 + 3 } }));
  const ragged = (k: number, row: number): number => 1 + 0.25 * Math.sin(row * 0.45 + k * 2.1) + 0.12 * Math.sin(row * 1.3 + k);
  s.bugs('hidden');
  for (const p of plans) {
    const bug = swarm.list[p.k];
    if (bug) Object.assign(bug, { x: p.at.x, y: p.at.y, on: !p.dead });
  }
  const done = await frames(T, s, (t) => {
    // The bursts, on the game's screen under the blue.
    st.bursts = bursts.filter(({ p }) => t >= p.back && t < p.back + BURST).map(({ p, b }) => ({ ...b, t: 1 - span(t, p.back, p.back + BURST) }));
    s.bugs('hidden');
    for (const p of plans) {
      const bug = swarm.list[p.k];
      if (!bug) continue;
      const { w, h } = size(bug.kind);
      if (p.dead && t >= p.back + BURST) bug.on = true;
      const cx = (p.lane + 0.5) * lane;
      const top: Spot = { x: cx - w / 2, y: -h / 2 };
      const foot: Spot = { x: cx - w / 2, y: G.rows - h - 1 };
      if (t < p.up) continue;
      if (t < p.down) {
        const e = ease.inOut(span(t, p.up, p.down));
        Object.assign(bug, bow(p.at, { x: (p.at.x + top.x) / 2, y: Math.min(p.at.y, top.y) - 6 }, top, e));
        continue;
      }
      if (t < p.down + DOWN) {
        // Down the lane, a little this way and that, the blue coming down behind it to just under it.
        const e = ease.inOut(span(t, p.down, p.down + DOWN));
        const y = top.y + (foot.y - top.y) * e;
        bug.x = top.x + Math.sin(e * 7 + p.k) * lane * 0.18;
        bug.y = y;
        const reach = Math.min(G.rows, Math.ceil(y + h * 0.8));
        for (let row = 0; row < reach; row++) {
          const r = (lane / 2) * OVERLAP * ragged(p.k, row);
          const c0 = Math.max(0, Math.floor(bug.x + w / 2 - r));
          const c1 = Math.min(G.cols - 1, Math.ceil(bug.x + w / 2 + r));
          for (let col = c0; col <= c1; col++) sheet.put(row * G.cols + col);
        }
        continue;
      }
      if (t < p.home) {
        Object.assign(bug, foot);
        continue;
      }
      // Home along the foot, into the frame, one behind the other; in the frame it is gone.
      const u = span(t, p.home, p.home + HOME);
      const into = { x: c.from.x - w / 2, y: c.from.y - h / 2 };
      Object.assign(bug, bow(foot, { x: (foot.x + into.x) / 2, y: Math.max(foot.y, into.y) + 2 }, into, ease.inOut(u)));
      bug.on = u < 1;
    }
    // Anything the blinds missed is laid back at the end.
    if (t >= 1) for (let i = 0; i < sheet.all; i++) sheet.put(i);
    sheet.paint();
    swarm.draw(t * (T / 1000));
  });
  if (done) {
    // The blue screen, whole, on the crash screen's canvas, so the game can go from under it.
    const { g, w, h } = canvasOf(s);
    g.drawImage(torn.base.c, 0, 0, w, h);
  }
  st.bursts = [];
  c.gone();
  return done;
}

/** The patched blue screen off the crash screen's canvas: the blue screen itself, the same picture, shows under it. */
export function lift(s: Stage): void {
  const { g, w, h } = canvasOf(s);
  g.clearRect(0, 0, w, h);
  s.fx.hidden = true;
}
