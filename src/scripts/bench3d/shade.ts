// What throws the shade. A shadow needs only an outline, so every part that moves as one throws one plain shape instead of
// all its pieces: a fifth of the draws, and nothing to see of it but the shadow.
import { BufferGeometry, Float32BufferAttribute, type InstancedMesh, type Material, Mesh, MeshBasicMaterial, type Object3D, Vector3, type WebGLRenderer } from 'three';

/** Hidden from the picture; shown only while the shadows are drawn (only()). */
const quiet = new MeshBasicMaterial({ visible: false });
/** The shapes made here are drawn into the shadows and nowhere else. */
export function only(r: WebGLRenderer): void {
  const map = r.shadowMap as unknown as { render(...a: unknown[]): void };
  const was = map.render;
  map.render = (...a) => {
    quiet.visible = true;
    was.apply(map, a);
    quiet.visible = false;
  };
}
/** Points closer than this become one, and what is smaller is gone. */
function lump(all: Mesh[], cell: number): BufferGeometry | null {
  const [ids, sum, ix] = [new Map<number, number>(), [] as number[], [] as number[]];
  const v = new Vector3();
  for (const o of all) {
    o.updateMatrix();
    const [p, i] = [o.geometry.getAttribute('position'), o.geometry.index];
    const to = new Uint32Array(p.count);
    for (let k = 0; k < p.count; k++) {
      v.fromBufferAttribute(p, k).applyMatrix4(o.matrix);
      const key = ((Math.round(v.x / cell) + 1024) * 2048 + Math.round(v.y / cell) + 1024) * 2048 + Math.round(v.z / cell) + 1024;
      let id = ids.get(key);
      if (id === undefined) {
        ids.set(key, (id = sum.length / 4));
        sum.push(0, 0, 0, 0);
      }
      sum[id * 4]! += v.x;
      sum[id * 4 + 1]! += v.y;
      sum[id * 4 + 2]! += v.z;
      sum[id * 4 + 3]!++;
      to[k] = id;
    }
    const n = i ? i.count : p.count;
    for (let k = 0; k < n; k += 3) {
      const [a, b, c] = i ? [to[i.getX(k)]!, to[i.getX(k + 1)]!, to[i.getX(k + 2)]!] : [to[k]!, to[k + 1]!, to[k + 2]!];
      if (a !== b && b !== c && c !== a) ix.push(a, b, c);
    }
  }
  if (!ix.length) return null;
  const at = new Float32Array((sum.length / 4) * 3);
  for (let k = 0; k < sum.length / 4; k++) for (let c = 0; c < 3; c++) at[k * 3 + c] = sum[k * 4 + c]! / sum[k * 4 + 3]!;
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(at, 3));
  g.setIndex(ix);
  return g;
}
/** A shape that only throws shade. */
export function shade(g: BufferGeometry): Mesh {
  const s = new Mesh(g, quiet);
  s.castShadow = true;
  s.userData.own = true;
  s.raycast = () => {};
  return s;
}
/** Under here, the parts sitting on one thing throw one shape between them. What moves by itself (own) keeps its own. */
export function shades(root: Object3D, cell: number): void {
  const all: Object3D[] = [];
  root.traverse((o) => void all.push(o));
  for (const o of all) {
    const kids = o.children.filter((c): c is Mesh => (c as Mesh).isMesh && c.castShadow && !c.userData.own && !(c as InstancedMesh).isInstancedMesh && ((c as Mesh).material as Material).visible);
    if (!kids.length) continue;
    const g = lump(kids, cell);
    for (const k of kids) k.castShadow = false;
    if (g) o.add(shade(g));
  }
}
