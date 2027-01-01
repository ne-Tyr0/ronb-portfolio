// Shapes and surfaces for the bench, all made here: no models, no pictures to load. A flat thing is a shape seen from above,
// given a height (slab) or none (plate); its surface is a small canvas.
import { BufferAttribute, BufferGeometry, CanvasTexture, Color, ExtrudeGeometry, type InstancedMesh, type Material, Matrix4, Mesh, MeshStandardMaterial, NoColorSpace, type Object3D, Path, RepeatWrapping, Shape, ShapeGeometry, SRGBColorSpace, type Texture } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { rgb } from '../color';

/** The surfaces most things share. */
export interface Look {
  paint: Material;
  black: Material;
  steel: Material;
  rubber: Material;
}
export const tone = (name: string): Color => new Color().setRGB(...rgb(name), SRGBColorSpace);
export const css = (name: string, a = 1): string => `rgb(${rgb(name).map((v) => Math.round(v * 255)).join(' ')} / ${a})`;

export function rng(seed: number): () => number {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
}

// ---- Shapes, seen from above: x right, y away from you.
/** A box with its own round for each corner: far left, far right, near right, near left. */
export function box(w: number, h: number, r: number | [number, number, number, number], cx = 0, cy = 0, s: Shape | Path = new Shape()): Shape {
  const [a, b, c, d] = typeof r === 'number' ? [r, r, r, r] : r;
  const [x, y, X, Y] = [cx - w / 2, cy - h / 2, cx + w / 2, cy + h / 2];
  s.moveTo(x + d, y);
  s.lineTo(X - c, y);
  if (c) s.absarc(X - c, y + c, c, -Math.PI / 2, 0, false);
  s.lineTo(X, Y - b);
  if (b) s.absarc(X - b, Y - b, b, 0, Math.PI / 2, false);
  s.lineTo(x + a, Y);
  if (a) s.absarc(x + a, Y - a, a, Math.PI / 2, Math.PI, false);
  s.lineTo(x, y + d);
  if (d) s.absarc(x + d, y + d, d, Math.PI, Math.PI * 1.5, false);
  return s as Shape;
}
/** From an SVG path of straight lines (the cut letters): each closed part, y down made y up. */
export function cut(d: string, k: number, ox: number, h = 100): Shape[] {
  const loops = d.split('M').filter(Boolean).map((p) => p.replace(/Z/g, '').split('L').map((q) => q.trim().split(/[ ,]+/).map(Number) as [number, number]));
  const size = (l: [number, number][]): number => Math.abs(l.reduce((s, [x, y], i) => { const [u, v] = l[(i + 1) % l.length]!; return s + x * v - u * y; }, 0));
  loops.sort((a, b) => size(b) - size(a));
  const pts = (l: [number, number][]): [number, number][] => l.map(([x, y]) => [(x + ox) * k, (h - y) * k]);
  const [outer, ...holes] = loops;
  const s = new Shape();
  pts(outer!).forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y)));
  s.closePath();
  for (const l of holes) {
    const p = new Path();
    pts(l).forEach(([x, y], i) => (i ? p.lineTo(x, y) : p.moveTo(x, y)));
    p.closePath();
    s.holes.push(p);
  }
  return [s];
}
/** A shape given a height, lying on y 0, its edges broken by a small bevel. */
export function slab(shape: Shape | Shape[], h: number, bevel = 0.03, curve = 10): BufferGeometry {
  const b = Math.min(bevel, h / 2.01);
  const g = new ExtrudeGeometry(shape, { depth: h - 2 * b, bevelEnabled: b > 0, bevelThickness: b, bevelSize: b, bevelOffset: -b, bevelSegments: 3, curveSegments: curve });
  g.translate(0, 0, b);
  g.rotateX(-Math.PI / 2);
  return g;
}
/** A shape with no height, facing up, its picture stretched over its box. */
export function plate(shape: Shape, w: number, h: number, curve = 10): BufferGeometry {
  const g = new ShapeGeometry(shape, curve);
  const p = g.getAttribute('position');
  const uv = g.getAttribute('uv');
  for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / w + 0.5, p.getY(i) / h + 0.5);
  g.rotateX(-Math.PI / 2);
  return g;
}
/** A mesh in its place, that throws and takes shade. */
export function put(g: BufferGeometry, m: Material, x = 0, y = 0, z = 0): Mesh {
  const o = new Mesh(g, m);
  o.position.set(x, y, z);
  o.castShadow = o.receiveShadow = true;
  return o;
}

/** Marks a part that moves by itself, so it is not fused with what it sits on. */
export const own = <T extends Object3D>(o: T): T => {
  o.userData.own = true;
  return o;
};
/** Points that are the same in every way become one, so a shape is worked out once at each corner, not once a triangle. */
export function weld(g: BufferGeometry): BufferGeometry {
  const from = Object.entries(g.attributes) as [string, BufferAttribute][];
  const n = g.getAttribute('position').count;
  // Every corner's numbers side by side in one row: a big thing has hundreds of thousands, and this is most of the work of
  // building the bench.
  const wide = from.reduce((sum, [, a]) => sum + a.itemSize, 0);
  const rows = new Float32Array(n * wide);
  let first = 0;
  for (const [, { array, itemSize }] of from) {
    for (let i = 0, r = first, k = 0; i < n; i++, r += wide) for (let q = 0; q < itemSize; q++) rows[r + q] = array[k++]! + 0;
    first += itemSize;
  }
  const bits = new Uint32Array(rows.buffer);
  const room = 2 ** Math.ceil(Math.log2(n * 2 + 2));
  const [table, to, kept] = [new Int32Array(room).fill(-1), new Uint32Array(n), new Uint32Array(n)];
  let count = 0;
  for (let i = 0; i < n; i++) {
    const r = i * wide;
    let h = 2166136261;
    for (let k = 0; k < wide; k++) h = Math.imul(h ^ bits[r + k]!, 16777619) ^ (h >>> 13);
    // Round numbers end in noughts: the top of it is stirred into the bottom, which is the part that is used.
    h = Math.imul(h ^ (h >>> 16), 0x45d9f3b);
    h ^= h >>> 15;
    for (let at = h & (room - 1); ; at = (at + 1) & (room - 1)) {
      const id = table[at]!;
      if (id < 0) {
        table[at] = to[i] = count;
        kept[count++] = r;
        break;
      }
      const j = kept[id]!;
      let k = 0;
      while (k < wide && bits[r + k] === bits[j + k]) k++;
      if (k === wide) {
        to[i] = id;
        break;
      }
    }
  }
  const out = new BufferGeometry();
  first = 0;
  for (const [name, { itemSize }] of from) {
    const w = new Float32Array(count * itemSize);
    for (let id = 0, k = 0; id < count; id++) for (let q = 0; q < itemSize; q++) w[k++] = rows[kept[id]! + first + q]!;
    out.setAttribute(name, new BufferAttribute(w, itemSize));
    first += itemSize;
  }
  const ix = g.index;
  out.setIndex(new BufferAttribute(ix ? new Uint32Array(ix.array).map((i) => to[i]!) : to, 1));
  return out;
}
/** A plain surface written into its points, so parts of any plain colour can be one mesh. */
function inks(g: BufferGeometry, m: MeshStandardMaterial, uv: boolean): void {
  const n = g.getAttribute('position').count;
  const [c, s] = [new Float32Array(n * 3), new Float32Array(n * 2)];
  for (let i = 0; i < n; i++) {
    m.color.toArray(c, i * 3);
    s.set([m.roughness, m.metalness], i * 2);
  }
  for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal' && !(uv && k === 'uv')) g.deleteAttribute(k);
  g.setAttribute('color', new BufferAttribute(c, 3));
  g.setAttribute('sort', new BufferAttribute(s, 2));
}
let mix: MeshStandardMaterial | null = null;
/** Any plain colour, dull or bright, metal or not: whatever its points say. */
export const mixed = (): MeshStandardMaterial => (mix ??= kin());
/** The same with a surface of its own (a grain, say), shared by every colour of it: stuff(...).userData.kin. */
export function kin(more: ConstructorParameters<typeof MeshStandardMaterial>[0] = {}): MeshStandardMaterial {
  const mix = new MeshStandardMaterial({ vertexColors: true, ...more });
  mix.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 sort;\nvarying vec2 vSort;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvSort = sort;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vSort;').replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vSort.x;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vSort.y;');
  };
  mix.customProgramCacheKey = () => 'mixed';
  return mix;
}
/** Everything under here that never moves apart becomes one mesh for each surface: a hundred parts, a handful of draws. */
export function fuse(root: Object3D): void {
  const sets = new Map<string, { o: Mesh; at: Matrix4 }[]>();
  const walk = (o: Object3D, up: Matrix4): void => {
    for (const c of o.children) {
      if (c.userData.own || (c as InstancedMesh).isInstancedMesh) continue;
      c.updateMatrix();
      const at = up.clone().multiply(c.matrix);
      const m = c as Mesh;
      if (m.isMesh) {
        const mat = m.material as Material;
        const key = `${((mat.userData.kin as Material | undefined) ?? (mat.userData.plain ? mixed() : mat)).uuid} ${m.castShadow} ${m.receiveShadow}`;
        sets.set(key, [...(sets.get(key) ?? []), { o: m, at }]);
      }
      walk(c, at);
    }
  };
  walk(root, new Matrix4());
  for (const all of sets.values()) {
    const own = all[0]!.o.material as Material;
    const shared = (own.userData.kin as MeshStandardMaterial | undefined) ?? (own.userData.plain ? mixed() : null);
    if (all.length < 2 && !shared) continue;
    const parts = all.map(({ o, at }) => {
      const g = o.geometry.clone().applyMatrix4(at);
      if (!g.index) g.setIndex(Array.from({ length: g.getAttribute('position').count }, (_, i) => i));
      if (shared) inks(g, o.material as MeshStandardMaterial, !!shared.normalMap);
      return g;
    });
    const one = put(weld(mergeGeometries(parts)!), shared ?? own);
    one.castShadow = all[0]!.o.castShadow;
    one.receiveShadow = all[0]!.o.receiveShadow;
    for (const { o } of all) o.removeFromParent();
    root.add(one);
  }
  // What is left empty goes.
  const empty = (o: Object3D): boolean => {
    for (const c of [...o.children]) if (empty(c)) o.remove(c);
    return !o.children.length && o.type === 'Group' && !o.userData.own && !o.userData.what;
  };
  empty(root);
}

// ---- Surfaces.
export type Paint = (c: CanvasRenderingContext2D, w: number, h: number) => void;
/** Once the graphics chip has it, the page's own copy goes: on a small computer the two share their memory. Not for one
 * that is painted on again later (late). */
const once = (t: CanvasTexture, el: HTMLCanvasElement): void => {
  t.onUpdate = () => {
    el.width = el.height = 0;
    t.onUpdate = null;
  };
};
export function picture(w: number, h: number, paint: Paint, colour = true, late = false): CanvasTexture {
  const el = document.createElement('canvas');
  el.width = w;
  el.height = h;
  paint(el.getContext('2d')!, w, h);
  const t = new CanvasTexture(el);
  t.colorSpace = colour ? SRGBColorSpace : NoColorSpace;
  t.anisotropy = 8;
  if (!late) once(t, el);
  return t;
}
/** A height picture (white high) made into the way its surface faces. */
export function relief(w: number, h: number, paint: Paint, deep: number): CanvasTexture {
  const el = document.createElement('canvas');
  el.width = w;
  el.height = h;
  const c = el.getContext('2d', { willReadFrequently: true })!;
  paint(c, w, h);
  const src = c.getImageData(0, 0, w, h).data;
  const out = c.createImageData(w, h);
  const at = (x: number, y: number): number => src[(((y + h) % h) * w + ((x + w) % w)) * 4]! / 255;
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const dx = (at(x - 1, y) - at(x + 1, y)) * deep;
      const dy = (at(x, y + 1) - at(x, y - 1)) * deep;
      const l = Math.hypot(dx, dy, 1);
      const i = (y * w + x) * 4;
      out.data[i] = ((dx / l) * 0.5 + 0.5) * 255;
      out.data[i + 1] = ((dy / l) * 0.5 + 0.5) * 255;
      out.data[i + 2] = ((1 / l) * 0.5 + 0.5) * 255;
      out.data[i + 3] = 255;
    }
  c.putImageData(out, 0, 0);
  const t = new CanvasTexture(el);
  t.colorSpace = NoColorSpace;
  t.anisotropy = 8;
  once(t, el);
  return t;
}
export const tiled = <T extends Texture>(t: T, x: number, y = x): T => {
  t.wrapS = t.wrapT = RepeatWrapping;
  t.repeat.set(x, y);
  return t;
};
/** Fine grain all over: cast paint, rubber, card. */
export const grain = (c: CanvasRenderingContext2D, w: number, h: number, seed: number, by: number, mid = 128): void => {
  const r = rng(seed);
  const d = c.createImageData(w, h);
  for (let i = 0; i < d.data.length; i += 4) {
    const v = mid + (r() - 0.5) * by;
    d.data[i] = d.data[i + 1] = d.data[i + 2] = v;
    d.data[i + 3] = 255;
  }
  c.putImageData(d, 0, 0);
};
export function stuff(name: string, rough: number, metal = 0, more: ConstructorParameters<typeof MeshStandardMaterial>[0] = {}): MeshStandardMaterial {
  const m = new MeshStandardMaterial({ color: tone(name), roughness: rough, metalness: metal, ...more });
  // Nothing but a colour and how it shines: it can share a mesh with others (fuse()).
  m.userData.plain = !Object.keys(more ?? {}).length;
  return m;
}
