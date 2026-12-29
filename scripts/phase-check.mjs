// Looks for one thing going through another, as the page moves them: the robots' real meshes, on the real engine, at every
// step of what they do. Each part is filled with small cells once, so how deep a point is inside it can be asked quickly.
// node scripts/phase-check.mjs [-v] [-w | -t: only the wide layout, or the tall one]
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { Box3, Matrix4, Object3D, Vector3 } from 'three';
import { cover, FOLD, paper, SHEET, SHEETS } from '../src/scripts/bench3d/leaves.js';
import { ARM, CLOTH, HAND, KEEPS, LAYOUTS, LOOSE, lean, laid, pack, PENCIL, packSling, swing, THINGS, under } from '../src/scripts/bench3d/layout.js';
import { BOX, bound, drawer, feed, index, JOURNAL, LID, lid, opened, phone, press, PRINTER, slid, strapped, TAPE, tools, transcript } from '../src/scripts/bench3d/moves.js';
import { part } from '../src/scripts/bench3d/unpack.ts';

const all = process.argv.includes('-v');
const at = (f) => readFileSync(new URL(`../src/scripts/bench3d/${f}`, import.meta.url));
// ---- The meshes, every surface of a bone together: only so are they closed.
const bones = new Map();
{
  const raw = at('robots.bin'), b = new Uint8Array(raw[0] === 0x1f ? gunzipSync(raw) : raw), v = new DataView(b.buffer, b.byteOffset, b.byteLength);
  for (let i = 0; i < b.length; ) {
    const n = v.getUint8(i), name = String.fromCharCode(...b.subarray(i + 1, i + 1 + n)), size = v.getUint32(i + 1 + n, true);
    i += 5 + n;
    const [on, of] = name.split(' ');
    if (of !== 'light') { if (!bones.has(on)) bones.set(on, []); bones.get(on).push(part(v, b, i)); }
    i += size;
  }
}
const CELL = 0.045;
/** How deep inside, cell by cell; and points of its surface to ask others about. */
function solid(geos) {
  const box = new Box3();
  for (const g of geos) { g.computeBoundingBox(); box.union(g.boundingBox); }
  const o = box.min.clone().subScalar(CELL * 1.5), n = box.getSize(new Vector3()).divideScalar(CELL).ceil().addScalar(3), [X, Y, Z] = [n.x, n.y, n.z];
  const votes = new Uint8Array(X * Y * Z), id = (i, j, k) => i + X * (j + Y * k);
  const dim = [X, Y, Z], O = o.toArray();
  // Along each axis, whether a cell is inside: odd crossings before it. Two of three must say so.
  for (let ax = 0; ax < 3; ax++) {
    const [u, w] = [(ax + 1) % 3, (ax + 2) % 3], hits = new Map();
    for (const g of geos) {
      const p = g.getAttribute('position').array, ix = g.index.array;
      for (let t = 0; t < ix.length; t += 3) {
        const [a, b, c] = [ix[t] * 3, ix[t + 1] * 3, ix[t + 2] * 3], U = [p[a + u], p[b + u], p[c + u]], W = [p[a + w], p[b + w], p[c + w]], H = [p[a + ax], p[b + ax], p[c + ax]];
        const d = (U[1] - U[0]) * (W[2] - W[0]) - (U[2] - U[0]) * (W[1] - W[0]);
        if (Math.abs(d) < 1e-12) continue;
        const lo = (V, e) => Math.max(0, Math.ceil((Math.min(...V) - O[e]) / CELL - 0.5013)), hi = (V, e) => Math.min(dim[e] - 1, Math.floor((Math.max(...V) - O[e]) / CELL - 0.5013));
        for (let i = lo(U, u); i <= hi(U, u); i++) for (let j = lo(W, w); j <= hi(W, w); j++) {
          const [x, y] = [O[u] + (i + 0.5013) * CELL - U[0], O[w] + (j + 0.5013) * CELL - W[0]];
          const s = (x * (W[2] - W[0]) - y * (U[2] - U[0])) / d, r = (y * (U[1] - U[0]) - x * (W[1] - W[0])) / d;
          if (s < 0 || r < 0 || s + r > 1) continue;
          const key = i * 4096 + j; if (!hits.has(key)) hits.set(key, []); hits.get(key).push(H[0] + s * (H[1] - H[0]) + r * (H[2] - H[0]));
        }
      }
    }
    for (const [key, hs] of hits) {
      hs.sort((a, b) => a - b);
      const c = [0, 0, 0]; c[u] = Math.floor(key / 4096); c[w] = key % 4096;
      for (let k = 0, h = 0; k < dim[ax]; k++) { const x = O[ax] + (k + 0.5) * CELL; while (h < hs.length && hs[h] < x) h++; if (h & 1) { c[ax] = k; votes[id(...c)]++; } }
    }
  }
  const deep = new Float32Array(votes.length);
  for (let i = 0; i < deep.length; i++) deep[i] = votes[i] > 1 ? 9 : 0;
  const near = [];
  for (let k = -1; k <= 1; k++) for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) if (i || j || k) near.push([i + X * (j + Y * k), Math.hypot(i, j, k) * CELL]);
  const [back, fwd] = [near.filter(([d]) => d < 0), near.filter(([d]) => d > 0)];
  for (let i = 0; i < deep.length; i++) if (deep[i]) for (const [d, l] of back) deep[i] = Math.min(deep[i], deep[i + d] + l);
  for (let i = deep.length - 1; i >= 0; i--) if (deep[i]) for (const [d, l] of fwd) deep[i] = Math.min(deep[i], deep[i + d] + l);
  const pts = [], total = geos.reduce((s, g) => s + g.getAttribute('position').count, 0), skip = Math.max(1, Math.floor(total / 420));
  let k = 0; for (const g of geos) { const p = g.getAttribute('position').array; for (let i = 0; i < p.length; i += 3) if (k++ % skip === 0) pts.push(p[i], p[i + 1], p[i + 2]); }
  const mid = box.getCenter(new Vector3());
  return { mid, r: box.min.distanceTo(mid), pts, depth: (x, y, z) => { const [i, j, l] = [Math.floor((x - o.x) / CELL), Math.floor((y - o.y) / CELL), Math.floor((z - o.z) / CELL)]; return i < 0 || j < 0 || l < 0 || i >= X || j >= Y || l >= Z ? 0 : Math.max(0, deep[id(i, j, l)] - CELL * 0.6); } };
}
/** A plain box, its middle at m. */
function block(sx, sy, sz, m = [0, 0, 0]) {
  const h = [sx / 2, sy / 2, sz / 2], pts = [], N = 9;
  for (let a = 0; a < 3; a++) for (const s of [-1, 1]) for (let i = 0; i <= N; i++) for (let j = 0; j <= N; j++) { const p = [0, 0, 0]; p[a] = s * h[a]; p[(a + 1) % 3] = ((i / N) * 2 - 1) * h[(a + 1) % 3]; p[(a + 2) % 3] = ((j / N) * 2 - 1) * h[(a + 2) % 3]; pts.push(...p.map((v, k) => v + m[k])); }
  return { mid: new Vector3(...m), r: Math.hypot(...h), pts, depth: (x, y, z) => Math.max(0, Math.min(h[0] - Math.abs(x - m[0]), h[1] - Math.abs(y - m[1]), h[2] - Math.abs(z - m[2]))) };
}
/** The 3x3, a layer of it partway round: which face (its way out), how far. */
function cube3() {
  const whole = block(1.14, 1.14, 1.14), turning = { face: -1, angle: 0 };
  const out = [[1, 1], [0, 1], [2, 1], [1, -1], [0, -1], [2, -1]], T = 0.57 - 0.38;
  return { ...whole, turning, depth: (x, y, z) => {
    if (turning.face < 0) return whole.depth(x, y, z);
    const [ax, sg] = out[turning.face], p = [x, y, z], [u, w] = [(ax + 1) % 3, (ax + 2) % 3], h = p[ax] * sg;
    // The rest of it stays; the layer is turned back by its angle, then asked.
    const rest = Math.min(T - h, h + 0.57, 0.57 - Math.abs(p[u]), 0.57 - Math.abs(p[w]));
    const a = -turning.angle * sg, [c, s] = [Math.cos(a), Math.sin(a)], [U, W] = [c * p[u] - s * p[w], s * p[u] + c * p[w]];
    return Math.max(0, rest, Math.min(h - T, 0.57 - h, 0.57 - Math.abs(U), 0.57 - Math.abs(W)));
  } };
}
const known = new Map(), of = (n) => { if (!known.has(n)) known.set(n, solid(bones.get(n))); return known.get(n); };

// ---- The two robots on their bones, as arm.ts and cael.ts put them together.
const node = (on, x = 0, y = 0, z = 0) => { const o = new Object3D(); o.position.set(x, y, z); on.add(o); return o; };
function scene(which) {
  const l = LAYOUTS[which], room = new Object3D(), parts = [];
  const add = (name, o, s, like = name) => { parts.push({ name, o, s, like }); return o; };
  const foot = add('foot', node(room, ...l.base), of('foot')), yaw = add('yaw', node(foot), of('yaw')), upper = add('upper', node(yaw, ARM.a, ARM.h), of('upper')), fore = add('fore', node(upper, ARM.l1), of('fore'));
  const roll = add('roll', node(fore, 0, ARM.e), of('roll')), wrist = add('wrist', node(roll, ARM.l2), of('wrist')), claw = add('claw', node(wrist), of('claw'));
  const fingers = [[0, 0.2], [0, -0.2], [Math.PI, 0]].map(([t, z], i) => { const f = node(claw); f.rotation.x = t; const near = add(`finger ${i}`, node(f, HAND.x, HAND.y, z), of('finger'), 'finger'); return { near, tip: add(`nail ${i}`, node(near, HAND.l), of('nail'), 'nail') }; });
  const cael = node(room, l.cael.x, 0, l.cael.z);
  cael.rotation.y = (l.cael.turn * Math.PI) / 180;
  add('mount', cael, of('mount')); add('waist', cael, of('waist'));
  const chest = add('chest', node(cael), of('chest')), head = add('head', node(cael), of('head'));
  const sides = [0, 1].map((k) => {
    const [arm, f2, hand] = ['arm', 'fore2', 'hand'].map((n) => add(`${n} ${k}`, node(cael), of(n), n));
    const fs = [[0, 0.13], [0, -0.13], [Math.PI, 0]].map(([t, z], i) => { const f = node(hand); f.rotation.x = t; const near = add(`near ${k}${i}`, node(f, 0.5, 0.3, z), of('near'), 'near'); return { near, tip: add(`tip ${k}${i}`, node(near, 0.46), of('tip'), 'tip') }; });
    return { all: [arm, f2, hand], fs };
  });
  const cube = add('cube', node(cael), cube3());
  const things = l.places.map((p) => { const [x, y, z] = THINGS[p.kind].size; return add(p.kind, node(room), block(x, y, z, [0, y / 2, 0])); });
  const stay = l.stay.map((p) => { const [x, y, z] = THINGS[p.kind].size, o = add(p.kind, node(room), block(x, y, z, [0, y / 2, 0])), r = laid(p); o.position.set(...r.p); o.quaternion.set(...r.q); return o; });
  for (const p of l.loose) { const [x, y, z] = LOOSE[p.kind], o = add(p.kind === 'jar' ? `jar ${p.jar}` : p.kind, node(room, p.x, CLOTH, p.z), block(x, y, z, [0, y / 2, 0]), p.kind); o.rotation.y = (p.turn * Math.PI) / 180; }
  for (const p of l.keeps) { const [x, y, z] = KEEPS[p.kind]; add(p.kind, node(room, p.x, under(p.x, p.z, which), p.z), block(x, y, z, [0, y / 2, 0]), 'keep').rotation.y = (p.turn * Math.PI) / 180; }
  { const [x, z, turn] = PENCIL[which]; add('pencil', node(room, x, CLOTH, z), block(PENCIL.long, PENCIL.thick, PENCIL.thick, [0, PENCIL.thick / 2, 0])).rotation.y = turn; }
  const pose = (o, b, i) => { o.position.set(b[i], b[i + 1], b[i + 2]); o.quaternion.set(b[i + 3], b[i + 4], b[i + 5], b[i + 6]); };
  return {
    l, parts, stay, room,
    set(b) {
      yaw.rotation.y = b[0]; upper.rotation.z = b[1]; fore.rotation.z = b[2]; roll.rotation.x = b[3]; wrist.rotation.z = b[4]; claw.rotation.x = b[5];
      const a = lean(b[6]); for (const { near, tip } of fingers) { near.rotation.z = a; tip.rotation.z = -a; }
      things.forEach((o, i) => pose(o, b, 11 + i * 7));
      const c = b.subarray(200);
      pose(chest, c, 16); pose(head, c, 23);
      sides.forEach((s, k) => {
        s.all.forEach((o, i) => pose(o, c, 16 + (2 + k * 3 + i) * 7));
        const open = c[9 + k], flat = Math.max(0, open - 0.655) / 0.345, t = Math.asin(Math.max(-0.4, Math.min(0.99, (open - 0.2) / 0.46)));
        for (const { near, tip } of s.fs) { near.rotation.z = t + (1.2 - t) * flat; tip.rotation.z = -t + (t - 0.35) * flat; }
      });
      pose(cube, c, 16 + 8 * 7);
      Object.assign(parts.find((p) => p.o === cube).s.turning, { face: c[5], angle: c[6] });
      const card = stay[l.stay.findIndex((p) => p.kind === 'card')];
      if (b[400] > 0) pose(card, b, 401);
      room.updateMatrixWorld(true);
      for (const p of parts) { p.inv = (p.inv ?? new Matrix4()).copy(p.o.matrixWorld).invert(); p.c = (p.c ?? new Vector3()).copy(p.s.mid).applyMatrix4(p.o.matrixWorld); }
    },
  };
}
/** Joined at a joint: they are in each other there, as drawn. */
const JOINED = ['foot yaw', 'yaw upper', 'upper fore', 'fore roll', 'roll wrist', 'wrist claw', 'claw finger', 'finger nail', 'mount waist', 'waist chest', 'chest head', 'chest arm', 'arm fore2', 'fore2 hand', 'hand near', 'near tip', 'mount chest'];
const joined = (a, b) => JOINED.includes(`${a.like} ${b.like}`) || JOINED.includes(`${b.like} ${a.like}`);
const M = new Matrix4();
const into = (A, B) => {
  M.multiplyMatrices(B.inv, A.o.matrixWorld);
  const e = M.elements, p = A.s.pts; let d = 0;
  for (let i = 0; i < p.length; i += 3) { const [x, y, z] = [p[i], p[i + 1], p[i + 2]], v = B.s.depth(e[0] * x + e[4] * y + e[8] * z + e[12], e[1] * x + e[5] * y + e[9] * z + e[13], e[2] * x + e[6] * y + e[10] * z + e[14]); if (v > d) d = v; }
  return d;
};
let bad = 0;
for (const which of process.argv.includes('-w') ? ['wide'] : process.argv.includes('-t') ? ['tall'] : ['wide', 'tall']) {
  const { instance: { exports: x } } = await WebAssembly.instantiate(at('engine.wasm'), {});
  const b = () => new Float32Array(x.memory.buffer, x.buffer(), 512);
  b()[200 - 200] = 0; x.cael_setup();
  b().set(packSling(which)); x.sling_setup();
  b().set(pack(which)); x.setup(); x.cael_step(0);
  while (!x.cael_ready());
  const s = scene(which), worst = new Map();
  let now = '', k = 0;

  const pairs = [];
  s.parts.forEach((A, i) => s.parts.slice(i + 1).forEach((B) => { if (!joined(A, B)) pairs.push([A, B]); }));
  const go = (n, every = 3) => {
    for (let i = 0; i < n; i++) {
      x.step(1 / 60); x.cael_step(1 / 60);
      if (k++ % every) continue;
      s.set(b());
      for (const [A, B] of pairs) {
        if (A.c.distanceTo(B.c) > A.s.r + B.s.r) continue;
        // A cube partway round has no fixed corners to ask about.
        const d = Math.max(B.s.turning?.face >= 0 ? 0 : into(B, A), into(A, B));
        const id = `${A.name} / ${B.name}`;
        if (d > (worst.get(id)?.d ?? 0.02)) worst.set(id, { d, now, phase: b()[7], more: `cube ${[...b().subarray(272, 279)].map((v) => v.toFixed(2)).join(' ')} left ${[...b().subarray(244, 251)].map((v) => v.toFixed(2)).join(' ')} ${b()[205].toFixed(0)} ${b()[206].toFixed(2)} open ${b()[209].toFixed(2)} ${b()[210].toFixed(2)}` });
      }
      // Into the ground, where it is not meant to stand in it.
      for (const A of s.parts) if (!['foot', 'mount', 'card', 'folder', 'console', 'phone', 'tools', 'laptop', 'matcha', 'jar', 'keep', 'pencil', 'yaw', 'waist'].includes(A.like)) {
        const e = A.o.matrixWorld.elements, p = A.s.pts; let low = 9; for (let i = 0; i < p.length; i += 3) low = Math.min(low, e[1] * p[i] + e[5] * p[i + 1] + e[9] * p[i + 2] + e[13]);
        if (low < CLOTH - 0.02 && CLOTH - low > (worst.get(`${A.name} / ground`)?.d ?? 0)) worst.set(`${A.name} / ground`, { d: CLOTH - low, now, phase: b()[7] });
      }
    }
  };
  const rnd = (i, a) => { const v = Math.sin(i * a + 1) * 43758.5; return v - Math.floor(v); };
  go(60);
  s.l.places.forEach((p, i) => { now = `brings the ${p.kind}`; x.pick(i); go(270, 2); now = `puts the ${p.kind} back`; x.back(); go(240, 2); });
  // From one straight to the other, and back halfway.
  now = 'changes its mind'; x.pick(0); go(150); x.back(); go(60); x.pick(0); go(420); x.back(); go(240);
  now = 'follows';
  for (let i = 0; i < 46; i++) { x.point((rnd(i, 12.9) * 2 - 1) * (which === 'wide' ? 8.5 : 4.4), rnd(i, 78.2) * 7, -3 + rnd(i, 39.4) * 9, -1); go(60, 4); }
  s.l.places.forEach((p, i) => { now = `points at the ${p.kind}`; const q = laid(p).p; x.point(q[0], q[1] + 0.4, q[2], i); go(110, 4); });
  now = 'stands aside'; x.point(s.l.base[0] - 12, 6.2, s.l.base[2] + 1.4, -2); go(200, 3); x.point(2, 3, 2, -1); go(120, 3);
  now = 'Cael looks about';
  for (let i = 0; i < 14; i++) { x.cael_look((rnd(i, 5.1) * 2 - 1) * 12, rnd(i, 7.7) * 8, -3 + rnd(i, 3.3) * 14); go(40, 4); }
  for (let i = 0; i < 3; i++) { now = `Cael fiddles ${i}`; x.cael_fiddle(i); go(260, 2); }
  now = 'Cael offers the cube'; x.cael_play(1); go(80, 2);
  now = 'Cael scrambles'; x.cael_scramble(7, 14); go(1100, 2);
  now = 'Cael solves'; x.cael_solve(); go(1700, 3);
  now = 'Cael takes it back'; x.cael_play(0); go(100, 2);
  // The pass, pulled everywhere the page lets it go (index.ts, pull).
  now = 'the pass swings';
  x.point(s.l.base[0] + 3.4, 7.4, s.l.base[2] - 0.4, -1); go(90, 9);
  const reach = s.l.pull;
  if (reach) for (const from of [-1, 14]) { x.sling_take(from); for (let i = 0; i < 16; i++) { const [f, g] = [i, i + 1].map((j) => swing(which, reach[0] + rnd(j, 9.1) * (reach[1] - reach[0]), 0.9 + rnd(j, 4.7) * 4.6, reach[2] + rnd(j, 2.9) * (reach[3] - reach[2]))); for (let j = 0; j < 40; j++) { const t = Math.min(1, j / 24); x.sling_pull(...swing(which, ...f.map((v, a) => v + (g[a] - v) * t)), 1, 0); go(1, 3); } } x.sling_drop(); go(200, 4); }
  // The folder: its cover swung over and its papers spread, past everything that stands about, and never through one another.
  now = 'the folder opens';
  {
    const room = new Object3D(), at = slid(which, 1), g = node(room), hinge = node(g);
    g.position.set(...at.p); g.quaternion.set(...at.q);
    const moving = [{ name: 'cover', o: hinge, s: block(FOLD.w, 0.2, FOLD.front, [0, 0, -FOLD.front / 2]) }, ...SHEETS.map((q) => ({ name: `sheet ${q.name}`, o: node(g), s: block(SHEET.w, 0.2, SHEET.h, [0, 0, 0]) }))];
    const others = s.parts.filter((p) => p.like !== 'folder');
    for (let i = 0; i <= 80; i++) {
      const [open, spread] = [Math.min(1, i / 40), Math.max(0, i / 40 - 1)], c = cover(open);
      hinge.position.set(0, c.y, c.z); hinge.rotation.x = c.turn;
      const lay = SHEETS.map((_, k) => paper(k, spread));
      lay.forEach((q, k) => { moving[k + 1].o.position.set(q.x, q.y, q.z); moving[k + 1].o.rotation.y = (q.turn * Math.PI) / 180; });
      room.updateMatrixWorld(true);
      for (const p of moving) { p.inv = new Matrix4().copy(p.o.matrixWorld).invert(); for (const B of others) { const d = Math.max(into(p, B), into(B, p)); if (d > (worst.get(`${p.name} / ${B.name}`)?.d ?? 0.02)) worst.set(`${p.name} / ${B.name}`, { d, now, phase: i }); } }
      // The upper of two papers stays the upper one, and the shut cover stays over them all.
      for (let k = 1; k < lay.length; k++) if (lay[k - 1].y - lay[k].y < 0.007) worst.set(`${SHEETS[k].name} / ${SHEETS[k - 1].name}`, { d: 1, now, phase: i });
      if (open < 1) for (let r = 0.05; r <= FOLD.front; r += 0.05) { const y = c.y + Math.sin(c.turn) * r - (FOLD.cover / 2) * Math.cos(c.turn), z = c.z - Math.cos(c.turn) * r; if (z < 1.5 && y < lay[0].y + 0.012) worst.set('cover / papers', { d: 1, now, phase: i }); }
    }
  }
  // What opens by itself, on its way: the folder off the laptop, the lid, the phone up, the phone aside and the list up. The
  // arm stands out of the way, as it does on the page.
  {
    const room = new Object3D(), by = (k) => s.parts.find((p) => p.name === k);
    const lap = node(room), hinge = node(lap); { const r = laid(s.l.stay.find((p) => p.kind === 'laptop')); lap.position.set(...r.p); lap.quaternion.set(...r.q); }
    hinge.position.set(0, LID.y, LID.z);
    const D = THINGS.laptop.size;
    const own = { 'lap base': { o: lap, s: block(D[0], LID.under - 0.01, D[2], [0, (LID.under - 0.01) / 2, 0]) }, 'lap lid': { o: hinge, s: block(D[0], LID.thick, LID.deep, [0, LID.under - LID.y + LID.thick / 2, LID.past - LID.deep / 2]) } };
    for (const k of ['folder', 'phone', 'tools']) own[k] = { o: node(room), s: by(k).s };
    for (const [name, p] of Object.entries(own)) Object.assign(p, { name, like: name });
    const set = (o, at) => { o.position.set(...at.p); o.quaternion.set(...at.q); };
    const others = s.parts.filter((p) => !['laptop', 'folder', 'phone', 'tools'].includes(p.like) && !/^(yaw|upper|fore|roll|wrist|claw|finger|nail)/.test(p.name));
    const film = [['the folder slips off', (t) => ({ slip: t })], ['the laptop opens', (t) => ({ slip: 1, cover: t })], ['the phone comes up', (t) => ({ up: t })], ['the phone steps aside', (t) => ({ off: t })], ['the list comes up', (t) => ({ off: 0.7 + 0.3 * Math.min(1, t * 2), list: t })]];
    for (const [what, f] of film) for (let i = 0; i <= 60; i++) {
      const { slip = 0, cover: c = 0, up = 0, off = 0, list = 0 } = f(i / 60);
      set(own.folder.o, slid(which, slip)); set(own.phone.o, phone(which, up, off)); set(own.tools.o, tools(which, list)); hinge.rotation.x = lid(c);
      room.updateMatrixWorld(true);
      const mine = Object.values(own);
      for (const p of mine) { p.inv = new Matrix4().copy(p.o.matrixWorld).invert(); }
      for (const [a, p] of mine.entries()) for (const B of [...mine.slice(a + 1), ...others]) {
        if (p.name === 'lap base' && B.name === 'lap lid') continue;
        const d = Math.max(into(p, B), into(B, p)), id = `${p.name} / ${B.name}`;
        if (d > (worst.get(id)?.d ?? 0.005)) worst.set(id, { d, now: what, phase: i });
      }
      for (const p of mine) { const e = p.o.matrixWorld.elements, q = p.s.pts; let low = 9; for (let j = 0; j < q.length; j += 3) low = Math.min(low, e[1] * q[j] + e[5] * q[j + 1] + e[9] * q[j + 2] + e[13]); if (low < CLOTH - 0.012) worst.set(`${p.name} / ground`, { d: 1, now: what, phase: i }); }
    }
  }
  // What stands for the blog, opening where it stands: each of its parts that moves, against everything else on the bench.
  now = 'the blog'; {
    const others = s.parts.filter((p) => !/^(yaw|upper|fore|roll|wrist|claw|finger|nail)/.test(p.name)), room = s.room, set = (o, at) => { o.position.set(...at.p); o.quaternion.set(...at.q); };
    const try3 = (what, i, mine, but) => { room.updateMatrixWorld(true); for (const p of mine) p.inv = new Matrix4().copy(p.o.matrixWorld).invert(); for (const p of mine) for (const B of others) { if (B.name === but) continue; const d = Math.max(into(p, B), into(B, p)), id = `${p.name} / ${B.name}`; if (d > (worst.get(id)?.d ?? 0.005)) worst.set(id, { d, now: what, phase: i }); } };
    const on = (kind) => s.parts.find((p) => p.name === kind).o, [w, , d] = KEEPS.cards, box = on('cards');
    const tray = { name: 'drawer', o: node(box), s: block(w - 0.14, 1.3, d - 0.1, [0, 0.8, 0]) }, card = { name: 'index card', o: node(box), s: block(...BOX.card, 0.02) };
    for (let i = 0; i <= 60; i++) { tray.o.position.z = drawer(i / 60); try3('the drawer comes out', i, [tray], 'cards'); }
    for (const kind of ['yap', 'progress', 'fail']) for (let i = 0; i <= 60; i++) { set(card.o, index(kind, BOX.out, i / 60)); try3(`a ${kind} comes up`, i, [card]); }
    for (let i = 0; i <= 60; i++) { set(card.o, index('yap', BOX.out, 1, i / 60)); try3('the card turns over', i, [card]); }
    const sheet = { name: 'typed sheet', o: node(on('tape')), s: block(TAPE.sheet[0], 0.01, TAPE.sheet[1]) };
    for (let i = 0; i <= 80; i++) { set(sheet.o, transcript(which, i / 80)); try3('the typed sheet comes up', i, [sheet], i < 40 ? 'tape' : ''); }
    const [foot, head] = [1, 2].map(() => ({ name: 'printed strip', o: node(on('printer')), s: block(PRINTER.strip, 0.25, 0.01) }));
    for (let i = 0; i <= 60; i++) {
      const pts = feed(PRINTER.tab + (i / 60) * 24, PRINTER.high), top = pts[46], a = Math.atan2(PRINTER.slot.z - top[1], top[0] - PRINTER.slot.y);
      foot.s = block(PRINTER.strip, Math.max(0.05, Math.hypot(top[0] - PRINTER.slot.y, PRINTER.slot.z - top[1]) - 0.2), 0.04);
      head.s = block(PRINTER.strip, 0.1, 0.1 + 0.6 * Math.min(1, i / 60));
      const mid = 0.6;
      set(foot.o, { p: [0, PRINTER.slot.y + (top[0] - PRINTER.slot.y) * mid, PRINTER.slot.z + (top[1] - PRINTER.slot.z) * mid], q: [-Math.sin(a / 2), 0, 0, Math.cos(a / 2)] });
      set(head.o, { p: [0, top[0] + 0.1, top[1] - 0.3 * (i / 60)], q: [0, 0, 0, 1] });
      try3('the printer prints', i, [foot, head], 'printer');
    }
    // The journal: a board with its pages on either side of the spine, its strap, and its stamp on the page of either layout.
    const [cw, cd] = JOURNAL.cover, half = JOURNAL.half, book = node(on('journal')), spine = node(book, -cw / 2, half, 0), edge = node(book, cw / 2, 0.02, 0), lap = node(edge, JOURNAL.strap.rise, 0, 0);
    const back = { name: 'journal', o: spine, s: block(cw, half, cd, [cw / 2, -half / 2, 0]) }, front = { name: 'journal cover', o: node(spine), s: block(cw, half, cd, [-cw / 2, -half / 2, 0]) };
    const strap = { name: 'strap', o: edge, s: block(JOURNAL.strap.rise, 0.03, JOURNAL.strap.band, [JOURNAL.strap.rise / 2, 0, 0]) }, tip = { name: 'strap end', o: lap, s: block(JOURNAL.strap.over, 0.03, JOURNAL.strap.band, [JOURNAL.strap.over / 2, 0, 0]) };
    const stamp = { name: 'rubber stamp', o: node(book), s: block(JOURNAL.stamp[0], 0.8, JOURNAL.stamp[1], [0, 0.4, 0]) }, spot = which === 'wide' ? [-cw / 2 - 0.98, -0.6] : [-cw / 2 + 0.6, -1.08];
    const place = (t, ink) => { set(book, bound(which, t)); front.o.rotation.z = opened(t) - Math.PI; const a = strapped(t); edge.rotation.z = a.side; lap.rotation.z = a.flap; set(stamp.o, press(t, ink, spot)); };
    for (let i = 0; i <= 100; i++) { place(i / 100, 0); try3('the journal opens', i, [back, front, strap, tip, stamp], 'journal'); }
    for (let i = 0; i <= 60; i++) { place(1, i / 60); try3('the stamp comes down', i, [stamp], 'journal'); }
  }
  const list = [...worst].sort((a, c) => c[1].d - a[1].d), LET = (id) => (/(cube|console|phone)/.test(id) && /(near|tip|nail|finger|hand)/.test(id) ? 0.07 : 0.06);
  const out = list.filter(([id, w]) => w.d > LET(id));
  bad += out.length;
  console.log(which, out.length ? `${out.length} pairs go through each other` : 'nothing goes through anything', `(${k} steps)`);
  for (const [id, w] of (all ? list : out).slice(0, 40)) console.log(`  ${w.d.toFixed(2)}  ${id.padEnd(24)} ${w.now}, part ${w.phase}, ${w.more ?? ''}`);
}
process.exit(bad ? 1 : 0);
