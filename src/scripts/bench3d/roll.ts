// The tools as tools, in a roll of canvas (choices.ts): it lies rolled up on the mat, comes up and rolls open. A pocket each, with
// its name sewn on; what Ron takes up next has a pocket with nothing in it. One picked is drawn out a little, and the clock says
// what was made with it. The canvas really is wound up: moves.js says where each bit of it is (coil).
import { BoxGeometry, type BufferGeometry, ConeGeometry, CylinderGeometry, DoubleSide, Group, LatheGeometry, type Material, type Mesh, MeshStandardMaterial, PlaneGeometry, Shape, Vector2 } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Keys } from './keys';
import { ROLL } from './layout.js';
import { css, own, picture, put, relief, rng, slab, stuff, tiled } from './make';
import { coil, rolled, strapAt } from './moves.js';
import { sans } from './print';

export interface Roll extends Keys {
  /** What is touched while it is rolled up, and while it is open. */
  shut: Group;
  open: Group;
  /** How far open: 0 to 1. */
  unroll(t: number): void;
}
const { pitch, edge, high, long, cloth, mouth } = ROLL;
const DOT = 420;

/** Something flat that bends as the canvas does: from where each point of it would be if the canvas lay open. */
interface Bent { flat: Float32Array; faces: Float32Array; g: BufferGeometry }
const bent = (g: BufferGeometry): Bent => {
  g.computeVertexNormals();
  return { g, flat: Float32Array.from(g.getAttribute('position').array), faces: Float32Array.from(g.getAttribute('normal').array) };
};

export function buildRoll(all: readonly (readonly [string, readonly string[]])[]): Roll {
  const list = all.flatMap(([group, names]) => names.map((name) => ({ name, group })));
  const root = new Group();
  const inner = own(new Group());
  inner.position.y = ROLL.lift;
  root.add(inner);
  const [shut, open] = [own(new Group()), own(new Group())];
  root.add(shut);
  inner.add(open);
  const mid = (i: number): number => edge + pitch * (i + 0.5);
  const thread = (c: CanvasRenderingContext2D, dash = 13): void => {
    c.strokeStyle = css('--print-paper', 0.82);
    c.lineWidth = 5;
    c.lineCap = 'round';
    c.setLineDash([dash, dash * 0.8]);
  };
  /** Canvas: its colour, uneven from thread to thread both ways. */
  const woven = (seed: number, more: (c: CanvasRenderingContext2D, w: number, h: number) => void) => (c: CanvasRenderingContext2D, w: number, h: number): void => {
    const r = rng(seed);
    c.fillStyle = css('--b3-canvas');
    c.fillRect(0, 0, w, h);
    for (let i = 0; i < 2600; i++) {
      const up = r() > 0.5;
      c.fillStyle = r() > 0.5 ? css('--print-paper', 0.05) : css('--b3-black', 0.055);
      const [n, t] = [60 + r() * 320, 1 + r() * 2];
      c.fillRect(r() * w - n / 2, r() * h - n / 2, up ? t : n, up ? n : t);
    }
    more(c, w, h);
    c.setLineDash([]);
  };
  const weave = (x: number, y: number): MeshStandardMaterial['normalMap'] => tiled(relief(64, 64, (c, w, h) => {
    const d = c.createImageData(w, h);
    for (let y0 = 0; y0 < h; y0++) for (let x0 = 0; x0 < w; x0++) {
      const [u, v] = [Math.floor(x0 / 8), Math.floor(y0 / 8)];
      const over = (u + v) % 2 ? Math.sin((((x0 % 8) + 0.5) / 8) * Math.PI) : Math.sin((((y0 % 8) + 0.5) / 8) * Math.PI);
      d.data.set([over * 255, over * 255, over * 255, 255], (y0 * w + x0) * 4);
    }
    c.putImageData(d, 0, 0);
  }, 0.8), x * 6.5, y * 6.5);

  // The canvas itself, hemmed all round.
  const sheet = bent(new BoxGeometry(long, cloth, high, 170, 1, 2).translate(long / 2, cloth / 2, 0));
  const cotton = new MeshStandardMaterial({ roughness: 0.94, normalMap: weave(long, high), map: picture(Math.round(long * DOT), Math.round(high * DOT), woven(7, (c, w, h) => {
    thread(c);
    c.strokeRect(24, 24, w - 48, h - 48);
  })) });
  // The pockets: one strip sewn down between them, standing off where something is in it.
  const [N, wide] = [18, pitch * list.length];
  const strip = new PlaneGeometry(wide, mouth, N * list.length, 12).rotateX(-Math.PI / 2).translate(edge + wide / 2, 0, high / 2 - mouth / 2);
  const swell = (s: number, z: number): number => {
    const k = (s - edge) / pitch;
    const i = Math.max(0, Math.min(list.length - 1, Math.floor(k)));
    const down = Math.min(1, Math.max(0, (high / 2 - z) / mouth));
    const full = list[i]!.group === 'NEXT' ? 0.02 : 0.146;
    return cloth + 0.006 + full * Math.sin(Math.PI * Math.min(1, Math.max(0, k - i))) ** 0.7 * Math.min(1, down * 12);
  };
  const stand = (g: BufferGeometry, off = 0): BufferGeometry => {
    const p = g.getAttribute('position');
    for (let i = 0; i < p.count; i++) p.setY(i, swell(p.getX(i), p.getZ(i)) + off);
    return g;
  };
  const pockets = bent(stand(strip));
  const next = list.findIndex((t) => t.group === 'NEXT');
  /** A name up the length of its pocket, as large as it fits. */
  const upright = (c: CanvasRenderingContext2D, name: string, x: number, y: number, room: number, most: number): void => {
    c.save();
    c.translate(x, y);
    c.rotate(-Math.PI / 2);
    c.font = sans(most, 700);
    c.font = sans(Math.min(most, (most * room) / c.measureText(name).width), 700);
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(name, 0, most * 0.03);
    c.restore();
  };
  const pocketing = new MeshStandardMaterial({ roughness: 0.94, side: DoubleSide, normalMap: weave(wide, mouth), map: picture(Math.round(wide * DOT), Math.round(mouth * DOT), woven(23, (c, w, h) => {
    // The hem at the mouth, its shade, and the seams.
    c.fillStyle = css('--b3-black', 0.13);
    c.fillRect(0, 0.115 * DOT, w, 5);
    thread(c);
    c.beginPath();
    c.moveTo(0, 0.085 * DOT);
    c.lineTo(w, 0.085 * DOT);
    for (let i = 0; i <= list.length; i++) {
      const x = Math.min(w - 8, Math.max(8, i * pitch * DOT));
      c.moveTo(x, 0.085 * DOT);
      c.lineTo(x, h - 26);
    }
    c.moveTo(0, h - 26);
    c.lineTo(w, h - 26);
    c.stroke();
    if (next < 0) return;
    const [x, a, b] = [(next + 0.5) * pitch * DOT, 0.2 * DOT, h - 0.14 * DOT];
    thread(c, 16);
    c.strokeRect(x - 0.145 * DOT, a, 0.29 * DOT, b - a);
    c.fillStyle = css('--print-paper');
    upright(c, list[next]!.name, x, (a + b) / 2, (b - a) * 0.84, 0.16 * DOT);
  })) });
  // The names, on tape sewn to the pockets.
  const named = list.map((t, i) => ({ ...t, i })).filter((t) => t.group !== 'NEXT');
  const tape = { w: 0.3, h: mouth - 0.34, z: high / 2 - 0.14 - (mouth - 0.34) / 2 };
  const tapes = bent(mergeGeometries(named.map(({ i }, n) => {
    const g = new PlaneGeometry(tape.w, tape.h, 12, 4).rotateX(-Math.PI / 2).translate(mid(i), 0, tape.z);
    const uv = g.getAttribute('uv');
    for (let k = 0; k < uv.count; k++) uv.setX(k, (uv.getX(k) + n) / named.length);
    return stand(g, 0.012);
  })));
  const paper = new MeshStandardMaterial({ roughness: 0.86, map: picture(Math.round(tape.w * DOT) * named.length, Math.round(tape.h * DOT), (c, w, h) => {
    const each = w / named.length;
    c.fillStyle = css('--print-paper');
    c.fillRect(0, 0, w, h);
    named.forEach(({ name }, i) => {
      c.strokeStyle = css('--print-raised', 0.35);
      c.lineWidth = 3;
      c.setLineDash([9, 7]);
      for (const y of [16, h - 16]) {
        c.beginPath();
        c.moveTo(i * each + 10, y);
        c.lineTo((i + 1) * each - 10, y);
        c.stroke();
      }
      c.fillStyle = css('--print-raised');
      upright(c, name, (i + 0.5) * each, h / 2, h * 0.86, 0.19 * DOT);
    });
  }) });
  for (const [b, m] of [[sheet, cotton], [pockets, pocketing], [tapes, paper]] as const) {
    const o = own(put(b.g, m));
    // It goes where its points go.
    o.frustumCulled = false;
    inner.add(o);
  }

  // ---- The tools: each lies up its pocket, its tip away from the pocket's foot.
  const steel = stuff('--b3-steel', 0.28, 0.95);
  const dull = stuff('--b3-grey', 0.5, 0.85);
  const up = (g: BufferGeometry): BufferGeometry => g.rotateX(-Math.PI / 2);
  /** Turned on a lathe: how thick at how far up from its foot. */
  const turned = (points: [r: number, y: number][], n = 24): BufferGeometry => up(new LatheGeometry(points.map(([r, y]) => new Vector2(r, y)), n));
  const FOOT = high / 2 - 0.2;
  const tool = (kind: number, m: Material): Group => {
    const o = new Group();
    const add = (g: BufferGeometry, mat: Material, y = 0): Mesh => {
      const part = put(g, mat, 0, 0, -y);
      o.add(part);
      return part;
    };
    if (kind === 0) {
      // A pencil, six-sided, sharpened.
      add(up(new CylinderGeometry(0.062, 0.062, 1.86, 6, 1).translate(0, 0.93, 0)).toNonIndexed(), m);
      add(up(new CylinderGeometry(0.018, 0.06, 0.25, 18).translate(0, 1.985, 0)), stuff('--b3-cane', 0.85));
      add(up(new ConeGeometry(0.018, 0.085, 14).translate(0, 2.15, 0)), stuff('--b3-rubber', 0.45, 0.2));
    } else if (kind === 1) {
      // A screwdriver: a full handle with a waist, a long shaft, a flat tip.
      add(turned([[0, 0], [0.06, 0], [0.078, 0.03], [0.08, 1.2], [0.066, 1.34], [0.078, 1.44], [0.07, 1.52], [0.034, 1.56], [0, 1.56]], 10), m);
      add(up(new CylinderGeometry(0.026, 0.026, 0.6, 16).translate(0, 1.84, 0)), steel);
      add(slab(blade([[-0.026, 0], [-0.042, 0.06], [-0.036, 0.13], [0.036, 0.13], [0.042, 0.06], [0.026, 0]]), 0.024, 0.004), steel, 2.13).position.y = -0.012;
    } else if (kind === 2) {
      // A craft knife: a round handle, its collar, a blade ground to a slant.
      add(turned([[0, 0], [0.058, 0], [0.066, 0.02], [0.066, 1.5], [0, 1.5]]), m);
      add(turned([[0.06, 1.5], [0.07, 1.52], [0.07, 1.6], [0.052, 1.7], [0, 1.7]]), dull);
      add(slab(blade([[-0.045, 0], [-0.045, 0.52], [0.045, 0.2], [0.045, 0]]), 0.014, 0.003), steel, 1.68).position.y = -0.007;
    } else {
      // A file: a short round handle, its ring, a flat blade cut across.
      add(turned([[0, 0], [0.05, 0], [0.076, 0.05], [0.078, 1.1], [0.06, 1.4], [0, 1.4]]), m);
      add(turned([[0.058, 1.38], [0.064, 1.39], [0.064, 1.46], [0, 1.46]]), steel);
      add(slab(blade([[-0.066, 0], [-0.07, 0.74], [0.07, 0.74], [0.066, 0]]), 0.034, 0.005), rasp(), 1.44).position.y = -0.017;
    }
    return o;
  };
  const blade = (points: [number, number][]): Shape => new Shape(points.map(([x, y]) => new Vector2(x, y)));
  let cut: MeshStandardMaterial | null = null;
  const rasp = (): MeshStandardMaterial => (cut ??= stuff('--b3-grey', 0.42, 0.9, { normalMap: tiled(relief(64, 64, (c, w, h) => {
    c.fillStyle = 'black';
    c.fillRect(0, 0, w, h);
    c.strokeStyle = 'white';
    c.lineWidth = 5;
    for (let i = -8; i < 16; i++) {
      c.beginPath();
      c.moveTo(0, i * 8);
      c.lineTo(w, i * 8 + 32);
      c.stroke();
    }
  }, 1.6), 5, 5) }));
  const KIND = [0, 1, 2, 0, 3, 1, 0, 3];
  const [green, navy, black] = [stuff('--b3-wire-green', 0.42), stuff('--print-raised', 0.42), stuff('--b3-rubber', 0.5)];
  const tools = list.map(({ group }, i) => {
    if (group === 'NEXT') return null;
    const kind = KIND[i % KIND.length]!;
    const g = own(new Group());
    const slide = own(tool(kind, group === 'BUILT WITH' ? green : i % 2 ? black : navy));
    slide.scale.setScalar(0.88);
    slide.position.set(0, [0.055, 0.071, 0.062, 0.069][kind]! + 0.002, FOOT);
    g.add(slide);
    inner.add(g);
    return { g, slide, out: 0 };
  });

  // Two straps hold it shut: each is sewn to the canvas's outer edge, goes up round the roll and is snapped on top.
  const leather = stuff('--b3-clay', 0.72);
  const brass = stuff('--b3-pin', 0.32, 0.9);
  const straps = [-0.62, 0.62].map((z) => {
    const g = new BoxGeometry(ROLL.strap, 0.032, 0.21, 60, 1, 2).translate(ROLL.strap / 2, 0, z);
    // It goes the other way than the canvas, so what faces out has to be the other side of each face.
    const ix = g.getIndex()!;
    for (let i = 0; i < ix.count; i += 3) {
      const last = ix.getX(i + 2);
      ix.setX(i + 2, ix.getX(i + 1));
      ix.setX(i + 1, last);
    }
    const b = bent(g);
    for (let i = 0; i < b.faces.length; i += 3) for (const k of [1, 2]) b.faces[i + k]! *= -1;
    const o = own(put(b.g, leather));
    o.frustumCulled = false;
    const stud = own(put(slabbed(), brass));
    inner.add(o, stud);
    return { b, stud, z };
  });

  const bend = ({ flat, faces, g }: Bent, where: (s: number) => { x: number; y: number; turn: number }): void => {
    const [p, n] = [g.getAttribute('position'), g.getAttribute('normal')];
    let last = NaN;
    let [x, y, c, s] = [0, 0, 1, 0];
    for (let i = 0; i < flat.length; i += 3) {
      if (flat[i] !== last) {
        last = flat[i]!;
        const w = where(last);
        [x, y, c, s] = [w.x, w.y, Math.cos(w.turn), Math.sin(w.turn)];
      }
      const [h, nx, ny] = [flat[i + 1]!, faces[i]!, faces[i + 1]!];
      p.setXYZ(i / 3, x - h * s, y + h * c, flat[i + 2]!);
      n.setXYZ(i / 3, nx * c - ny * s, nx * s + ny * c, faces[i + 2]!);
    }
    p.needsUpdate = n.needsUpdate = true;
  };
  const unroll = (t: number): void => {
    const { u, strap } = rolled(t);
    for (const b of [sheet, pockets, tapes]) bend(b, (s) => coil(u, s));
    tools.forEach((o, i) => {
      if (!o) return;
      const w = coil(u, mid(i));
      o.g.position.set(w.x - cloth * Math.sin(w.turn), w.y + cloth * Math.cos(w.turn), 0);
      o.g.rotation.z = w.turn;
    });
    const lies = strapAt(strap);
    for (const { b, stud, z } of straps) {
      bend(b, lies);
      const w = lies(ROLL.strap - 0.13);
      stud.position.set(w.x + 0.02 * Math.sin(w.turn), w.y - 0.02 * Math.cos(w.turn), z);
      stud.rotation.z = w.turn + Math.PI;
    }
    inner.position.x = -u / 2;
    // Only what is there to be touched can be.
    shut.scale.setScalar(t > 0.9 ? 1e-4 : 1);
    open.scale.setScalar(t > 0.9 ? 1 : 1e-4);
  };
  unroll(0);

  let held = -1;
  let set = -1;
  return {
    root, shut, open, unroll,
    names: list.map((t) => t.name),
    touch: list.map((_, i) => ({ size: [pitch, 0.3, high], mid: [mid(i), 0.1, 0] })),
    hold(i) {
      held = i;
    },
    set(i) {
      set = i;
    },
    at: () => set,
    tick(dt, still) {
      let moved = false;
      tools.forEach((o, i) => {
        if (!o) return;
        const to = i === set ? ROLL.out : i === held ? ROLL.out * 0.25 : 0;
        if (o.out === to) return;
        moved = true;
        const near = o.out + (to - o.out) * (1 - Math.exp(-dt * 11));
        o.out = still || Math.abs(near - to) < 0.0008 ? to : near;
        o.slide.position.z = FOOT - o.out;
      });
      return moved;
    },
  };
}
/** A snap, domed. */
const slabbed = (): BufferGeometry => new LatheGeometry([[0.056, 0], [0.05, 0.018], [0.03, 0.03], [0, 0.034]].map(([r, y]) => new Vector2(r, y)), 20);
