// The tools as nine keys on a tray (choices.ts): one pressed clicks down and stays a little lower, and the clock says what was
// made with it. What Ron takes up next is a switch that has no cap yet.
import { BufferAttribute, BufferGeometry, CylinderGeometry, Group, type Mesh, MeshStandardMaterial, type Object3D, Path } from 'three';
import { KEYS, THINGS } from './layout.js';
import { box, css, own, picture, plate, put, slab, stuff } from './make';
import { sans } from './print';

export interface Keys {
  root: Group;
  /** Where each is touched, in its place on the tray. */
  touch: { size: [number, number, number]; mid: [number, number, number] }[];
  names: readonly string[];
  /** The finger on one, or on none (-1). */
  hold(i: number): void;
  /** The one that stays down, or none (-1): it goes all the way first. */
  set(i: number): void;
  at(): number;
  tick(dt: number, still: boolean): boolean;
}

const { pitch, tray, travel } = KEYS;
/** Its foot and its top, how high it is, how deep the hollow for the finger goes. */
const CAP = { foot: 0.6, top: 0.47, h: 0.27, hollow: 0.026, round: 0.075 };

/** A cap as it is moulded: narrower towards the top, its edge rounded over, hollowed from side to side. Its picture lies on it from above. */
function moulded(): BufferGeometry {
  // Each ring is a rounded square: how large, how high, how round.
  const N = 7;
  const rings: [size: number, y: number, round: number][] = [];
  for (let i = 0; i <= 5; i++) {
    const t = i / 5;
    rings.push([CAP.foot + (CAP.top + 0.03 - CAP.foot) * t ** 0.86, (CAP.h - 0.024) * t, CAP.round + 0.02 * t]);
  }
  for (let i = 1; i <= 4; i++) {
    const a = (i / 4) * (Math.PI / 2);
    rings.push([CAP.top + 0.03 - 0.034 * (1 - Math.cos(a)), CAP.h - 0.024 + 0.024 * Math.sin(a), CAP.round + 0.02]);
  }
  for (const s of [0.9, 0.7, 0.45, 0.2, 0.001]) rings.push([CAP.top * s, CAP.h, (CAP.round + 0.02) * s]);
  const at: number[] = [];
  const uv: number[] = [];
  const by = 4 * (N + 1);
  for (const [size, y, round] of rings) for (let c = 0; c < 4; c++) for (let k = 0; k <= N; k++) {
    const a = ((c + k / N) * Math.PI) / 2;
    const [ox, oz] = [[1, 1], [-1, 1], [-1, -1], [1, -1]][c]!.map((v) => v * (size / 2 - round));
    const [x, z] = [ox! + round * Math.cos(a), oz! + round * Math.sin(a)];
    const deep = y > CAP.h - 0.012 ? CAP.hollow * Math.max(0, 1 - (x / (CAP.top / 2)) ** 2) : 0;
    at.push(x, y - deep, z);
    uv.push(x / CAP.foot + 0.5, 0.5 - z / CAP.foot);
  }
  const face: number[] = [];
  for (let r = 0; r + 1 < rings.length; r++) for (let i = 0; i < by; i++) {
    const [a, b] = [r * by + i, r * by + ((i + 1) % by)];
    face.push(a, a + by, b, b, a + by, b + by);
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(at), 3));
  g.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2));
  g.setIndex(face);
  g.computeVertexNormals();
  return g;
}

/** What is on a cap: one word, or two under one another, as large as they fit. */
const legend = (name: string, ground: string, ink: string): MeshStandardMaterial => new MeshStandardMaterial({ roughness: 0.58, map: picture(384, 384, (c, w, h) => {
  c.fillStyle = css(ground);
  c.fillRect(0, 0, w, h);
  const words = name.split(' ').filter((s) => s !== 'and');
  const wide = (w * CAP.top * 0.86) / CAP.foot;
  let n = words.length > 1 ? 78 : 92;
  c.letterSpacing = '-1px';
  for (const s of words) {
    c.font = sans(n, 700);
    n = Math.min(n, (n * wide) / c.measureText(s).width);
  }
  c.font = sans(n, 700);
  c.fillStyle = css(ink);
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  words.forEach((s, i) => c.fillText(s, w / 2, h / 2 + n * 0.04 + (i - (words.length - 1) / 2) * n * 1.02));
}) });

export function buildKeys(all: readonly (readonly [string, readonly string[]])[]): Keys {
  const root = new Group();
  const [W, , H] = THINGS.tools.size as [number, number, number];
  const list = all.flatMap(([group, names]) => names.map((name) => ({ name, group })));
  const across = 3;
  const well = pitch * across + 0.06;
  // The tray: a floor, and a rim round it that the caps stand up out of.
  const rim = box(W, H, 0.2);
  rim.holes.push(box(well, well, 0.09, 0, 0, new Path()) as Path);
  root.add(put(slab(box(W - 0.05, H - 0.05, 0.18), 0.08, 0.02), stuff('--b3-rubber', 0.9)));
  root.add(put(slab(rim, tray - 0.03, 0.026), stuff('--b3-dark', 0.46, 0.35), 0, 0.03));
  root.add(put(slab(box(well + 0.02, well + 0.02, 0.08), 0.02, 0), stuff('--b3-black', 0.8), 0, 0.075));
  for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) {
    const [u, v] = [x * (W / 2 - 0.085), z * (H / 2 - 0.085)];
    root.add(put(new CylinderGeometry(0.036, 0.036, 0.012, 20), stuff('--b3-steel', 0.3, 0.95), u, tray + 0.002, v));
    root.add(put(new CylinderGeometry(0.018, 0.018, 0.004, 6), stuff('--b3-black', 0.8), u, tray + 0.0085, v));
  }

  const cap = moulded();
  const up = tray + 0.025;
  const keys = list.map(({ name, group }, i) => {
    const [x, z] = [((i % across) - 1) * pitch, (Math.floor(i / across) - 1) * pitch];
    let o: Object3D;
    let rest = up;
    if (group === 'NEXT') {
      // The switch by itself: its housing, and the cross a cap is pushed on to.
      root.add(put(slab(box(0.42, 0.42, 0.03), 0.1, 0.012), stuff('--b3-black', 0.5), x, 0.09, z - 0.07));
      root.add(put(slab(box(0.34, 0.34, 0.05), 0.1, 0.05), stuff('--b3-dark', 0.42), x, 0.18, z - 0.07));
      const stem = new Group();
      for (const [w, h] of [[0.12, 0.036], [0.036, 0.12]] as const) stem.add(put(slab(box(w, h, 0.006), 0.16, 0.006), stuff('--b3-wire-red', 0.5)));
      o = stem;
      rest = 0.235;
      o.position.set(x, rest, z - 0.07);
      const tag = put(plate(box(0.46, 0.115, 0.02), 0.46, 0.115), new MeshStandardMaterial({ roughness: 0.9, map: picture(460, 115, (c, w, h) => {
        c.fillStyle = css('--print-paper');
        c.fillRect(0, 0, w, h);
        c.fillStyle = css('--print-ground');
        c.font = sans(84, 700);
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText(name, w / 2, h * 0.52);
      }) }), x, 0.097, z + 0.225);
      tag.castShadow = false;
      root.add(tag);
    } else {
      const built = group === 'BUILT WITH';
      o = put(cap, built ? legend(name, '--b3-wire-green', '--print-paper') : legend(name, '--print-paper', '--print-raised'), x, rest, z) as Mesh;
      root.add(put(slab(box(0.4, 0.4, 0.03), 0.12, 0.012), stuff('--b3-black', 0.5), x, 0.09, z));
    }
    root.add(own(o));
    return { o, rest, x, z, low: 0, dip: 0 };
  });

  let held = -1;
  let set = -1;
  return {
    root,
    names: list.map((t) => t.name),
    touch: keys.map((k) => ({ size: [pitch, 0.3, pitch], mid: [k.x, tray + 0.12, k.z] })),
    hold(i) {
      held = i;
    },
    set(i) {
      set = i;
      if (i >= 0) keys[i]!.dip = 0.07;
    },
    at: () => set,
    tick(dt, still) {
      let moved = false;
      keys.forEach((k, i) => {
        // Down fast and all the way; up by its spring; the one that is on rests part of the way down.
        const to = i === held || k.dip > 0 ? travel : i === set ? travel * 0.8 : 0;
        if (k.low === to && k.dip <= 0) return;
        moved = true;
        const near = k.low + (to - k.low) * (1 - Math.exp(-dt * (to > k.low ? 46 : 24)));
        k.low = still || Math.abs(near - to) < 0.0008 ? to : near;
        if (k.low > travel * 0.97) k.dip = still ? 0 : k.dip - dt;
        k.o.position.y = k.rest - k.low;
      });
      return moved;
    },
  };
}
