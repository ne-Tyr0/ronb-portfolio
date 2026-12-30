// Checks the bench's machine as the page runs it, on both layouts: the pass on its sling, and the way back for the 3x3.
import { readFileSync } from 'node:fs';
import { laid, LAYOUTS, mul, packSling } from '../src/scripts/bench3d/layout.js';

const bytes = readFileSync(new URL('../src/scripts/bench3d/engine.wasm', import.meta.url));
const inv = ([x, y, z, w]) => [-x, -y, -z, w];
const turn = (a, b) => { const d = mul(inv(a), b); return (2 * Math.asin(Math.min(1, Math.hypot(d[0], d[1], d[2]))) * 180) / Math.PI; };
let bad = 0;
const fail = (...a) => { bad++; console.log('  FAIL', ...a); };
const dt = 1 / 60;
for (const which of ['wide', 'tall']) {
  const { instance: { exports: x } } = await WebAssembly.instantiate(bytes, {});
  const b = () => new Float32Array(x.memory.buffer, x.buffer(), 512), l = LAYOUTS[which], out = [];
  // The pass: still at first; taken by its hook and by its loop, swung about, let go; back in its place, on its back, whole.
  {
    b().set(packSling(which));
    x.sling_setup();
    const O = 400, card = laid(l.stay.find((p) => p.kind === 'card')), pose = () => ({ p: [...b().subarray(O + 1, O + 4)], q: [...b().subarray(O + 4, O + 8)] });
    const loop = () => Array.from({ length: 29 }, (_, k) => [...b().subarray(O + 8 + k * 3, O + 11 + k * 3)]);
    const first = loop(), len = (p) => p.reduce((t, a, i) => t + Math.hypot(...a.map((v, j) => v - p[(i + 1) % p.length][j])), 0), l0 = len(first);
    let [late, under_, top, stretch] = [0, 9, 0, 1];
    for (const [k, hx] of [[-1, 2.5], [14, -1.5], [-1, -2]]) {
      x.sling_take(k);
      for (let i = 0; i < 150; i++) {
        const t = i / 150;
        x.sling_pull(card.p[0] + hx * Math.sin(t * 7), 3.4 + Math.sin(t * 5), card.p[2] + Math.cos(t * 6), 1, 0);
        x.step(dt);
        const c = pose(), L = loop();
        if (c.p.some(Number.isNaN)) throw new Error('the pass: NaN');
        under_ = Math.min(under_, ...L.map((p) => p[1])); top = Math.max(top, c.p[1]); stretch = Math.max(stretch, len(L) / l0);
      }
      x.sling_drop();
      let n = 0;
      do { x.step(dt); n++; } while (b()[O] > 0 && n < 600);
      late = Math.max(late, n * dt);
      const c = pose(), off = Math.hypot(...c.p.map((v, i) => v - card.p[i])), ang = turn(card.q, c.q);
      if (off > 0.05 || ang > 3) fail(which, 'the pass is not back:', off.toFixed(2), 'units', ang.toFixed(1), 'deg');
      if (n >= 600) fail(which, 'the pass never lies still');
    }
    if (under_ < 0) fail(which, 'the sling is in the ground', under_.toFixed(2));
    if (stretch > 1.12) fail(which, 'the sling stretches', stretch.toFixed(2));
    out.push(`| pass: lifted to ${top.toFixed(1)}, still ${late.toFixed(1)} s after it is let go, loop ${l0.toFixed(1)} long, at most ${stretch.toFixed(2)} of that`);
  }
  console.log(which.padEnd(4), out.join('  '));
}
// The 3x3: mixed up forty times, and always brought back by the way the machine finds, in few enough turns to watch.
{
  const { instance: { exports: x } } = await WebAssembly.instantiate(bytes, {});
  const b = () => new Float32Array(x.memory.buffer, x.buffer(), 512);
  while (!x.cael_ready());
  let [most, seed, slow] = [0, 7, 0];
  const any = (n) => (seed = (seed * 16807) % 2147483647) % n;
  for (let i = 0; i < 40; i++) {
    for (let k = 0; k < 12; k++) x.cube_turn(any(18));
    x.cael_cube();
    b().copyWithin(0, 200, 240);
    const t = performance.now(), n = x.way_back(), way = [...b().subarray(0, n)];
    slow = Math.max(slow, performance.now() - t);
    for (const m of way) x.cube_turn(m);
    if (!x.cube_solved()) fail('the 3x3 is not solved after', n, 'turns');
    most = Math.max(most, n);
  }
  if (most > 26) fail('the way back is long:', most, 'turns');
  console.log(`3x3  solved 40 times, at most ${most} turns, ${slow.toFixed(0)} ms to find them`);
}
console.log(bad ? `${bad} problems` : 'engine ok');
process.exit(bad ? 1 : 0);
