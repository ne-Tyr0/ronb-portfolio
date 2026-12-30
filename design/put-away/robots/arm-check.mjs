// Checks the bench's machine as the page runs it: every thing, on both layouts. The hand gets
// there, holds it without slipping, shows it where it should be, touches nothing else, never jumps, and lays it back.
import { readFileSync } from 'node:fs';
import { ARM, HAND, LAYOUTS, laid, lean, THINGS, mul, pack, packSling, shown } from '../src/scripts/bench3d/layout.js';

const bytes = readFileSync(new URL('../src/scripts/bench3d/engine.wasm', import.meta.url));
const rot = ([x, y, z, w], [a, b, c]) => {
  const t = [2 * (y * c - z * b), 2 * (z * a - x * c), 2 * (x * b - y * a)];
  return [a + w * t[0] + y * t[2] - z * t[1], b + w * t[1] + z * t[0] - x * t[2], c + w * t[2] + x * t[1] - y * t[0]];
};
const add = (a, b, k = 1) => a.map((v, i) => v + b[i] * k);
const len = (a) => Math.hypot(...a);
const inv = ([x, y, z, w]) => [-x, -y, -z, w];
const about = (a, t) => [...a.map((v) => v * Math.sin(t / 2)), Math.cos(t / 2)];
const at = (P, Q) => ({ p: add(P.p, rot(P.q, Q.p)), q: mul(P.q, Q.q) });
const turn = (a, b) => { const d = mul(inv(a), b); return (2 * Math.asin(Math.min(1, Math.hypot(d[0], d[1], d[2]))) * 180) / Math.PI; };
function fk(base, q) {
  const r2 = mul(about([0, 1, 0], q[0]), about([0, 0, 1], q[1])), r3 = mul(r2, about([0, 0, 1], q[2]));
  const s = add(base, rot(about([0, 1, 0], q[0]), [ARM.a, ARM.h, 0])), e = add(s, rot(r2, [ARM.l1, 0, 0])), w = add(e, rot(r3, [ARM.l2, ARM.e, 0]));
  const r6 = mul(mul(mul(r3, about([1, 0, 0], q[3])), about([0, 0, 1], q[4])), about([1, 0, 0], q[5]));
  return { s, e, w, side: rot(r2, [0, 0, 1]), over: add(e, rot(r3, [0, ARM.e, 0])), tool: { p: add(w, rot(r6, [ARM.d, 0, 0])), q: r6 } };
}
/** How far a point is from a thing where it lies. */
const gap = (pt, pl) => {
  const [sx, sy, sz] = THINGS[pl.kind].size, r = laid(pl), l = rot(inv(r.q), add(pt, r.p, -1));
  return Math.hypot(Math.max(0, Math.abs(l[0]) - sx / 2), Math.max(0, l[1] - sy, -l[1]), Math.max(0, Math.abs(l[2]) - sz / 2));
};
/** The arm as round lines: from, to, how thick. What ends in the fingers comes last. */
const lines = (s, jaw) => {
  const c = (x, y, z) => add(s.w, rot(s.tool.q, [x, y, z])), a = lean(jaw);
  const out = [[add(s.s, s.side, 0.76), add(s.e, s.side, 0.76), 0.72], [s.e, s.over, 0.78], [s.over, s.w, 0.5], [s.w, c(1.1, 0, 0), 0.44], [c(1.0, -0.45, 0), c(1.0, 0.45, 0), 0.4]];
  for (const [y, z] of [[1, 0.2], [1, -0.2], [-1, 0]]) {
    const [k, m] = [c(HAND.x, y * HAND.y, z), c(HAND.x + HAND.l * Math.cos(a), y * (HAND.y + HAND.l * Math.sin(a)), z)];
    out.push([k, m, 0.15], [m, add(m, rot(s.tool.q, [0.6, 0, 0])), 0.14]);
  }
  return out;
};
let bad = 0;
const fail = (...a) => { bad++; console.log('  FAIL', ...a); };
for (const [which, l] of Object.entries(LAYOUTS)) {
  const { instance: { exports: x } } = await WebAssembly.instantiate(bytes, {});
  const b = () => new Float32Array(x.memory.buffer, x.buffer(), 512);
  b().set(pack(which));
  x.setup();
  const dt = 1 / 60, out = [];
  let q = [...b().subarray(0, 6)], top = 0, when = '', cost = 0, steps = 0;
  let now = '';
  const go = () => {
    const t = performance.now(); x.step(dt); cost += performance.now() - t; steps++;
    const n = [...b().subarray(0, 6)];
    n.forEach((v, i) => { const w = Math.abs(v - q[i]) / dt; if (w > top) { top = w; when = `axis ${i + 1}, ${now}, part ${b()[7]}`; } }); q = n;
    if (n.some(Number.isNaN)) throw new Error('NaN');
    return { phase: b()[7], jaw: b()[6], took: b()[9], thing: (i) => ({ p: [...b().subarray(11 + i * 7, 14 + i * 7)], q: [...b().subarray(14 + i * 7, 18 + i * 7)] }), ...fk(l.base, n) };
  };
  for (let i = 0; i < 90; i++) go();
  const obstacles = [...l.places, ...l.stay];
  // Everything it could touch, for one moment: the ground, Cael (its body and hands, as a post), what lies about.
  const clear = (s, not, seen) => {
    for (const [a, z, r] of lines(s, s.jaw)) for (let u = 0; u <= 1; u += 0.125) {
      const p = a.map((v, j) => v + (z[j] - v) * u);
      if (p[1] - r < seen.low) seen.low = p[1] - r;
      if (p[1] < 6.4) seen.cael = Math.min(seen.cael, Math.hypot(p[0] - l.cael.x, p[2] - l.cael.z) - r);
      obstacles.forEach((o, j) => { if (j === not) return; const g = gap(p, o) - r; if (g < seen.near) { seen.near = g; seen.who = `${o.kind} in ${s.phase}`; } });
    }
  };
  const judge = (name, seen) => {
    if (seen.near < 0.02) fail(which, name, 'arm touches', seen.who, seen.near.toFixed(2));
    if (seen.cael < 2.0) fail(which, name, 'arm near Cael', seen.cael.toFixed(2));
    if (seen.low < 0.0) fail(which, name, 'arm in the ground', seen.low.toFixed(2));
  };
  l.places.forEach((pl, i) => {
    const t = THINGS[pl.kind], rest = laid(pl), show = shown(l.show);
    now = pl.kind;
    x.pick(i);
    let s, slip = 0, grab = 9;
    const seen = { near: 9, who: '', low: 9, cael: 99 };
    const look = () => {
      clear(s, s.phase > 1 ? i : -1, seen);
      if (s.phase === 4) grab = Math.min(grab, len(add(at(rest, t.grip).p, s.tool.p, -1)));
      if (s.phase >= 4 && s.phase !== 9 && s.phase !== 10) { const g = at(s.thing(i), t.grip); slip = Math.max(slip, len(add(g.p, s.tool.p, -1))); }
    };
    for (let k = 0; k < 900; k++) { s = go(); look(); if (s.phase === 6) break; }
    for (let k = 0; k < 40; k++) s = go();
    const h = s.thing(i), miss = len(add(h.p, show.p, -1)), ang = turn(show.q, h.q), took = s.took;
    x.back();
    let n = 0; do { s = go(); look(); n++; } while (s.phase !== 0 && n < 1200);
    for (let k = 0; k < 90; k++) s = go();
    const home = len(add(s.thing(i).p, rest.p, -1));
    out.push(`${pl.kind} ${took.toFixed(1)}/${(n * dt).toFixed(1)}s`);
    if (miss > 0.06 || ang > 1.5) fail(which, pl.kind, 'shown off by', miss.toFixed(2), 'units', ang.toFixed(1), 'deg');
    if (home > 1e-3) fail(which, pl.kind, 'not laid back', home.toFixed(3));
    if (slip > 0.03 || grab > 0.03) fail(which, pl.kind, 'slips', slip.toFixed(3), 'misses', grab.toFixed(3));
    judge(pl.kind, seen);
  });
  // Free, it goes after a pointer that wanders all over the room, high and low, near and far: every joint must work, the
  // hand must come near and look at it, and nothing may be touched or twitch.
  {
    now = 'following';
    const span = Array(6).fill(0).map(() => [9e9, -9e9]), seen = { near: 9, who: '', low: 9, cael: 99 };
    let [far, off, n, jerk, v0] = [0, 0, 0, 0, null];
    const spots = []; // About as wide as the felt in the picture.
    for (let k = 0; k < 60; k++) { const r = (a) => { const v = Math.sin(k * a + 1) * 43758.5; return v - Math.floor(v); }; spots.push([(r(12.9) * 2 - 1) * (which === 'wide' ? 8 : 5.2), r(78.2) * 7, -2 + r(39.4) * 7]); }
    let q0 = q;
    for (const sp of spots) {
      x.point(...sp, -1);
      let s;
      for (let k = 0; k < 84; k++) {
        s = go(); clear(s, -1, seen);
        const v = q.map((a, i) => (a - q0[i]) / dt); q0 = q;
        if (v0) v.forEach((a, i) => { jerk = Math.max(jerk, Math.abs(a - v0[i]) / dt); }); v0 = v;
        q.forEach((a, i) => { span[i][0] = Math.min(span[i][0], a); span[i][1] = Math.max(span[i][1], a); });
      }
      const by = add(sp, s.tool.p, -1), dir = rot(s.tool.q, [1, 0, 0]);
      far += len(by); off += (Math.acos(Math.min(1, by.reduce((t, a, i) => t + a * dir[i], 0) / (len(by) || 1))) * 180) / Math.PI; n++;
    }
    const deg = span.map(([a, b]) => Math.round(((b - a) * 180) / Math.PI));
    out.push(`| follows: ${(far / n).toFixed(1)} off, looks ${Math.round(off / n)} deg past, joints swing ${deg.join(' ')}, hardest push ${jerk.toFixed(0)} rad/s2`);
    judge('following', seen);
    deg.forEach((d, i) => { if (d < 30) fail(which, `axis ${i + 1} hardly works`, d); });
  }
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
  // A joint that goes faster than this has jumped.
  if (top > 12) fail(which, 'a joint snaps:', when, top.toFixed(1), 'rad/s');
  console.log(which.padEnd(4), out.join('  '), `| fastest joint ${top.toFixed(1)} rad/s (${when}), ${((cost / steps) * 1000).toFixed(0)} us a frame`);
}
console.log(bad ? `${bad} problems` : 'engine ok');
process.exit(bad ? 1 : 0);
