// The 3x3 in Cael's hands, built of its 26 pieces, so its layers turn: each tile a small raised piece of its colour on a
// dark body.
import { BatchedMesh, BoxGeometry, type BufferGeometry, Color, ExtrudeGeometry, Float32BufferAttribute, Group, Matrix4, MeshStandardMaterial, Object3D, Quaternion, Shape, Vector3 } from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { tone, weld } from './make';
import { shade } from './shade';

type P2 = [number, number];
/** Keeps the side of a line where p·n <= d. */
function side(poly: P2[], [nx, ny]: P2, d: number): P2[] {
  const out: P2[] = [];
  poly.forEach((a, i) => {
    const b = poly[(i + 1) % poly.length]!;
    const [u, v] = [a[0] * nx + a[1] * ny - d, b[0] * nx + b[1] * ny - d];
    if (u <= 0) out.push(a);
    if ((u < 0 && v > 0) || (u > 0 && v < 0)) out.push([a[0] + ((b[0] - a[0]) * u) / (u - v), a[1] + ((b[1] - a[1]) * u) / (u - v)]);
  });
  return out;
}
const area = (p: P2[]): number => p.reduce((s, [x, y], i) => { const [u, v] = p[(i + 1) % p.length]!; return s + (x * v - u * y) / 2; }, 0);
/** A tile a little smaller than its cell, its corners rounded. */
function tile(cell: P2[], gap: number, r: number): Shape {
  let p = area(cell) < 0 ? [...cell].reverse() : cell;
  const n = p.length;
  const whole = p;
  whole.forEach((a, i) => {
    const b = whole[(i + 1) % n]!;
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const out: P2 = [(b[1] - a[1]) / l, -(b[0] - a[0]) / l];
    p = side(p, out, a[0] * out[0] + a[1] * out[1] - gap);
  });
  const s = new Shape();
  p.forEach((b, i) => {
    const [a, c] = [p[(i + p.length - 1) % p.length]!, p[(i + 1) % p.length]!];
    const [la, lc] = [Math.hypot(a[0] - b[0], a[1] - b[1]), Math.hypot(c[0] - b[0], c[1] - b[1])];
    const [ka, kc] = [Math.min(r, la * 0.45) / (la || 1), Math.min(r, lc * 0.45) / (lc || 1)];
    const [x, y] = [b[0] + (a[0] - b[0]) * ka, b[1] + (a[1] - b[1]) * ka];
    if (i) s.lineTo(x, y);
    else s.moveTo(x, y);
    s.quadraticCurveTo(b[0], b[1], b[0] + (c[0] - b[0]) * kc, b[1] + (c[1] - b[1]) * kc);
  });
  s.closePath();
  return s;
}
const painted = (g: BufferGeometry, c: Color): BufferGeometry => {
  const n = g.getAttribute('position').count;
  const a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) c.toArray(a, i * 3);
  g.setAttribute('color', new Float32BufferAttribute(a, 3));
  g.deleteAttribute('uv');
  return g;
};
const raised = (s: Shape, h: number, curve: number): BufferGeometry => new ExtrudeGeometry(s, { depth: h * 0.35, bevelEnabled: true, bevelThickness: h * 0.65, bevelSize: h * 0.65, bevelOffset: -h * 0.65, bevelSegments: 1, curveSegments: curve });
/** A face's place: out along n, its own up along u, this far from the middle. */
const frame = (n: Vector3, u: Vector3, d: number): Matrix4 => {
  const y = u.clone().addScaledVector(n, -u.dot(n)).normalize();
  return new Matrix4().makeBasis(y.clone().cross(n), y, n).setPosition(n.clone().multiplyScalar(d));
};

const X = new Vector3(1, 0, 0);
const Y = new Vector3(0, 1, 0);
const Z = new Vector3(0, 0, 1);
/** Out of each side of a cube and its up: R L U D F B, with its colour. */
const SIX = (): [Vector3, Vector3, Color][] => [
  [X, Y, tone('--cube-red')], [X.clone().negate(), Y, tone('--cube-orange')], [Y, Z.clone().negate(), tone('--cube-white')],
  [Y.clone().negate(), Z, tone('--cube-yellow')], [Z, Y, tone('--cube-green')], [Z.clone().negate(), Y, tone('--cube-blue')],
];
let gloss: MeshStandardMaterial | null = null;
const plastic = (): MeshStandardMaterial => (gloss ??= new MeshStandardMaterial({ vertexColors: true, roughness: 0.34 }));

// ---- The 3x3.
const AXES = [X, Y, Z];
const QUARTER = Math.PI / 2;
export interface Cube3 {
  root: Group;
  half: number;
  /** A layer partway: the axis, which side (-1, 0, 1), the angle about it. */
  turning(axis: number, side: number, angle: number): void;
  /** Whole quarter turns, done. */
  turned(axis: number, side: number, quarters: number): void;
  /** How the page's own cube lies in the engine's, after the middle has been turned (engine/src/cael.rs, twist). */
  whole(axis: number, quarters: number): void;
  /** Every piece turned the same way: solved, as it is drawn. */
  same(): boolean;
}
export function cube3(half: number): Cube3 {
  const root = new Group();
  const m = plastic();
  const step = (half * 2) / 3;
  const body = painted(new RoundedBoxGeometry(step * 0.985, step * 0.985, step * 0.985, 1, step * 0.11), tone('--cube-body'));
  const b = step / 2;
  const cell: P2[] = [[-b, -b], [b, -b], [b, b], [-b, b]];
  const face = raised(tile(cell, 0.014, 0.075), 0.016, 3);
  const all: { o: Object3D; id: number; at: Vector3; q: Quaternion }[] = [];
  // Twenty-six pieces, each in its own place, in one draw.
  const batch = new BatchedMesh(26, 20000, 40000, m);
  batch.sortObjects = batch.perObjectFrustumCulled = batch.frustumCulled = false;
  batch.receiveShadow = true;
  root.add(batch);
  for (const x of [-1, 0, 1]) for (const y of [-1, 0, 1]) for (const z of [-1, 0, 1]) {
    if (!x && !y && !z) continue;
    const parts = [body.clone()];
    for (const [n, u, colour] of SIX()) if (n.x * x + n.y * y + n.z * z > 0.5) parts.push(painted(face.clone(), colour).applyMatrix4(frame(n, u, b - 0.004)));
    all.push({ o: new Object3D(), id: batch.addInstance(batch.addGeometry(weld(mergeGeometries(parts)!))), at: new Vector3(x, y, z), q: new Quaternion() });
  }
  batch.optimize();
  root.add(shade(new BoxGeometry(half * 1.95, half * 1.95, half * 1.95)));
  const t = new Quaternion();
  const place = (): void => {
    for (const { o, id } of all) {
      o.updateMatrix();
      batch.setMatrixAt(id, o.matrix);
    }
  };
  const lay = (): void => {
    for (const p of all) {
      p.o.position.copy(p.at).multiplyScalar(step);
      p.o.quaternion.copy(p.q);
    }
    place();
  };
  const inLayer = (p: Vector3, axis: number, side: number | null): boolean => side === null || Math.round(p.getComponent(axis)) === side;
  const turn = (axis: number, side: number | null, quarters: number): void => {
    t.setFromAxisAngle(AXES[axis]!, quarters * QUARTER);
    for (const p of all) {
      if (!inLayer(p.at, axis, side)) continue;
      p.at.applyQuaternion(t).round();
      p.q.premultiply(t);
      // Exact again: every part of a quarter turn is 0, a half, or a root of a half.
      p.q.set(...(p.q.toArray().map((v) => Math.sign(v) * [0, 0.5, Math.SQRT1_2, 1].reduce((a, c) => (Math.abs(c - Math.abs(v)) < Math.abs(a - Math.abs(v)) ? c : a))) as [number, number, number, number])).normalize();
    }
    lay();
  };
  lay();
  return {
    root,
    half,
    turning(axis, side, angle) {
      lay();
      t.setFromAxisAngle(AXES[axis]!, angle);
      for (const p of all) if (inLayer(p.at, axis, side)) {
        p.o.position.applyQuaternion(t);
        p.o.quaternion.premultiply(t);
      }
      place();
    },
    turned: (axis, side, quarters) => turn(axis, side, quarters),
    whole: (axis, quarters) => turn(axis, null, quarters),
    // A middle piece's own turn cannot be seen, so only the corners and edges count.
    same: () => all.filter((p) => p.at.toArray().filter(Boolean).length > 1).every((p, _, a) => Math.abs(p.q.dot(a[0]!.q)) > 0.99),
  };
}
