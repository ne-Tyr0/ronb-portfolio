// Cael: its sculpted parts (models.ts) where the engine puts them, its fingers as wide as the engine says, its light.
import { Group, Mesh, type Object3D, Vector3 } from 'three';
import { bolts, bone, round } from './arm';
import { alone, Cord, Loom, type Pin } from './cords';
import { stuff } from './make';
import type { Models } from './models';
import type { Coated } from './paint';

export interface Cael3 {
  root: Group;
  /** What it holds and what lies before it, in its own place, in the engine's order: the cube, then the puzzles. */
  hold: Group[];
  /** From the engine's buffer (engine/src/cael.rs, write). */
  set(b: Float32Array): void;
  /** For the pointer: its body, plain boxes. */
  body: { at: Object3D; size: [number, number, number]; mid: [number, number, number] }[];
}
export function buildCael(all: Models, c: Coated, holds: number): Cael3 {
  const root = new Group();
  const part = (n: string): Group => bone(all, n, c, n === 'mount' ? [bolts(round(12, 1.44, 0.07, 0.092))] : []);
  const [mount, waist, chest, neck, head] = ['mount', 'waist', 'chest', 'neck', 'head'].map(part) as [Group, Group, Group, Group, Group];
  root.add(mount, waist, chest, head);
  chest.add(neck);
  neck.position.y = 2.06;

  const sides = [0, 1].map(() => {
    const [arm, fore, hand] = [part('arm'), part('fore2'), part('hand')] as [Group, Group, Group];
    // Two fingers and a thumb across from them.
    const fingers = ([[0, 0.13], [0, -0.13], [Math.PI, 0]] as const).map(([turn, z]) => {
      const [f, near, tip] = [new Group(), part('near'), part('tip')] as [Group, Group, Group];
      f.rotation.x = turn;
      near.position.set(0.5, 0.3, z);
      tip.position.x = 0.46;
      near.add(tip);
      f.add(near);
      hand.add(f);
      return { near, tip };
    });
    root.add(arm, fore, hand);
    return { arm, fore, hand, fingers };
  });
  const [blue, dark] = [stuff('--b3-cord', 0.55), stuff('--b3-black', 0.5)];
  const cords = sides.flatMap(({ arm, fore, hand }, k) => {
    // Out at the back of the elbow, whichever side that is, and on to the hand.
    const s = k ? 1 : -1;
    return [
      ...[-1, 1].map((i) => new Cord([[arm, 1.22, i * 0.06, s * 0.2], [arm, 1.45, i * 0.065, s * 0.42], [arm, 1.86, -0.12 + i * 0.07, s * 0.5], [fore, 0.22, -0.06 + i * 0.07, s * 0.46], [fore, 0.62, i * 0.06, s * 0.34], [fore, 0.8, i * 0.06, s * 0.16]], 0.036, i > 0 ? blue : dark, 30, 6)),
      ...[-1, 1].map((i) => new Cord([[fore, 1.5, i * 0.09, 0], [fore, 1.68, i * 0.13, 0], [hand, -0.02, i * 0.16, 0], [hand, 0.2, i * 0.12, 0]], 0.022, dark, 12, 5)),
    ];
  });
  const nape = [-1, 0, 1].map((i) => new Cord([[chest, i * 0.12, 1.95, -0.3], [chest, i * 0.13, 2.14, -0.44], [chest, i * 0.12, 2.3, -0.46], [head, i * 0.11, 0.18, -0.42], [head, i * 0.1, 0.34, -0.36]], 0.03, i ? dark : blue, 18, 6));
  const back = [-1, 0, 1].map((i) => new Cord([[mount, i * 0.16, 0.9, -0.5], [mount, i * 0.17, 1.2, -0.78], [mount, i * 0.17, 1.75, -0.82], [chest, i * 0.17, 0.0, -0.62], [chest, i * 0.16, 0.34, -0.42]], 0.045, i ? dark : blue, 26, 7));
  const wires = new Loom([...cords, ...nape, ...back]);
  // Its own feed: out at the back of the mount, down over the flange, and off across the floor the other way from the arm's.
  const off = ([[2.6, -3.4], [5.6, -3.6], [10, -5.2], [17, -5.4], [30, -10], [54, -14], [105, -30]] as const).map(([x, z]) => [0.913 * x + 0.407 * z, 0.913 * z - 0.407 * x] as const);
  const trail = new Loom([-1, 0, 1].map((i) => new Cord([[root, i * 0.2, 0.62, -0.9], [root, i * 0.21, 0.61, -1.3], [root, i * 0.24, 0.42, -1.78], [root, i * 0.27 + 0.03, 0.12, -2.25], [root, i * 0.27 + 0.2, 0.09, -2.9], ...off.map(([x, z]): Pin => [root, x + i * 0.11, 0.09, z + i * 0.27])], i ? 0.085 : 0.072, i ? stuff('--b3-rubber', 0.72) : blue, 280, 8)));
  trail.castShadow = true;
  root.add(wires, trail);
  let first = true;

  const line = head.children.find((o) => o.name === 'light') as Mesh;
  line.castShadow = false;
  line.geometry.computeBoundingBox();
  const mid = line.geometry.boundingBox!.getCenter(new Vector3()).y;
  const hold = Array.from({ length: holds }, () => {
    const g = new Group();
    root.add(g);
    return g;
  });
  const pose = (o: Object3D, b: Float32Array, k: number): void => {
    const i = 16 + k * 7;
    o.position.set(b[i]!, b[i + 1]!, b[i + 2]!);
    o.quaternion.set(b[i + 3]!, b[i + 4]!, b[i + 5]!, b[i + 6]!);
  };
  let was: number[] = [];
  const fresh = alone(root);
  return {
    root,
    hold,
    body: [{ at: chest, size: [3.0, 2.5, 1.5], mid: [0, 1.0, 0] }, { at: head, size: [1.7, 1.5, 1.7], mid: [0, 0.7, 0] }, { at: mount, size: [2.4, 2.2, 2.4], mid: [0, 1.1, 0] }, ...sides.flatMap((s) => [{ at: s.arm, size: [2.4, 0.9, 0.9] as [number, number, number], mid: [0.9, 0, 0] as [number, number, number] }, { at: s.fore, size: [2, 0.8, 0.8] as [number, number, number], mid: [0.9, 0, 0] as [number, number, number] }])],
    set(b) {
      const lid = Math.max(0.06, Math.abs(b[8]! * 2 - 1));
      line.scale.y = lid;
      line.position.y = mid * (1 - lid);
      line.updateMatrixWorld(true);
      // The rest, and the wires, only when it has moved.
      const now = Array.from(b.slice(9, 16 + 7 * (8 + hold.length)));
      if (now.every((v, i) => i === 2 || i === 3 || Math.abs(v - (was[i] ?? 9e9)) < 1e-6)) return;
      was = now;
      pose(chest, b, 0);
      pose(head, b, 1);
      sides.forEach((s, k) => {
        [s.arm, s.fore, s.hand].forEach((o, i) => pose(o, b, 2 + k * 3 + i));
        // The pads stay level with each other; past their widest, the hand opens flat.
        const open = b[9 + k]!;
        const flat = Math.max(0, open - 0.655) / 0.345;
        const a = Math.asin(Math.max(-0.4, Math.min(0.99, (open - 0.2) / 0.46)));
        for (const { near, tip } of s.fingers) {
          near.rotation.z = a + (1.2 - a) * flat;
          tip.rotation.z = -a + (a - 0.35) * flat;
        }
      });
      hold.forEach((o, i) => pose(o, b, 8 + i));
      fresh();
      wires.lay(root);
      if (first) trail.lay(root);
      first = false;
    },
  };
}
