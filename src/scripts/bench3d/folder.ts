// The portfolio itself: a drawing folder of grey board on the mat. Its cover swings over towards the visitor, and the papers
// slide out over it, each on its own stock. The motion is in leaves.js; this is what it is made of and what is printed on it.
import { BufferAttribute, BufferGeometry, CatmullRomCurve3, Color, DoubleSide, Group, Mesh, MeshStandardMaterial, type Object3D, TubeGeometry, Vector2, Vector3 } from 'three';
import { between, GLYPHS, widthOf } from '../../lib/glyphs';
import type { Look } from './make';
import { along, cover, FOLD, give, paper, SHEET, SHEETS, SPINE } from './leaves.js';
import { box, css, grain, own, picture, plate, put, relief, rng, slab, stuff, tiled } from './make';
import { mono, type Portfolio, sans, write } from './print';
import { shades } from './shade';

type C = CanvasRenderingContext2D;
type Ink = (a?: number) => string;
export interface Folder {
  root: Group;
  /** What of it can be touched. */
  touch: { on: Object3D; size: [number, number, number]; mid: [number, number, number]; sheet: number }[];
  /** What its cover says: a folder's front with a note clipped to it, or a set of drawings' first sheet. */
  as(what: 'folder' | 'set'): void;
  /** Opened to be read, or shut again. */
  held(on: boolean): void;
  /** How far its papers should be spread, 0 to 1. */
  spread(to: number): void;
  /** How far they are, and how far they are going. */
  at(): { spread: number; to: number; open: boolean; shut: boolean };
  tick(dt: number): boolean;
}

// ---- What is printed.
/** A word in the site's own cut letters, this high, from its top left. How wide it came out. */
export function letters(c: C, word: string, x: number, y: number, high: number): number {
  const k = high / 100;
  let at = 0;
  [...word].forEach((l, i, all) => {
    const [w, d] = GLYPHS[l as keyof typeof GLYPHS];
    if (i) at += between(all[i - 1]!, l);
    c.save();
    c.translate(x + at * k, y);
    c.scale(k, k);
    c.fill(new Path2D(d), 'evenodd');
    c.restore();
    at += w;
  });
  return at * k;
}
const H = Math.round((1000 * SHEET.h) / SHEET.w);
/** A sheet's head, which looks out of the shut folder, and the small print at its foot. */
function frame(c: C, name: string, n: number, ink: Ink): void {
  c.fillStyle = ink();
  c.font = mono(44, 700);
  c.textAlign = 'right';
  c.fillText(name, 948, 74);
  c.fillRect(52, 104, 896, 4);
  c.textAlign = 'left';
  c.fillStyle = ink(0.28);
  c.fillRect(52, H - 92, 896, 2);
  c.fillStyle = ink(0.78);
  c.font = mono(25);
  c.fillText('Ron Araneta', 52, H - 48);
  c.textAlign = 'right';
  c.fillText(`Sheet ${n} of ${SHEETS.length}`, 948, H - 48);
  c.textAlign = 'left';
}
/** Named rows under hairlines; the last one's foot. */
function rows(c: C, all: readonly (readonly [string, string])[], x: number, y: number, wide: number, px: number, ink: Ink): number {
  c.font = mono(px * 0.86, 700);
  const label = Math.max(...all.map(([a]) => c.measureText(a).width)) + px;
  for (const [a, b] of all) {
    c.fillStyle = ink(0.28);
    c.fillRect(x, y, wide, 2);
    c.fillStyle = ink(0.78);
    c.font = mono(px * 0.86, 700);
    c.fillText(a, x, y + px * 1.42);
    c.fillStyle = ink();
    c.font = sans(px, 500);
    y = write(c, b, x + label, y + px * 1.42, wide - label, px * 1.25) + px * 0.62;
  }
  return y;
}
/** Paper is never one flat colour. */
function stock(c: C, name: string, seed: number, by = 0.05): void {
  c.fillStyle = css(name);
  c.fillRect(0, 0, 1000, H);
  const r = rng(seed);
  for (let i = 0; i < 26; i++) {
    const [x, y, s] = [r() * 1000, r() * H, 160 + r() * 420];
    const g = c.createRadialGradient(x, y, 0, x, y, s);
    g.addColorStop(0, r() > 0.5 ? `rgb(255 255 255 / ${by})` : `rgb(0 0 0 / ${by * 0.6})`);
    g.addColorStop(1, 'rgb(0 0 0 / 0)');
    c.fillStyle = g;
    c.fillRect(0, 0, 1000, H);
  }
}
const dark: Ink = (a = 1) => css('--b3-black', a);
const light: Ink = (a = 1) => css('--print-paper', a);
const blue: Ink = (a = 1) => css('--print-ground', a);

function file(c: C, p: Portfolio): void {
  stock(c, '--b3-leaf', 3);
  frame(c, 'PERSONAL FILE', 1, dark);
  // Where the photo goes, held by four corners.
  const [x, y, w, h] = [70, 160, 300, 372];
  c.fillStyle = css('--b3-satin');
  c.fillRect(x, y, w, h);
  c.save();
  c.beginPath();
  c.rect(x, y, w, h);
  c.clip();
  c.fillStyle = css('--b3-steel', 0.42);
  c.beginPath();
  c.arc(x + w / 2, y + 148, 70, 0, 7);
  c.ellipse(x + w / 2, y + h + 26, 142, 150, 0, 0, 7);
  c.fill();
  c.restore();
  c.fillStyle = css('--b3-paint');
  c.font = mono(29, 700);
  c.textAlign = 'center';
  c.fillText('[YOUR PHOTO]', x + w / 2, y + h - 34);
  c.textAlign = 'left';
  c.fillStyle = dark();
  for (const [u, v, a, b] of [[x, y, 1, 1], [x + w, y, -1, 1], [x, y + h, 1, -1], [x + w, y + h, -1, -1]] as const) {
    c.beginPath();
    c.moveTo(u - a * 12, v - b * 12);
    c.lineTo(u + a * 50, v - b * 12);
    c.lineTo(u - a * 12, v + b * 50);
    c.fill();
  }
  c.fillStyle = dark();
  const k = 526 / widthOf('ARANETA');
  letters(c, 'RON', 422, 168, k * 100);
  letters(c, 'ARANETA', 422, 168 + k * 100 + 26, k * 100);
  c.font = mono(32, 700);
  c.fillText(p.role, 422, 168 + k * 200 + 92);
  c.font = sans(43, 500);
  c.letterSpacing = '-0.6px';
  const foot = write(c, p.line, 52, 622, 896, 55);
  c.letterSpacing = '0px';
  rows(c, p.facts, 52, foot + 48, 896, 34, dark);
}
/** The made things, in outline, as they lie beside the folder. */
function outline(c: C, kind: string, x: number, y: number, high: number, ink: Ink): void {
  c.save();
  c.translate(x, y);
  c.scale(high / 100, high / 100);
  c.strokeStyle = ink();
  c.lineWidth = 1.5;
  const r = (a: number, b: number, w: number, h: number, q: number): void => { c.beginPath(); c.roundRect(a, b, w, h, q); c.stroke(); };
  const o = (a: number, b: number, q: number): void => { c.beginPath(); c.arc(a, b, q, 0, 7); c.stroke(); };
  if (kind === 'phone') {
    r(8, 0, 48, 100, 8);
    r(12, 4, 40, 92, 5);
    o(32, 10, 1.6);
    c.lineWidth = 1;
    for (const [a, b] of [[18, 26], [34, 26], [18, 42], [34, 42]] as const) r(a, b, 12, 12, 3);
    r(18, 64, 28, 8, 3);
    r(18, 77, 28, 8, 3);
  } else if (kind === 'laptop') {
    r(12, 0, 136, 84, 5);
    r(18, 6, 124, 70, 2);
    r(0, 86, 160, 13, 4);
    c.lineWidth = 1;
    r(66, 86, 28, 4, 2);
    r(26, 14, 62, 40, 2);
    c.beginPath();
    for (const [a, b, d] of [[98, 18, 130], [98, 27, 136], [98, 36, 122], [26, 64, 74]] as const) { c.moveTo(a, b); c.lineTo(d, b); }
    c.stroke();
  } else {
    r(1, 0, 62, 100, 6);
    r(8, 8, 48, 38, 3);
    r(13, 12, 38, 29, 1);
    c.beginPath();
    c.moveTo(16, 60); c.lineTo(22, 60); c.lineTo(22, 66); c.lineTo(28, 66); c.lineTo(28, 72); c.lineTo(22, 72); c.lineTo(22, 78); c.lineTo(16, 78); c.lineTo(16, 72); c.lineTo(10, 72); c.lineTo(10, 66); c.lineTo(16, 66);
    c.closePath();
    c.stroke();
    o(41, 72, 5);
    o(53, 65, 5);
    c.lineWidth = 1;
    for (const a of [24, 34]) r(a, 88, 7, 3, 1.5);
  }
  // How a drawing says how large a thing is.
  c.lineWidth = 0.7;
  c.beginPath();
  c.moveTo(-7, 0); c.lineTo(-7, 100); c.moveTo(-10, 0); c.lineTo(-3, 0); c.moveTo(-10, 100); c.lineTo(-3, 100);
  c.stroke();
  c.restore();
}
function projects(c: C, p: Portfolio): void {
  stock(c, '--print-ground', 7, 0.035);
  c.fillStyle = light(0.075);
  for (let i = 1; i < 25; i++) c.fillRect(i * 40, 0, i % 5 ? 1 : 2.5, H);
  for (let i = 1; i * 40 < H; i++) c.fillRect(0, i * 40, 1000, i % 5 ? 1 : 2.5);
  frame(c, 'PROJECTS', 2, light);
  p.projects.forEach((q, i) => {
    const y = 152 + i * 532;
    if (i) { c.fillStyle = light(0.6); c.fillRect(52, y - 24, 896, 3); }
    outline(c, i ? 'console' : 'phone', 92, y + 28, 262, light);
    c.fillStyle = light();
    c.font = sans(68, 700);
    c.letterSpacing = '-2px';
    c.fillText(q.name, 316, y + 76);
    c.letterSpacing = '0px';
    c.font = sans(37, 500);
    const foot = write(c, q.line, 316, y + 138, 632, 46);
    rows(c, q.facts, 316, foot + 28, 632, 31, light);
  });
}
function skills(c: C, p: Portfolio): void {
  stock(c, '--b3-paint', 11, 0.03);
  c.fillStyle = css('--b3-cord', 0.17);
  for (let i = 1; i < 25; i++) c.fillRect(i * 40, 0, 1.5, H);
  for (let i = 1; i * 40 < H; i++) c.fillRect(0, i * 40, 1000, 1.5);
  frame(c, 'SKILLS', 3, blue);
  let y = 128;
  p.skills.forEach((s) => {
    c.fillStyle = blue();
    c.font = sans(112, 700);
    c.letterSpacing = '-4px';
    c.fillText(s, 48, y + 128);
    c.letterSpacing = '0px';
    y += 192;
    c.fillStyle = blue(0.35);
    c.fillRect(52, y - 8, 896, 2.5);
  });
  c.fillStyle = blue();
  c.font = sans(41, 500);
  write(c, p.how, 52, y + 74, 896, 53);
}
function learning(c: C, p: Portfolio): void {
  stock(c, '--b3-sand', 13, 0.045);
  c.fillStyle = dark(0.13);
  for (let i = 0; i < 17; i++) c.fillRect(0, 176 + i * 62, 1000, 2);
  frame(c, 'LEARNING', 4, dark);
  let y = 176;
  for (const [name, all] of p.learning) {
    c.fillStyle = dark(0.82);
    c.font = mono(29, 700);
    c.fillText(name, 52, y + 46);
    y += 62;
    for (const a of all) {
      c.fillStyle = dark();
      c.font = sans(47, 600);
      c.fillText(a, 52, y + 47);
      y += 62;
    }
    y += 62;
  }
}
const front = (c: C, w: number, h: number): void => {
  const k = w / FOLD.w;
  const g = c.createRadialGradient(w * 0.4, h * 0.4, 0, w * 0.5, h * 0.5, w * 0.72);
  c.fillStyle = css('--b3-leaf');
  c.fillRect(0, 0, w, h);
  g.addColorStop(0, 'rgb(255 255 255 / 0.05)');
  g.addColorStop(1, 'rgb(0 0 0 / 0.09)');
  c.fillStyle = g;
  c.fillRect(0, 0, w, h);
  const e = 0.3 * k;
  c.fillStyle = dark();
  const high = ((w - e * 2) / widthOf('PORTFOLIO')) * 100;
  const foot = h - e - 0.5 * k;
  letters(c, 'PORTFOLIO', e, foot - high, high);
  c.fillRect(e, foot + 0.17 * k, w - e * 2, 0.018 * k);
  c.font = mono(0.165 * k, 700);
  c.fillText('Ron Araneta', e, foot + 0.44 * k);
  c.textAlign = 'center';
  c.fillText(`${SHEETS.length} sheets`, w / 2, foot + 0.44 * k);
  c.textAlign = 'right';
  c.fillText('2026', w - e, foot + 0.44 * k);
  c.textAlign = 'left';
  // Worn pale along the fold.
  const f = c.createLinearGradient(0, h, 0, h - 0.12 * k);
  f.addColorStop(0, 'rgb(255 255 255 / 0.35)');
  f.addColorStop(1, 'rgb(255 255 255 / 0)');
  c.fillStyle = f;
  c.fillRect(0, h - 0.12 * k, w, 0.12 * k);
};
/** Instead of it, the first sheet of a set of drawings: whose, what is drawn in it, and what each sheet is. */
const title = (c: C, w: number, h: number): void => {
  const k = w / FOLD.w;
  const [e, b] = [0.2 * k, 0.026 * k];
  c.fillStyle = css('--print-paper');
  c.fillRect(0, 0, w, h);
  c.fillStyle = blue(0.1);
  for (let x = 0; x < w; x += k / 4) c.fillRect(x, 0, 2, h);
  for (let y = 0; y < h; y += k / 4) c.fillRect(0, y, w, 2);
  c.strokeStyle = c.fillStyle = blue();
  c.lineWidth = b;
  c.strokeRect(e, e, w - e * 2, h - e * 2);
  // The strip down the right that every drawing has.
  const strip = w - e - 1.36 * k;
  c.fillRect(strip, e, b * 0.6, h - e * 2);
  const [x, right] = [strip + 0.14 * k, w - e - 0.12 * k];
  let y = e + 0.3 * k;
  c.font = mono(0.115 * k, 700);
  c.fillText('IN THIS SET', x, y);
  y += 0.14 * k;
  SHEETS.forEach((s, i) => {
    c.fillStyle = blue(0.4);
    c.fillRect(strip, y, w - e - strip, 3);
    y += 0.29 * k;
    c.fillStyle = blue();
    c.font = mono(0.15 * k, 700);
    c.fillText(String(i + 1), x, y);
    c.font = sans(0.185 * k, 700);
    c.fillText(s.name[0]!.toUpperCase() + s.name.slice(1), x + 0.2 * k, y);
    y += 0.1 * k;
  });
  c.fillRect(strip, y, w - e - strip, b * 0.6);
  c.font = mono(0.115 * k, 700);
  c.fillText('DRAWN BY', x, h - e - 0.5 * k);
  c.fillText('2026', x, h - e - 0.13 * k);
  c.font = sans(0.185 * k, 700);
  c.fillText('Ron Araneta', x, h - e - 0.29 * k, right - x);
  // What it is, as large as the sheet lets it be, and over it what is drawn.
  const left = e + 0.2 * k;
  const wide = strip - left - 0.2 * k;
  const high = (wide / widthOf('PORTFOLIO')) * 100;
  const foot = h - e - 0.2 * k;
  letters(c, 'PORTFOLIO', left, foot - high, high);
  const under = foot - high - 0.24 * k;
  const size = Math.min(under - e - 0.24 * k, wide / 3.42);
  const [from, up] = [left + (wide - size * 3.42) / 2 + size * 0.1, (under + e + 0.12 * k + size) / 2 - size];
  ['phone', 'laptop', 'console'].forEach((one, n) => outline(c, one, from + size * [0, 0.86, 2.68][n]!, up, size, blue));
};
const inside = (c: C, w: number, h: number): void => {
  c.fillStyle = css('--b3-leaf');
  c.fillRect(0, 0, w, h);
  c.fillStyle = 'rgb(0 0 0 / 0.1)';
  c.fillRect(0, 0, w, h);
};

// ---- What it is made of.
/** The cover: a board that can give. Its shape is set again whenever it is swung. */
function board(outer: MeshStandardMaterial, inner: MeshStandardMaterial, edge: MeshStandardMaterial): { all: Mesh[]; shape(bend: number): void } {
  const [W, D, T, CUT] = [FOLD.w / 2, FOLD.front, FOLD.cover / 2, 0.26];
  const rs = [...Array.from({ length: 21 }, (_, i) => ((D - CUT) * i) / 20), D - CUT / 2, D];
  const half = (r: number): number => W - Math.max(0, r - (D - CUT));
  const n = rs.length;
  const make = (count: number, ix: number[], m: MeshStandardMaterial, uv?: number[]): Mesh => {
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array(count * 3), 3));
    g.setAttribute('normal', new BufferAttribute(new Float32Array(count * 3), 3));
    if (uv) g.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2));
    g.setIndex(ix);
    const o = own(put(g, m));
    o.frustumCulled = false;
    return o;
  };
  const uv = rs.flatMap((r) => [0.5 - half(r) / (W * 2), r / D, 0.5 + half(r) / (W * 2), r / D]);
  const up: number[] = [];
  const down: number[] = [];
  for (let i = 0; i < n - 1; i++) {
    const a = i * 2;
    up.push(a, a + 1, a + 2, a + 2, a + 1, a + 3);
    down.push(a, a + 2, a + 1, a + 2, a + 3, a + 1);
  }
  // Round the rim: up one side, over the far edge, down the other.
  const rim: number[] = [];
  const m = n * 2;
  for (let i = 0; i < m - 1; i++) rim.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 2, i * 2 + 1, i * 2 + 3);
  const [a, b, c] = [make(m, up, outer, uv), make(m, down, inner, uv), make(m * 2, rim, edge)];
  edge.side = DoubleSide;
  const shape = (bend: number): void => {
    const [pa, na, pb, nb, pc, nc] = [a, b, c].flatMap((o) => [o.geometry.getAttribute('position'), o.geometry.getAttribute('normal')]) as BufferAttribute[];
    rs.forEach((r, i) => {
      const q = along(r, bend);
      const [ny, nz] = [Math.cos(q.a), Math.sin(q.a)];
      for (const s of [0, 1]) {
        const x = (s ? 1 : -1) * half(r);
        pa!.setXYZ(i * 2 + s, x, q.y + ny * T, q.z + nz * T);
        na!.setXYZ(i * 2 + s, 0, ny, nz);
        pb!.setXYZ(i * 2 + s, x, q.y - ny * T, q.z - nz * T);
        nb!.setXYZ(i * 2 + s, 0, -ny, -nz);
        const k = (s ? m - 1 - i : i) * 2;
        pc!.setXYZ(k, x, q.y + ny * T, q.z + nz * T);
        pc!.setXYZ(k + 1, x, q.y - ny * T, q.z - nz * T);
        const tip = r > D - CUT - 0.01;
        for (const e of [0, 1]) nc!.setXYZ(k + e, s ? 1 : -1, tip ? -0.4 * nz : 0, tip ? -1 : 0);
      }
    });
    for (const t of [pa, na, pb, nb, pc, nc]) t!.needsUpdate = true;
  };
  shape(0);
  return { all: [a, b, c], shape };
}
/** A paper: flat but for its corners, which come up as it is laid out by itself. */
function leaf(): BufferGeometry {
  const [w, h, nx, nz] = [SHEET.w, SHEET.h, 14, 18];
  const [pos, uv, ix]: [number[], number[], number[]] = [[], [], []];
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) {
    const [u, v] = [i / nx, j / nz];
    const [x, z] = [(u - 0.5) * w, (v - 0.5) * h];
    const at = (dx: number, dz: number, far: number): number => Math.max(0, 1 - Math.hypot(dx * w, dz * h) / far) ** 2;
    pos.push(x, 0.12 * at(1 - u, 1 - v, 0.95) + 0.05 * at(u, v, 0.8) + 0.035 * at(u, 1 - v, 0.7) + 0.02 * at(1 - u, v, 0.6) + 0.006 * Math.sin(u * 5 + 1) * Math.sin(v * 7), z);
    uv.push(u, 1 - v);
  }
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const a = j * (nx + 1) + i;
    ix.push(a, a + nx + 1, a + 1, a + 1, a + nx + 1, a + nx + 2);
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2));
  g.setIndex(ix);
  g.computeVertexNormals();
  return g;
}
/** A bent wire clip, lying on its side of the board, its long end down. */
function clip(m: Look): Mesh {
  const p = [[-0.05, 0.3], [-0.05, -0.17], [0, -0.225], [0.05, -0.17], [0.05, 0.36], [-0.01, 0.42], [-0.095, 0.36], [-0.095, -0.2], [-0.01, -0.3], [0.095, -0.2], [0.095, 0.24]] as const;
  return put(new TubeGeometry(new CatmullRomCurve3(p.map(([x, z]) => new Vector3(x, 0.013, z)), false, 'catmullrom', 0.35), 70, 0.0115, 6), m.steel);
}

export function buildFolder(m: Look, words: Portfolio, still: boolean): Folder {
  const root = new Group();
  const tooth = tiled(relief(256, 256, (c) => grain(c, 256, 256, 31, 110), 0.55), 5, 3.4);
  // Paper takes less light than paint: it must not burn out under the light to read by.
  const tone = new Color().setScalar(0.74);
  const fine = <M extends MeshStandardMaterial>(o: M): M => {
    o.defines = { ...o.defines, FINE: '' };
    return o;
  };
  const card = (map: MeshStandardMaterial['map']): MeshStandardMaterial => fine(new MeshStandardMaterial({ map, color: tone, roughness: 0.86, normalMap: tooth, normalScale: new Vector2(0.22, 0.22) }));
  const edge = stuff('--b3-leaf', 0.9);
  edge.color.multiplyScalar(0.55);
  const inner = card(picture(256, 160, inside));

  // The back board and the strip its cover turns on.
  const back = new Group();
  back.add(put(slab(box(FOLD.w, FOLD.back, [0.16, 0.16, 0.03, 0.03]), FOLD.board, 0.012), edge), put(plate(box(FOLD.w - 0.03, FOLD.back - 0.03, [0.15, 0.15, 0.02, 0.02]), FOLD.w, FOLD.back), inner, 0, FOLD.board + 0.001));
  shades(back, 0.05);
  const spine = own(new Group());
  spine.position.set(0, SPINE.y, SPINE.z);
  const strip = put(slab(box(FOLD.w - 0.02, SPINE.h, 0.004), 0.022, 0.005), stuff('--b3-black', 0.82), 0, 0, 0);
  strip.geometry.translate(0, -0.011, SPINE.h / 2);
  spine.add(strip);
  root.add(back, spine);

  // The cover, and what is clipped to it.
  const lid = own(new Group());
  const print = (draw: (c: C, w: number, h: number) => void): ReturnType<typeof picture> => picture(1792, Math.round((1792 * FOLD.front) / FOLD.w), draw);
  const outer = card(print(front));
  const faces: Partial<Record<'folder' | 'set', MeshStandardMaterial['map']>> = { folder: outer.map };
  const b = board(outer, inner, edge);
  lid.add(...b.all);
  const note = own(new Group());
  const slip = put(plate(box(1.3, 0.92, 0.015), 1.3, 0.92), fine(new MeshStandardMaterial({ color: tone, roughness: 0.9, side: DoubleSide, map: picture(520, 368, (c, w, h) => {
    c.fillStyle = css('--print-paper');
    c.fillRect(0, 0, w, h);
    c.fillStyle = blue(0.16);
    for (let y = 124; y < h; y += 52) c.fillRect(0, y, w, 2);
    c.fillStyle = blue();
    c.font = mono(48, 700);
    c.textAlign = 'center';
    c.fillText('START HERE', w / 2, 214);
    c.font = sans(29, 500);
    c.fillText('Projects, skills, learning', w / 2, 266);
  }) })), 0, 0.004);
  const wire = clip(m);
  wire.position.set(0.32, 0.006, -0.5);
  wire.rotation.y = 0.05;
  const tag = put(plate(box(1.02, 0.56, 0.08), 1.02, 0.56), new MeshStandardMaterial({ roughness: 0.42, map: picture(520, 286, (c, w, h) => {
    c.fillStyle = css('--print-ground');
    c.fillRect(0, 0, w, h);
    c.strokeStyle = c.fillStyle = light();
    c.lineWidth = 7;
    c.setLineDash([22, 16]);
    c.beginPath();
    c.roundRect(24, 24, w - 48, h - 48, 24);
    c.stroke();
    const high = 128;
    letters(c, 'RON', (w - (widthOf('RON') * high) / 100) / 2, (h - high) / 2, high);
  }) }), -2.75, 0.004, 0.1);
  tag.rotation.y = 0.12;
  tag.castShadow = false;
  note.add(slip, wire, tag);
  note.rotation.order = 'YXZ';
  const pinned = own(new Group());
  pinned.add(note);
  lid.add(pinned);
  root.add(lid);
  /** How far from the hinge the note's middle is, and to the right. */
  const [NOTE, RIGHT] = [FOLD.front - 0.5, 1.7];
  slip.rotation.y = -0.035;

  // The papers.
  const shape = leaf();
  const flip = relief(256, 256, (c) => grain(c, 256, 256, 41, 90), 0.4);
  tiled(flip, 3, 4);
  const all = [file, projects, skills, learning].map((draw, i) => {
    const o = own(put(shape, fine(new MeshStandardMaterial({ color: tone, roughness: 0.9, side: DoubleSide, normalMap: flip, normalScale: new Vector2(0.16, 0.16), map: picture(1120, Math.round((1120 * SHEET.h) / SHEET.w), (c) => {
      c.scale(1.12, 1.12);
      draw(c, words);
    }) }))));
    const g = own(new Group());
    g.userData.sheet = i;
    g.add(o);
    root.add(g);
    return { g, o };
  });

  let [open, spread, speed, to, bend, turning] = [0, 0, 0, 0, 0, 0];
  let on = false;
  let news = true;
  const pose = (): void => {
    const c = cover(open);
    lid.position.set(0, c.y, c.z);
    lid.rotation.x = c.turn;
    spine.rotation.x = -(Math.PI / 2 - c.spine);
    b.shape(bend);
    const q = along(NOTE, bend);
    pinned.position.set(RIGHT, q.y + Math.cos(q.a) * (FOLD.cover / 2 + 0.002), q.z + Math.sin(q.a) * (FOLD.cover / 2 + 0.002));
    pinned.rotation.x = q.a;
    all.forEach(({ g, o }, i) => {
      const p = paper(i, spread);
      g.position.set(p.x, p.y, p.z);
      g.rotation.y = (p.turn * Math.PI) / 180;
      o.scale.y = p.curl;
    });
  };
  pose();
  return {
    root,
    touch: [
      { on: root, size: [FOLD.w, 0.1, FOLD.back], mid: [0, 0.03, 0], sheet: -1 },
      { on: lid, size: [FOLD.w, 0.06, FOLD.front], mid: [0, 0, -FOLD.front / 2], sheet: -1 },
      ...all.map(({ g }, i) => ({ on: g as Object3D, size: [SHEET.w, 0.018, SHEET.h] as [number, number, number], mid: [0, 0, 0] as [number, number, number], sheet: i })),
    ],
    as(what) {
      outer.map = faces[what] ??= print(title);
      pinned.visible = what === 'folder';
    },
    held(go) {
      if (on === go) return;
      on = go;
      news = true;
      if (!go) to = 0;
    },
    spread(x) {
      to = Math.max(0, Math.min(1, x));
      news = true;
    },
    at: () => ({ spread, to, open: open > 0.92, shut: open === 0 && spread < 0.002 }),
    tick(dt) {
      if (!news) return false;
      if (still) {
        [open, spread, speed, bend] = [on ? 1 : 0, to, 0, 0];
        news = false;
        pose();
        return true;
      }
      // The papers wait for the cover, and the cover for the papers.
      const goal = open > 0.96 ? to : 0;
      const w = on ? 7.5 : 11;
      const n = Math.max(1, Math.ceil(dt * 120));
      for (let i = 0; i < n; i++) {
        speed += (w * w * (goal - spread) - 2 * w * speed) * (dt / n);
        spread += speed * (dt / n);
      }
      const lie = on || spread > 0.012 ? 1 : 0;
      const was = open;
      // Lifted slowly, over the top, and laid down softly: how fast it goes depends on where it is.
      const v = (0.16 + 1.18 * Math.sin(Math.PI * Math.max(0.02, Math.min(0.98, open))) ** 0.8) * (lie ? 1 : -1);
      turning += (v - turning) * (1 - Math.exp(-dt * 9));
      open = Math.max(0, Math.min(1, open + turning * dt));
      if (open === was) turning = 0;
      const g = give(cover(open).turn, Math.max(-1, Math.min(1, turning)));
      bend += (g - bend) * (1 - Math.exp(-dt * 14));
      if (open === lie && Math.abs(spread - goal) < 4e-4 && Math.abs(speed) < 2e-3 && Math.abs(bend) < 1e-3) {
        [spread, speed, bend] = [goal, 0, 0];
        news = goal !== to && on;
      }
      pose();
      return true;
    },
  };
}
