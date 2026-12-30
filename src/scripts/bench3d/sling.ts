// The pass hangs on a woven sling. The engine (engine/src/sling.rs) says where its points are; here they become webbing.
import { BoxGeometry, BufferAttribute, BufferGeometry, CatmullRomCurve3, CylinderGeometry, DynamicDrawUsage, Group, Mesh, MeshStandardMaterial, type Object3D, SphereGeometry, TubeGeometry, Vector2, Vector3 } from 'three';
import type { Look } from './make';
import { LOOP } from './engine';
import { HOOK, THINGS } from './layout.js';
import { box, css, fuse, own, picture, put, relief, slab, stuff, tiled } from './make';
import { mono } from './print';

const WIDE = 0.19;
/** Woven double: 1.8 mm. */
const THICK = 0.036;
const STEPS = 5;
/** Its edge all the way round, from the face: across, up, and which way it faces there. */
const ROUND = [[-0.455, 0.5, -0.12, 1], [0.455, 0.5, 0.12, 1], [0.5, 0.22, 1, 0.35], [0.5, -0.22, 1, -0.35], [0.455, -0.5, 0.12, -1], [-0.455, -0.5, -0.12, -1], [-0.5, -0.22, -1, -0.35], [-0.5, 0.22, -1, 0.35]] as const;
const K = ROUND.length;
export interface Sling3 {
  root: Object3D;
  /** The engine's answers (Pass.out): the card goes there, and the loop after it. */
  set(out: Float32Array, card: Object3D): void;
}
export function sling(m: Look): Sling3 {
  const root = own(new Group());
  const n = (LOOP + 1) * STEPS;
  const [pos, nor, uv] = [new Float32Array((n + 1) * K * 3), new Float32Array((n + 1) * K * 3), new Float32Array((n + 1) * K * 2)];
  const ix: number[] = [];
  for (let i = 0; i <= n; i++) {
    for (let k = 0; k < K; k++) {
      uv.set([(i / n) * 3, 0.5 - ROUND[k]![0]], (i * K + k) * 2);
      if (!i) continue;
      const [a, b, c, d] = [(i - 1) * K + k, (i - 1) * K + ((k + 1) % K), i * K + k, i * K + ((k + 1) % K)];
      ix.push(a, b, c, c, b, d);
    }
  }
  const g = new BufferGeometry();
  const [P, N] = [new BufferAttribute(pos, 3).setUsage(DynamicDrawUsage), new BufferAttribute(nor, 3).setUsage(DynamicDrawUsage)];
  g.setAttribute('position', P);
  g.setAttribute('normal', N);
  g.setAttribute('uv', new BufferAttribute(uv, 2));
  g.setIndex(ix);
  const web = tiled(picture(1536, 64, (c, w, h) => {
    c.fillStyle = css('--b3-black');
    c.fillRect(0, 0, w, h);
    // Its weave: small slanting ribs, a stitched edge.
    for (let x = 0; x < w; x += 6) {
      c.fillStyle = css('--b3-steel', x % 12 ? 0.1 : 0.045);
      c.fillRect(x, 0, 2, h);
    }
    // A stitch along both edges.
    c.fillStyle = css('--b3-grey', 0.6);
    for (let x = 0; x < w; x += 16) for (const y of [6, h - 8]) c.fillRect(x, y, 10, 2);
    c.fillStyle = css('--b3-paint');
    c.font = mono(34, 700);
    c.textAlign = 'center';
    for (const x of [w * 0.25, w * 0.75]) c.fillText('[YOUR SLING]', x, 44);
  }), 1);
  // Fine cords side by side, each over and under the next.
  const weave = tiled(relief(64, 64, (c, w, h) => {
    const d = c.createImageData(w, h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const v = 128 + 90 * Math.sin((x / 8) * 6.2832 + (Math.floor(y / 8) % 2) * Math.PI) * Math.sin(((y % 8) / 8) * Math.PI);
      d.data.set([v, v, v, 255], (y * w + x) * 4);
    }
    c.putImageData(d, 0, 0);
  }, 1.4), 24, 1);
  const strap = new Mesh(g, new MeshStandardMaterial({ map: web, normalMap: weave, normalScale: new Vector2(0.55, 0.55), roughness: 0.8 }));
  strap.castShadow = strap.receiveShadow = true;
  strap.frustumCulled = false;
  // Where both its ends meet: folded over and sewn, a ferrule, a swivel, and a hook that goes over the card's edge, in at
  // its slot and back under it.
  const hook = own(new Group());
  const [webbing, thread] = [stuff('--b3-black', 0.84), stuff('--b3-grey', 0.7)];
  hook.add(put(slab(box(WIDE + 0.02, 0.32, 0.02), 0.044, 0.014), webbing, 0, -0.04, -0.21), put(slab(box(WIDE + 0.012, 0.25, 0.02), 0.04, 0.014), webbing, 0, 0.002, -0.185));
  const sew = (x: number, z: number, long: number, turn: number): void => {
    for (let i = 0; i < Math.round(long / 0.026); i++) {
      const s = (i + 0.5) * 0.026 - long / 2;
      const o = put(new BoxGeometry(0.017, 0.005, 0.007), thread, x + Math.cos(turn) * s, 0.041, z - Math.sin(turn) * s);
      o.rotation.y = turn;
      hook.add(o);
    }
  };
  for (const s of [-1, 1]) {
    sew(0, -0.185 + s * 0.09, 0.14, 0);
    sew(s * 0.07, -0.185, 0.18, Math.PI / 2);
    sew(0, -0.185, 0.22, s * 0.91);
  }
  hook.add(put(slab(box(WIDE + 0.05, 0.065, 0.016), 0.1, 0.02), m.steel, 0, -0.045, -0.035));
  hook.add(put(new CylinderGeometry(0.024, 0.024, 0.09, 14).rotateX(Math.PI / 2), m.steel, 0, 0.004, 0.02), put(new CylinderGeometry(0.046, 0.05, 0.034, 18).rotateX(Math.PI / 2), m.steel, 0, 0.004, 0.022), put(new SphereGeometry(0.047, 16, 12), m.steel, 0, 0.004, 0.066));
  const over = new CatmullRomCurve3([[0.0, 0.07], [0.05, 0.1], [0.088, 0.16], [0.092, 0.24], [0.06, 0.305], [-0.005, 0.325], [-0.055, 0.29], [-0.066, 0.22], [-0.05, 0.14]].map(([y, z]) => new Vector3(0, y, z)));
  hook.add(put(new TubeGeometry(over, 40, 0.024, 10).scale(2.1, 1, 1), m.steel));
  // Its latch, with a stud for the thumb.
  hook.add(put(slab(box(0.062, 0.13, 0.02), 0.02, 0.006), m.black, 0, 0.102, 0.17), put(new CylinderGeometry(0.022, 0.026, 0.022, 14), m.steel, 0, 0.128, 0.13));
  fuse(hook);
  root.add(strap, hook);
  const half = THINGS.card.size[2]! / 2;
  /** The middle of the strap at every step, and how far it is lifted where it lies over itself. */
  const [mid, high] = [new Float32Array((n + 1) * 3), new Float32Array(n + 1)];
  const way = new Float32Array((n + 1) * 3);
  const at = Array.from({ length: LOOP + 2 }, () => new Vector3());
  const [p, t, up, side, face, last] = [new Vector3(), new Vector3(), new Vector3(0, 1, 0), new Vector3(), new Vector3(), new Vector3()];
  return {
    root,
    set(o, card) {
      card.position.set(o[1]!, o[2]!, o[3]!);
      card.quaternion.set(o[4]!, o[5]!, o[6]!, o[7]!);
      hook.position.set(0, 0.05, -half - HOOK + 0.12).applyQuaternion(card.quaternion).add(card.position);
      hook.quaternion.copy(card.quaternion);
      for (let k = 0; k <= LOOP + 1; k++) {
        const j = 8 + (k > LOOP ? 0 : k) * 3;
        at[k]!.set(o[j]!, o[j + 1]!, o[j + 2]!);
      }
      face.set(0, 1, 0).applyQuaternion(card.quaternion);
      for (let i = 0; i <= n; i++) {
        const x = (i / n) * (LOOP + 1);
        const k = Math.min(LOOP, Math.floor(x));
        const u = x - k;
        const [a, b, c, d] = [at[Math.max(0, k - 1)]!, at[k]!, at[k + 1]!, at[Math.min(LOOP + 1, k + 2)]!];
        const [u2, u3] = [u * u, u * u * u];
        const [ka, kb, kc, kd] = [-0.5 * u + u2 - 0.5 * u3, 1 - 2.5 * u2 + 1.5 * u3, 0.5 * u + 2 * u2 - 1.5 * u3, -0.5 * u2 + 0.5 * u3];
        const [da, db, dc, dd] = [-0.5 + 2 * u - 1.5 * u2, -5 * u + 4.5 * u2, 0.5 + 4 * u - 4.5 * u2, -u + 1.5 * u2];
        p.set(a.x * ka + b.x * kb + c.x * kc + d.x * kd, a.y * ka + b.y * kb + c.y * kc + d.y * kd, a.z * ka + b.z * kb + c.z * kc + d.z * kd);
        t.set(a.x * da + b.x * db + c.x * dc + d.x * dd, a.y * da + b.y * db + c.y * dc + d.y * dd, a.z * da + b.z * db + c.z * dc + d.z * dd).normalize();
        mid.set([p.x, p.y, p.z], i * 3);
        way.set([t.x, t.y, t.z], i * 3);
      }
      // Where it crosses itself the later turn goes over the earlier one.
      high.fill(0);
      for (let i = 12; i <= n; i++) for (let j = 0; j < i - 12 && n - i + j > 12; j++) {
        const [a, b, c] = [mid[i * 3]! - mid[j * 3]!, mid[i * 3 + 1]! - mid[j * 3 + 1]!, mid[i * 3 + 2]! - mid[j * 3 + 2]!];
        const s = 1 - Math.sqrt(a * a + c * c) / 0.3;
        if (s > 0 && Math.abs(b) < 0.1) high[i] = Math.max(high[i]!, high[j]! + THICK * 1.25 * Math.min(1, s * 2.2));
      }
      for (let i = 0; i <= n; i++) {
        p.fromArray(mid, i * 3).setY(mid[i * 3 + 1]! + (high[Math.max(0, i - 1)]! + high[i]! * 2 + high[Math.min(n, i + 1)]!) / 4);
        t.fromArray(way, i * 3);
        // Flat on the cloth where it lies; where it hangs, it faces the way the card does.
        const down = Math.min(1, Math.abs(t.y) * 1.4);
        side.crossVectors(t, up).multiplyScalar(1 - down);
        last.crossVectors(t, face);
        if (last.dot(side) < 0) last.negate();
        side.addScaledVector(last, down).normalize();
        last.crossVectors(side, t).normalize();
        if (last.y < 0 && down < 0.5) last.negate();
        for (let k = 0; k < K; k++) {
          const [u, v, a, b] = ROUND[k]!;
          const o = i * K + k;
          // Webbing seldom lies quite flat: one edge a hair up.
          P.setXYZ(o, p.x + side.x * u * WIDE + last.x * v * THICK, p.y + side.y * u * WIDE + last.y * v * THICK + (u + 0.5) * 0.012, p.z + side.z * u * WIDE + last.z * v * THICK);
          const l = Math.hypot(a, b);
          N.setXYZ(o, (side.x * a + last.x * b) / l, (side.y * a + last.y * b) / l, (side.z * a + last.z * b) / l);
        }
      }
      P.needsUpdate = N.needsUpdate = true;
    },
  };
}
