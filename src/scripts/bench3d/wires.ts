// Thin wires with a weight: each held at both its ends in a plug, stiff enough to stand in a bow over a short way, lying on
// what is under it, and round what is beside it and round one another. Plain numbers and no imports, so a check can run them.

/** Something no wire goes into: its middle, its own three directions, half of its size along each. */
export interface Solid { o: readonly number[]; x: readonly number[]; y: readonly number[]; z: readonly number[]; half: readonly number[] }
/** One wire: its points, x y z after x y z; where they were a moment ago; how long each piece of it is. */
interface Wire { p: Float64Array; q: Float64Array; n: number; len: Float64Array }

/** Moments a second. How much of its going a point keeps each one, and the most it may go: less than a wire is thick. */
const [HZ, KEEP, MOST] = [120, 0.972, 0.034];
/** What a moment's weight adds; how much of a bend is taken out each round; how many rounds. */
const [WEIGHT, STIFF, ROUNDS] = [0.00042, 0.13, 14];
/** Slower than this for so many moments, they lie still. */
const [SLOW, CALM] = [0.00035, 24];

export class Wires {
  readonly all: Wire[];
  private r: number;
  private floor: number;
  private solids: readonly Solid[];
  private late = 0;
  private calm = 0;
  private awake = false;
  /** lines: the way each is laid at first, which is also how long it is; its first two and last two points are held. r: half as
   * thick as they are. floor: how high the cloth is. */
  constructor(lines: readonly (readonly (readonly number[])[])[], r: number, floor: number, solids: readonly Solid[]) {
    [this.r, this.floor, this.solids] = [r, floor, solids];
    this.all = lines.map((l) => {
      const p = Float64Array.from(l.flat());
      const len = Float64Array.from(l.slice(1), (b, i) => Math.hypot(b[0]! - l[i]![0]!, b[1]! - l[i]![1]!, b[2]! - l[i]![2]!));
      return { p, q: p.slice(), n: l.length, len };
    });
    // Down on to the cloth, before anybody looks.
    for (let i = 0, still = 0; i < 900 && still < CALM; i++) still = this.step() < SLOW ? still + 1 : 0;
    this.rest();
  }
  private rest(): void {
    for (const w of this.all) w.q.set(w.p);
    [this.awake, this.calm, this.late] = [false, 0, 0];
  }
  /** Up to now; true while they still move. */
  tick(dt: number): boolean {
    if (!this.awake) return false;
    this.late = Math.min(this.late + dt, 6 / HZ);
    while (this.late >= 1 / HZ) {
      this.late -= 1 / HZ;
      this.calm = this.step() < SLOW ? this.calm + 1 : 0;
      if (this.calm > CALM) {
        this.rest();
        return true;
      }
    }
    return true;
  }
  /** A finger from one place to another, seen along a line: what it passes is taken along a little. a and b: a point on the line
   * now, and which way it goes (its length is 1); c and d: a moment ago. True if it touched one. */
  brush(a: readonly number[], b: readonly number[], c: readonly number[], d: readonly number[], wide = 0.13): boolean {
    let hit = false;
    for (const { p, q, n } of this.all) for (let i = 2; i < n - 2; i++) {
      const k = i * 3;
      const [x, y, z] = [p[k]!, p[k + 1]!, p[k + 2]!];
      const t = (x - a[0]!) * b[0]! + (y - a[1]!) * b[1]! + (z - a[2]!) * b[2]!;
      const now = [a[0]! + b[0]! * t, a[1]! + b[1]! * t, a[2]! + b[2]! * t];
      const s = (x - c[0]!) * d[0]! + (y - c[1]!) * d[1]! + (z - c[2]!) * d[2]!;
      const go = [now[0]! - c[0]! - d[0]! * s, now[1]! - c[1]! - d[1]! * s, now[2]! - c[2]! - d[2]! * s];
      // How near the finger came on its way.
      const g2 = go[0]! ** 2 + go[1]! ** 2 + go[2]! ** 2;
      if (g2 < 1e-10) continue;
      const v = [x - now[0]!, y - now[1]!, z - now[2]!];
      const u = Math.max(0, Math.min(1, -(v[0]! * go[0]! + v[1]! * go[1]! + v[2]! * go[2]!) / g2));
      const off = Math.hypot(v[0]! + go[0]! * u, v[1]! + go[1]! * u, v[2]! + go[2]! * u);
      if (off > wide) continue;
      const g = Math.sqrt(g2);
      const by = (Math.min(0.03, g * 0.3) * (1 - (off / wide) ** 2)) / g;
      for (let j = 0; j < 3; j++) q[k + j]! -= go[j]! * by;
      hit = true;
    }
    if (hit) [this.awake, this.calm] = [true, 0];
    return hit;
  }
  /** One moment. How far the point that went furthest went. */
  private step(): number {
    const { all, r, floor } = this;
    for (const { p, q, n } of all) for (let i = 2; i < n - 2; i++) {
      const k = i * 3;
      let v = 0;
      for (let j = k; j < k + 3; j++) v += (p[j]! - q[j]!) ** 2;
      const keep = Math.min(KEEP, MOST / Math.sqrt(v || 1));
      for (let j = k; j < k + 3; j++) {
        const was = p[j]!;
        p[j] = was + (was - q[j]!) * keep - (j === k + 1 ? WEIGHT : 0);
        q[j] = was;
      }
    }
    for (let round = 0; round < ROUNDS; round++) {
      for (const w of all) this.hold(w);
      if (round === 5 || round === ROUNDS - 1) this.part();
      for (const w of all) this.out(w);
    }
    let far = 0;
    for (const { p, q, n } of all) for (let i = 2; i < n - 2; i++) {
      const k = i * 3;
      // What lies on the cloth does not slide by itself.
      if (p[k + 1]! < floor + r + 0.004) for (const j of [k, k + 2]) q[j]! += (p[j]! - q[j]!) * 0.5;
      far = Math.max(far, Math.hypot(p[k]! - q[k]!, p[k + 1]! - q[k + 1]!, p[k + 2]! - q[k + 2]!));
    }
    return far;
  }
  /** Each piece as long as it is, and not bent more than its weight bends it. */
  private hold({ p, n, len }: Wire): void {
    for (let i = 0; i < n - 2; i++) {
      const a = i * 3;
      const b = a + 3;
      const c = a + 6;
      const u = len[i + 1]! / (len[i]! + len[i + 1]!);
      const fa = i < 2 || i > n - 3 ? 0 : 1;
      const fb = i < 1 || i > n - 4 ? 0 : 1;
      const fc = i > n - 5 ? 0 : 1;
      const all = fa * u * u + fb + fc * (1 - u) * (1 - u);
      if (!all) continue;
      for (let j = 0; j < 3; j++) {
        const off = ((p[a + j]! * u + p[c + j]! * (1 - u) - p[b + j]!) * STIFF) / all;
        p[a + j]! -= off * u * fa;
        p[b + j]! += off * fb;
        p[c + j]! -= off * (1 - u) * fc;
      }
    }
    for (let i = 1; i < n - 2; i++) {
      const a = i * 3;
      const b = a + 3;
      const fa = i < 2 ? 0 : 1;
      const fb = i > n - 4 ? 0 : 1;
      if (!(fa + fb)) continue;
      const x = p[b]! - p[a]!;
      const y = p[b + 1]! - p[a + 1]!;
      const z = p[b + 2]! - p[a + 2]!;
      const l = Math.sqrt(x * x + y * y + z * z) || 1e-6;
      const k = (l - len[i]!) / l / (fa + fb);
      p[a]! += x * k * fa; p[a + 1]! += y * k * fa; p[a + 2]! += z * k * fa;
      p[b]! -= x * k * fb; p[b + 1]! -= y * k * fb; p[b + 2]! -= z * k * fb;
    }
  }
  /** Off the cloth, and out of everything by the nearest way: its points, and the middle of each piece, so none cuts a corner. */
  private out({ p, n }: Wire): void {
    const { solids } = this;
    const low = this.floor + this.r;
    for (let h = 4; h < n * 2 - 5; h++) {
      const a = (h >> 1) * 3;
      const b = h & 1 ? a + 3 : a;
      for (let c = 0; c < solids.length; c++) {
        const { o, half } = solids[c]!;
        const dx = (p[a]! + p[b]!) / 2 - o[0]!;
        const dy = (p[a + 1]! + p[b + 1]!) / 2 - o[1]!;
        const dz = (p[a + 2]! + p[b + 2]!) / 2 - o[2]!;
        let best = Infinity;
        let side = 1;
        let on = solids[c]!.x;
        for (let k = 0; k < 3; k++) {
          const e = k === 0 ? solids[c]!.x : k === 1 ? solids[c]!.y : solids[c]!.z;
          const at = dx * e[0]! + dy * e[1]! + dz * e[2]!;
          const deep = half[k]! + this.r - Math.abs(at);
          if (deep < best) {
            best = deep;
            side = at < 0 ? -1 : 1;
            on = e;
          }
          if (deep <= 0) break;
        }
        if (best > 0) for (let j = 0; j < 3; j++) {
          const by = on[j]! * side * best;
          p[a + j]! += by;
          if (h & 1) p[b + j]! += by;
        }
      }
      if (!(h & 1) && p[a + 1]! < low) p[a + 1] = low;
    }
  }
  /** No two of them in one place: the nearest points of every two pieces are kept a wire's thickness apart. */
  private part(): void {
    const { all, r } = this;
    const near = r * 2.04;
    for (let A = 0; A < all.length; A++) for (let B = A + 1; B < all.length; B++) {
      const [a, b] = [all[A]!, all[B]!];
      for (let i = 0; i < a.n - 1; i++) for (let j = 0; j < b.n - 1; j++) {
        const k = i * 3;
        const m = j * 3;
        const p = a.p;
        const q = b.p;
        const wx = p[k]! - q[m]!;
        const wy = p[k + 1]! - q[m + 1]!;
        const wz = p[k + 2]! - q[m + 2]!;
        const reach = a.len[i]! + b.len[j]! + near;
        if (wx * wx + wy * wy + wz * wz > reach * reach) continue;
        const [ux, uy, uz] = [p[k + 3]! - p[k]!, p[k + 4]! - p[k + 1]!, p[k + 5]! - p[k + 2]!];
        const [vx, vy, vz] = [q[m + 3]! - q[m]!, q[m + 4]! - q[m + 1]!, q[m + 5]! - q[m + 2]!];
        const [uu, uv, vv] = [ux * ux + uy * uy + uz * uz, ux * vx + uy * vy + uz * vz, vx * vx + vy * vy + vz * vz];
        const [uw, vw] = [ux * wx + uy * wy + uz * wz, vx * wx + vy * wy + vz * wz];
        const det = uu * vv - uv * uv;
        const lim = (t: number): number => (t < 0 ? 0 : t > 1 ? 1 : t);
        let s = det > 1e-9 ? lim((uv * vw - vv * uw) / det) : 0.5;
        const t = lim((uv * s + vw) / vv);
        s = lim((uv * t - uw) / uu);
        const [x, y, z] = [wx + ux * s - vx * t, wy + uy * s - vy * t, wz + uz * s - vz * t];
        const d = Math.hypot(x, y, z);
        if (d >= near || d < 1e-7) continue;
        const f = [i > 1 && i < a.n - 2 ? 1 - s : 0, i > 0 && i < a.n - 3 ? s : 0, j > 1 && j < b.n - 2 ? 1 - t : 0, j > 0 && j < b.n - 3 ? t : 0];
        const sum = f.reduce((o, v) => o + v * v, 0);
        if (sum < 1e-6) continue;
        const by = Math.min((near - d) / sum, r) / d;
        [x, y, z].forEach((v, c) => {
          p[k + c]! += v * by * f[0]!;
          p[k + 3 + c]! += v * by * f[1]!;
          q[m + c]! -= v * by * f[2]!;
          q[m + 3 + c]! -= v * by * f[3]!;
        });
      }
    }
  }
}
