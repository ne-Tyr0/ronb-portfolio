// Ron Archive as a worn journal, held shut by its strap, with its rubber stamp standing on the cover. Touched, the strap comes
// undone, the journal rises and falls open, and the stamp comes down on the page: yap, progress or fail. The next post is a
// leaf further, and the leaf is turned. A post's pictures are stuck in, made to fit the page; touched, one is seen close.
import { type Vector3, BackSide, BufferAttribute, BufferGeometry, CylinderGeometry, ExtrudeGeometry, FrontSide, Group, LatheGeometry, Mesh, MeshStandardMaterial, Shape, SphereGeometry, Vector2 } from 'three';
import { type Kind, type Pic, type Post, source } from '../../data/archive';
import { letters } from './folder';
import { aged, byline, INK, type Keep, mark, type Page, pages, pose, stamp } from './keeps';
import { KEEPS } from './layout.js';
import { box, css, fuse, grain, own, picture, plate, put, relief, rng, slab, stuff, tiled } from './make';
import { bound, JOURNAL, opened, press, strapped } from './moves.js';
import { Part } from './opens';
import { sans } from './print';
import type { Which } from './room';
import { shades } from './shade';

type C = CanvasRenderingContext2D;
const [CW, CD] = JOURNAL.cover as [number, number];
const [PW, PD] = JOURNAL.page as [number, number];
const { half: HALF, board: BOARD } = JOURNAL;

// ---- What is written in it. Read upright on a phone, one page is seen at a time, and all of a post is on the right-hand one;
// otherwise both are, and the left one says what kind of day it was.
const PX = 1200;
const PY = Math.round((PX * PD) / PW);
interface Set { px: number; lead: number; head: number; foot: number; both: boolean }
const SET: Record<Which | 'low', Set> = {
  wide: { px: 55, lead: 78, head: 210, foot: 120, both: true },
  tall: { px: 53, lead: 75, head: 372, foot: 120, both: false },
  low: { px: 72, lead: 94, head: 160, foot: PY - 1190, both: true },
};
const [SIDE, EDGE, HIGH] = [118, 84, 178];
const room = (s: Set): number => Math.floor((PY - s.head - s.foot) / s.lead);
/** Which page of a post, and how many: only where there is more than one. */
const part = (p: Page): string => (p.of > 1 ? `page ${p.at + 1} of ${p.of}` : '');
let probe: C | null = null;
/** How wide the stamp's print comes out (keeps.ts). */
const span = (kind: Kind): number => Math.ceil(letters((probe ??= document.createElement('canvas').getContext('2d')!), kind.toUpperCase(), 0, 0, HIGH * 0.46) + HIGH * 0.68);
/** Where the stamp's print has its middle, on which page. */
const spot = (p: Page, s: Set): { left: boolean; x: number; y: number } => {
  if (!s.both) return { left: false, x: SIDE + span(p.post.kind) / 2, y: 206 };
  return beside(p, s) ? { left: true, x: EDGE + 14 + span(p.post.kind) / 2, y: s.head + 124 } : { left: true, x: PX / 2, y: s.head + 330 };
};

// ---- A post's pictures. A print is taped to the left-hand page, by itself; one that is long and low, a line or two cut out of
// a page, is glued in under the words, where it has all the page's width. Where only one page is seen they all follow the words.
interface Stuck { pic: Pic; left: boolean; x: number; y: number; w: number; h: number; tilt: number }
const thin = (pics: readonly Pic[]): boolean => pics.every((q) => q.w > q.h * 3);
const beside = (p: Page, s: Set): boolean => s.both && !p.at && !!p.post.pics && !thin(p.post.pics);
/** In rows of two, each as wide as the page has room for; all of them smaller where they would be too high. */
const rows = (pics: readonly Pic[], wide: number): { row: Pic[]; h: number }[] => {
  const by = thin(pics) || pics.length < 2 ? 1 : 2;
  return Array.from({ length: Math.ceil(pics.length / by) }, (_, i) => pics.slice(i * by, (i + 1) * by)).map((row) => ({ row, h: (wide - GAP * (row.length - 1)) / row.reduce((n, q) => n + q.w / q.h, 0) }));
};
const GAP = 64;
/** The most one is enlarged. */
const MOST = 1.3;
const high = (r: readonly { h: number }[]): number => r.reduce((n, q) => n + q.h, GAP * (r.length - 1));
const FROM = 76;
const WIDE = 1064;
/** How far down the words of a page come, and how much is left under them. */
const under = (p: Page, s: Set): number => s.head + p.lines.length * s.lead + (p.lines.length ? 62 : 0);
const stuck = (p: Page, s: Set): Stuck[] => {
  const pics = p.post.pics;
  const left = beside(p, s);
  if (!pics || (!left && (p.at + 1 < p.of || (s.both && !thin(pics))))) return [];
  const x0 = left ? 70 : FROM + 24;
  const wide = left ? 1010 : WIDE;
  const [top, foot] = left ? [s.head + 268, Math.min(PY - s.foot, PY - 250)] : [under(p, s), PY - s.foot];
  const r = rows(pics, wide);
  const k = Math.min(1, (foot - top) / high(r));
  // A print stands in the middle of what room there is; what follows the words follows close.
  let y = left ? top + (foot - top - high(r) * k) / 2 : top;
  return r.flatMap(({ row, h }, i) => {
    const by = Math.min(k, ...row.map((q) => (MOST * q.h) / h));
    let x = x0 + (wide - (row.reduce((n, q) => n + (h * q.w) / q.h, 0) + GAP * (row.length - 1)) * by) / 2;
    const at = y;
    y += h * by + GAP * k;
    return row.map((pic, j) => {
      const w = (h * by * pic.w) / pic.h;
      x += w + GAP * by;
      return { pic, left, x: x - w / 2 - GAP * by, y: at + (h * by) / 2, w, h: h * by, tilt: ((i + j) % 2 ? 1 : -1) * (thin(pics) ? 0.006 : pic.cut ? 0.05 : 0.018) };
    });
  });
};
/** The pages of every post; a post whose pictures have no room under its words has a page more for them. */
const leaves = (posts: readonly Post[], s: Set): Page[] => {
  const all = pages(posts, { wide: PX - SIDE - EDGE, lines: room(s), font: sans(s.px, 600), bold: sans(s.px, 700), indent: s.px });
  return all.flatMap((p) => {
    const pics = p.post.pics;
    if (!pics || (s.both && !thin(pics))) return [p];
    const last = all.filter((q) => q.n === p.n).pop()!;
    if (PY - s.foot - under(last, s) >= high(rows(pics, WIDE)) * 0.7) return [p];
    const of = p.of + 1;
    return p === last ? [{ ...p, of }, { ...p, at: p.of, of, lines: [] }] : [{ ...p, of }];
  });
};
/** Those that have come. */
const shots = new Map<string, HTMLImageElement>();
/** A strip of paper tape: its ends torn, its paper seen through. */
const taped = (c: C, x: number, y: number, turn: number, seed: number): void => {
  const q = rng(seed);
  const [w, h] = [172, 50];
  c.save();
  c.translate(x, y);
  c.rotate(turn);
  c.shadowColor = css('--b3-coffee', 0.3);
  c.shadowBlur = 7;
  c.shadowOffsetY = 3;
  c.beginPath();
  for (let i = 0; i <= 8; i++) c.lineTo(-w / 2 + q() * 8, -h / 2 + (i / 8) * h);
  for (let i = 8; i >= 0; i--) c.lineTo(w / 2 - q() * 8, -h / 2 + (i / 8) * h);
  c.closePath();
  c.fillStyle = css('--b3-sand', 0.8);
  c.fill();
  c.fillStyle = css('--b3-cork', 0.38);
  c.fill();
  c.shadowColor = 'transparent';
  c.clip();
  for (let i = 0; i < 34; i++) {
    c.fillStyle = css(q() > 0.5 ? '--b3-leaf' : '--b3-cork', 0.1 + q() * 0.16);
    c.fillRect(-w / 2 + q() * w, -h / 2, 1 + q() * 4, h);
  }
  c.restore();
};
const stick = (c: C, q: Stuck, seed: number): void => {
  const img = shots.get(q.pic.file);
  const long = q.w > q.h * 3;
  const rim = long ? 7 : q.pic.cut ? 11 : 24;
  c.save();
  c.translate(q.x, q.y);
  c.rotate(q.tilt);
  c.shadowColor = css('--b3-coffee', long ? 0.5 : 0.62);
  c.shadowBlur = long ? 9 : 20;
  c.shadowOffsetY = long ? 4 : 9;
  const [w, h] = [Math.ceil(q.w + rim * 2), Math.ceil(q.h + rim * 2)];
  if (q.pic.cut && img) {
    // A sticker: cut out along its own shape, a white edge left round it.
    const el = Object.assign(document.createElement('canvas'), { width: w, height: h });
    const k = el.getContext('2d')!;
    for (let i = 0; i < 28; i++) k.drawImage(img, rim + Math.cos((i / 14) * Math.PI) * (rim - 1), rim + Math.sin((i / 14) * Math.PI) * (rim - 1), q.w, q.h);
    k.globalCompositeOperation = 'source-in';
    k.fillStyle = css('--b3-paint');
    k.fillRect(0, 0, w, h);
    k.globalCompositeOperation = 'source-over';
    k.drawImage(img, rim, rim, q.w, q.h);
    c.drawImage(el, -w / 2, -h / 2);
  } else if (!q.pic.cut) {
    c.fillStyle = css('--b3-paint');
    c.fillRect(-w / 2, -h / 2, w, h);
    c.shadowColor = 'transparent';
    if (img) c.drawImage(img, -q.w / 2, -q.h / 2, q.w, q.h);
    if (!long) {
      taped(c, -w / 2 + 26, -h / 2 + 22, -0.72, seed);
      taped(c, w / 2 - 26, -h / 2 + 22, 0.66, seed + 1);
    }
  }
  c.restore();
};
const print = (c: C, p: Page, s: Set): void => {
  const { x, y } = spot(p, s);
  stamp(c, p.post.kind, x - span(p.post.kind) / 2, y - HIGH / 2, HIGH, p.n + 21);
};
/** Paper with faint rules, and the shade where the pages go down into the spine. */
const ruled = (c: C, s: Set, seed: number, left: boolean): void => {
  aged(c, PX, PY, seed, 1);
  c.fillStyle = css('--b3-blue', 0.2);
  for (let y = s.head + s.lead; y < PY - 60; y += s.lead) c.fillRect(0, y, PX, 2);
  const x = left ? PX : 0;
  const g = c.createLinearGradient(x, 0, left ? PX * 0.86 : PX * 0.14, 0);
  for (const [k, a] of [[0, 0.55], [0.18, 0.27], [0.5, 0.09], [1, 0]] as const) g.addColorStop(k, css('--b3-coffee', a));
  c.fillStyle = g;
  c.fillRect(0, 0, PX, PY);
};
const right = (c: C, p: Page, s: Set, inked: boolean): void => {
  ruled(c, s, 60 + p.n * 7 + p.at, false);
  const ink = css('--tape-ink');
  c.textBaseline = 'alphabetic';
  c.fillStyle = css('--b3-clay', 0.42);
  c.fillRect(SIDE - 30, 0, 3, PY);
  c.fillStyle = ink;
  c.textAlign = 'right';
  if (s.both) {
    c.font = sans(s.px * 0.86, 600);
    c.fillText(part(p) || `${p.n + 1} of ${p.posts}`, PX - EDGE, s.head - s.lead * 0.62);
  } else {
    c.font = sans(s.px * 1.02, 700);
    c.fillText(p.post.day, PX - EDGE, 186);
    c.font = sans(s.px * 0.86, 500);
    c.fillText(part(p) || byline(p.post) || `${p.n + 1} of ${p.posts}`, PX - EDGE, 256);
    if (!p.at && inked) print(c, p, s);
    if (p.at) {
      c.fillStyle = c.strokeStyle = css(INK[p.post.kind]);
      mark(c, p.post.kind, SIDE, 150, 96);
    }
  }
  c.textAlign = 'left';
  c.fillStyle = ink;
  p.lines.forEach((l, i) => {
    c.font = sans(s.px, l.bold ? 700 : 600);
    c.fillText(l.text, SIDE + (l.first && !l.bold ? s.px : 0), s.head + (i + 1) * s.lead - s.px * 0.24);
  });
  if (p.at + 1 < p.of) {
    c.font = sans(s.px * 0.86, 600);
    c.textAlign = 'right';
    c.fillText('over the page', PX - EDGE, s.head + (room(s) + 0.9) * s.lead);
    c.textAlign = 'left';
  }
  for (const q of stuck(p, s)) if (!q.left) stick(c, q, p.n);
};
const left = (c: C, p: Page, s: Set, all: readonly Page[], inked: boolean): void => {
  ruled(c, s, 90 + p.n * 7 + p.at, true);
  if (!s.both) return;
  const ink = css('--tape-ink');
  const mid = PX / 2;
  c.fillStyle = ink;
  c.textBaseline = 'alphabetic';
  c.textAlign = 'left';
  c.font = sans(s.px * 0.86, 600);
  c.fillText('Ron Archive', EDGE, s.head - s.lead * 0.62);
  if (inked) print(c, p, s);
  c.fillStyle = ink;
  // Over a picture they stand at the head of the page, beside the stamp.
  const over = beside(p, s);
  const x0 = over ? PX - EDGE - 60 : mid;
  c.textAlign = over ? 'right' : 'center';
  c.font = sans(over ? 80 : 92, 700);
  c.fillText(p.post.day, x0, s.head + (over ? 118 : 590));
  c.font = sans(s.px, 500);
  const by = byline(p.post);
  if (by) c.fillText(by, x0, s.head + (over ? 194 : 670));
  // One mark for every post there is, and a ring by hand round this one.
  const posts = [...new Map(all.map((q) => [q.n, q.post])).values()];
  const step = Math.min(96, (PX - EDGE * 2) / posts.length);
  const y = over ? PY - 130 : s.head + 850;
  posts.forEach((q, i) => {
    const x = mid + (i - (posts.length - 1) / 2) * step;
    c.fillStyle = c.strokeStyle = css(INK[q.kind], i === p.n ? 1 : 0.62);
    mark(c, q.kind, x - 19, y - 19, 38);
    if (i !== p.n) return;
    c.strokeStyle = ink;
    c.lineWidth = 5;
    c.lineCap = 'round';
    c.beginPath();
    for (let k = 0; k <= 40; k++) {
      const a = -2 + (k / 40) * 6.7;
      const r = 42 + k * 0.12;
      c.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r * 0.94);
    }
    c.stroke();
  });
  c.textAlign = 'left';
  for (const q of stuck(p, s)) if (q.left) stick(c, q, p.n);
};

// ---- A leaf: a sheet that goes down into the spine, however far it is turned.
/** How high the pages stand this far from the spine, over the board: full, but for where they go down into it. */
const swell = (u: number): number => 1 - 0.5 * Math.exp(-u / 0.17);
const N = 34;
const TOP = -0.006;
const DEEP = HALF - BOARD + TOP;
function leaf(back: boolean): BufferGeometry {
  const g = new BufferGeometry();
  const [pos, nor, uv, ix] = [new Float32Array((N + 1) * 6), new Float32Array((N + 1) * 6), new Float32Array((N + 1) * 4), [] as number[]];
  for (let i = 0; i <= N; i++) {
    const u = back ? 1 - i / N : i / N;
    uv.set([u, 1, u, 0], i * 4);
    if (i < N) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 2, i * 2 + 1, i * 2 + 3);
  }
  g.setAttribute('position', new BufferAttribute(pos, 3));
  g.setAttribute('normal', new BufferAttribute(nor, 3));
  g.setAttribute('uv', new BufferAttribute(uv, 2));
  g.setIndex(ix);
  return g;
}
/** Turned from the right (0) to the left (1), lifted by its edge and then falling behind its own middle; over: how far it lies
 * over the pages. */
function bend(gs: readonly BufferGeometry[], turned: number, over: number): void {
  const k = turned * turned * (3 - 2 * turned);
  let [x, y] = [0, BOARD - HALF + DEEP * swell(0) + over];
  gs.forEach((g) => {
    const [p, n] = [g.getAttribute('position') as BufferAttribute, g.getAttribute('normal') as BufferAttribute];
    [x, y] = [0, BOARD - HALF + DEEP * swell(0) + over];
    for (let i = 0; i <= N; i++) {
      const u = (i / N) * PW;
      // Its slope here, and halfway from the last: that one takes it there.
      const slope = (v: number): number => {
        const rest = Math.atan((DEEP * 0.5 * Math.exp(-v / 0.17)) / 0.17);
        return rest + (Math.PI - 2 * rest) * k + 1.05 * Math.sin(2 * Math.PI * k) * (v / PW) ** 0.7;
      };
      const a = slope(u);
      if (i) {
        const b = slope(u - PW / N / 2);
        x += (PW / N) * Math.cos(b);
        y += (PW / N) * Math.sin(b);
      }
      for (const j of [0, 1]) {
        p.setXYZ(i * 2 + j, x, y, j ? PD / 2 : -PD / 2);
        n.setXYZ(i * 2 + j, -Math.sin(a), Math.cos(a), 0);
      }
    }
    p.needsUpdate = n.needsUpdate = true;
    g.computeBoundingSphere();
  });
}

export function buildJournal(posts: readonly Post[]): Keep {
  const root = own(new Group());
  const r = rng(31);
  const book = own(new Group());
  root.add(book);
  // Everything turns on the middle of the spine.
  const spine = own(new Group());
  spine.position.set(-CW / 2, HALF, 0);
  book.add(spine);
  const front = own(new Group());
  spine.add(front);

  // ---- Its leather: brown, dark where hands have been, pale where it rubbed.
  const pores = relief(512, 512, (c, w, h) => {
    grain(c, w, h, 12, 80);
    for (let i = 0; i < 900; i++) {
      c.strokeStyle = `rgb(${r() > 0.5 ? '40 40 40' : '200 200 200'} / ${0.05 + r() * 0.12})`;
      c.lineWidth = 1 + r() * 2.4;
      const [x, y, a] = [r() * w, r() * h, r() * 7];
      c.beginPath();
      c.moveTo(x, y);
      c.quadraticCurveTo(x + Math.cos(a) * 14, y + Math.sin(a) * 14, x + Math.cos(a + 0.9) * 26, y + Math.sin(a + 0.9) * 26);
      c.stroke();
    }
  }, 1.6);
  const hide = stuff('--b3-wood', 0.72, 0, { normalMap: tiled(pores, 1.3) });
  hide.normalScale.set(0.7, 0.7);
  const worn = (seed: number, hinge: 'left' | 'right') => (c: C, w: number, h: number): void => {
    const q = rng(seed);
    c.fillStyle = css('--b3-wood');
    c.fillRect(0, 0, w, h);
    for (let i = 0; i < 46; i++) {
      const [x, y, s] = [q() * w, q() * h, (0.08 + q() * 0.26) * w];
      const g = c.createRadialGradient(x, y, 0, x, y, s);
      const dark = q() > 0.42;
      g.addColorStop(0, css(dark ? '--b3-coffee' : '--b3-bronze', dark ? 0.2 : 0.1));
      g.addColorStop(1, css(dark ? '--b3-coffee' : '--b3-bronze', 0));
      c.fillStyle = g;
      c.fillRect(0, 0, w, h);
    }
    // Its edges and corners, handled for years.
    for (const [x0, y0, x1, y1] of [[0, 0, w * 0.1, 0], [w, 0, w * 0.9, 0], [0, 0, 0, h * 0.07], [0, h, 0, h * 0.93]] as const) {
      const g = c.createLinearGradient(x0, y0, x1, y1);
      g.addColorStop(0, css('--b3-coffee', 0.62));
      g.addColorStop(1, css('--b3-coffee', 0));
      c.fillStyle = g;
      c.fillRect(0, 0, w, h);
    }
    c.lineCap = 'round';
    for (let i = 0; i < 150; i++) {
      const rim = q() > 0.45;
      const [x, y, a] = [rim ? (q() > 0.5 ? q() * 30 : w - q() * 30) : q() * w, q() * h, rim ? Math.PI / 2 + (q() - 0.5) * 0.7 : q() * 7];
      const s = 5 + q() * q() * (rim ? 60 : 110);
      c.strokeStyle = css(q() > 0.35 ? '--b3-sand' : '--b3-coffee', 0.1 + q() * 0.3);
      c.lineWidth = 0.8 + q() * 1.8;
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(x + Math.cos(a) * s, y + Math.sin(a) * s);
      c.stroke();
    }
    // Where it folds, a groove pressed into it, and a line of stitches round the rest.
    const x = hinge === 'left' ? w * 0.085 : w * 0.915;
    c.fillStyle = css('--b3-coffee', 0.55);
    c.fillRect(x - 5, 0, 10, h);
    c.fillStyle = css('--b3-sand', 0.28);
    c.fillRect(x + 5, 0, 3, h);
    c.strokeStyle = css('--b3-sand', 0.85);
    c.lineWidth = 5;
    c.setLineDash([17, 12]);
    c.lineCap = 'butt';
    const [a, b] = hinge === 'left' ? [w * 0.125, w - 34] : [34, w * 0.875];
    c.strokeRect(a, 34, b - a, h - 68);
    c.setLineDash([]);
  };
  const FACE = [CW - 0.05, CD - 0.05] as const;
  // As it lies shut: the front one's spine is at its left. Both boards are alike but for the label.
  const out = picture(900, Math.round((900 * FACE[1]) / FACE[0]), worn(4, 'left'));
  const lies = put(plate(box(FACE[0], FACE[1], [0.02, 0.13, 0.13, 0.02]), FACE[0], FACE[1]), new MeshStandardMaterial({ map: out, roughness: 0.7, normalMap: hide.normalMap }));
  (lies.material as MeshStandardMaterial).normalScale.set(0.6, 0.6);
  lies.castShadow = false;
  // The boards. The front one is built as it lies open, to the left, and turned over to shut it.
  const board = (s: 1 | -1) => put(slab(box(CW, CD, s > 0 ? [0.02, 0.15, 0.15, 0.02] : [0.15, 0.02, 0.02, 0.15]), BOARD, 0.018, 12), hide, (s * CW) / 2, -HALF, 0);
  spine.add(board(1));
  front.add(board(-1));
  const cover = new Group();
  cover.position.set(-CW / 2, -HALF - 0.0015, 0);
  cover.rotation.z = Math.PI;
  cover.add(lies);
  front.add(cover);
  // Its label, glued on, one corner lifting.
  const [lw, ld] = [1.16, 0.72];
  const label = put(plate(box(lw, ld, [0.03, 0.03, 0.03, 0.03]), lw, ld), new MeshStandardMaterial({ roughness: 0.85, map: picture(1160, 720, (c, w, h) => {
    aged(c, w, h, 19, 1.1);
    const ink = css('--tape-ink');
    c.strokeStyle = c.fillStyle = ink;
    c.lineWidth = 7;
    c.strokeRect(38, 38, w - 76, h - 76);
    c.lineWidth = 2.5;
    c.strokeRect(54, 54, w - 108, h - 108);
    const m = document.createElement('canvas').getContext('2d')!;
    const [a, b] = [letters(m, 'RON', 0, 0, 190), letters(m, 'ARCHIVE', 0, 0, 128)];
    letters(c, 'RON', (w - a) / 2, 118, 190);
    letters(c, 'ARCHIVE', (w - b) / 2, 350, 128);
    (['yap', 'progress', 'fail'] as const).forEach((k, i) => {
      c.fillStyle = c.strokeStyle = css(INK[k]);
      mark(c, k, w / 2 - 35 + (i - 1) * 130, 540, 70);
    });
  }) }), -0.03, 0.0035, -0.73);
  label.rotation.y = 0.012;
  label.castShadow = false;
  cover.add(label);
  // The spine's leather, half of it on either board: round while it is shut, drawn flat as it falls open.
  const quarter = (): BufferGeometry => {
    const s = new Shape();
    const [a, b] = [HALF, HALF - 0.05];
    s.moveTo(0, -a);
    s.absarc(0, 0, a, -Math.PI / 2, -Math.PI, true);
    s.lineTo(-b, 0);
    s.absarc(0, 0, b, Math.PI, Math.PI * 1.5, false);
    s.closePath();
    const g = new ExtrudeGeometry(s, { depth: CD - 0.03, bevelEnabled: false, curveSegments: 14 });
    g.translate(0, 0, -(CD - 0.03) / 2);
    return g;
  };
  const near = own(put(quarter(), hide));
  const far = own(put(quarter(), hide));
  far.rotation.y = Math.PI;
  spine.add(near);
  front.add(far);

  // ---- Its pages, a block on either side: sheets not quite in line, some yellower than others.
  const papers = [stuff('--b3-leaf', 0.9), stuff('--b3-milk', 0.92), stuff('--b3-leaf', 0.9), stuff('--b3-sand', 0.94)];
  const LAYERS = 9;
  const block = (s: 1 | -1): Mesh[] => Array.from({ length: LAYERS }, (_, i) => {
    const [lo, hi] = [i / LAYERS, (i + 1) / LAYERS - 0.03];
    const w = PW - r() * 0.022;
    const y = (u: number, k: number): number => BOARD - HALF + (DEEP - 0.007) * k * swell(u);
    const f = new Shape();
    const M = 14;
    for (let j = 0; j <= M; j++) {
      const u = w * (j / M) ** 2;
      if (j) f.lineTo(s * u, y(u, hi));
      else f.moveTo(0, y(0, hi));
    }
    for (let j = M; j >= 0; j--) {
      const u = w * (j / M) ** 2;
      f.lineTo(s * u, y(u, lo));
    }
    f.closePath();
    const d = PD - r() * 0.02;
    const g = new ExtrudeGeometry(f, { depth: d, bevelEnabled: false });
    g.translate(0, 0, -d / 2);
    return put(g, papers[i % papers.length]!);
  });
  spine.add(...block(1));
  front.add(...block(-1));

  // ---- The pages one reads, and the leaf that is turned.
  const paint = (): ReturnType<typeof picture> => picture(PX, PY, () => {}, true, true);
  const rights = [paint(), paint()];
  const lefts = [paint(), paint()];
  const page = (side: typeof FrontSide | typeof BackSide, map: (typeof rights)[number]): Mesh => {
    const o = own(put(leaf(side === BackSide), new MeshStandardMaterial({ map, roughness: 0.9, side })));
    o.castShadow = false;
    return o;
  };
  const [lieR, lieL, up, under] = [page(FrontSide, rights[0]!), page(BackSide, lefts[0]!), page(FrontSide, rights[0]!), page(BackSide, lefts[1]!)];
  bend([lieR.geometry], 0, 0.007);
  bend([lieL.geometry], 1, 0.007);
  up.castShadow = true;
  spine.add(lieR, up, under);
  front.add(lieL);
  const skin = (o: Mesh): MeshStandardMaterial => o.material as MeshStandardMaterial;

  // A ribbon to keep the place, hanging out below.
  {
    const s = new Shape();
    const pts: [number, number][] = Array.from({ length: 15 }, (_, i) => [PD / 2 - 0.3 + i * 0.05, -0.036 - 0.145 * Math.max(0, (i - 6) / 8) ** 1.7]);
    pts.forEach(([z, y], i) => (i ? s.lineTo(z, y + 0.004) : s.moveTo(z, y + 0.004)));
    for (const [z, y] of [...pts].reverse()) s.lineTo(z, y - 0.004);
    s.closePath();
    const g = new ExtrudeGeometry(s, { depth: 0.085, bevelEnabled: false });
    g.rotateY(-Math.PI / 2);
    const o = put(g, stuff('--b3-clay', 0.6), 0.33, 0, 0);
    o.rotation.y = 0.06;
    spine.add(o);
  }

  // ---- The strap: from under it up its edge and over the front, held by a stud.
  const dark = stuff('--b3-coffee', 0.62, 0, { normalMap: hide.normalMap });
  const brass = stuff('--b3-bronze', 0.3, 0.85);
  const { rise, over, band } = JOURNAL.strap;
  const side = own(new Group());
  side.position.set(CW / 2 + 0.006, 0.02, 0);
  side.add(put(slab(box(rise, band, 0, rise / 2), 0.035, 0.01), dark, 0, -0.035, 0));
  const flap = own(new Group());
  flap.position.x = rise;
  flap.add(put(slab(box(over + 0.03, band, [0.01, band * 0.48, band * 0.48, 0.01], over / 2 - 0.015), 0.035, 0.012, 14), dark, 0, -0.035, 0));
  flap.add(put(new CylinderGeometry(0.07, 0.076, 0.02, 32), brass, over - 0.17, -0.042, 0));
  const dome = put(new SphereGeometry(0.056, 28, 12, 0, Math.PI * 2, 0, Math.PI / 2), brass, over - 0.17, -0.05, 0);
  dome.scale.y = 0.5;
  dome.rotation.x = Math.PI;
  flap.add(dome);
  side.add(flap);
  book.add(side);

  // ---- Its rubber stamp.
  const tool = own(new Group());
  book.add(tool);
  const [bw, bd] = JOURNAL.stamp as [number, number];
  const beech = picture(512, 256, (c, w, h) => {
    const q = rng(9);
    c.fillStyle = css('--b3-cork');
    c.fillRect(0, 0, w, h);
    for (let i = 0; i < 120; i++) {
      const y = q() * h;
      c.strokeStyle = css(q() > 0.4 ? '--b3-wood' : '--b3-milk', 0.1 + q() * 0.22);
      c.lineWidth = 0.6 + q() * 2.2;
      c.beginPath();
      c.moveTo(0, y);
      c.bezierCurveTo(w * 0.3, y + (q() - 0.5) * 16, w * 0.7, y + (q() - 0.5) * 16, w, y + (q() - 0.5) * 10);
      c.stroke();
    }
  });
  const wood = new MeshStandardMaterial({ map: tiled(beech, 1), roughness: 0.45 });
  tool.add(put(slab(box(bw - 0.03, bd - 0.03, 0.02), 0.045, 0.004), stuff('--b3-clay', 0.8)));
  tool.add(put(slab(box(bw, bd, 0.035), 0.17, 0.025, 8), wood, 0, 0.042, 0));
  const lathe = (pts: readonly (readonly [number, number])[]): LatheGeometry => new LatheGeometry(pts.map(([x, y]) => new Vector2(x, y)), 48);
  tool.add(put(lathe([[0.115, 0.205], [0.125, 0.212], [0.125, 0.252], [0.112, 0.262], [0, 0.262]]), brass));
  tool.add(put(lathe([[0.1, 0.258], [0.088, 0.3], [0.078, 0.37], [0.085, 0.44], [0.112, 0.51], [0.142, 0.58], [0.153, 0.65], [0.142, 0.72], [0.108, 0.772], [0.056, 0.798], [0, 0.804]]), stuff('--b3-black', 0.28)));
  for (const g of [front, spine, side, flap, tool]) fuse(g);
  shades(root, 0.05);

  // ---- How it goes.
  const [open, turn, ink] = [new Part(2.1), new Part(0.95), new Part(1.25)];
  let all: Page[] = [];
  let which: Which = 'wide';
  let low = false;
  let [now, to, way, wanted] = [0, 0, 1, false];
  /** Which of the two pictures lies there now. */
  let lie = 0;
  let going = false;
  let [next, aim] = [0, 1];
  let done = new Set<number>();
  let jobs: (() => void)[] = [];
  /** The picture the visitor leans in to. */
  let close: Stuck | null = null;
  // Its pictures come while the bench is looked at. One that is late is stuck in when it is there.
  let [late, fresh] = [0, false];
  for (const pic of posts.flatMap((p) => p.pics ?? [])) {
    const img = Object.assign(new Image(), { fetchPriority: 'low', src: source(pic) });
    late += 1;
    img.decode().then(() => {
      shots.set(pic.file, img);
      fresh = true;
    }, () => {}).finally(() => (late -= 1));
  }
  const set = (): Set => SET[low ? 'low' : which];
  const draw = (t: (typeof rights)[number], f: (c: C) => void): void => {
    f((t.image as HTMLCanvasElement).getContext('2d')!);
    t.needsUpdate = true;
  };
  const write = (n: number, i: number): (() => void)[] => {
    // The later pages of a post are not stamped again: only its first is.
    const inked = done.has(all[i]!.n);
    return [() => draw(rights[n]!, (c) => right(c, all[i]!, set(), inked)), () => draw(lefts[n]!, (c) => left(c, all[i]!, set(), all, inked))];
  };
  const lay = (): void => {
    skin(lieR).map = rights[lie]!;
    skin(lieL).map = lefts[lie]!;
    up.visible = under.visible = false;
  };
  const start = (): void => {
    const other = 1 - lie;
    const on = way > 0;
    turn.at = on ? 0 : 1;
    skin(up).map = rights[on ? lie : other]!;
    skin(under).map = lefts[on ? other : lie]!;
    skin(lieR).map = rights[on ? other : lie]!;
    skin(lieL).map = lefts[on ? lie : other]!;
    up.visible = under.visible = true;
    aim = on ? 1 : 0;
  };
  const show = (): void => {
    pose(book, bound(which, open.at));
    front.rotation.z = opened(open.at) - Math.PI;
    // The leather of the spine goes flat as the boards part, and down below the gutter: standing in it, it would shade the page.
    const flat = Math.max(0.04, 1 - opened(open.at) / Math.PI);
    near.scale.x = far.scale.x = flat;
    near.position.y = far.position.y = -0.75 * HALF * (1 - flat);
    const s = strapped(open.at);
    side.rotation.z = s.side;
    flap.rotation.z = s.flap;
    const p = all[now]!;
    const at = spot(p, set());
    pose(tool, press(open.at, ink.at, [-CW / 2 + (at.left ? at.x / PX - 1 : at.x / PX) * PW, (at.y / PY - 0.5) * PD]));
    if (going) bend([up.geometry, under.geometry], turn.at, 0.012);
  };
  /** The picture at this point of the room, if the journal lies open there. */
  const find = (p: Vector3): Stuck | null => {
    if (going || open.at < 1) return null;
    const v = spine.worldToLocal(p.clone());
    const [x, y] = [((v.x / PW + 1) % 1) * PX, (v.z / PD + 0.5) * PY];
    return stuck(all[now]!, set()).find((q) => q.left === v.x < 0 && Math.abs(x - q.x) < q.w / 2 + 24 && Math.abs(y - q.y) < q.h / 2 + 24) ?? null;
  };
  const [W, H, D] = KEEPS.journal as [number, number, number];
  return {
    kind: 'journal',
    root,
    touch: [
      { on: root, size: [W, H, D], mid: [0, H / 2, 0] },
      { on: spine, size: [CW, 0.1, CD], mid: [CW / 2, 0, 0] },
      { on: front, size: [CW, 0.1, CD], mid: [-CW / 2, 0, 0] },
    ],
    low(on) {
      low = on;
      this.lay(which);
    },
    lay(w) {
      which = w;
      const s = set();
      all = leaves(posts, s);
      close = null;
      for (const p of [open, turn, ink]) p.at = 0;
      [now, to, way, wanted, lie, going] = [0, 0, 1, false, 0, false];
      done = new Set();
      jobs = [];
      for (const f of write(0, 0)) f();
      lay();
      show();
    },
    want(on) {
      wanted = on;
      if (!on) close = null;
    },
    turn(by) {
      to = (to + by + all.length) % all.length;
      way = by;
      close = null;
    },
    over: (p) => !!find(p),
    lean(p) {
      const was = close;
      close = p && !was ? find(p) : null;
      return close !== was;
    },
    seen(w) {
      const { p: [x = 0, y = 0, z = 0] } = bound(w, 1);
      if (close) {
        const [a, up] = [((90 - JOURNAL.down) * Math.PI) / 180, (0.5 - close.y / PY) * PD];
        return { at: [x - CW / 2 + (close.x / PX - (close.left ? 1 : 0)) * PW, y + up * Math.sin(a), z - up * Math.cos(a)], tall: (close.h / PY) * PD * 0.57, wide: (close.w / PX) * PW * 0.53, down: JOURNAL.down };
      }
      if (w === 'tall') return { at: [x, y, z], tall: 2.25, wide: 1.12, down: JOURNAL.down };
      // On a phone on its side, the upper part of the pages: all that is written is there.
      const a = ((90 - JOURNAL.down) * Math.PI) / 180;
      const lift = low ? 0.47 : 0;
      return { at: [x - CW / 2, y + lift * Math.sin(a), z - lift * Math.cos(a)], tall: low ? 1.02 : 1.62, wide: 2.16, down: JOURNAL.down };
    },
    shut: () => open.at === 0,
    live: () => wanted && (late > 0 || fresh),
    tick(dt, still) {
      let moving = false;
      const run = (): boolean => {
        const f = jobs.shift();
        f?.();
        return !!f;
      };
      if (fresh && !going && !jobs.length) {
        fresh = false;
        jobs = write(lie, now);
      }
      if (still) while (run());
      else if (run()) return true;
      // Another page: written while it is still under the leaf, then the leaf is turned.
      if (!going && to !== now && ink.at === 0 && open.at > 0) {
        jobs = [...write(1 - lie, to), start];
        [next, going] = [to, true];
        if (still) while (run());
        else return true;
      }
      if (going) {
        moving = turn.to(aim, dt, still) || moving;
        if (turn.at === aim) {
          going = false;
          lie = 1 - lie;
          now = next;
          lay();
        }
      }
      const rest = !going && to === now;
      const p = all[now]!;
      // The stamp comes down once on each post, where its first page shows it; sent away before it has, it turns back.
      const due = wanted && rest && open.at === 1 && !done.has(p.n) && (set().both || !p.at);
      const was = ink.at;
      if (due || was > 0) {
        moving = ink.to(due || was >= JOURNAL.hit ? 1 : 0, dt, still) || moving;
        if (was < JOURNAL.hit && ink.at >= JOURNAL.hit) {
          done.add(p.n);
          const s = set();
          draw((s.both ? lefts : rights)[lie]!, (c) => print(c, p, s));
        }
        if (ink.at === 1) ink.at = 0;
      }
      moving = open.to(wanted || going || ink.at > 0 ? 1 : 0, dt, still) || moving;
      if (moving) show();
      return moving;
    },
  };
}
