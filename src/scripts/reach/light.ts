// About's way to press a switch (DESIGN.md "Light, glass and a solid"), the owner's idea: light does it. A section's
// solar panel comes down out of the bar under its name; three mirrors come out from the screen's sides on arms of their
// own, joint by joint; the telescope on the floor turns and shines, and its beam goes from mirror to mirror to the panel.
// Its cells fill, and full, it has pressed the switch. Kill's panel hangs behind its guard: the light swings that aside
// first. One clock runs all of it, so it takes the same time on any screen; folded, everything is out of sight.
import { rect, type Pt, type Vec } from '../pen';
import { GUARD, plateOutline } from '../strip/hardware';
import { easing, time } from '../tokens';
import type { Telescope } from '../world/scope';
import { el, penAt, put } from './designs';
import { clamp, near, servo, tween } from './motion';

/** The clock, ms: the panel's way down; when each mirror sets off after the one before and how long it takes; when the
 *  telescope shines; the light's way to the panel; the guard's swing; the cells filling. */
const T = { drop: 760, next: 170, arm: 1180, shine: 1620, travel: 560, guard: 420, charge: 860, fold: 900 } as const;
/** A mirror's arm, u: its links, how far out of the screen's side its shoulder and its mirror stand, how far along the
 *  side one is from the other, and the mirror's face from its pivot. */
const ARM = { l1: 1.45, l2: 1.2, in: 0.32, out: 1.95, along: 1.3, face: 0.22, half: 0.64, away: 2.4 } as const;
const CELLS = [4, 2] as const;
const lerp = (a: number, b: number, k: number): number => a + (b - a) * k;

interface Mirror {
  /** Where the light meets it. */
  at: Vec;
  pose: (k: number) => void;
}
export interface Job {
  /** Where on the screen the switch is, across. */
  x: number;
  /** Kill's: its guard shut ('safe') or already aside ('open'). */
  kill?: string;
  /** The guard is aside. */
  opened?: () => void;
  /** The panel is full. */
  full: () => void;
  /** Whether the trip is still on. */
  on: () => boolean;
}

export async function shine(layer: SVGSVGElement, scope: Telescope, bar: number, job: Job): Promise<void> {
  const [W, H] = [innerWidth, innerHeight];
  const u = clamp(Math.min(W * 0.09, H * 0.105), 34, 104);
  layer.replaceChildren();
  layer.setAttribute('viewBox', `0 0 ${W} ${H}`);
  const light = el('g', layer);
  light.setAttribute('class', 'light');
  const arms = el('g', layer);
  const top = el('g', layer);
  top.setAttribute('class', 'light');
  const out = easing('--ease-out');

  // ---- The way the light goes: the telescope, left, right, left, and up to the panel.
  const from = scope.centre();
  const y1 = clamp(from.y - 0.02 * H, H * 0.55, H - (ARM.along + 0.6) * u);
  const inset = ARM.out * u;
  const stops: Vec[] = [
    { x: inset, y: y1 },
    { x: W - inset, y: y1 - 0.2 * H },
    { x: inset, y: y1 - 0.42 * H },
  ];
  // Kill's is by the screen's edge: no wider than it has room for.
  const pw = Math.min(clamp(u * 1.3, 62, 124), (W - job.x - 4) * 1.75);
  const ph = pw * 0.62;
  const third = stops[2]!;
  const hang = bar + 0.32 * u + ph / 2;
  const tilt = clamp(Math.atan2(job.x - third.x, third.y - hang) * 0.36, -0.42, 0.42);
  const end = { x: job.x - Math.sin(tilt) * ph * 0.2, y: hang + Math.cos(tilt) * ph * 0.2 };
  scope.aim(stops[0]!);
  const lens = scope.muzzle(stops[0]!);
  const path = [lens, ...stops, end];

  // ---- The mirrors.
  const mirrors: Mirror[] = stops.map((at, i) => {
    const side = at.x < W / 2 ? 1 : -1; // which way is in
    // It faces halfway between where the light comes from and where it goes.
    const dir = (p: Vec): Vec => {
      const l = Math.hypot(p.x - at.x, p.y - at.y);
      return { x: (p.x - at.x) / l, y: (p.y - at.y) / l };
    };
    const [a, b] = [dir(path[i]!), dir(path[i + 2]!)];
    const face = Math.atan2(a.y + b.y, a.x + b.x);
    const w = { x: at.x - Math.cos(face) * ARM.face * u, y: at.y - Math.sin(face) * ARM.face * u };
    const up = i === 1 ? -1 : 1; // its shoulder over it (-1) or under it: clear of the light, and of the other one's on its side
    const s = { x: side > 0 ? ARM.in * u : W - ARM.in * u, y: w.y + up * ARM.along * u };
    const [l1, l2] = [ARM.l1 * u, ARM.l2 * u];
    const d = clamp(Math.hypot(w.x - s.x, w.y - s.y), Math.abs(l1 - l2) + 1, l1 + l2 - 1);
    const base = Math.atan2(w.y - s.y, w.x - s.x);
    const turn = Math.acos(clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1));
    // The elbow out over the page, the way an arm reaches down or up to a thing.
    const a0 = base + side * up * turn;
    const e = { x: s.x + l1 * Math.cos(a0), y: s.y + l1 * Math.sin(a0) };
    const a1 = Math.atan2(w.y - e.y, w.x - e.x);
    // Folded: the upper arm along the screen's side, the forearm back on it, the mirror flat to them.
    const f0 = near(a0, (up * Math.PI) / 2);
    const f1 = near(a1, (-up * Math.PI) / 2);
    const f2 = near(face, side > 0 ? 0 : Math.PI);

    const p = penAt(8101 + i * 7, `m${i}`, side > 0 ? 0 : Math.PI);
    const by = (pts: readonly Pt[]): Pt[] => pts.map(([x, y]) => [x * u, y * u]);
    const mount = el('g', arms);
    const upper = el('g', arms);
    const fore = el('g', arms);
    const head = el('g', arms);
    mount.innerHTML =
      p.part(by(rect(-4, -0.36, -0.3, 0.36)), 1.1) + p.hatch(by(rect(-4, 0.1, -0.3, 0.36))) + p.part(by(rect(-0.32, -0.56, -0.16, 0.56)), 1.1) + p.hatch(by(rect(-0.32, -0.56, -0.16, 0.56)));
    upper.innerHTML =
      p.part(by([[0, -0.19], [ARM.l1, -0.14], [ARM.l1, 0.14], [0, 0.19]]), 1.1) + p.hatch(by([[0.36, 0], [1.2, 0], [1.2, 0.14], [0.36, 0.17]])) + p.housing(0.33 * u, 0.25 * u, 0.16 * u, 6);
    fore.innerHTML =
      p.part(by([[0, -0.12], [0.5, -0.1], [ARM.l2, -0.08], [ARM.l2, 0.08], [0.5, 0.1], [0, 0.12]])) +
      p.part(by(rect(0.46, -0.17, 0.86, 0.17)), 1.05) + p.hatch(by(rect(0.46, 0.04, 0.86, 0.17)), 0) + p.housing(0.27 * u, 0.2 * u, 0.13 * u, 6);
    // The mirror: a glass in a frame on a fork, its back hatched.
    head.innerHTML =
      p.part(by([[0, -0.1], [0.12, -0.2], [0.12, 0.2], [0, 0.1]])) +
      p.part(by(rect(0.09, -ARM.half, ARM.face, ARM.half)), 1.1) + p.hatch(by(rect(0.09, -ARM.half, ARM.face - 0.05, ARM.half))) +
      p.part(by(rect(0.05, -ARM.half - 0.06, ARM.face + 0.03, -ARM.half + 0.06))) + p.part(by(rect(0.05, ARM.half - 0.06, ARM.face + 0.03, ARM.half + 0.06))) +
      p.line(by([[ARM.face, -ARM.half + 0.06], [ARM.face, ARM.half - 0.06]]), 2, 0) + p.disc(0, 0, 0.12 * u);
    return {
      at,
      pose(k) {
        // In from the side first, then joint after joint, the mirror last.
        const j = (off: number, span: number): number => servo((k - off) / span);
        const x = s.x - side * ARM.away * u * (1 - j(0, 0.5));
        const q0 = lerp(f0, a0, j(0.2, 0.58));
        const q1 = lerp(f1, a1, j(0.3, 0.6));
        const e = { x: x + l1 * Math.cos(q0), y: s.y + l1 * Math.sin(q0) };
        put(mount, { x, y: s.y }, side > 0 ? 0 : Math.PI);
        put(upper, { x, y: s.y }, q0);
        put(fore, e, q1);
        put(head, { x: e.x + l2 * Math.cos(q1), y: e.y + l2 * Math.sin(q1) }, lerp(f2, face, j(0.46, 0.54)));
      },
    };
  });

  // ---- The panel, on its post out of the bar.
  const panel = el('g', arms);
  const post = el('g', panel);
  const board = el('g', panel);
  const p = penAt(8201, 'sp', 0);
  post.innerHTML = p.part(rect(-0.07 * u, -H, 0.07 * u, 0), 1) + p.hatch(rect(0.01 * u, -H * 0.5, 0.07 * u, 0));
  const [nx, ny] = CELLS;
  const [cw, ch] = [(pw - 10) / nx, (ph - 10) / ny];
  board.innerHTML = p.part(rect(-pw / 2, -ph / 2, pw / 2, ph / 2), 1.15);
  const cells: SVGRectElement[] = [];
  for (let n = 0; n < nx * ny; n++) {
    const r = el('rect', board);
    r.setAttribute('class', 'cell');
    r.setAttribute('x', String(-pw / 2 + 6 + (n % nx) * cw));
    r.setAttribute('y', String(-ph / 2 + 6 + Math.floor(n / nx) * ch));
    r.setAttribute('width', String(cw - 2));
    r.setAttribute('height', String(ch - 2));
    cells.push(r);
  }
  el('g', board).innerHTML = p.disc(0, -ph / 2, 0.11 * u);
  // Kill's guard: the same plate as on its switch, over the cells.
  let plate: SVGGElement | null = null;
  const gk = (ph * 1.06) / (GUARD.L + GUARD.R);
  if (job.kill) {
    plate = el('g', el('g', board));
    plate.parentElement!.setAttribute('transform', `translate(0 ${-ph / 2})`);
    const o = plateOutline().map(([x, y]): Pt => [x * gk, y * gk]);
    const [r, y] = [GUARD.ring * gk, GUARD.L * gk];
    const disc = Array.from({ length: 24 }, (_, i): Pt => [Math.cos((i / 12) * Math.PI) * r, y + Math.sin((i / 12) * Math.PI) * r]);
    plate.innerHTML = p.cover(o) + p.bands(disc, r * 0.9) + p.loop(0, y, r, 0.9) + p.line([...o, o[0]!], 1.1, 0.4) + p.disc(0, 0, 2.2 * gk, 0.9, 0);
  }
  const guard = (a: number): void => plate?.setAttribute('transform', `rotate(${((a * 180) / Math.PI).toFixed(2)})`);
  const hidden = -(ph + 0.9 * u);
  const lower = (k: number): void => {
    post.setAttribute('transform', `translate(${job.x.toFixed(1)} ${lerp(hidden, hang, k).toFixed(1)})`);
    put(board, { x: job.x, y: lerp(hidden, hang, k) }, tilt * servo((k - 0.5) / 0.5));
  };

  // ---- The light: a shaft and its core, and a glint where it turns.
  const shafts = ['wide', 'shaft', 'core'].map((c) => {
    const l = el('polyline', light);
    l.setAttribute('class', c);
    if (c !== 'core') l.style.strokeWidth = `${(c === 'wide' ? 0.62 : 0.27) * u}px`;
    return l;
  });
  const g = 0.34 * u;
  const glints = path.map((at) => {
    const s = el('path', top);
    s.setAttribute('d', `M${-g} 0L-3 -3L0 ${-g}L3 -3L${g} 0L3 3L0 ${g}L-3 3Z`);
    return { at, s };
  });
  const len = path.map((q, i) => (i ? Math.hypot(q.x - path[i - 1]!.x, q.y - path[i - 1]!.y) : 0));
  const sum = len.reduce((a, b) => a + b, 0);
  /** Lit from t0 to t1 of its way (0 to 1). */
  const beam = (t0: number, t1: number): void => {
    const pts: Vec[] = [];
    let d = 0;
    for (let i = 1; i < path.length; i++) {
      const [a, b] = [path[i - 1]!, path[i]!];
      const [k0, k1] = [(t0 * sum - d) / len[i]!, (t1 * sum - d) / len[i]!];
      d += len[i]!;
      if (k1 <= 0 || k0 >= 1) continue;
      const mix = (k: number): Vec => ({ x: lerp(a.x, b.x, k), y: lerp(a.y, b.y, k) });
      if (!pts.length) pts.push(mix(Math.max(0, k0)));
      pts.push(mix(Math.min(1, k1)));
    }
    const s = t1 > t0 ? pts.map((q) => `${q.x.toFixed(1)},${q.y.toFixed(1)}`).join(' ') : '';
    for (const l of shafts) l.setAttribute('points', s);
    d = 0;
    glints.forEach(({ at, s }, i) => {
      d += len[i]!;
      const on = t1 > t0 && d / sum <= t1 && d / sum >= t0;
      const k = on ? out(clamp(((t1 - d / sum) * T.travel) / 130 + (t1 >= 1 ? 1 : 0), 0, 1)) : 0;
      s.setAttribute('transform', `translate(${at.x.toFixed(1)} ${at.y.toFixed(1)}) scale(${k.toFixed(3)})`);
    });
  };
  const fill = (k: number): void => cells.forEach((c, i) => c.toggleAttribute('data-full', k * cells.length > ((i * 3) % cells.length) + 0.5));

  // ---- The clock.
  const shut = job.kill === 'safe';
  const hit = T.shine + T.travel;
  const go = hit + (shut ? T.guard : 0);
  let opened = false;
  guard(job.kill === 'open' ? GUARD.open : 0);
  let locked = false;
  await tween(go + T.charge, (k) => {
    if (!job.on()) return;
    const t = k * (go + T.charge);
    lower(servo(t / T.drop));
    mirrors.forEach((m, i) => m.pose(clamp((t - i * T.next) / T.arm, 0, 1)));
    if (t >= T.shine && !locked) {
      locked = true;
      scope.lock();
    }
    beam(0, clamp((t - T.shine) / T.travel, 0, 1));
    if (shut && t >= hit) {
      const g = clamp((t - hit) / T.guard, 0, 1);
      guard(GUARD.open * (out(g) + 0.05 * Math.sin(g * Math.PI)));
      if (!opened && g > 0.5) {
        opened = true;
        job.opened?.();
      }
    }
    fill((t - go) / T.charge);
  });
  if (!job.on()) return;
  for (const c of cells) c.setAttribute('data-full', '');
  job.full();
  // The light leaves by the way it came in, and all of it goes back out of sight.
  await tween(time('--thud-hold') + T.fold, (k) => {
    if (!job.on()) return;
    const t = k * (time('--thud-hold') + T.fold);
    beam(clamp((t / T.travel) * 1.3, 0, 1), 1);
    const b = clamp((t - 160) / (T.fold - 160), 0, 1);
    mirrors.forEach((m) => m.pose(1 - b));
    lower(1 - servo((t - 260) / (T.fold - 260)));
  });
  if (!job.on()) return;
  layer.replaceChildren();
  scope.free();
}
