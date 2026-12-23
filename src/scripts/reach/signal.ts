// About's way to press a switch (DESIGN.md "Signal, from a dish"), the owner's pick of four: a dial comes down out of the
// bar under the section's name with a small dish on its foot. That opens and turns to the big one on the floor
// (src/scripts/world/antenna.ts), which sends it waves; each one it catches rocks it and drives the dial's needle up a
// step, against its spring, and at the top the needle hits its stop: that is the switch pressed. Kill's dial hangs behind
// its guard, which the first wave blows aside. One clock runs all of it, so it takes the same time on any screen; folded,
// everything is out of sight.
import { rect, type Pt, type Vec } from '../pen';
import { GUARD, plateOutline } from '../strip/hardware';
import { easing, time } from '../tokens';
import type { Antenna } from '../world/antenna';
import { BOWL, dish, paint, wave } from '../world/dish';
import { el, penAt, put } from './designs';
import { clamp, servo, tween } from './motion';

/** The clock, ms: the dial's way down, the small dish opening and turning, the big one's turn, the first wave, one wave to
 *  the next, a wave's flight, and all of it back. */
const T = { drop: 760, open: 560, turn: 980, send: 1240, next: 270, fly: 520, fold: 820 } as const;
const RINGS = 5;
/** The dial, u, and the needle's way round it, rad from straight down. */
const DIAL = 0.58;
const SWEEP = 2.2;
/** The small dish's rim, u, and how far to a side it looks. */
const DISH = 0.62;
const SIDE = 0.78;
const lerp = (a: number, b: number, k: number): number => a + (b - a) * k;

export interface Job {
  /** Where on the screen the switch is, across. */
  x: number;
  /** Kill's: its guard shut ('safe') or already aside ('open'). */
  kill?: string;
  /** The guard is aside. */
  opened: () => void;
  /** The switch is pressed. */
  full: () => void;
  /** Whether the trip is still on. */
  on: () => boolean;
}

/** From the click until everything is out of sight again. */
export async function signal(layer: SVGSVGElement, antenna: Antenna, bar: number, job: Job): Promise<void> {
  const [W, H] = [innerWidth, innerHeight];
  const u = clamp(Math.min(W * 0.09, H * 0.105), 34, 104);
  layer.replaceChildren();
  layer.setAttribute('viewBox', `0 0 ${W} ${H}`);
  const waves = el('g', layer);
  const g = el('g', layer);
  const R = DIAL * u;
  const out = easing('--ease-out');

  // ---- The dial, on a post out of the bar.
  const post = el('g', g);
  const board = el('g', g);
  const p = penAt(8501, 'dl', 0);
  post.innerHTML = p.part(rect(-0.07 * u, -H, 0.07 * u, 0), 1) + p.hatch(rect(0.01 * u, -H * 0.5, 0.07 * u, 0));
  const y = bar + 0.26 * u + R;
  /** 0 up in the bar, 1 let down. */
  const lower = (k: number): void => {
    const at = { x: job.x, y: lerp(-(R * 2 + 0.9 * u), y, k) };
    put(post, at, 0);
    put(board, at, 0);
  };
  // Where the small dish turns on the dial's foot, and the way from there to the big one.
  const foot: Vec = { x: job.x, y: y + R + 0.26 * u };
  const face = antenna.face(foot);
  const m = face.at;
  const l = Math.hypot(m.x - foot.x, m.y - foot.y) || 1;
  const to = { x: (m.x - foot.x) / l, y: (m.y - foot.y) / l };
  const span = l - (BOWL.hub + BOWL.deep) * DISH * SIDE * u;

  board.innerHTML = p.part(rect(-0.07 * u, R * 0.8, 0.07 * u, R + 0.26 * u), 1) + p.disc(0, 0, R, 1.3);
  const full = el('path', board);
  full.setAttribute('class', 'full');
  const marks = el('g', board);
  const at = (r: number, t: number): Pt => [Math.sin(t) * -r, Math.cos(t) * r];
  // From low on the left, over the top, to low on the right.
  const angle = (k: number): number => Math.PI - SWEEP + SWEEP * 2 * k;
  marks.innerHTML =
    Array.from({ length: RINGS + 1 }, (_, i) => p.line([at(R * 0.66, angle(i / RINGS)), at(R * 0.86, angle(i / RINGS))], i === RINGS ? 2.2 : 1.1, 0)).join('') + p.disc(...at(R * 0.76, angle(1) + 0.2), 0.05 * u, 0.9, 0);
  const needle = el('g', board);
  needle.innerHTML = p.part([[-0.035 * u, -0.1 * u], [0.035 * u, -0.1 * u], [0.012 * u, R * 0.72], [-0.012 * u, R * 0.72]], 1);
  el('g', board).innerHTML = p.disc(0, 0, 0.075 * u, 1);
  /** The needle at k of its way round, the part it has passed filled in. */
  const read = (k: number): void => {
    needle.setAttribute('transform', `rotate(${((angle(k) * 180) / Math.PI).toFixed(2)})`);
    if (k < 0.004) return full.setAttribute('d', '');
    const [x0, y0] = at(R * 0.62, angle(0));
    const [x1, y1] = at(R * 0.62, angle(Math.min(1, k)));
    full.setAttribute('d', `M0 0L${x0.toFixed(1)} ${y0.toFixed(1)}A${(R * 0.62).toFixed(1)} ${(R * 0.62).toFixed(1)} 0 ${SWEEP * 2 * k > Math.PI ? 1 : 0} 1 ${x1.toFixed(1)} ${y1.toFixed(1)}Z`);
  };
  // Kill's guard over it: the same plate as on its switch.
  let plate: SVGGElement | null = null;
  if (job.kill) {
    const k = (R * 2.12) / (GUARD.L + GUARD.R);
    const pin = el('g', board);
    pin.setAttribute('transform', `translate(0 ${-R})`);
    plate = el('g', pin);
    const edge = plateOutline().map(([a, b]): Pt => [a * k, b * k]);
    const [r, mid] = [GUARD.ring * k, GUARD.L * k];
    const disc = Array.from({ length: 24 }, (_, i): Pt => [Math.cos((i / 12) * Math.PI) * r, mid + Math.sin((i / 12) * Math.PI) * r]);
    plate.innerHTML = p.cover(edge) + p.bands(disc, r * 0.9) + p.loop(0, mid, r, 0.9) + p.line([...edge, edge[0]!], 1.1, 0.4) + p.disc(0, 0, 2.2 * k, 0.9, 0);
  }
  /** How far aside it is, 0 to 1. */
  const aside = (k: number): void => {
    const t = clamp(k, 0, 1);
    plate?.setAttribute('transform', `rotate(${((GUARD.open * (out(t) + 0.05 * Math.sin(t * Math.PI)) * 180) / Math.PI).toFixed(2)})`);
  };
  aside(job.kill === 'open' ? 1 : 0);

  // ---- The small dish: the big one's likeness, opening like an umbrella.
  const cup = el('g', g);
  const r2 = DISH * u;
  let drawn = -1;
  const pose = (open: number, down: number, turned: number, back: number): void => {
    const y = foot.y - (1 - down) * (foot.y + 1.6 * u);
    put(cup, { x: foot.x - to.x * back, y: y - to.y * back }, 0);
    if (drawn === open + turned * 2) return;
    drawn = open + turned * 2;
    // From straight down to the way to the big one, and toward you as that is.
    const look = { x: lerp(0, to.x * SIDE, turned), y: lerp(SIDE, to.y * SIDE, turned) };
    paint(cup, dish({ look, r: r2, w: p.w * 0.9, open, rings: 4, panels: 12 }));
  };

  // ---- The waves: rings in the round, up out of the bowl, as wide as it, and closing in on the one that takes them in.
  const rings = Array.from({ length: RINGS }, () => el('path', waves));
  for (const r of rings) r.setAttribute('class', 'ring');
  const deep = face.half * BOWL.deep * Math.hypot(face.look.x, face.look.y);
  const ring = (r: SVGPathElement, k: number): void => {
    if (k <= 0 || k >= 1) return r.setAttribute('d', '');
    const e = lerp(-deep * 0.9, span, k);
    const wide = e < 0 ? face.half * Math.sqrt(1 + e / deep) : lerp(face.half, r2 * 0.8, servo(e / span));
    r.setAttribute('d', wave({ x: m.x - to.x * e, y: m.y - to.y * e }, face.look, wide, lerp(0.09, 0.05, k) * u));
  };

  // ---- The clock.
  const shut = job.kill === 'safe';
  let opened = !shut;
  const land = (i: number): number => T.send + i * T.next + T.fly;
  const end = land(RINGS - 1) + 190;
  void antenna.turn(foot, T.turn);
  const step = (t: number): number => {
    // Each ring's step up, a little past it and back; the last one hard on to the stop.
    let k = 0;
    for (let i = 0; i < RINGS; i++) {
      const f = clamp((t - land(i)) / (i === RINGS - 1 ? 190 : 250), 0, 1);
      k += i === RINGS - 1 ? f * f : servo(f) + 0.22 * Math.sin(f * Math.PI) * f;
    }
    return k / RINGS;
  };
  await tween(end, (k) => {
    if (!job.on()) return;
    const t = k * end;
    const down = servo(t / T.drop);
    lower(down);
    let rock = 0;
    let push = 0;
    for (let i = 0; i < RINGS; i++) {
      const s = T.send + i * T.next;
      ring(rings[i]!, (t - s) / T.fly);
      const h = (t - land(i)) / 240;
      if (h > 0 && h < 1) rock += Math.sin(h * Math.PI) * (1 - h);
      const v = (t - s + 60) / 210;
      if (v > 0 && v < 1) push += Math.sin(v * Math.PI);
    }
    pose(servo((t - T.drop + 180) / T.open), down, servo((t - T.drop + 120) / T.open), rock * 0.16 * u);
    antenna.punch(push);
    read(step(t));
    if (shut) {
      aside((t - land(0)) / 320);
      if (!opened && t > land(0) + 160) {
        opened = true;
        job.opened();
      }
    }
  });
  if (!job.on()) return;
  read(1);
  job.full();
  const hold = time('--thud-hold');
  await tween(hold + T.fold, (k) => {
    if (!job.on()) return;
    const t = k * (hold + T.fold);
    const b = servo((t - hold * 0.6) / 420);
    const up = 1 - servo((t - 240) / (T.fold - 200));
    pose(1 - b, up, 1 - b, 0);
    lower(up);
  });
  if (!job.on()) return;
  layer.replaceChildren();
  antenna.free();
}
