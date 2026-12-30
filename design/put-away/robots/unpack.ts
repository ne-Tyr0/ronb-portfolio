// One packed mesh of robots.bin, back as it was (engine/models writes them). By itself, so the checks can read them too.
import { BufferAttribute, BufferGeometry } from 'three';

export function part(v: DataView, b: Uint8Array, start: number): BufferGeometry {
  const [points, faces] = [v.getUint32(start, true), v.getUint32(start + 4, true)];
  const [x, y, z, k] = [8, 12, 16, 20].map((o) => v.getFloat32(start + o, true)) as [number, number, number, number];
  let at = start + 24;
  const next = (): number => {
    let [n, by, c] = [0, 0, 0];
    do {
      c = b[at++]!;
      n |= (c & 127) << by;
      by += 7;
    } while (c > 127);
    return n;
  };
  const column = (): Int32Array => {
    const c = new Int32Array(points);
    let last = 0;
    for (let i = 0; i < points; i++) {
      const n = next();
      c[i] = last += (n >>> 1) ^ -(n & 1);
    }
    return c;
  };
  const place = new Float32Array(points * 3);
  [x, y, z].forEach((o, a) => column().forEach((c, i) => (place[i * 3 + a] = o + c * k)));
  const [u, w] = [column(), column()];
  const way = new Float32Array(points * 3);
  for (let i = 0; i < points; i++) {
    let [a, c] = [u[i]! / 511, w[i]! / 511];
    const d = 1 - Math.abs(a) - Math.abs(c);
    if (d < 0) [a, c] = [(1 - Math.abs(c)) * (a >= 0 ? 1 : -1), (1 - Math.abs(a)) * (c >= 0 ? 1 : -1)];
    const l = Math.hypot(a, c, d);
    way.set([a / l, c / l, d / l], i * 3);
  }
  const shade = new Float32Array(points);
  column().forEach((c, i) => (shade[i] = c / 63));
  const ix = points > 65535 ? new Uint32Array(faces * 3) : new Uint16Array(faces * 3);
  let top = 0;
  for (let i = 0; i < ix.length; i++) {
    const c = top - next();
    ix[i] = c;
    if (c === top) top++;
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(place, 3));
  g.setAttribute('normal', new BufferAttribute(way, 3));
  g.setAttribute('shut', new BufferAttribute(shade, 1));
  g.setIndex(new BufferAttribute(ix, 1));
  return g;
}
