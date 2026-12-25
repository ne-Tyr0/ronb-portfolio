// The pass hangs on a woven sling. The engine (engine/src/sling.rs) says where its points are; here they become webbing.
import { BufferAttribute, BufferGeometry, DoubleSide, DynamicDrawUsage, Group, Mesh, MeshStandardMaterial, type Object3D, TorusGeometry, Vector3 } from 'three';
import type { Look } from './arm';
import { LOOP } from './engine';
import { HOOK, THINGS } from './layout.js';
import { box, css, own, picture, put, slab, tiled } from './make';
import { mono } from './print';

const WIDE = 0.17;
const STEPS = 5;
export interface Sling3 {
  root: Object3D;
  /** The engine's answers (Pass.out): the card goes there, and the loop after it. */
  set(out: Float32Array, card: Object3D): void;
}
export function sling(m: Look): Sling3 {
  const root = own(new Group());
  const n = (LOOP + 1) * STEPS;
  const [pos, nor, uv] = [new Float32Array((n + 1) * 6), new Float32Array((n + 1) * 6), new Float32Array((n + 1) * 4)];
  const ix: number[] = [];
  for (let i = 0; i <= n; i++) {
    uv.set([(i / n) * 3, 1, (i / n) * 3, 0], i * 4);
    if (i) ix.push(i * 2 - 2, i * 2 - 1, i * 2, i * 2, i * 2 - 1, i * 2 + 1);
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
    c.fillStyle = css('--b3-steel', 0.16);
    c.fillRect(0, 5, w, 2);
    c.fillRect(0, h - 7, w, 2);
    c.fillStyle = css('--b3-paint');
    c.font = mono(34, 700);
    c.textAlign = 'center';
    for (const x of [w * 0.25, w * 0.75]) c.fillText('[YOUR SLING]', x, 44);
  }), 1);
  const strap = new Mesh(g, new MeshStandardMaterial({ map: web, roughness: 0.78, side: DoubleSide }));
  strap.castShadow = strap.receiveShadow = true;
  strap.frustumCulled = false;
  // Where both its ends meet: a sewn fold, a swivel, a snap hook.
  const hook = own(new Group());
  hook.add(put(slab(box(0.2, 0.26, 0.04), 0.075, 0.02), m.black, 0, -0.035, -0.17), put(slab(box(0.15, 0.09, 0.03), 0.07, 0.02), m.steel, 0, -0.03, -0.01));
  hook.add(put(new TorusGeometry(0.085, 0.02, 10, 26).scale(0.8, 1.25, 1).rotateX(Math.PI / 2), m.steel, 0, 0, 0.13));
  root.add(strap, hook);
  const half = THINGS.card.size[2]! / 2;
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
        // Flat on the cloth where it lies; where it hangs, it faces the way the card does.
        const down = Math.min(1, Math.abs(t.y) * 1.4);
        side.crossVectors(t, up).multiplyScalar(1 - down);
        last.crossVectors(t, face);
        if (last.dot(side) < 0) last.negate();
        side.addScaledVector(last, down).normalize();
        const w = WIDE / 2;
        P.setXYZ(i * 2, p.x - side.x * w, p.y - side.y * w, p.z - side.z * w);
        // Webbing seldom lies quite flat: one edge a hair up.
        P.setXYZ(i * 2 + 1, p.x + side.x * w, p.y + side.y * w + 0.014, p.z + side.z * w);
        last.crossVectors(side, t);
        if (last.y < 0 && down < 0.5) last.negate();
        N.setXYZ(i * 2, last.x, last.y, last.z);
        N.setXYZ(i * 2 + 1, last.x, last.y, last.z);
      }
      P.needsUpdate = N.needsUpdate = true;
    },
  };
}
