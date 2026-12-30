// What is drawn on the mat under the things, in the ink of its own grid: where each stands, seen from above, with its middle
// lines, its corners and its number. Lift one and its drawing is what is left. Round
// the drink, the planets' ways, with each planet where it stands on the visitor's own day. One picture for the whole mat.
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
    all.push({ kind: 'round', x: o.x, z: o.z, turn: o.turn, ...size(o.kind === 'jar' ? LOOSE.jar : LOOSE.matcha) });
  }
  const { box, screen, board } = l.kit;
  const at = (a: readonly number[]): { x: number; z: number; turn: number } => ({ x: a[0] ?? 0, z: a[1] ?? 0, turn: a[2] ?? 0 });
  all.push({ kind: 'box', ...at(box), ...size(KIT.box), name: 'Maker lab' }, { kind: 'screen', ...at(screen), ...size(KIT.screen) }, { kind: 'board', ...at(board), ...size(KIT.board), name: 'Clock 1.5:1' });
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
  else if (f.kind === 'tools' && w < d * 0.45) for (const z of [-0.62, 0.62]) r(0, z, w, 0.21);
  else if (f.kind === 'tools' && w > d * 0.9) for (let i = 0; i < 9; i++) r((i % 3 - 1) * w * 0.29, (Math.floor(i / 3) - 1) * d * 0.29, w * 0.24, d * 0.24, 0.07);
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

/** How far a caption's middle is from a thing's edge. */
function away(q: Fig, f: Fig): number {
  const a = (f.turn * Math.PI) / 180;
  const [x, z] = [q.x - f.x, q.z - f.z];
  return Math.hypot(Math.max(0, Math.abs(x * Math.cos(a) - z * Math.sin(a)) - f.w / 2), Math.max(0, Math.abs(x * Math.sin(a) + z * Math.cos(a)) - f.d / 2));
}

/** The six planets the eye can find: where each was at the start of 2000 (JPL's mean elements), how far it goes in a day, where it is nearest the sun, and how far from round its way is. */
const PLANETS: [name: string, at: number, day: number, near: number, oval: number, size: number][] = [
  ['Mercury', 252.25, 4.0923388, 77.46, 0.2056, 0.1], ['Venus', 181.98, 1.6021302, 131.6, 0.0068, 0.14], ['Earth', 100.46, 0.9856091, 102.94, 0.0167, 0.145],
  ['Mars', 355.45, 0.5240330, 336.06, 0.0934, 0.12], ['Jupiter', 34.4, 0.0830868, 14.73, 0.0484, 0.26], ['Saturn', 49.95, 0.0334700, 92.6, 0.0539, 0.21],
];
/** Which way a planet stands from the sun on a day, in turns of a circle, seen from the north. */
function heading([, at, day, near, oval]: (typeof PLANETS)[number], when: Date): number {
  const l = at + day * (when.getTime() / 864e5 - 10957.5);
  const m = ((l - near) * Math.PI) / 180;
  return (l * Math.PI) / 180 + 2 * oval * Math.sin(m) + 1.25 * oval ** 2 * Math.sin(2 * m);
}
/** Their ways round the drink, which stands where the sun does, with each one where it is today. The ways are evenly apart, not to scale. */
function planets(c: C, k: number, m: { x: number; z: number; w: number; h: number }, sun: { x: number; z: number }, ink: (a: number, wide: number, dash?: number[]) => void, high: number, taken: Fig[]): void {
  const now = new Date();
  const from = (x: number, z: number): [number, number] => [(x - m.x + m.w / 2) * k, (z - m.z + m.h / 2) * k];
  const [sx, sz] = from(sun.x, sun.z);
  // A chart of the sky has no right way up: turned so that as many of them as can lie on the bare mat, the nearer the visitor the better.
  const spots = (turn: number): { x: number; z: number; far: number; seen: boolean }[] => PLANETS.map((p, i) => {
    const [a, far] = [heading(p, now) + turn, 1.75 + i * 1.42];
    const [x, z] = [sun.x + Math.cos(a) * far, sun.z - Math.sin(a) * far];
    return { x, z, far, seen: bare(m, taken, { kind: '', x, z, turn: 0, w: p[5] * 2.4, d: p[5] * 2.4 }) };
  });
  const worth = (l: ReturnType<typeof spots>): number => l.reduce((n, q) => n + (q.seen ? 1 + (q.z - sun.z) / 5 : 0), 0);
  const all = Array.from({ length: 180 }, (_, i) => spots((i * Math.PI) / 90)).reduce((a, b) => (worth(b) > worth(a) ? b : a));
  c.save();
  c.beginPath();
  c.rect(0.62 * k, 0.62 * k, (m.w - 1.24) * k, (m.h - 1.24) * k);
  c.clip();
  PLANETS.forEach((p, i) => {
    const { x, z, far, seen } = all[i]!;
    ink(0.62, 0.03 * k);
    c.beginPath();
    c.arc(sx, sz, far * k, 0, Math.PI * 2);
    c.stroke();
    if (!seen) return;
    const [u, v] = from(x, z);
    ink(1, 0.03 * k);
    c.beginPath();
    c.arc(u, v, p[5] * k, 0, Math.PI * 2);
    c.fill();
    if (p[0] === 'Saturn') {
      c.beginPath();
      c.ellipse(u, v, 0.4 * k, 0.11 * k, -0.35, 0, Math.PI * 2);
      c.stroke();
    }
    // Its name beside it, where there is room for it.
    c.font = `700 ${high * k}px 'Space Mono', monospace`;
    const long = c.measureText(p[0]).width / k;
    const off = p[5] + (p[0] === 'Saturn' ? 0.32 : 0.14);
    const spot = [1, -1].map((t): Fig => ({ kind: '', x: x + t * (off + long / 2), z, turn: 0, w: long, d: high })).find((q) => bare(m, taken, q));
    if (!spot) return;
    taken.push(spot);
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(p[0], ...from(spot.x, spot.z));
  });
  c.restore();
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
    const said: { spot: Fig; name: string }[] = [];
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
      const say = `FIG. 0  ${f.name.toUpperCase()}`;
      const a = (f.turn * Math.PI) / 180;
      // How far it reaches as it is turned: a caption is always level, for the one who reads it.
      const [rx, rz] = [Math.abs(w * Math.cos(a)) + Math.abs(d * Math.sin(a)), Math.abs(w * Math.sin(a)) + Math.abs(d * Math.cos(a))];
      // Nearest the visitor first, then beside it, then behind: the first bare place, as large as goes there.
      let spot: Fig | undefined;
      for (const h of [high, high * 0.85, high * 0.7]) {
        c.font = `700 ${h * k}px 'Space Mono', monospace`;
        const long = c.measureText(say).width / k;
        const at = (u: number, v: number): Fig => ({ kind: '', x: f.x + u, z: f.z + v, turn: 0, w: long, d: h });
        const some: Fig[] = [];
        for (const gap of [0.14, 0.4, 0.8]) {
          const across = [-1, -0.5, 0, 0.5, 1].map((t) => t * Math.max(0.3, Math.abs(rx - long / 2)));
          const down = [1, 0.5, 0, -0.5, -1].map((t) => t * rz);
          some.push(...across.map((u) => at(u, rz + gap + h / 2)), ...down.flatMap((v) => [at(rx + gap + long / 2, v), at(-rx - gap - long / 2, v)]), ...across.map((u) => at(u, -rz - gap - 0.3 - h / 2)));
        }
        spot = some.find((q) => bare(m, taken, q) && all.every((o) => o === f || !o.name || away(q, o) > away(q, f)));
        if (spot) break;
      }
      if (!spot) continue;
      taken.push(spot);
      said.push({ spot, name: f.name.toUpperCase() });
    }
    // Counted once it is known which there are: from the left, and on an upright mat from the back.
    said.sort((a, b) => (which === 'wide' ? a.spot.x - b.spot.x : a.spot.z - b.spot.z)).forEach(({ spot, name }, i) => put(spot, () => {
      ink(1, 0.02);
      c.scale(1 / k, 1 / k);
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.font = `700 ${spot.d * k}px 'Space Mono', monospace`;
      c.fillText(`FIG. ${i + 1}  ${name}`, 0, 0);
    }));
    planets(c, k, m, l.loose.find((o) => o.kind === 'matcha')!, ink, high * 0.72, taken);
  });
  const o = own(new Mesh(overcloth(which), new MeshLambertMaterial({ map, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 })));
  o.position.set(m.x, 0, m.z);
  o.renderOrder = 8;
  o.receiveShadow = true;
  o.raycast = () => {};
  return o;
}
