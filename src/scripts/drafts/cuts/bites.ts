// Draft H, big bites (/drafts/crash/, DESIGN.md "Tear into the bugs"): the bugs eat the torn blue screen like a
// cookie, from its edge in, a big round bite at a time with tooth marks round its rim, until none of it is left (the
// owner: "affect the entire blue screen", no drop). The bites are planned before the first one: each is the bite at
// the edge of what is left that takes most of it, and when the big bites would only take slivers, smaller bites take
// those. Each bite goes to the bug that can be there soonest: it comes out of the frame, or from its last bite, its
// jaws go, and the bite is gone, its crumbs thrown and falling. After its last bite each bug flies up into its place,
// so the formation fills as the screen goes.
import { time } from '../../tokens';
import type { Cut } from '../../crash/cut';
import { cut as crt } from '../../crash/cuts/crt';
import { bow, ease, land, scene, size, span, type Spot } from '../../crash/cuts/chew';
import { frames, hash, snapBsod } from '../../crash/cuts/kit';
import type { Grid } from '../../crash/dots';

/** A screen's height falls in this share of the cut (the crumbs). The bugs come out one OUT after another; the bites
 *  are spread from FIRST to LAST; a bug's jaws go for JAWS before it bites; it flies to the formation in FLY. The big
 *  bites, all told, cover the screen COVER times over, with TEETH tooth marks round a bite, TOOTH deep (a share of its
 *  radius); a nibble is NIBBLE of a big bite across. CRUMBS of a bite's cells are thrown, at up to THROW px a second. */
const FALL = 0.22;
const OUT = 0.012;
const FIRST = 0.06;
const LAST = 0.76;
const JAWS = 0.03;
const FLY = 0.16;
const COVER = 1.25;
const BIG = 48;
const TEETH = 11;
const TOOTH = 0.09;
const NIBBLE = 0.5;
const CRUMBS = 0.035;
const THROW = 170;
/** At most this many bites; the last takes what is left. Each bite is the best of TRIES places on the edge. */
const MOST = 200;
const TRIES = 32;

interface Bite {
  x: number;
  y: number;
  cells: number[];
  at: number;
  done: boolean;
}
type Leg = { kind: 'fly'; a: number; b: number; from: Spot; to: Spot } | { kind: 'jaws'; a: number; b: number; to: Spot };

/** The cells within a bite of radius r of its middle cell, tooth marks round the rim: offsets, cells. */
function stencil(r: number): [number, number][] {
  const out: [number, number][] = [];
  const R = Math.ceil(r * (1 + TOOTH));
  for (let dy = -R; dy <= R; dy++) {
    for (let dx = -R; dx <= R; dx++) {
      const lim = r * (1 + TOOTH * (0.5 + 0.5 * Math.cos(Math.atan2(dy, dx) * TEETH)));
      if (dx * dx + dy * dy <= lim * lim) out.push([dx, dy]);
    }
  }
  return out;
}

/** The bites that eat the whole screen, in order: each at the edge of what is left, where it takes most. The edge is
 *  kept as it goes (the screen's rim at first, then what each bite bares), so no bite looks over the whole screen. */
function plan(G: Grid): { x: number; y: number; cells: number[] }[] {
  const { cols, rows } = G;
  const all = cols * rows;
  const whole = new Uint8Array(all).fill(1);
  const onEdge = new Uint8Array(all);
  let edge: number[] = [];
  let stale = 0;
  const mark = (i: number): void => {
    if (!whole[i] || onEdge[i]) return;
    onEdge[i] = 1;
    edge.push(i);
  };
  for (let x = 0; x < cols; x++) {
    mark(x);
    mark((rows - 1) * cols + x);
  }
  for (let y = 0; y < rows; y++) {
    mark(y * cols);
    mark(y * cols + cols - 1);
  }
  let left = all;
  const R = Math.sqrt((all * COVER) / BIG / Math.PI);
  const big = stencil(R);
  const small = stencil(Math.max(2.5, R * NIBBLE));
  // A bite's worth is judged on a third of its cells.
  const thin = (st: [number, number][]): [number, number][] => st.filter((_, q) => q % 3 === 0);
  const tests = new Map([
    [big, thin(big)],
    [small, thin(small)],
  ]);
  let use = big;
  const count = (c: number, r: number, st: [number, number][]): number => {
    let n = 0;
    for (const [dx, dy] of st) {
      const x = c + dx;
      const y = r + dy;
      if (x >= 0 && y >= 0 && x < cols && y < rows && whole[y * cols + x]) n++;
    }
    return n;
  };
  const out: { x: number; y: number; cells: number[] }[] = [];
  while (left > 0) {
    if (stale > edge.length / 2) {
      edge = edge.filter((i) => whole[i]);
      stale = 0;
    }
    if (out.length >= MOST - 1 || !edge.length) {
      // The last bite: what is left.
      const cells: number[] = [];
      for (let i = 0; i < all; i++) if (whole[i]) cells.push(i);
      const m = cells[Math.floor(cells.length / 2)] ?? 0;
      out.push({ x: (m % cols) + 0.5, y: Math.floor(m / cols) + 0.5, cells });
      break;
    }
    if (use === big && left < all * 0.06) use = small;
    const test = tests.get(use) ?? use;
    let best = -1;
    let at = -1;
    for (let j = 0; j < TRIES; j++) {
      const i = edge[Math.floor(hash(out.length * 13.7 + j * 7.1) * edge.length)] ?? 0;
      if (!whole[i]) continue;
      const n = count(i % cols, Math.floor(i / cols), test);
      if (n > best) {
        best = n;
        at = i;
      }
    }
    if (at < 0) {
      // Every try fell on an eaten cell: clear those out and try again.
      stale = edge.length;
      continue;
    }
    // Big bites that would only take slivers: smaller bites from here on.
    if (use === big && best < test.length * 0.3) {
      use = small;
      continue;
    }
    const c = at % cols;
    const r = Math.floor(at / cols);
    const cells: number[] = [];
    for (const [dx, dy] of use) {
      const x = c + dx;
      const y = r + dy;
      if (x < 0 || y < 0 || x >= cols || y >= rows) continue;
      const i = y * cols + x;
      if (!whole[i]) continue;
      whole[i] = 0;
      if (onEdge[i]) stale++;
      cells.push(i);
    }
    for (const i of cells) {
      const x = i % cols;
      if (x > 0) mark(i - 1);
      if (x < cols - 1) mark(i + 1);
      if (i >= cols) mark(i - cols);
      if (i < all - cols) mark(i + cols);
    }
    left -= cells.length;
    out.push({ x: c + 0.5, y: r + 0.5, cells });
  }
  return out;
}

export const cut: Cut = {
  ...crt,
  async into(s, from) {
    if (!s.dots || !s.state) return;
    const T = time('--crash-cut');
    const pic = from?.pic ?? snapBsod(s);
    const c = scene(s, pic, T * FALL);
    const { G, sheet, debris, swarm, to } = c;
    const n = swarm.list.length;
    const planned = plan(G);
    const N = planned.length;
    // Each bite to the bug that can be there soonest: out of the frame in its turn, or from its last bite.
    const free = swarm.list.map((_, k) => 0.03 + k * OUT);
    const pos: Spot[] = swarm.list.map(() => ({ x: c.from.x, y: c.from.y }));
    const legs: Leg[][] = swarm.list.map(() => []);
    const fly = (a: Spot, b: Spot): number => 0.025 + (Math.hypot(a.x - b.x, a.y - b.y) / G.cols) * 0.07;
    const bites: Bite[] = planned.map((p, j) => {
      const start = FIRST + ((LAST - FIRST) * j) / Math.max(1, N - 1);
      let k = 0;
      let soon = Infinity;
      for (let q = 0; q < n; q++) {
        const at = Math.max((free[q] ?? 0) + fly(pos[q] ?? p, p) + JAWS, start);
        if (at < soon - 1e-6 || (Math.abs(at - soon) < 1e-6 && Math.hypot((pos[q]?.x ?? 0) - p.x, (pos[q]?.y ?? 0) - p.y) < Math.hypot((pos[k]?.x ?? 0) - p.x, (pos[k]?.y ?? 0) - p.y))) {
          soon = at;
          k = q;
        }
      }
      const { w, h } = size(swarm.list[k]?.kind ?? 'beetle');
      const a = pos[k] ?? p;
      const ft = fly(a, p);
      const spot = { x: p.x - w / 2, y: p.y - h / 2 };
      legs[k]?.push({ kind: 'fly', a: soon - JAWS - ft, b: soon - JAWS, from: { x: a.x - w / 2, y: a.y - h / 2 }, to: spot }, { kind: 'jaws', a: soon - JAWS, b: soon, to: spot });
      free[k] = soon;
      pos[k] = { x: p.x, y: p.y };
      return { ...p, at: soon, done: false };
    });
    // Up into the formation after its last bite (a bug with none goes straight there from the frame).
    const homeAt = free.map((f) => Math.min(f, 1 - FLY));
    const homeFrom: Spot[] = swarm.list.map((b, k) => {
      const { w, h } = size(b.kind);
      return { x: (pos[k]?.x ?? 0) - w / 2, y: (pos[k]?.y ?? 0) - h / 2 };
    });
    const order = bites.map((_, j) => j).sort((a, b) => (bites[a]?.at ?? 0) - (bites[b]?.at ?? 0));
    let next = 0;
    s.bugs('hidden');
    const done = await frames(T, s, (t, dt) => {
      // The bites whose time has come: gone at once, some of each thrown as crumbs.
      while (next < order.length && (bites[order[next] ?? 0]?.at ?? 2) <= t) {
        const b = bites[order[next] ?? 0];
        next++;
        if (!b || b.done) continue;
        b.done = true;
        for (const i of b.cells) {
          if (!sheet.eat(i) || hash(i * 1.37) >= CRUMBS) continue;
          const x = (i % G.cols) + 0.5 - b.x;
          const y = Math.floor(i / G.cols) + 0.5 - b.y;
          const d = Math.hypot(x, y) || 1;
          const sp = THROW * (0.3 + hash(i * 2.9) * 0.7);
          debris.crumb(G.ox + (i % G.cols) * G.pitch, G.oy + Math.floor(i / G.cols) * G.pitch, (x / d) * sp, (y / d) * sp - 60);
        }
      }
      swarm.list.forEach((bug, k) => {
        const mine = legs[k] ?? [];
        const home = homeAt[k] ?? 1;
        const first = mine[0]?.a ?? home;
        bug.on = t >= first;
        if (!bug.on) {
          const { w, h } = size(bug.kind);
          Object.assign(bug, { x: c.from.x - w / 2, y: c.from.y - h / 2 });
          return;
        }
        if (t >= home) {
          const goal = to[k] ?? { x: 0, y: 0 };
          const a = mine.length ? (homeFrom[k] ?? goal) : { x: bug.x, y: bug.y };
          Object.assign(bug, bow(a, { x: (a.x + goal.x) / 2, y: Math.min(a.y, goal.y) - 8 }, goal, ease.inOut(span(t, home, home + FLY))));
          bug.chew = false;
          return;
        }
        const leg = mine.find((l) => t >= l.a && t < l.b);
        if (leg?.kind === 'fly') {
          bug.chew = false;
          Object.assign(bug, bow(leg.from, { x: (leg.from.x + leg.to.x) / 2, y: Math.min(leg.from.y, leg.to.y) - 5 }, leg.to, ease.inOut(span(t, leg.a, leg.b))));
        } else if (leg?.kind === 'jaws') {
          bug.chew = true;
          Object.assign(bug, leg.to);
        } else bug.chew = false;
      });
      sheet.paint();
      debris.step(dt);
      debris.draw();
      swarm.draw((t * T) / 1000);
    });
    await land(s, c, done);
  },
};
