// Looks for one thing going through another, as the page moves them: every thing as a box of its own size, the pass swung by
// the real engine, and each of what opens at every step of its way.
// node scripts/phase-check.mjs [-v] [-w | -t: only the wide layout, or the tall one] [-b: as it can be compared, see vary; keys, roll: with the tools as that]
import { readFileSync } from 'node:fs';
import { Matrix4, Object3D, Vector3 } from 'three';
import { cover, FOLD, paper, SHEET, SHEETS } from '../src/scripts/bench3d/leaves.js';
import { CLOTH, CUBE, KEEPS, KIT, LAYOUTS, LOOSE, laid, PENCIL, packSling, propped, ROLL, swing, THINGS, under, vary } from '../src/scripts/bench3d/layout.js';
import { bound, handheld, JOURNAL, LID, lid, opened, phone, press, rolled, slid, strapped, tools } from '../src/scripts/bench3d/moves.js';

const all = process.argv.includes('-v');
const other = ['keys', 'roll'].find((k) => process.argv.includes(k));
if (process.argv.includes('-b') || other) vary({ plate: true, apart: true, tools: other });
const at = (f) => readFileSync(new URL(`../src/scripts/bench3d/${f}`, import.meta.url));
/** A plain box, its middle at m. */
function block(sx, sy, sz, m = [0, 0, 0]) {
  const h = [sx / 2, sy / 2, sz / 2], pts = [], N = 9;
  for (let a = 0; a < 3; a++) for (const s of [-1, 1]) for (let i = 0; i <= N; i++) for (let j = 0; j <= N; j++) { const p = [0, 0, 0]; p[a] = s * h[a]; p[(a + 1) % 3] = ((i / N) * 2 - 1) * h[(a + 1) % 3]; p[(a + 2) % 3] = ((j / N) * 2 - 1) * h[(a + 2) % 3]; pts.push(...p.map((v, k) => v + m[k])); }
  return { mid: new Vector3(...m), r: Math.hypot(...h), pts, depth: (x, y, z) => Math.max(0, Math.min(h[0] - Math.abs(x - m[0]), h[1] - Math.abs(y - m[1]), h[2] - Math.abs(z - m[2]))) };
}

// ---- Everything where it lies.
const node = (on, x = 0, y = 0, z = 0) => { const o = new Object3D(); o.position.set(x, y, z); on.add(o); return o; };
function scene(which) {
  const l = LAYOUTS[which], room = new Object3D(), parts = [];
  const add = (name, o, s, like = name) => { parts.push({ name, o, s, like }); return o; };
  add('cube', node(room, l.cube.x, under(l.cube.x, l.cube.z, which) + l.cube.up, l.cube.z), block(CUBE * 2, CUBE * 2, CUBE * 2, [0, CUBE, 0])).rotation.y = (l.cube.turn * Math.PI) / 180;
  const stay = l.stay.map((p) => { const [x, y, z] = THINGS[p.kind].size, o = add(p.kind, node(room), block(x, y, z, [0, y / 2, 0])), r = laid(p); o.position.set(...r.p); o.quaternion.set(...r.q); return o; });
  for (const p of l.loose) { const [x, y, z] = LOOSE[p.kind], o = add(p.kind === 'jar' ? `jar ${p.jar}` : p.kind, node(room, p.x, CLOTH, p.z), block(x, y, z, [0, y / 2, 0]), p.kind); o.rotation.y = (p.turn * Math.PI) / 180; }
  for (const p of l.keeps) { const [x, y, z] = KEEPS[p.kind]; add(p.kind, node(room, p.x, under(p.x, p.z, which), p.z), block(x, y, z, [0, y / 2, 0]), 'keep').rotation.y = (p.turn * Math.PI) / 180; }
  {
    const k = l.kit, [sx, sy, sz] = KIT.screen, turned = (o, a) => { o.rotation.y = (a * Math.PI) / 180; };
    turned(add('kit box', node(room, k.box[0], CLOTH, k.box[1]), block(...KIT.box, [0, KIT.box[1] / 2, 0])), k.box[2]);
    turned(add('board', node(room, k.board[0], CLOTH, k.board[1]), block(KIT.board[0] + 0.4, KIT.board[1], KIT.board[2], [-0.2, KIT.board[1] / 2, 0])), k.board[2]);
    turned(add('plug', node(room, k.jack[0], CLOTH, k.jack[1]), block(0.56, 0.15, 0.3, [0.3, 0.17, 0])), k.jack[2]);
    const o = add('screen', node(room), block(sx, sy, sz + KIT.plugs, [0, 0.01, -KIT.plugs / 2])), r = propped(k);
    o.position.set(...r.p); o.quaternion.set(...r.q);
  }
  { const [x, z, turn] = PENCIL[which]; add('pencil', node(room, x, CLOTH, z), block(PENCIL.long, PENCIL.thick, PENCIL.thick, [0, PENCIL.thick / 2, 0])).rotation.y = turn; }
  const pose = (o, b, i) => { o.position.set(b[i], b[i + 1], b[i + 2]); o.quaternion.set(b[i + 3], b[i + 4], b[i + 5], b[i + 6]); };
  return {
    l, parts, stay, room,
    set(b) {
      const card = stay[l.stay.findIndex((p) => p.kind === 'card')];
      if (b[400] > 0) pose(card, b, 401);
      room.updateMatrixWorld(true);
      for (const p of parts) { p.inv = (p.inv ?? new Matrix4()).copy(p.o.matrixWorld).invert(); p.c = (p.c ?? new Vector3()).copy(p.s.mid).applyMatrix4(p.o.matrixWorld); }
    },
  };
}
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
  b().set(packSling(which)); x.sling_setup();
  const s = scene(which), worst = new Map();
  let now = '', k = 0;

  const pairs = [];
  s.parts.forEach((A, i) => s.parts.slice(i + 1).forEach((B) => { pairs.push([A, B]); }));
  const go = (n, every = 3) => {
    for (let i = 0; i < n; i++) {
      x.step(1 / 60);
      if (k++ % every) continue;
      s.set(b());
      for (const [A, B] of pairs) {
        if (A.c.distanceTo(B.c) > A.s.r + B.s.r) continue;
        const d = Math.max(into(B, A), into(A, B));
        const id = `${A.name} / ${B.name}`;
        if (d > (worst.get(id)?.d ?? 0.02)) worst.set(id, { d, now, phase: k });
      }
    }
  };
  const rnd = (i, a) => { const v = Math.sin(i * a + 1) * 43758.5; return v - Math.floor(v); };
  go(60);
  // The pass, pulled everywhere the page lets it go (index.ts, pull).
  now = 'the pass swings';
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
  // What opens by itself, on its way: the folder off the laptop, the lid, the phone up, the phone aside and the list up.
  {
    const room = new Object3D(), by = (k) => s.parts.find((p) => p.name === k);
    const lap = node(room), hinge = node(lap); { const r = laid(s.l.stay.find((p) => p.kind === 'laptop')); lap.position.set(...r.p); lap.quaternion.set(...r.q); }
    hinge.position.set(0, LID.y, LID.z);
    const D = THINGS.laptop.size;
    const own = { 'lap base': { o: lap, s: block(D[0], LID.under - 0.01, D[2], [0, (LID.under - 0.01) / 2, 0]) }, 'lap lid': { o: hinge, s: block(D[0], LID.thick, LID.deep, [0, LID.under - LID.y + LID.thick / 2, LID.past - LID.deep / 2]) } };
    for (const k of ['folder', 'phone', 'tools', 'console']) own[k] = { o: node(room), s: by(k).s };
    for (const [name, p] of Object.entries(own)) Object.assign(p, { name, like: name });
    const set = (o, at) => { o.position.set(...at.p); o.quaternion.set(...at.q); };
    const others = s.parts.filter((p) => !['laptop', 'folder', 'phone', 'tools', 'console'].includes(p.like));
    const film = [['the console comes up', (t) => ({ game: t })], ['the folder slips off', (t) => ({ slip: t })], ['the laptop opens', (t) => ({ slip: 1, cover: t })], ['the phone comes up', (t) => ({ up: t })], ['the phone steps aside', (t) => ({ off: t })], ['the list comes up', (t) => ({ off: 0.7 + 0.3 * Math.min(1, t * 2), list: t })]];
    if (other === 'roll') film.push(['the roll opens', (t) => ({ off: 1, list: 1, roll: t })]);
    for (const [what, f] of film) for (let i = 0; i <= 60; i++) {
      const { slip = 0, cover: c = 0, up = 0, off = 0, list = 0, game = 0, roll = 0 } = f(i / 60);
      // From its straps, curled away on one side, to what is left of the coil on the other.
      if (roll) { const { u } = rolled(roll), w = u + 1.2, h = u > 2 ? 0.9 : 1.1; own.tools.s = block(w, h, ROLL.high, [0, h / 2 - 0.35, 0]); }
      set(own.folder.o, slid(which, slip)); set(own.phone.o, phone(which, up, off)); set(own.tools.o, tools(which, list)); set(own.console.o, handheld(which, game)); hinge.rotation.x = lid(c);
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
    const others = s.parts, room = s.room, set = (o, at) => { o.position.set(...at.p); o.quaternion.set(...at.q); };
    const try3 = (what, i, mine, but) => { room.updateMatrixWorld(true); for (const p of mine) p.inv = new Matrix4().copy(p.o.matrixWorld).invert(); for (const p of mine) for (const B of others) { if (B.name === but) continue; const d = Math.max(into(p, B), into(B, p)), id = `${p.name} / ${B.name}`; if (d > (worst.get(id)?.d ?? 0.005)) worst.set(id, { d, now: what, phase: i }); } };
    const on = (kind) => s.parts.find((p) => p.name === kind).o;
    // The journal: a board with its pages on either side of the spine, its strap, and its stamp on the page of either layout.
    const [cw, cd] = JOURNAL.cover, half = JOURNAL.half, book = node(on('journal')), spine = node(book, -cw / 2, half, 0), edge = node(book, cw / 2, 0.02, 0), lap = node(edge, JOURNAL.strap.rise, 0, 0);
    const back = { name: 'journal', o: spine, s: block(cw, half, cd, [cw / 2, -half / 2, 0]) }, front = { name: 'journal cover', o: node(spine), s: block(cw, half, cd, [-cw / 2, -half / 2, 0]) };
    const strap = { name: 'strap', o: edge, s: block(JOURNAL.strap.rise, 0.03, JOURNAL.strap.band, [JOURNAL.strap.rise / 2, 0, 0]) }, tip = { name: 'strap end', o: lap, s: block(JOURNAL.strap.over, 0.03, JOURNAL.strap.band, [JOURNAL.strap.over / 2, 0, 0]) };
    const stamp = { name: 'rubber stamp', o: node(book), s: block(JOURNAL.stamp[0], 0.8, JOURNAL.stamp[1], [0, 0.4, 0]) }, spot = which === 'wide' ? [-cw / 2 - 0.98, -0.6] : [-cw / 2 + 0.6, -1.08];
    const place = (t, ink) => { set(book, bound(which, t)); front.o.rotation.z = opened(t) - Math.PI; const a = strapped(t); edge.rotation.z = a.side; lap.rotation.z = a.flap; set(stamp.o, press(t, ink, spot)); };
    for (let i = 0; i <= 100; i++) { place(i / 100, 0); try3('the journal opens', i, [back, front, strap, tip, stamp], 'journal'); }
    for (let i = 0; i <= 60; i++) { place(1, i / 60); try3('the stamp comes down', i, [stamp], 'journal'); }
  }
  const list = [...worst].sort((a, c) => c[1].d - a[1].d);
  const out = list.filter(([id, w]) => w.d > 0.06);
  bad += out.length;
  console.log(which, out.length ? `${out.length} pairs go through each other` : 'nothing goes through anything', `(${k} steps)`);
  for (const [id, w] of (all ? list : out).slice(0, 40)) console.log(`  ${w.d.toFixed(2)}  ${id.padEnd(24)} ${w.now}, part ${w.phase}`);
}
process.exit(bad ? 1 : 0);
