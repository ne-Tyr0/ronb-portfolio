// Checks the two jars of beads as the page runs them (engine/src/beads.rs): rattled again and again, no bead leaves the glass
// or sinks into another, the jar never sinks into the cloth, and all of it comes to rest.
import { readFileSync } from 'node:fs';
import { JAR, JARS } from '../src/scripts/bench3d/layout.js';

const { instance: { exports: x } } = await WebAssembly.instantiate(readFileSync(new URL('../src/scripts/bench3d/engine.wasm', import.meta.url)), {});
const rot = ([x, y, z, w], [a, b, c]) => {
  const t = [2 * (y * c - z * b), 2 * (z * a - x * c), 2 * (x * b - y * a)];
  return [a + w * t[0] + y * t[2] - z * t[1], b + w * t[1] + z * t[0] - x * t[2], c + w * t[2] + x * t[1] - y * t[0]];
};
const R = JAR.bead / 2;
let bad = 0;
JARS.forEach(({ year, beads }, i) => {
  const n = beads.reduce((s, [, k]) => s + k, 0);
  x.jar_setup(i, n, JAR.r, JAR.floor, JAR.top, JAR.foot);
  const out = () => Array.from({ length: n + 1 }, (_, k) => [...new Float32Array(x.memory.buffer, x.jar_out(i) + k * 28, 7)]);
  let [wide, low, near, frames, fast, sunk] = [0, 9, 9, 0, 0, 0];
  let was = out();
  for (let go = 0; go < 8; go++) {
    x.jar_shake(i);
    let k = 0;
    while (x.jar_step(i, 1 / 60) && k++ < 600) {
      const now = out(), [jar, ...all] = now, back = [-jar[3], -jar[4], -jar[5], jar[6]];
      for (let a = 0; a < 40; a++) sunk = Math.min(sunk, rot(jar.slice(3), [Math.cos(a) * JAR.foot, 0, Math.sin(a) * JAR.foot])[1] + jar[1]);
      all.forEach((b, j) => {
        const p = rot(back, [b[0] - jar[0], b[1] - jar[1], b[2] - jar[2]]);
        wide = Math.max(wide, Math.hypot(p[0], p[2]) + R); low = Math.min(low, p[1] - R);
        fast = Math.max(fast, Math.hypot(...[0, 1, 2].map((c) => b[c] - was[j + 1][c])) * 60);
        for (let m = j + 1; m < n; m++) near = Math.min(near, Math.hypot(...[0, 1, 2].map((c) => b[c] - all[m][c])) / (2 * R));
      });
      was = now;
    }
    frames = Math.max(frames, k);
    if (k > 330) { bad++; console.log(`  FAIL ${year} does not come to rest`); }
  }
  const high = Math.max(...out().slice(1).map((b) => b[1])) + R;
  const ok = wide < JAR.r + 0.004 && low > JAR.floor - 0.004 && near > 0.84 && sunk > -0.003 && high < JAR.top && fast > 2;
  if (!ok) bad++;
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${year}: ${n} beads, ${high.toFixed(2)} high; at most ${wide.toFixed(3)} out of ${JAR.r}, ${low.toFixed(3)} low, ${near.toFixed(2)} of a bead apart, foot ${sunk.toFixed(3)}; ${fast.toFixed(1)} at the fastest, still after ${(frames / 60).toFixed(1)} s`);
});
process.exit(bad ? 1 : 0);
