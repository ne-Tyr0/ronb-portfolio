// Cables that go with what they are fixed to: a smooth line through points on the bones, made again whenever those move.
import { BufferAttribute, BufferGeometry, type Color, DynamicDrawUsage, Matrix4, Mesh, type Object3D, Vector3 } from 'three';
import { mixed } from './make';

/** A point on a bone (its own place), or on nothing: where it is. */
export type Pin = [on: Object3D, x: number, y: number, z: number];
/** Nothing above works out where this is: whoever moves it does, once, with what comes back. */
export const alone = (o: Object3D): (() => void) => {
  const real = o.updateMatrixWorld;
  o.updateMatrixWorld = () => {};
  return () => real.call(o, true);
};
const back = new Matrix4();
/** How a cable looks: its colour, how dull, how metal. */
export interface Skin { color: Color; roughness: number; metalness: number }
export class Cord {
  private pts: Vector3[];
  private round: number[] = [];
  /** Where its points start in the arrays it shares (Loom). */
  from = 0;
  constructor(private pins: Pin[], private r: number, readonly m: Skin, readonly n = 40, readonly k = 7) {
    this.pts = pins.map(() => new Vector3());
    for (let j = 0; j < k; j++) this.round.push(Math.cos((j / k) * Math.PI * 2), Math.sin((j / k) * Math.PI * 2));
  }
  /** Into its part of these. Every bone's matrixWorld is up to date, and `back` leads from the room to the robot. A Catmull-Rom line, its
   * knots a root of the distance apart (so it never loops where two points are close), its rings shared out by length. */
  lay(p: Float32Array, q: Float32Array): void {
    const { pts, n, k, r, round, from } = this;
    this.pins.forEach(([o, x, y, z], i) => pts[i]!.set(x, y, z).applyMatrix4(o.matrixWorld).applyMatrix4(back));
    const last = pts.length - 1;
    const len = [0];
    for (let i = 0; i < last; i++) len.push(len[i]! + pts[i]!.distanceTo(pts[i + 1]!));
    let ux = 0.31;
    let uy = 0.77;
    let uz = 0.55;
    let s = -1;
    let w = 0;
    // One piece of the line, for each of x, y and z: a + bt + ct2 + dt3.
    const c = new Float64Array(12);
    for (let i = 0; i <= n; i++) {
      const at = (i / n) * len[last]!;
      let to = Math.max(s, 0);
      while (to < last - 1 && len[to + 1]! < at) to++;
      if (to !== s) {
        s = to;
        const [b, d] = [pts[s]!, pts[s + 1]!];
        const [a, e] = [s ? pts[s - 1]! : null, s < last - 1 ? pts[s + 2]! : null];
        const one = Math.sqrt(b.distanceTo(d)) || 1e-4;
        const before = a ? Math.sqrt(a.distanceTo(b)) || one : one;
        const after = e ? Math.sqrt(d.distanceTo(e)) || one : one;
        for (let x = 0; x < 3; x++) {
          const [B, D] = [b.getComponent(x), d.getComponent(x)];
          // Past an end the line goes straight on.
          const [A, E] = [a ? a.getComponent(x) : 2 * B - D, e ? e.getComponent(x) : 2 * D - B];
          const m0 = ((B - A) / before - (D - A) / (before + one) + (D - B) / one) * one;
          const m1 = ((D - B) / one - (E - B) / (one + after) + (E - D) / after) * one;
          c.set([B, m0, -3 * B + 3 * D - 2 * m0 - m1, 2 * B - 2 * D + m0 + m1], x * 4);
        }
        w = len[s + 1]! - len[s]! || 1;
      }
      const t = Math.min(1, (at - len[s]!) / w);
      const X = c[0]! + t * (c[1]! + t * (c[2]! + t * c[3]!));
      const Y = c[4]! + t * (c[5]! + t * (c[6]! + t * c[7]!));
      const Z = c[8]! + t * (c[9]! + t * (c[10]! + t * c[11]!));
      let tx = c[1]! + t * (2 * c[2]! + 3 * t * c[3]!);
      let ty = c[5]! + t * (2 * c[6]! + 3 * t * c[7]!);
      let tz = c[9]! + t * (2 * c[10]! + 3 * t * c[11]!);
      const tl = 1 / (Math.sqrt(tx * tx + ty * ty + tz * tz) || 1);
      tx *= tl;
      ty *= tl;
      tz *= tl;
      // Its round carried along the way, so it never twists.
      const dot = ux * tx + uy * ty + uz * tz;
      ux -= tx * dot;
      uy -= ty * dot;
      uz -= tz * dot;
      const ul = 1 / (Math.sqrt(ux * ux + uy * uy + uz * uz) || 1);
      ux *= ul;
      uy *= ul;
      uz *= ul;
      const vx = ty * uz - tz * uy;
      const vy = tz * ux - tx * uz;
      const vz = tx * uy - ty * ux;
      for (let j = 0, o = (from + i * k) * 3; j < k; j++, o += 3) {
        const e = round[j * 2]!;
        const f = round[j * 2 + 1]!;
        const dx = ux * e + vx * f;
        const dy = uy * e + vy * f;
        const dz = uz * e + vz * f;
        q[o] = dx;
        q[o + 1] = dy;
        q[o + 2] = dz;
        p[o] = X + dx * r;
        p[o + 1] = Y + dy * r;
        p[o + 2] = Z + dz * r;
      }
    }
  }
}
/** All the cables of one robot as one mesh: one draw, one upload. */
export class Loom extends Mesh {
  constructor(private cords: Cord[]) {
    const points = cords.reduce((s, c) => s + (c.n + 1) * c.k, 0);
    const [tint, sort, ix] = [new Float32Array(points * 3), new Float32Array(points * 2), [] as number[]];
    let from = 0;
    for (const c of cords) {
      c.from = from;
      const { n, k, m } = c;
      for (let i = 0; i < (n + 1) * k; i++) {
        m.color.toArray(tint, (from + i) * 3);
        sort.set([m.roughness, m.metalness], (from + i) * 2);
      }
      for (let i = 0; i < n; i++) for (let j = 0; j < k; j++) {
        const [a, b] = [from + i * k + j, from + i * k + ((j + 1) % k)];
        ix.push(a, a + k, b, b, a + k, b + k);
      }
      from += (n + 1) * k;
    }
    const g = new BufferGeometry();
    for (const name of ['position', 'normal']) g.setAttribute(name, new BufferAttribute(new Float32Array(points * 3), 3).setUsage(DynamicDrawUsage));
    g.setAttribute('color', new BufferAttribute(tint, 3));
    g.setAttribute('sort', new BufferAttribute(sort, 2));
    g.setIndex(ix);
    super(g, mixed());
    this.receiveShadow = true;
    this.frustumCulled = false;
    this.userData.own = true;
  }
  /** root: what its own place is measured from. */
  lay(root: Object3D): void {
    back.copy(root.matrixWorld).invert();
    const [p, q] = [this.geometry.getAttribute('position') as BufferAttribute, this.geometry.getAttribute('normal') as BufferAttribute];
    for (const c of this.cords) c.lay(p.array as Float32Array, q.array as Float32Array);
    p.needsUpdate = q.needsUpdate = true;
  }
}
