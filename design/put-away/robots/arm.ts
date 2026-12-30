// The six-axis arm: its sculpted parts (models.ts) on the bones the engine turns, bolted down, its hoses clamped along it.
import { BufferAttribute, type BufferGeometry, Group, LatheGeometry, type Material, Matrix4, Mesh, MeshStandardMaterial, Quaternion, Vector2, Vector3, type Object3D } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { alone, Cord, Loom } from './cords';
import { ARM, HAND, lean } from './layout.js';
import { css, picture, plate, put, box, stuff } from './make';
import type { Models } from './models';
import { type Coated, COATS } from './paint';
import mark from '../../assets/ta-mark.svg?raw';

export interface Look {
  paint: Material;
  black: Material;
  steel: Material;
  rubber: Material;
}
export interface Arm3 {
  root: Group;
  /** Its hand, to ask where that is. */
  claw: Object3D;
  set(q: ArrayLike<number>, jaw: number): void;
}
const made = new WeakMap<Models, Map<string, BufferGeometry>>();
/** One bone, all its surfaces in one mesh: each point says which it is (paint.ts, COATS). Only what shines is by itself. */
export function bone(all: Models, name: string, c: Coated, bolted: BufferGeometry[] = []): Group {
  const g = new Group();
  g.userData.own = true;
  const known = made.get(all) ?? new Map<string, BufferGeometry>();
  made.set(all, known);
  let geo = known.get(name);
  if (!geo) {
    const parts = [...bolted];
    for (const [k, part] of all) {
      const [on, of] = k.split(' ') as [string, string];
      if (on === name && of !== 'light') parts.push(coated(part, (COATS as readonly string[]).indexOf(of)));
    }
    known.set(name, (geo = mergeGeometries(parts)!));
  }
  const light = all.get(`${name} light`);
  for (const [of, one, m] of [['body', geo, c.body], ['light', light, c.light]] as const) {
    if (!one) continue;
    const o = new Mesh(one, m);
    o.name = of;
    o.castShadow = o.receiveShadow = true;
    g.add(o);
  }
  return g;
}
const coated = (g: BufferGeometry, k: number): BufferGeometry => g.setAttribute('coat', new BufferAttribute(new Float32Array(g.getAttribute('position').count).fill(k), 1));
/** Cap screws, each with its head up on y 0; flat: facing along z instead. on: how the whole lot is turned and moved. */
export function bolts(at: { p: [number, number, number]; r: number; z?: boolean }[], on = new Matrix4()): BufferGeometry {
  const one = new LatheGeometry([[0, 0.035], [0.046, 0.035], [0.046, 0.1], [0.078, 0.1], [0.086, 0.092], [0.086, 0]].map(([x, y]) => new Vector2(x, y)), 12);
  one.deleteAttribute('uv');
  const flat = new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), Math.PI / 2);
  const all = mergeGeometries(at.map((b) => one.clone().applyMatrix4(new Matrix4().compose(new Vector3(...b.p), b.z ? flat : new Quaternion(), new Vector3(b.r, b.r, b.r).divideScalar(0.086)).premultiply(on))))!;
  all.setAttribute('shut', new BufferAttribute(new Float32Array(all.getAttribute('position').count).fill(1), 1));
  return coated(all, COATS.indexOf('steel'));
}
export const round = (n: number, r: number, y: number, size: number): { p: [number, number, number]; r: number }[] => Array.from({ length: n }, (_, i) => ({ p: [Math.cos((i / n) * Math.PI * 2) * r, y, Math.sin((i / n) * Math.PI * 2) * r], r: size }));

export function buildArm(all: Models, c: Coated): Arm3 {
  // Every ring of bolts a foundry arm has.
  const ring = (n: number, r: number, x: number, size: number): { p: [number, number, number]; r: number; z: boolean }[] => Array.from({ length: n }, (_, i) => ({ p: [x + Math.cos((i / n) * Math.PI * 2) * r, Math.sin((i / n) * Math.PI * 2) * r, 1.035] as [number, number, number], r: size, z: true }));
  const nose = new Matrix4().makeRotationZ(-Math.PI / 2).setPosition(1.0, ARM.e, 0);
  const [root, yaw, upper, fore, roll, wrist, claw] = ([
    ['foot', bolts(round(12, 1.62, 0.12, 0.12))],
    ['yaw', bolts(round(20, 1.12, 1.03, 0.062))],
    ['upper', bolts([...ring(14, 0.75, 0, 0.066), ...ring(12, 0.565, ARM.l1, 0.054)])],
    ['fore', bolts(round(10, 0.46, 0.2, 0.034), nose)],
    ['roll'], ['wrist'], ['claw'],
  ] as [string, BufferGeometry?][]).map(([n, b]) => bone(all, n, c, b ? [b] : [])) as [Group, Group, Group, Group, Group, Group, Group];
  root.add(yaw);
  yaw.add(upper);
  upper.position.set(ARM.a, ARM.h, 0);
  upper.add(fore);
  fore.position.x = ARM.l1;
  fore.add(roll);
  roll.position.y = ARM.e;
  roll.add(wrist);
  wrist.position.x = ARM.l2;
  wrist.add(claw);
  // The hand: two fingers beside each other, a thumb across from them; the same finger three times.
  const fingers = ([[0, 0.2], [0, -0.2], [Math.PI, 0]] as const).map(([turn, z]) => {
    const [f, near, tip] = [new Group(), bone(all, 'finger', c), bone(all, 'nail', c)];
    f.userData.own = true;
    f.rotation.x = turn;
    near.position.set(HAND.x, HAND.y, z);
    tip.position.x = HAND.l;
    near.add(tip);
    f.add(near);
    claw.add(f);
    return { near, tip };
  });

  // What is stuck on it: the site's mark along the link, and small notes of its own, as a machine has. All in one picture.
  type Sticker = { w: number; h: number; at: [number, number, number]; turn: number; paint(x: CanvasRenderingContext2D, w: number, h: number): void };
  const stickers: Sticker[] = [];
  const ink = css('--b3-black');
  let decals: MeshStandardMaterial | null = null;
  stickers.push({ w: 1.5, h: 0.42, at: [2.62, 0.3, 1.044], turn: 0, paint: (x, _w, h) => {
    const img = new Image();
    const here = x.getTransform();
    img.onload = () => {
      const s = h / img.height;
      x.setTransform(here);
      x.drawImage(img, 0, 0, img.width * s, h);
      decals!.map!.needsUpdate = true;
    };
    img.src = `data:image/svg+xml,${encodeURIComponent(mark.replace(/currentColor/gi, ink))}`;
  } });
  const note = (paper: string, words: string[]) => (x: CanvasRenderingContext2D, W: number, H: number): void => {
    x.fillStyle = paper;
    x.fillRect(0, 0, W, H);
    x.fillStyle = ink;
    // A triangle with a hand's mark in it, then what it says.
    const s = H * 0.72;
    x.beginPath();
    x.moveTo(H * 0.14 + s / 2, H * 0.14);
    x.lineTo(H * 0.14 + s, H * 0.14 + s * 0.9);
    x.lineTo(H * 0.14, H * 0.14 + s * 0.9);
    x.fill();
    x.fillStyle = paper;
    x.fillRect(H * 0.14 + s / 2 - H * 0.035, H * 0.4, H * 0.07, H * 0.22);
    x.fillRect(H * 0.14 + s / 2 - H * 0.035, H * 0.66, H * 0.07, H * 0.07);
    x.fillStyle = ink;
    x.font = `700 ${H * 0.27}px 'Space Mono', monospace`;
    words.forEach((t, i) => x.fillText(t, H * 1.02, H * (0.42 + i * 0.34)));
  };
  const tag = css('--b3-tag');
  stickers.push({ w: 0.62, h: 0.22, at: [0.98, -0.28, 1.094], turn: 0.27, paint: note(tag, ['KEEP', 'CLEAR']) }, { w: 0.5, h: 0.18, at: [4.02, -0.12, 1.094], turn: -0.1, paint: note(tag, ['PINCH', 'POINT']) });
  for (const [n, at] of [[2, [0.98, 0.6, 1.094]], [3, [4.12, 0.42, 1.094]]] as [number, [number, number, number]][]) stickers.push({ w: 0.24, h: 0.16, at, turn: 0, paint: (x, w, h) => {
    x.fillStyle = ink;
    x.font = `700 ${h * 0.95}px 'Space Mono', monospace`;
    x.textAlign = 'center';
    x.fillText(`A${n}`, w / 2, h * 0.82);
  } });
  const DOTS = 420;
  const [wide, tall] = [Math.max(...stickers.map((s) => s.w)), stickers.reduce((t, s) => t + s.h + 0.03, 0)];
  let from = 0;
  const cuts: BufferGeometry[] = [];
  decals = new MeshStandardMaterial({ transparent: true, roughness: 0.46, polygonOffset: true, polygonOffsetFactor: -2, map: picture(Math.round(wide * DOTS), Math.round(tall * DOTS), (x) => {
    for (const s of stickers) {
      x.save();
      x.translate(0, from * DOTS);
      s.paint(x, s.w * DOTS, s.h * DOTS);
      x.restore();
      const g = plate(box(s.w, s.h, 0.015), s.w, s.h);
      const uv = g.getAttribute('uv');
      for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) * s.w) / wide, 1 - (from + (1 - uv.getY(i)) * s.h) / tall);
      cuts.push(g.rotateX(Math.PI / 2).rotateZ(s.turn).translate(...s.at));
      from += s.h + 0.03;
    }
  }, true, true) });
  const stuck = put(mergeGeometries(cuts)!, decals);
  stuck.castShadow = false;
  upper.add(stuck);

  // ---- Its hoses: out at the back of the foot, up behind the turret, over the shoulder, along the link's back in their
  // clamps, a loop over the elbow, and in at the gearbox. Thin steel lines go on over the wrist.
  const blue = stuff('--b3-cord', 0.5);
  const dark = stuff('--b3-black', 0.5);
  const [rubber, bolt] = [stuff('--b3-rubber', 0.72), stuff('--b3-steel', 0.34, 1)];
  const hoses = [-1, 0, 1].map((i) => {
    const z = 0.76 + i * 0.262;
    const k = i * 0.26;
    return new Cord([
      [yaw, -0.72, 1.42, -0.14 + i * 0.13], [yaw, -1.05, 1.4, -0.12 + i * 0.16], [yaw, -1.5, 1.72, 0.04 + k * 0.8], [yaw, -1.46, 2.5, 0.3 + k], [upper, 0.12, 1.62, z - 0.12], [upper, 0.75, 1.24, z],
      [upper, 1.22, 1.1, z], [upper, 1.5, 1.1, z], [upper, 2.4, 1.07, z], [upper, 2.7, 1.045, z], [upper, 3.5, 0.93, z], [upper, 3.8, 0.885, z],
      [upper, 4.35, 1.0, z], [fore, -0.9, 1.75, z * 0.62], [fore, -0.35, 1.75 + Math.abs(i) * 0.02, -0.14 + i * 0.262], [fore, 0.2, 1.4, -0.14 + i * 0.262], [fore, 0.5, 1.39, -0.14 + i * 0.262], [fore, 0.86, 1.36, -0.14 + i * 0.24], [fore, 1.05, 1.06, -0.12 + i * 0.2], [fore, 1.0, 0.98, -0.12 + i * 0.18],
    ], i ? 0.105 : 0.098, i ? rubber : blue, 110, 9);
  });
  // What feeds it lies on the floor and goes off into the dark, further than anyone can see.
  const feeds = [-1, 0, 1].map((i) => new Cord([[root, -2.1, 0.5, i * 0.27], [root, -2.5, 0.44, i * 0.28], [root, -3.2, 0.13, i * 0.3 - 0.1], [root, -4.4, 0.1, i * 0.3 - 0.7], [root, -6.2, 0.1, i * 0.32 - 1.4], [root, -9.5, 0.1, i * 0.32 - 1.2], [root, -15, 0.1, i * 0.34 - 2.6], [root, -24, 0.1, i * 0.4 - 6.4], [root, -38, 0.1, i * 0.36 - 9], [root, -62, 0.1, i * 0.42 - 19], [root, -110, 0.1, i * 0.4 - 34]], i ? 0.1 : 0.085, i ? rubber : blue, 300, 8));
  const lines = [-1, 1].flatMap((s) => [-1, 1].map((i) => new Cord([[roll, 3.6, i * 0.1, s * 0.27], [roll, 3.86, i * 0.12, s * 0.45], [roll, 4.2, i * 0.13, s * 0.5], [wrist, 0.12, i * 0.12, s * 0.44], [wrist, 0.36, i * 0.1, s * 0.34], [wrist, 0.44, i * 0.09, s * 0.28]], 0.02, i * s > 0 ? bolt : dark, 26, 6)));
  const [cords, trail] = [new Loom([...hoses, ...lines]), new Loom(feeds)];
  cords.castShadow = trail.castShadow = true;
  root.add(cords, trail);

  let was: number[] = [];
  const fresh = alone(root);
  let first = true;
  return {
    root,
    claw,
    set(q, jaw) {
      // Its hoses are laid again only when it has moved.
      const now = [...Array.from(q).slice(0, 6), jaw];
      if (now.every((v, i) => Math.abs(v - (was[i] ?? 9e9)) < 1e-6)) return;
      was = now;
      yaw.rotation.y = q[0]!;
      upper.rotation.z = q[1]!;
      fore.rotation.z = q[2]!;
      roll.rotation.x = q[3]!;
      wrist.rotation.z = q[4]!;
      claw.rotation.x = q[5]!;
      const a = lean(jaw);
      for (const { near, tip } of fingers) {
        near.rotation.z = a;
        tip.rotation.z = -a;
      }
      fresh();
      cords.lay(root);
      if (first) trail.lay(root);
      first = false;
    },
  };
}
