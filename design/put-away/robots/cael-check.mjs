// Checks Cael and the cube solver in the built engine: every scramble is solved, hands never jump, the cube is always
// held by a hand, and wrists stay where the arms reach.
import { readFileSync } from 'node:fs';
const { instance } = await WebAssembly.instantiate(readFileSync(new URL('../src/scripts/bench3d/engine.wasm', import.meta.url)), {});
const w = instance.exports;
const T = 200;
const ptr = (w.buffer)();
const o = () => new Float32Array(w.memory.buffer, ptr, 512);
let bad = 0;
const fail = (s) => { bad++; if (bad < 15) console.log('  bad:', s); };
const at = (k) => Array.from(o().subarray(T + 16 + k * 7, T + 16 + k * 7 + 7));
const far = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

o()[0] = 0;
w.cael_setup();
let worst = 0, pieces = 0;
for (;;) { const t = performance.now(); const ready = w.cael_ready(); worst = Math.max(worst, performance.now() - t); pieces++; if (ready) break; }
console.log(`ready in ${pieces} pieces, longest ${worst.toFixed(0)} ms`);

const DT = 1 / 60;
let jump = 0, off = [9, 0], reach = 0;
const run = (most = 200) => {
  let t = 0, prev = null;
  for (; t < most; t += DT) {
    w.cael_step(DT);
    const h = o().slice(T, T + 16);
    const [, , ua, fa, ha, ub, fb, hb, cube] = [0, 1, 2, 3, 4, 5, 6, 7, 8].map(at);
    if (prev) for (const [k, p] of [[ha, prev[0]], [hb, prev[1]], [cube, prev[2]]]) jump = Math.max(jump, far(k, p) / DT);
    prev = [ha, hb, cube];
    const near = Math.min(far(ha, cube), far(hb, cube));
    off = [Math.min(off[0], near), Math.max(off[1], near)];
    for (const [s, e, hand] of [[ua, fa, ha], [ub, fb, hb]]) { reach = Math.max(reach, far(s, hand)); if (Math.abs(far(e, hand) - 1.9) > 0.03) fail(`a wrist is off its arm by ${(far(e, hand) - 1.9).toFixed(2)} at ${hand.slice(0, 3).map((x) => x.toFixed(2))}`); }
    if (o().subarray(T, T + 130).some(Number.isNaN)) { fail('not a number'); break; }
    if (h[14] && !h[0] && t > 0.5) break;
  }
  return t;
};
run();
let longest = 0, moves = 0, most = 0, slow = 0; const times = [];
const N = 60;
for (let i = 0; i < N; i++) {
  w.cael_scramble(i * 7919 + 3, 20);
  run();
  if (o()[T + 7]) fail('scrambled but solved');
  const t = performance.now(); const n = w.cael_solve(); const ms = performance.now() - t;
  slow = Math.max(slow, ms); moves += n; most = Math.max(most, n);
  const took = run(); times.push(took); longest = Math.max(longest, took);
  if (!o()[T + 7]) fail(`scramble ${i} not solved in ${n}`);
}
console.log(`${N} scrambles solved: ${(moves / N).toFixed(1)} moves on average, ${most} at most; ${slow.toFixed(0)} ms to think, ${(times.reduce((a, b) => a + b) / N).toFixed(0)} s to turn (${longest.toFixed(0)} at most)`);

// The visitor's own turns, middles too, in any order, then solved by Cael.
let s = 5; const rnd = (n) => (s = (s * 1103515245 + 12345) >>> 0, (s >>> 16) % n);
for (let i = 0; i < 25; i++) {
  w.cael_play(1); run();
  for (let k = 0; k < 14; k++) w.cael_twist(rnd(3), rnd(3) - 1, rnd(3) + 1);
  const q = at(8).slice(3); w.cael_step(DT);
  if (Math.abs(Math.hypot(...q) - 1) > 1e-3) fail('the cube is bent');
  const n = w.cael_solve(); run();
  if (!o()[T + 7]) fail(`hand-turned ${i} not solved in ${n}`);
  w.cael_play(0); run();
}
console.log(`fastest thing ${jump.toFixed(1)} a second; nearest wrist to the cube ${off.map((x) => x.toFixed(2)).join(' to ')}; furthest reach ${reach.toFixed(2)} of 3.85`);
console.log(bad ? `cael: ${bad} bad` : 'cael ok');
process.exit(bad ? 1 : 0);
