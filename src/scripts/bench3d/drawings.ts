// What is drawn on the mat under the things, in the ink of its own grid: where each stands, seen from above, with its middle
// lines, its corners and its number. Lift one and its drawing is what is left. One picture for the whole mat.
import { Mesh, MeshLambertMaterial } from 'three';
import type { Choices } from './choices';
import { KEEPS, KIT, LAYOUTS, LOOSE, MATS, PENCIL, THINGS } from './layout.js';
import { css, own, picture } from './make';
import { overcloth } from './room';

type Which = 'wide' | 'tall';
type C = CanvasRenderingContext2D;
/** One thing from above: its middle, its turn in degrees, how wide and deep, and what it is called if it has a number. */
interface Fig { kind: string; x: number; z: number; turn: number; w: number; d: number; name?: string }

const size = (a: readonly number[]): { w: number; d: number } => ({ w: a[0] ?? 1, d: a[2] ?? 1 });
function figures(which: Which, chosen: Choices, names: Record<string, string>): Fig[] {
  const l = LAYOUTS[which];
  const all: Fig[] = [];
  for (const p of l.stay) {
    if (p.kind === 'folder' || (p.kind === 'phone' && chosen.tools === 'list')) continue;
    const s = size(THINGS[p.kind].size);
    const at = p.kind === 'phone' ? { ...p, ...l.off } : p;
    all.push({ kind: p.kind === 'card' && chosen.pass === 'plate' ? 'plate' : p.kind, x: at.x, z: at.z, turn: at.turn, w: s.w, d: p.lean ? s.d * Math.cos((p.lean * Math.PI) / 180) + 0.3 : s.d, name: names[p.kind] });
  }
  for (const k of l.keeps) all.push({ kind: k.kind, x: k.x, z: k.z, turn: k.turn, ...size(KEEPS.journal), name: names[k.kind] });
  for (const o of l.loose) {
    if (o.kind === 'matcha' && chosen.drink === 'off') continue;
    all.push({ kind: 'round', x: o.x, z: o.z, turn: o.turn, ...size(o.kind === 'jar' ? LOOSE.jar : LOOSE.matcha), name: o.kind === 'jar' ? names[o.jar ? 'beads2026' : 'beads2025'] : 'Matcha' });
  }
  const { box, screen, board } = l.kit;
  const at = (a: readonly number[]): { x: number; z: number; turn: number } => ({ x: a[0] ?? 0, z: a[1] ?? 0, turn: a[2] ?? 0 });
  all.push({ kind: 'box', ...at(box), ...size(KIT.box), name: 'Maker lab' }, { kind: 'screen', ...at(screen), ...size(KIT.screen) }, { kind: 'board', ...at(board), ...size(KIT.board), name: names.clock });
  return all;
}

/** The thing itself from above, round its own middle, in units. */
function plan(c: C, f: Fig): void {
  const [w, d] = [f.w, f.d];
  const r = (x: number, y: number, a: number, b: number, q = 0.05): void => { c.beginPath(); c.roundRect(x - a / 2, y - b / 2, a, b, q); c.stroke(); };
  const o = (x: number, y: number, q: number): void => { c.beginPath(); c.arc(x, y, q, 0, 7); c.stroke(); };
  const s = (...p: number[]): void => { c.beginPath(); c.moveTo(p[0]!, p[1]!); for (let i = 2; i < p.length; i += 2) c.lineTo(p[i]!, p[i + 1]!); c.stroke(); };
  if (f.kind === 'round') {
    o(0, 0, w / 2); o(0, 0, w * 0.4); o(0, 0, w * 0.06);
    return;
  }
  r(0, 0, w, d, f.kind === 'phone' ? 0.2 : 0.1);
  if (f.kind === 'phone') { r(0, 0, w - 0.14, d - 0.14, 0.15); for (let i = 0; i < 8; i++) r((i % 4 - 1.5) * w * 0.21, -d * 0.28 + Math.floor(i / 4) * w * 0.24, w * 0.15, w * 0.15, 0.05); }
  else if (f.kind === 'console') { r(0, -d * 0.22, w * 0.76, d * 0.4); o(w * 0.18, d * 0.24, w * 0.08); o(w * 0.34, d * 0.17, w * 0.08); s(-w * 0.36, d * 0.21, -w * 0.12, d * 0.21); s(-w * 0.24, d * 0.13, -w * 0.24, d * 0.29); }
  else if (f.kind === 'card') { r(0, -d * 0.42, w * 0.28, 0.1); r(0, -d * 0.12, w * 0.5, d * 0.36); for (const y of [0.18, 0.27, 0.36]) s(-w * 0.34, d * y, w * 0.34, d * y); }
  else if (f.kind === 'plate') for (const [x, y] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) o(x * (w / 2 - 0.15), y * (d / 2 - 0.15), 0.07);
  else if (f.kind === 'tools') for (let y = -d * 0.36; y < d * 0.42; y += 0.3) s(-w * 0.4, y, w * 0.4, y);
  else if (f.kind === 'journal') { s(-w * 0.4, -d / 2, -w * 0.4, d / 2); r(w * 0.06, -d * 0.2, w * 0.56, d * 0.2); }
  else if (f.kind === 'laptop') { s(-w * 0.42, -d / 2 + 0.14, w * 0.42, -d / 2 + 0.14); r(0, -d * 0.1, w * 0.86, d * 0.44); r(0, d * 0.32, w * 0.32, d * 0.24); }
  else if (f.kind === 'box') { s(-w * 0.18, -d / 2, -w * 0.18, d / 2); s(-w * 0.18, 0, w / 2, 0); s(w * 0.16, 0, w * 0.16, d / 2); }
  else if (f.kind === 'screen') r(0, 0, w * 0.8, d * 0.45, 0.02);
  else if (f.kind === 'board') for (let x = -w * 0.42; x < w * 0.44; x += 0.11) { o(x, -d * 0.42, 0.025); o(x, d * 0.42, 0.025); }
}

/** Whether a word this large lies on the bare mat, clear of everything that stands on it or is already written. */
function bare(m: { x: number; z: number; w: number; h: number }, taken: Fig[], w: Fig): boolean {
  const a = (w.turn * Math.PI) / 180;
  for (let i = -4; i <= 4; i++) for (let j = -1; j <= 1; j++) {
    const [u, v] = [(i / 8) * w.w, (j / 2) * w.d];
    const [x, z] = [w.x + u * Math.cos(a) + v * Math.sin(a), w.z - u * Math.sin(a) + v * Math.cos(a)];
    if (Math.abs(x - m.x) > m.w / 2 - 0.8 || Math.abs(z - m.z) > m.h / 2 - 0.8) return false;
    for (const t of taken) {
      const b = (t.turn * Math.PI) / 180;
      const [dx, dz] = [x - t.x, z - t.z];
      if (Math.abs(dx * Math.cos(b) - dz * Math.sin(b)) < t.w / 2 + 0.1 && Math.abs(dx * Math.sin(b) + dz * Math.cos(b)) < t.d / 2 + 0.1) return false;
    }
  }
  return true;
}

export function buildDrawings(which: Which, chosen: Choices, names: Record<string, string>): Mesh {
  const m = MATS[which];
  const all = figures(which, chosen, names);
  const l = LAYOUTS[which];
  const px = which === 'wide' ? 3072 : 2048;
  const map = picture(px, Math.round((px * m.h) / m.w), (c) => {
    const k = px / m.w;
    const ink = (a: number, wide: number, dash: number[] = []): void => {
      c.strokeStyle = c.fillStyle = css('--print-paper', a);
      c.lineWidth = wide;
      c.setLineDash(dash);
    };
    const put = (f: Fig, draw: () => void): void => {
      c.save();
      c.scale(k, k);
      c.translate(f.x - m.x + m.w / 2, f.z - m.z + m.h / 2);
      c.rotate((-f.turn * Math.PI) / 180);
      draw();
      c.restore();
    };
    const high = which === 'wide' ? 0.25 : 0.33;
    // What a word may not lie under: the things, the folder over the laptop, the pass' sling.
    const on = l.stay.find((p) => p.kind === 'folder')!;
    const card = l.stay.find((p) => p.kind === 'card')!;
    const taken: Fig[] = [...all, { ...on, ...size(THINGS.folder.size) }];
    const [px0 = 0, pz = 0, pt = 0] = PENCIL[which];
    taken.push({ kind: '', x: px0, z: pz, turn: (pt * 180) / Math.PI, w: 3.7, d: 0.3 });
    // And the cable, from the board to the laptop.
    const { board, jack, lead } = l.kit;
    const way = [[(board[0] ?? 0) + Math.cos(((board[2] ?? 0) * Math.PI) / 180) * -0.9, board[1] ?? 0], ...lead, [jack[0] ?? 0, jack[1] ?? 0]] as [number, number][];
    way.slice(1).forEach(([x, z], i) => {
      const [u, v] = way[i]!;
      taken.push({ kind: '', x: (x + u) / 2, z: (z + v) / 2, turn: (-Math.atan2(z - v, x - u) * 180) / Math.PI, w: Math.hypot(x - u, z - v) + 0.2, d: 0.35 });
    });
    if (chosen.pass === 'sling') {
      const a = (card.turn * Math.PI) / 180;
      for (const [x = 0, z = 0] of l.sling) taken.push({ kind: '', x: card.x + x * Math.cos(a) + z * Math.sin(a), z: card.z - x * Math.sin(a) + z * Math.cos(a), turn: 0, w: 0.3, d: 0.3 });
    }
    let n = 0;
    for (const f of all) {
      const [w, d] = [f.w / 2, f.d / 2];
      put(f, () => {
        ink(0.7, 0.02);
        plan(c, f);
        // Its middle, both ways, a long and a short; and its corners, standing off it.
        ink(0.62, 0.018, [0.34, 0.08, 0.07, 0.08]);
        c.beginPath();
        c.moveTo(-w - 0.45, 0); c.lineTo(w + 0.45, 0); c.moveTo(0, -d - 0.45); c.lineTo(0, d + 0.45);
        c.stroke();
        ink(1, 0.04);
        c.beginPath();
        for (const [x, y] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) {
          const [a, b] = [x * (w + 0.1), y * (d + 0.1)];
          c.moveTo(a - x * 0.34, b); c.lineTo(a, b); c.lineTo(a, b - y * 0.34);
        }
        c.stroke();
      });
      if (!f.name) continue;
      const say = `FIG. ${++n}  ${f.name.toUpperCase()}`;
      const a = (f.turn * Math.PI) / 180;
      // Nearest the visitor first, then beside it, then behind: the first bare place, as large as goes there.
      let spot: Fig | undefined;
      for (const h of [high, high * 0.85, high * 0.7]) {
        c.font = `700 ${h * k}px 'Space Mono', monospace`;
        const long = c.measureText(say).width / k;
        const off = h / 2 + 0.24;
        const at = (u: number, v: number, turn = 0): Fig => ({ kind: '', x: f.x + u * Math.cos(a) + v * Math.sin(a), z: f.z - u * Math.sin(a) + v * Math.cos(a), turn: f.turn + turn, w: long, d: h });
        const sides = [0, long / 2 - w, w - long / 2];
        const ends = [0, long / 2 - d, d - long / 2];
        spot = [...sides.map((u) => at(u, d + off)), ...ends.map((v) => at(w + off, v, 90)), ...ends.map((v) => at(-w - off, v, 90)), ...sides.map((u) => at(u, -d - off))].find((s) => bare(m, taken, s));
        if (spot) break;
      }
      if (!spot) continue;
      taken.push(spot);
      put(spot, () => {
        ink(1, 0.02);
        c.scale(1 / k, 1 / k);
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText(say, 0, 0);
      });
    }
  });
  const o = own(new Mesh(overcloth(which), new MeshLambertMaterial({ map, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 })));
  o.position.set(m.x, 0, m.z);
  o.renderOrder = 8;
  o.receiveShadow = true;
  o.raycast = () => {};
  return o;
}
