// The robot arm's reach map: for every place on the sheet the claw can reach, the joint angles that reach it.
import { L } from './parts';
import { UP, along, clamp, gap, type Vec } from './math';
import { VMAX, GRAB, type Geometry, toolAngle, restLean, fkq, parkPose, clearOf, ikStep, postures } from './pose';

// The glide never asks a joint for more than SHARE of its top speed, here or a little ahead.
export const SHARE = 0.7;
// The slowest the speed limit takes the glide, u/s.
const CROSS = 1.2;
/** Choosing one posture for each place, of every way to reach it: what leaning the base off its rest and pointing the claw
 *  off its natural way cost, what differing from the places next to it costs, and the passes over the map. */
const LEAN = 0.6;
const ASKEW = 0.15;
const EVEN = 20;
const PASSES = 10;
/** Then the choices, a step apart, are evened out: this many passes. */
const SMOOTH = 30;
/** Room every posture leaves over the elbow, u: moving, the arm runs a little past its postures, and must not hit the
 *  top at speed. */
const HEAD = 0.15;
/** Places whose postures are farther apart than this, rad, are not next to each other: the arm would have to swing. */
const SWING = 0.6;
/** The arm's posture over the sheet, built once per size. Each place the claw can reach holds the joint angles that
 *  reach it: of every way there, the ones that change least from place to place, over the whole map at once, so the
 *  posture changes smoothly as the claw moves and never flips. A place is in reach when the claw gets there exactly, its angle within reason of the natural one,
 *  the elbow up and inside the sheet, and the wrist, claw and tips off the
 *  bench and the wall. A target out of reach moves to the nearest place in it; the claw's way goes round the places
 *  it cannot reach, never through them; and its speed is held to what the joints can follow. */
export class Field {
  /** Where the arm parks (see parkPose). */
  private readonly park: number[];
  private readonly x0: number;
  private readonly y0: number;
  private readonly cx: number;
  private readonly cy: number;
  private readonly cols: number;
  private readonly rows: number;
  private readonly ok: Uint8Array;
  private readonly q: Float32Array;
  private readonly near: Int32Array;
  private readonly dist: Float32Array;
  private distTo = -1;
  /** Whether this map is a stricter cut of another (see only). */
  private strict = false;
  /** Whether the map is built; until it is, the arm stays parked. */
  ready = false;
  private readonly job: Generator<void, void, void>;
  /** How far the claw may point off its natural way and a place still count as in reach, rad. */
  private readonly askew: number;
  private readonly qa = [0, 0, 0, 0];
  private readonly qb = [0, 0, 0, 0];

  constructor(
    private readonly g: Geometry,
  ) {
    const { u, j0, w, bench } = g;
    this.park = parkPose(g);
    this.askew = 1.8;
    const cell = 0.2 * u;
    this.x0 = j0.x + 0.5 * u;
    this.y0 = 0.15 * u;
    const x1 = Math.max(this.x0 + cell, w - 0.1 * u);
    const y1 = Math.max(this.y0 + cell, bench - GRAB * u);
    this.cols = Math.ceil((x1 - this.x0) / cell) + 1;
    this.rows = Math.ceil((y1 - this.y0) / cell) + 1;
    this.cx = (x1 - this.x0) / (this.cols - 1);
    this.cy = (y1 - this.y0) / (this.rows - 1);
    const n = this.cols * this.rows;
    this.ok = new Uint8Array(n);
    this.q = new Float32Array(n * 4);
    this.near = new Int32Array(n).fill(-1);
    this.dist = new Float32Array(n);
    this.job = this.build();
  }

  /** Build for up to ms milliseconds (Infinity: to the end). True once built. */
  work(ms: number): boolean {
    if (this.ready) return true;
    const end = performance.now() + ms;
    do {
      if (this.job.next().done) {
        this.ready = true;
        return true;
      }
    } while (performance.now() < end);
    return false;
  }

  /** t moved into reach: t itself when it is, else just inside the nearest place in reach, on the side toward t. */
  fit(t: Vec): Vec {
    const p = this.inside(t);
    if (!this.strict) return p;
    // Under the lowest places nothing is let be: no lower than their middle.
    const i = this.index(p.x, p.y);
    return this.ok[i] && !this.ok[i + this.cols] ? { x: p.x, y: Math.min(p.y, this.centre(i).y) } : p;
  }
  private inside(t: Vec): Vec {
    const i = this.index(t.x, t.y);
    if (this.ok[i]) return t;
    const k = this.near[i];
    if (k < 0) return t;
    const p = this.centre(k);
    const d = Math.hypot(t.x - p.x, t.y - p.y) || 1;
    const s = Math.min(1, (0.45 * Math.min(this.cx, this.cy)) / d);
    return { x: p.x + (t.x - p.x) * s, y: p.y + (t.y - p.y) * s };
  }

  /** Whether the place at t is on the map. */
  has(t: Vec): boolean {
    return !!this.ok[this.index(t.x, t.y)];
  }

  /** Whether t is in reach: on the map, and the places round it all in reach, so the posture there is whole. */
  reaches(t: Vec): boolean {
    const fx = (t.x - this.x0) / this.cx;
    const fy = (t.y - this.y0) / this.cy;
    if (fx < 0 || fy < 0 || fx > this.cols - 1 || fy > this.rows - 1) return false;
    const c0 = Math.floor(fx);
    const r0 = Math.floor(fy);
    for (let k = 0; k < 4; k++) {
      const c = Math.min(this.cols - 1, c0 + (k & 1));
      const r = Math.min(this.rows - 1, r0 + (k >> 1));
      if (!this.ok[r * this.cols + c]) return false;
    }
    return true;
  }

  /** The posture for the claw at t, blended from the places in reach round it. */
  pose(t: Vec, out: number[]): void {
    const fx = clamp((t.x - this.x0) / this.cx, 0, this.cols - 1);
    const fy = clamp((t.y - this.y0) / this.cy, 0, this.rows - 1);
    const c0 = Math.min(this.cols - 2, Math.floor(fx));
    const r0 = Math.min(this.rows - 2, Math.floor(fy));
    let wsum = 0;
    out.fill(0);
    for (let k = 0; k < 4; k++) {
      const c = c0 + (k & 1);
      const r = r0 + (k >> 1);
      const i = r * this.cols + c;
      const wgt = (1 - Math.abs(fx - c)) * (1 - Math.abs(fy - r));
      if (!this.ok[i] || wgt <= 0) continue;
      wsum += wgt;
      for (let j = 0; j < 4; j++) out[j] += wgt * this.q[i * 4 + j];
    }
    if (wsum > 1e-6) {
      for (let j = 0; j < 4; j++) out[j] /= wsum;
      return;
    }
    const i = this.inReach(t.x, t.y);
    for (let j = 0; j < 4; j++) out[j] = i < 0 ? this.park[j] : this.q[i * 4 + j];
  }

  /** Where to head now from a on the way to b (in reach): b itself when the line between is clear, else the farthest
   *  place in sight on the shortest way round. And how far there still is to go. */
  route(a: Vec, b: Vec): { at: Vec; left: number } {
    const direct = Math.hypot(b.x - a.x, b.y - a.y);
    if (this.clear(a, b)) return { at: b, left: direct };
    const goal = this.inReach(b.x, b.y);
    let i = this.inReach(a.x, a.y);
    if (goal < 0 || i < 0) return { at: b, left: direct };
    if (goal !== this.distTo) this.flood(goal);
    if (!(this.dist[i] < Infinity)) return { at: b, left: direct };
    let aim = i;
    for (let n = 0; n < 40 && i !== goal; n++) {
      let next = -1;
      let best = this.dist[i];
      this.around(i, (k) => {
        if (this.ok[k] && this.dist[k] < best) {
          best = this.dist[k];
          next = k;
        }
      });
      if (next < 0) break;
      i = next;
      if (!this.clear(a, this.centre(i))) break;
      aim = i;
    }
    const p = this.centre(aim);
    const g = this.centre(goal);
    return { at: p, left: Math.hypot(p.x - a.x, p.y - a.y) + this.dist[aim] + Math.hypot(b.x - g.x, b.y - g.y) };
  }

  /** The fastest the claw may glide through t heading (ux, uy), px/s, so no joint goes past SHARE of its top speed. */
  speedAt(t: Vec, ux: number, uy: number): number {
    const h = 0.5 * Math.min(this.cx, this.cy);
    this.pose(t, this.qa);
    this.pose({ x: t.x + ux * h, y: t.y + uy * h }, this.qb);
    let v = Infinity;
    for (let i = 0; i < 4; i++) {
      const dq = Math.abs(this.qb[i] - this.qa[i]);
      if (dq > 1e-9) v = Math.min(v, (SHARE * VMAX[i] * h) / dq);
    }
    // Never to a crawl: a seam is crossed by easing (see Arm.tick), not by stopping.
    return Math.max(v, CROSS * this.g.u);
  }

  private centre(i: number): Vec {
    return { x: this.x0 + (i % this.cols) * this.cx, y: this.y0 + ((i / this.cols) | 0) * this.cy };
  }

  /** Where the claw can glide to for t: t itself when it is in reach, else the nearest place in reach, if that is
   *  within max px. Null if there is none. */
  stage(t: Vec, max: number): Vec | null {
    if (this.reaches(t)) return t;
    const f = this.fit(t);
    if (this.reaches(f)) return gap(f, t) <= max ? f : null;
    const k = this.inReach(t.x, t.y);
    if (k < 0) return null;
    const c = this.centre(k);
    return this.reaches(c) && gap(c, t) <= max ? c : null;
  }

  /** The place nearest (x, y). */
  private index(x: number, y: number): number {
    const c = Math.round(clamp((x - this.x0) / this.cx, 0, this.cols - 1));
    const r = Math.round(clamp((y - this.y0) / this.cy, 0, this.rows - 1));
    return r * this.cols + c;
  }

  /** The place in reach nearest (x, y), or -1 when there is none. */
  private inReach(x: number, y: number): number {
    const i = this.index(x, y);
    return this.ok[i] ? i : this.near[i];
  }

  /** Calls f with each place next to i, diagonals too, and the step to it in px. */
  private around(i: number, f: (k: number, step: number) => void): void {
    const c = i % this.cols;
    const r = (i / this.cols) | 0;
    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        const cc = c + dc;
        const rr = r + dr;
        if ((dr !== 0 || dc !== 0) && cc >= 0 && rr >= 0 && cc < this.cols && rr < this.rows) {
          f(rr * this.cols + cc, Math.hypot(dc * this.cx, dr * this.cy));
        }
      }
    }
  }

  /** Whether the straight line from a to b stays in reach, its first stretch aside (the claw may be coming in). */
  private clear(a: Vec, b: Vec): boolean {
    const d = Math.hypot(b.x - a.x, b.y - a.y);
    const cell = Math.min(this.cx, this.cy);
    const n = Math.ceil(d / (0.5 * cell));
    for (let k = 1; k <= n; k++) {
      const s = k / n;
      if (s * d < 0.7 * cell) continue;
      if (!this.ok[this.index(a.x + (b.x - a.x) * s, a.y + (b.y - a.y) * s)]) return false;
    }
    return true;
  }

  /** The distance from every place in reach to the place `goal`, going round the places out of reach. */
  private flood(goal: number): void {
    const n = this.cols * this.rows;
    const d = this.dist.fill(Infinity);
    const done = new Uint8Array(n);
    d[goal] = 0;
    for (;;) {
      let i = -1;
      let best = Infinity;
      for (let k = 0; k < n; k++) {
        if (!done[k] && d[k] < best) {
          best = d[k];
          i = k;
        }
      }
      if (i < 0) break;
      done[i] = 1;
      this.around(i, (k, step) => {
        if (this.ok[k] && !done[k] && best + step < d[k]) d[k] = best + step;
      });
    }
    this.distTo = goal;
  }

  /** Every clear posture at every place, then the set of them that is comfortable and changes least from place to place:
   *  chosen outward from the parked claw, gone over again, and evened out. A step at a time (see work), so the page can
   *  go on between steps. */
  private *build(): Generator<void, void, void> {
    const n = this.cols * this.rows;
    const g = this.g;
    // Each place's postures, five numbers each: the joints, and what the posture costs by itself.
    const ways: number[][] = [];
    for (let i = 0; i < n; i++) {
      ways.push(this.ways(this.centre(i)));
      if (ways[i]!.length) this.ok[i] = 1;
      yield;
    }
    const chosen = new Uint8Array(n);
    const choose = (i: number): void => {
      const w = ways[i]!;
      const beside: number[] = [];
      this.around(i, (k) => {
        if (chosen[k]) beside.push(k * 4);
      });
      let best = 0;
      let least = Infinity;
      for (let c = 0; c < w.length; c += 5) {
        let cost = w[c + 4]!;
        for (const k of beside) {
          for (let j = 0; j < 4; j++) cost += (EVEN / beside.length) * (w[c + j]! - this.q[k + j]!) ** 2;
          if (cost >= least) break;
        }
        if (cost < least) {
          least = cost;
          best = c;
        }
      }
      for (let j = 0; j < 4; j++) this.q[i * 4 + j] = w[best + j]!;
      chosen[i] = 1;
    };
    // Outward from the parked claw, then whatever is cut off from it.
    const tcp = fkq(g, this.park).tcp;
    const queue: number[] = [];
    const seen = new Uint8Array(n);
    const push = (k: number): void => {
      if (!this.ok[k] || seen[k]) return;
      seen[k] = 1;
      queue.push(k);
    };
    push(this.index(tcp.x, tcp.y));
    for (let h = 0, next = 0; ; h++) {
      while (h >= queue.length && next < n) push(next++);
      if (h >= queue.length) break;
      choose(queue[h]!);
      this.around(queue[h]!, push);
      if (h % 8 === 0) yield;
    }
    for (let pass = 0; pass < PASSES; pass++) {
      for (let h = 0; h < queue.length; h++) {
        choose(queue[pass % 2 ? h : queue.length - 1 - h]!);
        if (h % 8 === 0) yield;
      }
    }
    const mean = [0, 0, 0, 0];
    for (let pass = 0; pass < SMOOTH; pass++) {
      for (let h = 0; h < queue.length; h++) {
        const i = queue[pass % 2 ? h : queue.length - 1 - h]!;
        let m = 0;
        mean.fill(0);
        this.around(i, (k) => {
          if (!this.ok[k]) return;
          m++;
          for (let j = 0; j < 4; j++) mean[j]! += this.q[k * 4 + j]!;
        });
        if (!m) continue;
        for (let j = 0; j < 4; j++) mean[j]! /= m;
        const t = this.centre(i);
        const q = [...mean];
        const phi = fkq(g, q).a[3]!;
        for (let it = 0; it < 6; it++) ikStep(g, q, t, phi, mean, 0.3, 0.05);
        const p = fkq(g, q);
        if (gap(p.tcp, t) < 0.01 * g.u && clearOf(g, p, 0.03, HEAD)) this.q.set(q, i * 4);
        if (h % 4 === 0) yield;
      }
    }
    // Where two neighbours are still a swing apart, the one that fits its neighbours worse is left out, worst first.
    const step = (a: number, b: number): number => {
      let m = 0;
      for (let j = 0; j < 4; j++) m = Math.max(m, Math.abs(this.q[a * 4 + j]! - this.q[b * 4 + j]!));
      return m;
    };
    const misfit = (i: number): number => {
      let sum = 0;
      if (this.ok[i]) this.around(i, (k) => void (sum += this.ok[k] ? Math.max(0, step(i, k) - SWING) : 0));
      return sum;
    };
    const bad = new Float32Array(n).map((_, i) => misfit(i));
    for (;;) {
      let at = 0;
      for (let i = 1; i < n; i++) if (bad[i]! > bad[at]!) at = i;
      if (bad[at]! <= 0) break;
      this.ok[at] = 0;
      bad[at] = 0;
      this.around(at, (k) => void (bad[k] = misfit(k)));
      yield;
    }
    yield* this.bound();
  }

  /** The map's edges, from the places left in it. */
  private *bound(): Generator<void, void, void> {
    const n = this.cols * this.rows;
    // Its reach is the biggest set of places left in one piece.
    const group = new Int32Array(n).fill(-1);
    let most: number[] = [];
    for (let i = 0; i < n; i++) {
      if (!this.ok[i] || group[i]! >= 0) continue;
      const set = [i];
      group[i] = i;
      for (let h = 0; h < set.length; h++) {
        const a = set[h]!;
        this.around(a, (k) => {
          if (!this.ok[k] || group[k]! >= 0) return;
          group[k] = i;
          set.push(k);
        });
      }
      if (set.length > most.length) most = set;
    }
    this.ok.fill(0);
    for (const i of most) this.ok[i] = 1;
    // For each place out of reach, the nearest place in it.
    for (let i = 0; i < n; i++) {
      if (i % 24 === 0) yield;
      if (this.ok[i]) continue;
      const ix = (i % this.cols) * this.cx;
      const iy = ((i / this.cols) | 0) * this.cy;
      let d = Infinity;
      for (let k = 0; k < n; k++) {
        if (!this.ok[k]) continue;
        const dd = ((k % this.cols) * this.cx - ix) ** 2 + (((k / this.cols) | 0) * this.cy - iy) ** 2;
        if (dd < d) {
          d = dd;
          this.near[i] = k;
        }
      }
    }
  }

  /** Every place in reach. */
  places(): Vec[] {
    return [...this.ok.keys()].filter((i) => this.ok[i]).map((i) => this.centre(i));
  }
  /** The same map with only the postures that keep lets be: with its own edges, and its own ways round. null where nothing is
   *  left of it. */
  only(keep: (q: readonly number[]) => boolean): Field | null {
    const f: Field = Object.assign(Object.create(Field.prototype) as Field, this, {
      ok: this.ok.map((v, i) => (v && keep([...this.q.subarray(i * 4, i * 4 + 4)]) ? 1 : 0)),
      near: new Int32Array(this.near.length).fill(-1),
      dist: new Float32Array(this.dist.length),
      distTo: -1,
      strict: true,
    });
    if (!f.ok.includes(1)) return null;
    for (const _ of f.bound());
    return f;
  }

  /** Every clear posture that puts the claw at t, pointing within reason of its natural way, five numbers each: the
   *  joints, and how far it is from comfortable. */
  private ways(t: Vec): number[] {
    const g = this.g;
    const lean = restLean(g, t);
    const aim = toolAngle(g, t, along(g.j0, L.base * g.u, UP + lean));
    const out: number[] = [];
    for (let off = -this.askew; off <= this.askew + 1e-9; off += 0.2) {
      for (const q of postures(g, t, aim + off, 0.1)) {
        if (clearOf(g, fkq(g, q), 0.03, HEAD)) out.push(...q, LEAN * (q[0]! - lean) ** 2 + ASKEW * off * off);
      }
    }
    return out;
  }
}
