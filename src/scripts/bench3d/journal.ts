// Ron Archive as a clear ring binder (binder.ts), held shut by an elastic, with its rubber stamp standing on the cover. Touched,
// the elastic comes off, the journal rises and falls open, and the stamp comes down on the page: yap, progress or fail. The next post is a
// leaf further, and the leaf is turned. A post's pictures are stuck in, made to fit the page; touched, one is seen close.
import { type Vector3, BackSide, BufferAttribute, BufferGeometry, CylinderGeometry, ExtrudeGeometry, FrontSide, Group, LatheGeometry, Mesh, MeshStandardMaterial, Shape, SphereGeometry, Vector2 } from 'three';
import { type Kind, type Pic, type Post, source } from '../../data/archive';
import { boards, elastic, face, RINGS, rings, tabs } from './binder';
import { letters } from './folder';
import { aged, byline, INK, type Keep, mark, type Page, pages, pose, stamp } from './keeps';
import { KEEPS } from './layout.js';
import { box, css, fuse, grain, own, picture, plate, put, relief, rng, slab, stuff, tiled, tone } from './make';
import { bound, JOURNAL, opened, press, stretched } from './moves.js';

import { Part } from './opens';
import { type Noise, past } from './sound';
import { hand, sans, typed } from './print';
import type { Which } from './room';
import { acetate, card, clip, COVER, cutout, loops, paper, pen, photo, sewn, shown, slip, squared, star, swatch, tooth, torn, type as strike, vellum, washi } from './scraps';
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
  wide: { px: 50, lead: 75, head: 224, foot: 150, both: true },
  tall: { px: 49, lead: 73, head: 392, foot: 150, both: false },
  low: { px: 66, lead: 92, head: 160, foot: PY - 1190, both: true },
};
const [SIDE, EDGE, HIGH] = [204, 96, 178];
/** The holes the rings go through: how far in from the spine, and how far down the page (binder.ts). */
const HOLE = Math.round((RINGS.in / PW) * PX);
const room = (s: Set): number => Math.floor((PY - s.head - s.foot) / s.lead);
/** Which page of a post, and how many: only where there is more than one. */
const part = (p: Page): string => (p.of > 1 ? `page ${p.at + 1} of ${p.of}` : '');
let probe: C | null = null;
/** How wide the stamp's print comes out (keeps.ts): asked for in every frame, measured once. */
const spans = new Map<Kind, number>();
const span = (kind: Kind): number => {
  if (!spans.has(kind)) spans.set(kind, Math.ceil(letters((probe ??= document.createElement('canvas').getContext('2d')!), kind.toUpperCase(), 0, 0, HIGH * 0.46) + HIGH * 0.68));
  return spans.get(kind)!;
};
/** A word too long to stand beside the date: it goes under it. */
const broad = (p: Page): boolean => span(p.post.kind) > 420;
/** Where the stamp's print has its middle, on which page. */
const spot = (p: Page, s: Set): { left: boolean; x: number; y: number } => {
  if (!s.both) return { left: false, x: SIDE + span(p.post.kind) / 2, y: 206 };
  return beside(p, s) ? { left: true, x: 130 + span(p.post.kind) / 2, y: s.head + 110 } : { left: true, x: PX - 190 - span(p.post.kind) / 2, y: s.foot > 400 ? 900 : laidOut(p, s) === 1 ? (broad(p) ? 492 : 474) : broad(p) ? 1362 : 1240 };
};
/** Which of the ways its left-hand page is laid out: by turns, so that no two one after another are alike. */
const laidOut = (p: Page, s: Set): number => (s.foot > 400 ? 0 : p.n % 3);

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
const FROM = 158;
const WIDE = 936;
/** How far down the words of a page come, and how much is left under them. */
const under = (p: Page, s: Set): number => s.head + p.lines.length * s.lead + (p.lines.length ? 62 : 0);
const stuck = (p: Page, s: Set): Stuck[] => {
  const pics = p.post.pics;
  const left = beside(p, s);
  if (!pics || (!left && (p.at + 1 < p.of || (s.both && !thin(pics))))) return [];
  const x0 = left ? 110 : FROM + 24;
  const wide = left ? 900 : WIDE;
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
  const all = pages(posts, { wide: PX - SIDE - EDGE, lines: room(s), font: typed(s.px), bold: typed(s.px), indent: s.px });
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
const stick = (c: C, q: Stuck, seed: number): void => {
  const img = shots.get(q.pic.file);
  if (!img) return;
  if (q.pic.cut) return cutout(c, img, q.x, q.y, q.w, q.h, q.tilt, 11);
  photo(c, img, q.x, q.y, q.w, q.h, q.tilt, seed);
  if (q.w > q.h * 3) return;
  washi(c, q.x - q.w / 2 + 20, q.y - q.h / 2 + 6, 190, -0.72, seed, 'film');
  washi(c, q.x + q.w / 2 - 20, q.y - q.h / 2 + 6, 180, 0.66, seed + 1, 'check', '--bead-sky');
};
const print = (c: C, p: Page, s: Set): void => {
  const { x, y } = spot(p, s);
  stamp(c, p.post.kind, x - span(p.post.kind) / 2, y - HIGH / 2, HIGH, p.n + 21);
};
/** The paper, the holes punched in it, and the shade where the pages go down between the rings. */
const sheet = (c: C, kind: number, left: boolean): void => {
  paper(c, PX, PY, kind);
  const x = left ? PX : 0;
  const g = c.createLinearGradient(x, 0, left ? PX * 0.9 : PX * 0.1, 0);
  for (const [k, a] of [[0, 0.42], [0.3, 0.16], [1, 0]] as const) g.addColorStop(k, css('--b3-coffee', a));
  c.fillStyle = g;
  c.fillRect(0, 0, PX, PY);
};
const holes = (c: C, left: boolean): void => {
  for (const z of RINGS.at) {
    const [x, y, r] = [left ? PX - HOLE : HOLE, (z / PD + 0.5) * PY, 27];
    // A ring of white where it was punched, and the dark under it.
    c.fillStyle = css('--b3-paint', 0.9);
    c.beginPath();
    c.arc(x, y + 1.5, r + 3, 0, 7);
    c.fill();
    c.fillStyle = css('--b3-black', 0.88);
    c.beginPath();
    c.arc(x, y, r, 0, 7);
    c.fill();
  }
};
const RED = '--b3-clay';
const PEN = '--b3-blue';
/** Something written by hand, a little uphill. */
const jot = (c: C, text: string, x: number, y: number, px: number, ink: string, turn = -0.025): void => {
  c.save();
  c.translate(x, y);
  c.rotate(turn);
  c.font = hand(px);
  // A felt tip, thicker than the letters were drawn.
  c.fillStyle = c.strokeStyle = css(ink, 0.94);
  c.lineWidth = Math.max(2, px / 44);
  c.lineJoin = 'round';
  c.strokeText(text, 0, 0);
  c.fillText(text, 0, 0);
  c.restore();
};
const right = (c: C, p: Page, s: Set, inked: boolean): void => {
  const seed = 60 + p.n * 7 + p.at;
  sheet(c, 1 + (p.n % 2), false);
  c.textBaseline = 'alphabetic';
  // What is typed is on a sheet of its own, glued in; how far down it goes is how much there is on it.
  const end = Math.max(stuck(p, s).reduce((n, q) => Math.max(n, q.left ? 0 : q.y + q.h / 2 + 40), 0), s.head + p.lines.length * s.lead + (p.at + 1 < p.of ? s.lead * 1.2 : 0) + 60);
  const [x0, x1, y0] = [SIDE - 46, PX - 40, s.both ? s.head - 78 : s.head - 40];
  leafed(c, x0, y0, x1, Math.min(end, PY - 60), seed);
  washi(c, x1 - 120, y0 + 4, 210, 0.05, seed + 2, p.n % 2 ? 'check' : 'film', p.n % 4 > 1 ? '--bead-pink' : '--bead-sky');
  c.textAlign = 'right';
  if (s.both) jot(c, part(p) || `${p.n + 1} of ${p.posts}`, PX - EDGE, y0 - 34, s.px * 1.5, PEN);
  else {
    jot(c, p.post.day, PX - EDGE, 168, 118, '--tape-ink', -0.03);
    jot(c, part(p) || byline(p.post) || `${p.n + 1} of ${p.posts}`, PX - EDGE - 6, 262, 72, PEN);
    if (!p.at && inked) print(c, p, s);
    if (p.at) {
      c.fillStyle = c.strokeStyle = css(INK[p.post.kind]);
      mark(c, p.post.kind, SIDE, 150, 96);
    }
  }
  c.textAlign = 'left';
  c.font = typed(s.px);
  p.lines.forEach((l, i) => {
    strike(c, l.text, SIDE + (l.first && !l.bold ? s.px : 0), s.head + (i + 1) * s.lead - s.px * 0.24, '--tape-ink', seed + i, l.bold);
  });
  // Marked in the margin by hand where a post begins, and an arrow where it goes on.
  if (!p.at && p.lines.length > 2) {
    pen(c, [x0 + 22, s.head + 24], [x0 + 19, s.head + s.lead * Math.min(3, p.lines.length) - 6], 0.05, RED);
  }
  if (p.at + 1 < p.of) {
    const y = s.head + (room(s) + 0.86) * s.lead;
    c.textAlign = 'right';
    jot(c, 'over the page', PX - EDGE - 150, y, s.px * 1.5, RED);
    c.textAlign = 'left';
    pen(c, [PX - EDGE - 128, y - 14], [PX - EDGE - 10, y - 20], -0.24, RED, 26);
  }
  for (const q of stuck(p, s)) if (!q.left) stick(c, q, p.n);
  // One page at a time, as on a phone: the day's print has no page of its own, so it is stuck in under the words.
  if (!s.both && s.foot < 400 && PY - end > 640) {
    const [day] = shown(p.post, p.n);
    const img = day && shots.get(day.file);
    if (day && img) {
      const [mx, my] = [650, (end + PY) / 2 - 10];
      const k = Math.min(760 / img.naturalWidth, Math.min(620, PY - end - 300) / img.naturalHeight);
      const [w, h] = [img.naturalWidth * k, img.naturalHeight * k];
      const t = p.n % 2 ? 0.03 : -0.035;
      squared(c, mx + w * 0.4, my + h * 0.4, 380, 300, 0.09, seed);
      swatch(c, mx - w * 0.44, my + h * 0.46, 210, 190, 0.1, p.n % 2 ? '--b3-blue' : '--b3-clay', '--b3-paint');
      photo(c, img, mx, my, w, h, t, seed);
      acetate(c, mx + w * 0.4, my + h * 0.26, 230, 290, 0.07);
      washi(c, mx + w / 2 - 40, my - h / 2 + 8, 220, 0.6 + t, seed, 'film');
      washi(c, mx - w / 2 + 60, my - h / 2 + 4, 190, -0.5 + t, seed + 1, 'check', p.n % 3 ? '--bead-pink' : '--bead-green');
      slip(c, day.says, mx - w * 0.1, my + h / 2 + 12, 38, t + 0.02, seed + 3);
      star(c, mx + w * 0.55, my - h * 0.04, 70, 0.25);
      star(c, mx + w * 0.46, my + h * 0.16, 38, -0.2, '--bead-yellow');
    }
  }
  // What room is left under it is not left empty.
  if (s.both && end < PY - 560 && s.foot < 400) {
    const y = (end + PY) / 2;
    if (p.n % 5 === 0) {
      squared(c, 760, y + 30, 520, 330, 0.06, seed);
      swatch(c, 420, y + 90, 210, 190, -0.14, '--b3-clay', '--b3-paint');
      loops(c, 640, y + 10, 7, 58, -0.06, PEN, seed);
    } else if (p.n % 5 === 1) {
      vellum(c, 700, y + 40, 760, 250, -0.05, seed, [14, 22, 0, 18]);
      star(c, 420, y - 10, 92, 0.2);
      star(c, 590, y + 86, 48, -0.3, '--bead-yellow');
      sewn(c, 720, y + 40, 8, 38, -0.05, RED, seed);
    } else if (p.n % 5 === 2) {
      // Every tape there is, tried out one under the other.
      const tapes = [['film', '--b3-sand'], ['check', '--bead-pink'], ['plain', '--b3-clay'], ['check', '--bead-green'], ['plain', '--b3-blue']] as const;
      tapes.forEach(([kind, name], i) => washi(c, 560 + ((i * 53) % 90), y - 110 + i * 74, 520 - ((i * 97) % 210), -0.03 + ((i * 7) % 5) * 0.014, seed + i, kind, name));
      star(c, 930, y + 60, 84, 0.25);
    } else if (p.n % 5 === 3) {
      // A drawing under blue film, held by a clip.
      squared(c, 640, y + 40, 600, 400, -0.035, seed);
      loops(c, 470, y + 80, 6, 66, -0.12, '--tape-ink', seed);
      acetate(c, 780, y + 60, 300, 330, 0.08, '--b3-blue');
      clip(c, 560, y - 176, 170, -0.06);
      star(c, 400, y + 180, 52, -0.2, '--bead-yellow');
    } else {
      swatch(c, 860, y + 20, 300, 230, 0.12, '--b3-blue', '--b3-paint');
      squared(c, 510, y + 50, 430, 260, -0.07, seed);
      star(c, 420, y + 30, 70, 0.4);
      loops(c, 520, y + 90, 5, 44, 0.1, RED, seed);
    }
  }
  holes(c, false);
};
/** The sheet that is typed on: whiter and thinner than the page, torn off at the foot. */
const leafed = (c: C, x0: number, y0: number, x1: number, y1: number, seed: number): void => {
  const q = rng(seed);
  c.save();
  c.shadowColor = css('--b3-coffee', 0.42);
  c.shadowBlur = 12;
  c.shadowOffsetY = 5;
  c.fillStyle = css('--b3-paint');
  c.beginPath();
  c.moveTo(x0, y0);
  c.lineTo(x1, y0 + 3);
  let d = 0;
  for (let x = x1; x > x0; x -= 12) {
    d = d * 0.88 + (q() - 0.5) * 13;
    c.lineTo(x, y1 + d);
  }
  c.closePath();
  c.fill();
  c.shadowColor = 'transparent';
  c.clip();
  c.globalAlpha = 0.62;
  c.globalCompositeOperation = 'multiply';
  paper(c, PX, PY, 1);
  c.restore();
};
const left = (c: C, p: Page, s: Set, all: readonly Page[], inked: boolean): void => {
  const seed = 90 + p.n * 7 + p.at;
  sheet(c, 2 - (p.n % 2), true);
  if (!s.both) return holes(c, true);
  c.textBaseline = 'alphabetic';
  c.textAlign = 'left';
  const over = beside(p, s);
  const low = s.foot > 400;
  const way = laidOut(p, s);
  const pics = shown(p.post, p.n).map((q) => ({ ...q, img: shots.get(q.file) })).filter((q) => !!q.img);
  if (!over) {
    // The big print, with what is stuck round it, over it and under it.
    const [mx, my, w, h] = low ? [560, 380, 700, 540] : way === 1 ? [566, 1030, 780, 690] : way === 2 ? [560, 470, 1010, 900] : [556, 556, 800, 720];
    if (way === 1) card(c, 'Ron Archive', 570, 350, 850, 440, -0.018, seed + 9);
    squared(c, mx + w * 0.36, my + h * 0.42, 420, 330, 0.09, seed);
    swatch(c, mx - w * 0.36, my + h * 0.49, 230, 210, 0.1, p.n % 2 ? '--b3-blue' : '--b3-clay', '--b3-paint');
    const big = pics[0];
    if (big) {
      const img = big.img!;
      const k = Math.min(w / img.naturalWidth, h / img.naturalHeight);
      const [pw, ph] = [img.naturalWidth * k, img.naturalHeight * k];
      const t = p.n % 2 ? 0.03 : -0.035;
      if (way === 2) {
        torn(c, img, mx, my, w, h, -0.02, seed);
        acetate(c, mx + w * 0.3, my + h * 0.3, 380, 470, 0.06);
        clip(c, mx - w * 0.28, my - h / 2 - 6, 190, 0.05);
      } else photo(c, img, mx, my, pw, ph, t, seed);
      if (way !== 2) washi(c, mx + pw / 2 - 40, my - ph / 2 + 8, 230, 0.6 + t, seed, 'film');
      if (way !== 2) washi(c, mx - pw / 2 + 70, my - ph / 2 + 4, 200, -0.5 + t, seed + 1, 'check', p.n % 3 ? '--bead-pink' : '--bead-green');
      const cuts = pics.filter((q) => q.cut);
      cuts.forEach((q, i) => {
        const H = low ? 190 : 250;
        cutout(c, q.img!, mx - pw * 0.36 + (i * pw * 0.76) / Math.max(1, cuts.length - 1), my + ph * (i % 2 ? 0.2 : 0.3), (H * q.img!.naturalWidth) / q.img!.naturalHeight, H, (i % 2 ? 1 : -1) * 0.08);
      });
      // Over the cut-outs' feet: it is what is read.
      slip(c, big.says, way === 2 ? 400 : mx + pw * 0.14, my + (way === 2 ? h : ph) / 2 + (way === 2 ? -30 : 10), 38, t + 0.02, seed + 3);
      const app = pics.find((q) => !q.cut && q !== big);
      if (app) photo(c, app.img!, mx + pw * 0.4, my - ph * 0.2, (330 * app.img!.naturalWidth) / app.img!.naturalHeight, 330, 0.07, seed + 5);
    }
    star(c, mx + w * 0.52, my + h * 0.12, 74, 0.25);
    star(c, mx + w * 0.44, my + h * 0.28, 38, -0.2, '--bead-yellow');
    vellum(c, 62, PY / 2, 150, PY + 40, 0, seed + 6, [0, 34, 0, 0]);
    sewn(c, 134, PY * 0.62, 7, 40, Math.PI / 2 - 0.05, RED, seed);
  } else {
    vellum(c, 40, PY / 2, 96, PY + 40, 0, seed + 6, [0, 26, 0, 0]);
    star(c, PX - 200, PY - 300, 66, 0.2);
    sewn(c, 300, PY - 232, 9, 40, 0.03, RED, seed);
  }
  if (inked) print(c, p, s);
  // When it was, by hand.
  const [x, y, big] = over ? [PX - 170, s.head + 96, 132] : low ? [190, 860, 128] : way === 1 ? [286, broad(p) ? 318 : 356, broad(p) ? 146 : 176] : [196, broad(p) ? 1160 : 1210, broad(p) ? 160 : 176];
  c.textAlign = over ? 'right' : 'left';
  jot(c, p.post.day.replace(/ (\d{4})$/, over ? ' $1' : ''), x, y, big, '--tape-ink', -0.045);
  const by = byline(p.post);
  jot(c, over ? by : `${p.post.day.slice(-4)}${by ? `, ${by}` : ''}`, x + 6, y + big * (broad(p) && !over && !low ? 0.5 : 0.62), broad(p) && !over && !low ? 72 : big * 0.52, PEN, -0.04);
  if (!over && way !== 1) pen(c, [x - 6, y + 22], [x + big * 2.5, y + 2], 0.03, RED);
  c.textAlign = 'left';
  // One mark for every post there is, on a strip of its own, and a ring by hand round this one.
  const posts = [...new Map(all.map((q) => [q.n, q.post])).values()];
  const step = Math.min(84, (PX - 400) / posts.length);
  const [cx, cy] = [PX / 2 - 10, low ? 1090 : over ? PY - 116 : PY - 200];
  slip(c, '', cx, cy, 58, -0.006, seed + 8, '--b3-paint', '--tape-ink', posts.length * step + 50);
  posts.forEach((q, i) => {
    const X = cx + (i - (posts.length - 1) / 2) * step;
    c.fillStyle = c.strokeStyle = css(INK[q.kind], i === p.n ? 1 : 0.62);
    mark(c, q.kind, X - 19, cy - 19, 38);
    if (i !== p.n) return;
    c.strokeStyle = css(RED);
    c.lineWidth = 6;
    c.lineCap = 'round';
    c.beginPath();
    for (let k = 0; k <= 44; k++) {
      const a = -2 + (k / 40) * 6.7;
      const r = 44 + k * 0.2;
      c.lineTo(X + Math.cos(a) * r, cy + Math.sin(a) * r * 0.94);
    }
    c.stroke();
  });
  if (!over && !low) {
    jot(c, `no. ${p.n + 1}`, cx + (p.n - (posts.length - 1) / 2) * step - 30, cy + 118, 74, RED);
  }
  for (const q of stuck(p, s)) if (q.left) stick(c, q, p.n);
  holes(c, true);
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
  let [x, y] = [0, 0];
  gs.forEach((g) => {
    const [p, n] = [g.getAttribute('position') as BufferAttribute, g.getAttribute('normal') as BufferAttribute];
    // Its holes go up over the rings and down again.
    [x, y] = [0, BOARD - HALF + DEEP * swell(0) + over + (HALF - RINGS.in + 0.06) * Math.sin(Math.PI * k)];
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

export function buildJournal(posts: readonly Post[], heard: (what: Noise) => void): Keep {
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

  // ---- Its cover: two clear boards, the front one built as it lies open, to the left, and turned over to shut it.
  const { board } = boards();
  spine.add(board(1), rings());
  front.add(board(-1));
  const cover = own(new Group());
  cover.position.set(-CW / 2, -HALF - 0.0015, 0);
  cover.rotation.z = Math.PI;
  const { print: name, title, sky } = face(posts);
  title.position.set((PW - CW) / 2, -BOARD - 0.0005, 0);
  name.renderOrder = 1;
  cover.add(name, title);
  front.add(cover);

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
  const touch = tiled(tooth(), 3);
  const paint = (): ReturnType<typeof picture> => picture(PX, PY, () => {}, true, true);
  const rights = [paint(), paint()];
  const lefts = [paint(), paint()];
  const page = (side: typeof FrontSide | typeof BackSide, map: (typeof rights)[number]): Mesh => {
    const o = own(put(leaf(side === BackSide), new MeshStandardMaterial({ map, color: tone('--b3-key'), roughness: 0.96, side, normalMap: touch, normalScale: new Vector2(1.1, 1.1) })));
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

  spine.add(tabs());
  const band = elastic();
  book.add(band.root);

  // ---- Its rubber stamp.
  const tool = own(new Group());
  book.add(tool);
  const [bw, bd] = JOURNAL.stamp as [number, number];
  const brass = stuff('--b3-bronze', 0.3, 0.85);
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
  for (const g of [front, spine, tool]) fuse(g);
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
  // Its pictures come once the bench is there to be looked at, or when it is opened. One that is late is stuck in when it is there.
  let [late, fresh, covered] = [0, false, false];
  const from = new Map([...posts.flatMap((p) => p.pics ?? []).map((q) => [q.file, source(q)] as const), ...posts.flatMap((p, n) => shown(p, n)).map((q) => [q.file, q.file] as const), [COVER, COVER]]);
  const gather = (): void => {
    for (const [name, src] of from) {
      const img = Object.assign(new Image(), { fetchPriority: 'low', src });
      late += 1;
      img.decode().then(() => {
        shots.set(name, img);
        fresh = true;
        if (name === COVER) covered = true;
      }, () => {}).finally(() => (late -= 1));
    }
    from.clear();
  };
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
    heard('leaf');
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
    band.set(stretched(open.at));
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
    gather,
    want(on) {
      if (on) gather();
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
    live: () => covered || (wanted && (late > 0 || fresh)),
    tick(dt, still) {
      let moving = covered;
      if (covered) {
        const img = shots.get(COVER)!;
        sky(img, img.naturalWidth, img.naturalHeight);
        covered = false;
      }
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
          heard('stamp');
          const s = set();
          draw((s.both ? lefts : rights)[lie]!, (c) => print(c, p, s));
        }
        if (ink.at === 1) ink.at = 0;
      }
      const from = open.at;
      moving = open.to(wanted || going || ink.at > 0 ? 1 : 0, dt, still) || moving;
      // The elastic lets go of the cover, or takes hold of it; the cover comes down on the cloth, or on the pages.
      if (past(from, open.at, 0.06)) heard('band');
      if (open.at > from ? past(from, open.at, 0.95) : past(from, open.at, 0.46)) heard('board');
      if (moving) show();
      return moving;
    },
  };
}
