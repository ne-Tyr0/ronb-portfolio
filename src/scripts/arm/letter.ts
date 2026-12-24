// The loose letters (DESIGN.md "The N comes off", "RON as a puzzle"): the letters of RON are only bolted on. The arm takes them
// from the right, each in its own way: the N by its shoulder, the O by its side, the R by its foot, as it stands under the
// arm's own mount. The N takes three goes: twice the claw slips, and it is left a little further off its place; the third time it
// breaks away, and stays in the claw until it is put back or let go of. With its neighbour gone the next stands looser. Here: where the
// claw takes a letter and its way in and out, for a stage, and how the letter lies while it is pulled. The machine that
// does it is rig.ts. Points on a letter are in its own units, a hundredth of its height, from its top left.
import { along, basis, clamp, place, smooth, type Vec } from './math';
import { CLAW, HOLD, WIDE, talon, talonAngle } from './parts';
import { GLYPHS, between } from '../../lib/glyphs';
import type { Cut } from '../loose';
import { VMAX, clearOf, fkq, gripEdges, postures, type Geometry } from './pose';

/** Where a letter sits: its top left corner, px, its height, and where the line of the name under it starts (Infinity: none). */
export interface Seat {
  c: Cut;
  x: number;
  y: number;
  h: number;
  under: number;
}
/** Off its place: how far its right foot has moved, px, and how far it is turned about it, rad. */
export interface Off {
  x: number;
  y: number;
  r: number;
}
export const FLUSH: Off = { x: 0, y: 0, r: 0 };

/** How the claw takes it: pointing along aim, its hold point at `at` (px), on the letter at `on` (its own units). way: the
 *  arm's postures from there straight back out, WAY u apart. */
export interface Take {
  aim: number;
  at: Vec;
  on: Vec;
  way: number[][];
  /** How far the claw is shut on it, and how far open it comes and goes. */
  grip: number;
  open: number;
  /** How far the base leans back into a pull, rad: as far as the stage has room for. */
  lean: number;
}
export const WAY = 0.05;
/** How far the claw stands off before it goes in, u: at least. */
const OUT = 0.36;
const LEANS = [0.14, 0.08, 0.04, -0.06, 0];
/** How far the claw shuts on the N's shoulder. */
const BITE = Math.min(0.62, HOLD.along);

/** The spot on the N's shoulder that faces a claw pointing along aim (degrees): from its peak, over its corner, down its side. */
function shoulder(d: number): Vec {
  const k = clamp((d - 135) / 45, 0, 1);
  const j = clamp((d - 90) / 45, 0, 1);
  return d < 135 ? { x: 56 + 9 * j, y: 1 + 11 * j } : { x: 65 + 5 * k, y: 12 + 26 * k };
}
/** The letters' outlines, ring by ring, in their own units. */
export const ringsOf = (c: Cut): (readonly [number, number])[][] =>
  GLYPHS[c][1].split('Z').filter(Boolean).map((r) => [...r.matchAll(/([\d.]+) ([\d.]+)/g)].map((m) => [Number(m[1]), Number(m[2])] as const));

/** How far (x, y) is from an outline: less than 0 inside it. */
function off(ring: readonly (readonly [number, number])[], x: number, y: number): number {
  let inside = false;
  let least = Infinity;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [x1, y1] = ring[i]!;
    const [x2, y2] = ring[j]!;
    const dx = x2 - x1;
    const dy = y2 - y1;
    if (y1 > y !== y2 > y && x < (dx * (y - y1)) / dy + x1) inside = !inside;
    const t = clamp(((x - x1) * dx + (y - y1) * dy) / (dx * dx + dy * dy), 0, 1);
    least = Math.min(least, (x - x1 - t * dx) ** 2 + (y - y1 - t * dy) ** 2);
  }
  return inside ? -Math.sqrt(least) : Math.sqrt(least);
}
/** The two talons' edges, claw frame, at a grip: STEP_G apart, each worked out once. */
const STEP_G = 0.05;
const jaws = new Map<number, Vec[][]>();
function jawsAt(n: number): Vec[][] {
  let j = jaws.get(n);
  if (!j) {
    j = ([1, -1] as const).map((side) => {
      const { outer, inner } = talon(side, talonAngle(n * STEP_G));
      return [...inner.filter((_, i) => i % 2 === 0 || i > 12), ...outer.filter((_, i) => i % 3 === 1)];
    });
    jaws.set(n, j);
  }
  return j;
}
interface Grasp {
  aim: number;
  on: Vec;
  grip: number;
  open: number;
  /** How well it holds: how much of the letter stands in the talons' way out, in its units, the lesser of the two most. */
  score: number;
}
/** The claw round a letter of size scale (its units to a u), pointing along aim with its hold point at on: it comes in open, touches
 *  nothing on its way, and shuts until a talon meets the letter. null where it does not get in, or holds nothing. beside: the
 *  letter to the left, still on, and how far off it stands. under: where the next line starts: the less of the claw behind it, the better. */
function graspAt(ring: ReturnType<typeof ringsOf>[number], beside: { ring: typeof ring; x: number } | null, scale: number, under: number, aim: number, on: Vec): Grasp | null {
  const c = Math.cos(aim);
  const s = Math.sin(aim);
  const near = (jaw: readonly Vec[], back: number, floor: number, r = ring, dx = 0): number => {
    let least = Infinity;
    for (const p of jaw) {
      const x = (p.x - CLAW.hold) * scale - back;
      const y = p.y * scale;
      least = Math.min(least, off(r, on.x + x * c - y * s + dx, on.y + x * s + y * c));
      if (least < floor) break;
    }
    return least;
  };
  const free = (n: number, back: number, touch: number): boolean =>
    jawsAt(n).every((j) => near(j, back, touch) >= touch && (!beside || back > 40 || near(j, back, 1, beside.ring, beside.x) >= 1));
  if (near([{ x: CLAW.yoke1 + 0.06, y: 0 }], 0, 3) < 3) return null;
  const wide = Math.round(WIDE / STEP_G);
  // As little open as gets it in.
  let open = 0;
  while (!free(open, 0, -0.4)) if (--open < wide) return null;
  const comes = (n: number): boolean => {
    for (let back = 0.12 * scale; back <= 0.9 * scale; back += 0.12 * scale) if (!free(n, back, -0.4)) return false;
    return true;
  };
  while (!comes(open)) if (--open < wide) return null;
  let n = open;
  while (n < 20 && free(n + 1, 0, -1)) n++;
  const gaps = jawsAt(n).map((j) => near(j, 0, -9));
  if (Math.max(...gaps) > 3.5) return null;
  const hooks = jawsAt(n).map((j, i) => clamp(gaps[i]! - near(j, 6, -9), 0, 6));
  const score = 1.5 * Math.min(...hooks) + Math.max(...hooks) - Math.max(...gaps, 0);
  let deep = 0;
  for (const back of [0, 0.5 * scale]) for (const p of jawsAt(n).flat()) deep = Math.max(deep, on.y + ((p.x - CLAW.hold) * scale - back) * s + p.y * scale * c - under);
  return { aim, on, grip: n * STEP_G, open: Math.max(wide, Math.min(open, n - 2)) * STEP_G, score: score - 0.25 * deep };
}
const worked = new Map<string, Grasp[]>();
/** The ways round the O or the R there are to be tried, degrees. */
const ROUND = [140, 150, 160, 170, 180, 190, 200, 210, 220];
/** Every way to have the O or the R in both talons with the claw pointing along d, worked out once for a size. */
function round({ c, y, h, under: next }: Seat, u: number, d: number): Grasp[] {
  const scale = (100 * u) / h;
  const under = ((next - y) * 100) / h;
  const key = `${c}${scale.toFixed(1)} ${under.toFixed(0)} ${d}`;
  let all = worked.get(key);
  if (!all) {
    const ring = ringsOf(c)[0]!;
    const { beside, spots } = KINDS[c];
    const by = beside && { ring: ringsOf(beside.c)[0]!, x: beside.x };
    all = spots.map((on) => graspAt(ring, by, scale, under, (d * Math.PI) / 180, on)).filter((v) => v !== null);
    worked.set(key, all);
  }
  return all;
}
/** Work some of that out ahead of time, a few milliseconds of it. True once it is all done. */
export function ready(seat: Seat, u: number): boolean {
  if (seat.c === 'N') return true;
  const n = worked.size;
  return ROUND.every((d) => (round(seat, u, d), worked.size === n));
}
/** Every way to have the letter in both talons, the firmest first. */
function grasps(seat: Seat, u: number): Grasp[] {
  if (seat.c === 'N') {
    const [likes, from, to] = [140, 95, 205];
    return Array.from({ length: (to - from) / 5 + 1 }, (_, i) => from + i * 5)
      .sort((a, b) => Math.abs(a - likes) - Math.abs(b - likes))
      .map((d) => ({ aim: (d * Math.PI) / 180, on: shoulder(d), grip: BITE, open: 0, score: 0 }));
  }
  return ROUND.flatMap((d) => round(seat, u, d)).sort((a, b) => b.score - a.score);
}
interface Go {
  /** How long it takes, s, how far it gets the letter and how far off it is left, in the letter's units. */
  t: number;
  far: number;
  left: number;
}
interface Kind {
  /** Its width: it is prised round its right foot, (w, 100). */
  w: number;
  goes: readonly Go[];
  /** Where the claw's hold point may be on it, for the claw to be tried round it; and what stands to its left, so far off. */
  spots: readonly Vec[];
  beside: { c: Cut; x: number } | null;
  /** How far out it may have to back, u: past what is still standing, for the arm's map ends there. */
  out: number;
}
const grid = (xs: readonly number[], ys: readonly number[]): Vec[] => xs.flatMap((x) => ys.map((y) => ({ x, y })));
/** The O's place from the R's, in units (lib/glyphs.ts). */
const BESIDE = GLYPHS.R[0] + between('R', 'O');
export const KINDS: Record<Cut, Kind> = {
  N: {
    w: 70,
    goes: [
      { t: 1.05, far: 2.6, left: 0.9 },
      { t: 1.4, far: 6, left: 3 },
      { t: 1.75, far: 9, left: 0 },
    ],
    spots: [],
    beside: null,
    out: 0.95,
  },
  O: {
    w: 72,
    goes: [
      { t: 1.25, far: 4.5, left: 2.2 },
      { t: 1.6, far: 8, left: 0 },
    ],
    spots: grid([38, 44, 50, 58, 66, 74, 82, 88], [28, 34, 40, 46, 50, 54, 60, 66]),
    beside: { c: 'R', x: BESIDE },
    out: 2,
  },
  R: {
    w: 80,
    goes: [{ t: 1.8, far: 9, left: 0 }],
    spots: grid([46, 52, 58, 64, 70, 76, 82, 88], [46, 52, 58, 64, 70, 76]),
    beside: null,
    out: 2.6,
  },
};
/** Once it has been off, one pull has it off again. */
const LOOSE: Go = { t: 0.55, far: 5, left: 0 };
/** The next go at a letter that has had n. */
export const goOf = (c: Cut, n: number): Go => KINDS[c].goes[n] ?? LOOSE;
/** How far off its place n goes have left it, in its units. */
export const leftBy = (c: Cut, n: number): number => (n > 0 && n < KINDS[c].goes.length ? KINDS[c].goes[n - 1]!.left : 0);

/** The best way to take a letter on this stage, or null where the arm has none. from: the posture the
 *  arm's map has for a place, null where it does not get there: the way out ends as near one as it can. */
export function takeOf(g: Geometry, seat: Seat, from: (p: Vec) => readonly number[] | null): Take | null {
  // In the letter's place the claw is where the block is: the block only counts where the way ends.
  const open: Geometry = { ...g, block: null };
  const k = seat.h / 100;
  const { out } = KINDS[seat.c];
  for (const { aim, on, grip, open: wide } of grasps(seat, g.u)) {
    const edges = gripEdges(wide);
    const at = { x: seat.x + on.x * k, y: seat.y + on.y * k };
    interface Node {
      q: number[];
      cost: number;
      from: Node | null;
    }
    let row: Node[] = [];
    for (let i = 0; i * WAY <= out; i++) {
      const p = along(at, -i * WAY * g.u, aim);
      const next: Node[] = [];
      for (const q of postures(g, p, aim, 0.05)) {
        if (!clearOf(open, fkq(g, q), 0.01, 0, seat.c === 'N' ? undefined : edges)) continue;
        let back: Node | null = null;
        let cost = i ? Infinity : 0;
        for (const r of row) {
          const d = Math.max(...q.map((v, n) => Math.abs(v - r.q[n]!) / VMAX[n]!));
          if (d < 0.12 && r.cost + d * d < cost) {
            cost = r.cost + d * d;
            back = r;
          }
        }
        if (cost < Infinity) next.push({ q, cost, from: back });
      }
      if (!next.length) break;
      row = next;
      const map = i * WAY < OUT ? null : from(p);
      if (!map) continue;
      const clear = row.filter((r) => clearOf(g, fkq(g, r.q), 0));
      if (!clear.length) continue;
      const way: number[][] = [];
      const far = (r: Node): number => r.cost + 0.02 * Math.max(...r.q.map((v, n) => Math.abs(v - map[n]!) / VMAX[n]!)) ** 2;
      let n: Node | null = clear.reduce((m, r) => (far(r) < far(m) ? r : m));
      for (; n; n = n.from) way.unshift(n.q);
      return { aim, at, on, way, grip, open: wide, lean: LEANS.find((l) => leans(open, at, aim, way[0]!, l)) ?? 0 };
    }
  }
  return null;
}
/** Whether the base can lean by l with the claw where it is. */
const leans = (g: Geometry, at: Vec, aim: number, q: readonly number[], l: number): boolean =>
  postures(g, at, aim, 0.02).some((p) => Math.abs(p[0]! - (q[0]! + l)) < 0.011 && clearOf(g, fkq(g, p), 0));

/** How far a pull has got the letter, t (0 to 1) into it: it takes the strain, gives a little, sticks, and gives again. */
export const heave = (t: number): number => 0.5 * smooth(0.12, 0.42, t) + 0.5 * smooth(0.6, 1, t);
/** How hard it bears on the arm then: on early, and hardest at the end. */
export const strain = (t: number): number => 0.7 * smooth(0, 0.2, t) + 0.3 * smooth(0.5, 0.95, t);

/** How a letter lies, d of its units pulled along the way the claw backs out. By its shoulder, what goes sideways turns it about
 *  its foot and what goes up lifts it; held round, it goes with the claw, dragging its foot a little. */
export function pried(seat: Seat, take: Take, d: number): Off {
  const k = seat.h / 100;
  const side = -d * Math.cos(take.aim);
  if (seat.c !== 'N') return { x: side * k, y: -d * k * Math.sin(take.aim), r: side / 300 };
  return { x: 0, y: -d * k * Math.max(0, Math.sin(take.aim)) * 0.6, r: side / Math.max(40, 100 - take.on.y) };
}
/** A letter in the claw: the claw's hold point at p, pointing along a. Its place, as an Off. */
export function inClaw(seat: Seat, take: Take, p: Vec, a: number): Off {
  const k = seat.h / 100;
  const { w } = KINDS[seat.c];
  const r = a - take.aim;
  const foot = place(basis(p, r, k), w - take.on.x, 100 - take.on.y);
  return { x: foot.x - (seat.x + w * k), y: foot.y - (seat.y + 100 * k), r };
}
/** Where a letter's corners are, px, lying at `at`. */
export function cornersOf(seat: Seat, at: Off): Vec[] {
  const k = seat.h / 100;
  const { w } = KINDS[seat.c];
  const b = basis({ x: seat.x + w * k + at.x, y: seat.y + 100 * k + at.y }, at.r, k);
  return ringsOf(seat.c)[0]!.map(([x, y]) => place(b, x - w, y - 100));
}
/** How it is held where nothing moves (still mode). */
export const plainTake = (seat: Seat, u: number): Take => {
  const { aim, on, grip, open } = grasps(seat, u)[0]!;
  return { aim, at: { x: 0, y: 0 }, on, way: [], grip, open, lean: 0 };
};
