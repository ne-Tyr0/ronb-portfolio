// The two robots' meshes: sculpted in Rust (engine/models, run by `npm run models`), one packed file, unpacked here. A part
// is named "bone surface".
import type { BufferGeometry } from 'three';
import file from './robots.bin?url';
import { part } from './unpack';

export type Models = Map<string, BufferGeometry>;
export async function models(): Promise<Models> {
  const res = await fetch(file);
  const raw = new Uint8Array(await res.arrayBuffer());
  // Some servers unpack it on the way, and then it does not start as a packed file does.
  const all = raw[0] === 0x1f && raw[1] === 0x8b ? new Uint8Array(await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()) : raw;
  const v = new DataView(all.buffer, all.byteOffset, all.byteLength);
  const out: Models = new Map();
  for (let at = 0; at < all.length; ) {
    const n = v.getUint8(at);
    const name = String.fromCharCode(...all.subarray(at + 1, at + 1 + n));
    const size = v.getUint32(at + 1 + n, true);
    at += 5 + n;
    const g = part(v, all, at);
    // Glass is one clear sheet: no corner of it is darker.
    if (name.endsWith('glass')) (g.getAttribute('shut').array as Float32Array).fill(1);
    out.set(name, g);
    at += size;
  }
  return out;
}
