// The laptop: the owner's own ASUS Vivobook 16 (X1605VA), shut on the mat with its stickers up, until it is opened (moves.js).
// Then there is a keyboard, and Windows with the owner's projects (desktop.ts). It is the real one's size (layout.js: 35.87 by
// 24.95 by 1.99 cm) and as it is today, after their photographs of 2026-12-29: the cover over its hinges is broken off, so the two
// barrels and the row of clips show; two of the stickers have worn to their silver; a pair of clip-on stands is folded under it.
// Those stickers are cut out of the photograph itself (assets/bench/stickers.webp); the code window is drawn again, as its
// letters are too small to read there. Its other stickers, in the space these leave, are the owner's mark and their projects.
import { CylinderGeometry, Group, Mesh, MeshStandardMaterial, type Object3D, Shape, Vector2 } from 'three';
import ronMark from '../../assets/ta-mark.svg?raw';
import worn from '../../assets/bench/stickers.webp?url';
import wordmark from '../../assets/ronsole/wordmark.svg?raw';
import { logo as abante } from '../../lib/abante';
import { widthOf } from '../../lib/glyphs';
import type { Look } from './make';
import { HUSH } from './desktop';
import { letters } from './folder';
import { THINGS } from './layout.js';
import { box, css, fuse, grain, kin, own, picture, plate, put, relief, rng, slab, stuff, tiled } from './make';
import { LID, SCREEN } from './moves.js';
import { mono } from './print';
import { shades } from './shade';

type C = CanvasRenderingContext2D;
export interface Laptop {
  root: Group;
  /** The part that turns up. */
  lid: Group;
}
/** The maker's letters: round and even. */
const plain = (px: number, w = 400): string => `${w} ${px}px 'Jost Variable', 'Space Grotesk Variable', sans-serif`;
const poly = (c: C, p: readonly number[]): void => {
  c.beginPath();
  for (let i = 0; i < p.length; i += 2) i ? c.lineTo(p[i]!, p[i + 1]!) : c.moveTo(p[i]!, p[i + 1]!);
  c.closePath();
  c.fill();
};
/** Specks of dust, here and there. */
const dust = (c: C, w: number, h: number, seed: number, n: number, a: number): void => {
  const r = rng(seed);
  for (let i = 0; i < n; i++) {
    c.fillStyle = css('--b3-satin-dust', a * (0.3 + 0.7 * r()));
    c.beginPath();
    c.ellipse(r() * w, r() * h, 0.5 + r() ** 3 * 2.4, 0.5 + r() ** 3 * 1.6, r() * 3, 0, 7);
    c.fill();
  }
};

/** The lid's back on one clear sheet. Its own stickers are placed as measured on the straightened photograph: there it is 1434
 * across and 968 deep, its hinge at the foot. */
function stickers(w: number, d: number, own3: HTMLImageElement | null): (c: C, W: number, H: number) => void {
  return (c, W, H) => {
    c.clearRect(0, 0, W, H);
    const paper = css('--b3-paint');
    // ---- What is on the real one.
    c.save();
    c.scale(W / 1434, H / 968);
    // The maker's panel: pressed into the lid, a slanted cut across it.
    const line = (a: number, b: number, x: number, y: number, ink: string, wide: number): void => { c.strokeStyle = ink; c.lineWidth = wide; c.beginPath(); c.moveTo(a, b); c.lineTo(x, y); c.stroke(); };
    line(1092, 402, 1434, 402, css('--b3-rubber', 0.75), 1.6);
    line(1092, 403.4, 1434, 403.4, css('--b3-grey', 0.25), 0.8);
    line(1090.5, 402, 1089.5, 528, css('--b3-rubber', 0.75), 1.6);
    line(1092, 403, 1091, 440, css('--b3-paint', 0.4), 0.9);
    line(1217, 402, 1164, 528, css('--b3-paint', 0.72), 1.5);
    line(1214.8, 402, 1161.8, 528, css('--b3-rubber', 0.8), 1.8);
    c.fillStyle = paper;
    c.save();
    c.beginPath();
    c.rect(1095.5, 458, 77, 23);
    c.clip();
    for (let i = -1; i < 6; i++) poly(c, [1090 + i * 15.6, 458, 1099.5 + i * 15.6, 458, 1113 + i * 15.6, 481, 1103.5 + i * 15.6, 481]);
    c.restore();
    c.font = plain(31.5, 500);
    c.save();
    const long = c.measureText('ASUS Vivobook').width;
    c.translate(1205, 480.3);
    c.scale(210 / long, 1);
    c.fillText('ASUS Vivobook', 0, 0);
    c.restore();
    // Rubbed off, in the last word.
    c.save();
    c.globalCompositeOperation = 'destination-out';
    const r = rng(29);
    for (const [x, y, a, b] of [[1361, 468, 5, 2.6], [1371, 479, 5, 2.4], [1380, 474, 3, 2.6], [1388, 478, 3.4, 2], [1102, 466, 4, 1.4], [1164, 474, 5, 1.6]] as const) { c.beginPath(); c.ellipse(x, y, a, b, r(), 0, 7); c.fill(); }
    c.restore();
    // The first program anybody writes, in a window.
    c.fillStyle = paper;
    c.beginPath();
    c.roundRect(1223, 567, 199, 153, 13);
    c.fill();
    c.fillStyle = css('--b3-rubber');
    c.beginPath();
    c.roundRect(1229, 573, 187, 141, 9);
    c.fill();
    (['--toy-red', '--win-yellow', '--b3-stick-green'] as const).forEach((ink, i) => { c.fillStyle = css(ink); c.beginPath(); c.arc(1249.5 + i * 10.6, 588.6, 4.5, 0, 7); c.fill(); });
    c.textBaseline = 'middle';
    ([[0, '<html>'], [1, '<head>'], [2, '<title>', 'Hello World', '</title>'], [1, '</head>'], [1, '<body>'], [2, '<h1>', 'Hello World', '</h1>'], [1, '</body>'], [0, '</html>']] as const).forEach(([deep, ...all], i) => {
      let x = 1257 + deep * 9;
      all.forEach((t, k) => {
        c.font = mono(8.4, k === 1 ? 700 : 400);
        c.fillStyle = k === 1 ? css('--b3-paint', 0.92) : css('--b3-steel', 0.5);
        c.fillText(t, x, 615 + i * 11.6);
        x += c.measureText(`${t} `).width * 0.94;
      });
    });
    c.textBaseline = 'alphabetic';
    // Three cats, a bear and a sundae.
    if (own3) {
      c.drawImage(own3, 0, 0, 1756, 1016, 985, 8, 439, 254);
      c.drawImage(own3, 1756, 0, 672, 536, 22, 498, 168, 134);
    }
    // Knocks and rubs.
    for (const [x, y, s] of [[873, 661, 3.2], [673, 32, 1.4], [812, 90, 1], [402, 742, 1.1], [1010, 548, 0.9]] as const) {
      c.fillStyle = css('--b3-steel', 0.8);
      poly(c, [x - s, y - s * 0.5, x + s * 0.7, y - s, x + s, y + s * 0.5, x + s * 0.2, y + s, x - s * 0.5, y + s * 0.5]);
    }
    const n = rng(83);
    for (let i = 0; i < 26; i++) {
      const [x, y, a, l] = [n() * 1434, n() * 968, n() * 6.3, 6 + n() * 30];
      line(x, y, x + Math.cos(a) * l, y + Math.sin(a) * l, css('--b3-steel', 0.04 + n() * 0.07), 0.6);
    }
    dust(c, 1434, 968, 41, 150, 0.16);
    c.restore();

    // ---- The rest, where those leave room. Places are from the lid's middle, in the bench's own units.
    const k = W / w;
    const stick = (x: number, z: number, deg: number, draw: () => void): void => {
      c.save();
      c.translate((x / w + 0.5) * W, (z / d + 0.5) * H);
      c.rotate((deg * Math.PI) / 180);
      c.scale(k, k);
      draw();
      c.restore();
    };
    const lifted = (on: boolean): void => {
      c.shadowColor = on ? 'rgb(0 0 0 / 0.5)' : 'transparent';
      c.shadowBlur = on ? 9 : 0;
      c.shadowOffsetY = on ? 3 : 0;
    };
    /** A printed label with a pale cut edge. */
    const label = (a: number, b: number, r: number, ground: string): void => {
      lifted(true);
      c.fillStyle = paper;
      c.beginPath();
      c.roundRect(-a / 2, -b / 2, a, b, r);
      c.fill();
      lifted(false);
      c.fillStyle = ground;
      c.beginPath();
      c.roundRect(-a / 2 + 0.03, -b / 2 + 0.03, a - 0.06, b - 0.06, Math.max(0, r - 0.03));
      c.fill();
    };
    const word = (text: string, wide: number, ink: string, y = 0): void => {
      const high = (wide / widthOf(text)) * 100;
      c.fillStyle = ink;
      letters(c, text, -wide / 2, y - high / 2, high);
    };
    /** A mark cut out round its own shape. */
    const cutout = (all: readonly (readonly [string, string])[], box: readonly [number, number, number, number], wide: number): void => {
      const s = wide / box[2];
      c.scale(s, s);
      c.translate(-box[0] - box[2] / 2, -box[1] - box[3] / 2);
      const paths = all.map(([p, ink]) => [new Path2D(p), ink] as const);
      c.lineJoin = 'round';
      c.lineWidth = 0.13 / s;
      c.strokeStyle = c.fillStyle = paper;
      lifted(true);
      for (const [p] of paths) c.stroke(p);
      lifted(false);
      for (const [p] of paths) { c.stroke(p); c.fill(p); }
      for (const [p, ink] of paths) { c.fillStyle = ink; c.fill(p, 'evenodd'); }
    };
    const lines = (raw: string, ink: string): [string, string][] => [...raw.matchAll(/\sd="([^"]+)"/g)].map((m) => [m[1]!, ink]);

    stick(-2.6, -1.5, -9, () => cutout(lines(ronMark, css('--b3-black')), [0, 0, 473, 512], 1.12));
    stick(-0.2, -1.28, 4, () => cutout(lines(wordmark, css('--toy-violet')), [0, 0, 244.1, 67.9], 2.75));
    stick(-1.3, 0.55, -6, () => cutout(abante.map(([n, p]) => [p, css(n === 'arrow' ? '--am-orange' : '--am-blue')] as const), [36, 70, 440, 372], 1.65));
    stick(0.95, 0.5, 7, () => { label(1.9, 0.7, 0.35, css('--print-raised')); word('ORBIT', 1.36, css('--print-paper')); });
    stick(0.5, 1.68, -4, () => { label(1.7, 0.76, 0.38, css('--toy-red')); word('THWIP', 1.24, css('--toy-paper')); });
  };
}

/** An ordinary key, from one to the next; the rows' middles from the hinge side's edge on, and how deep each row is. */
const UNIT = 0.381;
const DOWN = [0, 0.335, 0.715, 1.095, 1.475, 1.855];
const DEEP = [0.215, 0.335, 0.335, 0.335, 0.335, 0.335];
/** What is on a key: its name; what it is with Shift, at its upper left; what is under it. A name of several letters is small. */
type Key = readonly [name: string, wide: number, over?: string, foot?: string];
const pad = (...k: [string, string?][]): Key[] => k.map(([a, foot]) => [a, 0.953, '', foot ?? '']);
/** The keys, row by row, as the real one has them; 17.2 to a row, the numbers' own block included. */
const ROWS: readonly (readonly Key[])[] = [
  [['Esc', 0.905], ...['mute', 'quiet', 'loud', 'dim', 'bright', 'pad', 'glow', 'cast', 'mic', '', 'snip', 'my'].map((k, i) => [`F${i + 1}`, 0.905, k] as const), ['Prt Sc', 0.905], ['Insert', 0.905], ['Delete', 0.905], ['*', 0.905], ['/', 0.905], ['POWER', 0.905]],
  [['`', 0.72, '~'], ...[...'1234567890-='].map((k, i) => [k, 1, '!@#$%^&*()_+'[i]!] as const), ['Backspace', 1.62], ...pad(['+'], ['-'], ['Num Lk'])],
  [['Tab', 1.22], ...[...'QWERTYUIOP'].map((k) => [k, 1] as const), ['[', 1, '{'], [']', 1, '}'], ['\\', 1.12, '|'], ...pad(['7', 'Home'], ['8', '\u25b5'], ['9', 'PgUp'])],
  [['Caps Lock', 1.47], ...[...'ASDFGHJKL'].map((k) => [k, 1] as const), [';', 1, ':'], ["'", 1, '"'], ['Enter', 1.87], ...pad(['4', '\u25c3'], ['5'], ['6', '\u25b9'])],
  [['Shift', 1.95], ...[...'ZXCVBNM'].map((k) => [k, 1] as const), [',', 1, '<'], ['.', 1, '>'], ['/', 1, '?'], ['Shift ', 2.39], ...pad(['1', 'End'], ['2', '\u25bf'], ['3', 'PgDn'])],
  [['Ctrl', 0.96], ['Fn', 1.02], ['WIN', 1.02], ['Alt', 0.98], ['SPACE', 5.03], ['Alt', 0.98], ['Ctrl', 1], ['\u25c3 Home', 1.117], ['UP DOWN', 1.117], ['End \u25b9', 1.117], ...pad(['0', 'Insert'], ['.', 'Delete'], ['Enter ', '='])],
];
/** The side one types on, as its user sees it: x right, z towards them. */
function deck(d: number): Group {
  const g = new Group();
  const [wide, top] = [17.2 * UNIT, -d / 2 + 0.665];
  const dark = stuff('--b3-black', 0.62);
  dark.color.multiplyScalar(0.42);
  // The keys lie in a shallow tray with a soft edge.
  const [tw, th, tz] = [wide + 0.26, 2.42, top + 0.945];
  g.add(put(slab(box(tw, th, 0.16), 0.006, 0.003, 12), stuff('--b3-indie-edge', 0.42, 0.5), 0, 0, tz), put(slab(box(tw - 0.03, th - 0.03, 0.145), 0.008, 0.002, 12), stuff('--b3-indie', 0.6, 0.3), 0, 0, tz));
  const at: { x: number; z: number; a: number; b: number; k: Key }[] = [];
  const key = (x: number, z: number, a: number, b: number, k: Key): void => {
    const o = put(slab(box(a - 0.045, b, 0.04), 0.022, 0.007, 3), dark, x, 0.004, z);
    o.castShadow = false;
    g.add(o);
    at.push({ x, z, a: a - 0.045, b, k });
  };
  ROWS.forEach((row, j) => {
    let x = -wide / 2;
    for (const k of row) {
      const [a, z] = [k[1] * UNIT, top + DOWN[j]!];
      const mid = x + a / 2;
      x += a;
      // The arrows are half as deep, the one up over the one down.
      if (k[0] === 'UP DOWN') {
        key(mid, z - 0.086, a, 0.162, ['\u25b5 PgUp', 1]);
        key(mid, z + 0.086, a, 0.162, ['\u25bf PgDn', 1]);
      } else if (/Home|End/.test(k[0])) key(mid, z + 0.086, a, 0.162, k);
      else key(mid, z, a, DEEP[j]!, k);
    }
  });
  const px = 2600;
  const names = put(plate(box(tw, th, 0), tw, th), new MeshStandardMaterial({ transparent: true, roughness: 0.6, emissive: 0xdfe8f5, emissiveIntensity: 0.16, polygonOffset: true, polygonOffsetFactor: -2, map: picture(px, Math.round((px * th) / tw), (c, W, H) => {
    const s = W / tw;
    c.lineCap = c.lineJoin = 'round';
    for (const { x, z, a, b, k: [name, , over = '', foot = ''] } of at) {
      const [X, Y, A, B] = [(x / tw + 0.5) * W, ((z - tz) / th + 0.5) * H, a * s, b * s];
      const [l, t, r, f] = [X - A / 2, Y - B / 2, X + A / 2, Y + B / 2];
      // The light on its rim, and what has gathered there.
      c.strokeStyle = css('--b3-steel', 0.13);
      c.lineWidth = 2.4;
      c.beginPath();
      c.roundRect(l + 2, t + 2, A - 4, B - 4, 14);
      c.stroke();
      c.fillStyle = c.strokeStyle = css('--b3-paint', 0.94);
      c.lineWidth = 2.6;
      const say = (text: string, u: number, v: number, size: number, way: CanvasTextAlign = 'center'): void => { c.font = plain(size, 400); c.textAlign = way; c.textBaseline = 'middle'; c.fillText(text, u, v); };
      const path = (...q: number[]): void => { c.beginPath(); for (let i = 0; i < q.length; i += 2) i ? c.lineTo(q[i]!, q[i + 1]!) : c.moveTo(q[i]!, q[i + 1]!); c.stroke(); };
      if (/^F\d/.test(name)) {
        say(name, r - 12, t + 24, 23, 'right');
        const [u, v] = [l + 36, Y + 8];
        if (['mute', 'quiet', 'loud'].includes(over)) {
          path(u - 14, v - 5, u - 8, v - 5, u, v - 12, u, v + 12, u - 8, v + 5, u - 14, v + 5, u - 14, v - 5);
          for (let i = 0; i < (over === 'loud' ? 3 : over === 'quiet' ? 1 : 0); i++) { c.beginPath(); c.arc(u + 1, v, 8 + i * 6, -0.8, 0.8); c.stroke(); }
          if (over === 'mute') path(u - 16, v + 12, u + 12, v - 12);
        } else if (over === 'dim' || over === 'bright') {
          const q = over === 'dim' ? 4 : 6;
          c.beginPath(); c.arc(u, v, q, 0, 7); c.stroke();
          for (let i = 0; i < 8; i++) { const e = (i * Math.PI) / 4; path(u + Math.cos(e) * (q + 5), v + Math.sin(e) * (q + 5), u + Math.cos(e) * (q + 8), v + Math.sin(e) * (q + 8)); }
        } else if (over === 'pad' || over === 'cast') {
          c.strokeRect(u - 15, v - 11, 30, 22);
          over === 'pad' ? path(u - 3, v + 5, u + 3, v + 5) : path(u - 6, v + 14, u, v + 5, u + 6, v + 14, u - 6, v + 14);
        } else if (over === 'glow') {
          path(u - 14, v + 9, u + 14, v + 9);
          for (const e of [-2.6, -2.1, -1.57, -1.04, -0.54]) path(u + Math.cos(e) * 9, v + 5 + Math.sin(e) * 9, u + Math.cos(e) * 14, v + 5 + Math.sin(e) * 14);
        } else if (over === 'mic') {
          c.beginPath(); c.roundRect(u - 4, v - 12, 8, 14, 4); c.stroke();
          c.beginPath(); c.arc(u, v - 1, 9, 0.1, 3.04); c.stroke();
          path(u, v + 8, u, v + 13); path(u - 12, v + 12, u + 12, v - 12);
        } else if (over === 'snip') { c.setLineDash([7, 6]); c.strokeRect(u - 14, v - 11, 28, 22); c.setLineDash([]); }
        else if (over === 'my') { path(u - 14, v + 11, u - 3, v - 11); path(u - 4, v + 11, u + 7, v - 11, u + 14, v - 11, u + 5, v + 11); }
      } else if (name === 'POWER') {
        c.beginPath(); c.arc(X, Y + 1, 11, -0.95, Math.PI + 0.95); c.stroke();
        path(X, Y - 14, X, Y - 1);
      } else if (name === 'WIN') for (const u of [-1, 1]) for (const v of [-1, 1]) c.fillRect(X + u * 10 - 9, Y + v * 10 - 9, 18, 18);
      else if (name === 'SPACE') continue;
      else if (name === 'Enter') {
        say('Enter', r - 14, t + 36, 25, 'right');
        path(r - 16, t + 54, r - 16, t + 63, r - 52, t + 63); path(r - 44, t + 57, r - 52, t + 63, r - 44, t + 69);
        // The maker's stripes along its foot.
        c.save();
        c.beginPath(); c.rect(l + 7, f - 27, A - 14, 21); c.clip();
        for (let i = 0; i < 12; i++) poly(c, [l + 14 + i * 25, f - 27, l + 27 + i * 25, f - 27, l + 14 + i * 25, f - 6, l + 1 + i * 25, f - 6]);
        c.restore();
      } else if (name === 'Backspace') { say(name, r - 14, Y - 8, 25, 'right'); path(r - 16, Y + 16, r - 58, Y + 16); path(r - 50, Y + 10, r - 58, Y + 16, r - 50, Y + 22); }
      else if (name === 'Tab') { say(name, l + 16, t + 40, 25, 'left'); path(l + 18, Y + 8, l + 62, Y + 8); path(l + 18, Y + 22, l + 62, Y + 22); path(l + 26, Y + 3, l + 18, Y + 8, l + 26, Y + 13); path(l + 54, Y + 17, l + 62, Y + 22, l + 54, Y + 27); }
      else if (name.startsWith('Shift')) {
        const u = name === 'Shift' ? l + 76 : r - 24;
        name === 'Shift' ? say('Shift', l + 16, Y, 25, 'left') : say('Shift', r - 42, Y, 25, 'right');
        path(u, Y - 13, u + 11, Y - 1, u + 5, Y - 1, u + 5, Y + 11, u - 5, Y + 11, u - 5, Y - 1, u - 11, Y - 1, u, Y - 13);
      } else if (name === 'Caps Lock') { say(name, l + 16, Y, 25, 'left'); c.beginPath(); c.arc(r - 16, Y, 3, 0, 7); c.fill(); }
      else if (name === 'Enter ') { say('Enter', X, Y - 6, 25); c.strokeRect(X - 9, Y + 14, 18, 22); path(X - 5, Y + 21, X + 5, Y + 21); }
      else if (name.length > 1) say(name, X, Y, 25);
      else {
        // The home keys have a ridge to feel for.
        if ('FJ5'.includes(name)) path(X - 9, f - 18, X + 9, f - 18);
        say(name, X + (over ? 2 : 0), Y + (foot ? -10 : over ? 10 : 0), /[A-Z0-9]/.test(name) ? 44 : 36);
        if (over) say(over, l + 20, t + 24, 25);
        if (foot) say(foot, X, f - 20, 22);
      }
    }
    dust(c, W, H, 7, 520, 0.5);
  }) }), 0, 0.0272, tz);
  names.castShadow = false;
  g.add(names);

  // The pad, left of the middle, its corner a reader for a finger. Its foot has been rubbed smooth.
  const [pw, ph, x0, z0] = [2.62, 1.68, -0.575, top + 2.45 + 0.84];
  g.add(put(slab(box(pw + 0.022, ph + 0.022, 0.05), 0.002, 0, 6), stuff('--b3-indie-edge', 0.4, 0.5), x0, 0, z0));
  const smooth = put(plate(box(pw, ph, 0.045), pw, ph, 6), new MeshStandardMaterial({ roughness: 0.5, metalness: 0.2, map: picture(1024, Math.round((1024 * ph) / pw), (c, W, H) => {
    c.fillStyle = css('--b3-indie');
    c.fillRect(0, 0, W, H);
    const r = rng(12);
    for (let i = 0; i < 26; i++) {
      const [x, y, q] = [W * (0.25 + r() * 0.6), H * (0.2 + r() * 0.65), 60 + r() * 150];
      const s = c.createRadialGradient(x, y, 0, x, y, q);
      s.addColorStop(0, css('--b3-satin-dust', 0.022));
      s.addColorStop(1, css('--b3-satin-dust', 0));
      c.fillStyle = s;
      c.fillRect(0, 0, W, H);
    }
    dust(c, W, H, 3, 60, 0.35);
    c.strokeStyle = css('--b3-rubber');
    c.lineWidth = 4;
    c.fillStyle = css('--b3-black', 0.7);
    c.beginPath();
    c.roundRect(W - 108, 30, 76, 76, 12);
    c.fill();
    c.stroke();
  }) }), x0, 0.0025, z0);
  smooth.castShadow = false;
  g.add(smooth);

  // A label by the left hand; pressed into the metal by the right one, who made its sound.
  const small = (w: number, h: number, x: number, z: number, px: number, paint: (c: C, W: number, H: number) => void): void => {
    const o = put(plate(box(w, h, 0.012), w, h), new MeshStandardMaterial({ transparent: true, roughness: 0.4, polygonOffset: true, polygonOffsetFactor: -2, map: picture(px, Math.round((px * h) / w), paint) }), x, 0.002, z);
    o.castShadow = false;
    g.add(o);
  };
  small(0.34, 0.4, -THINGS.laptop.size[0]! / 2 + 0.3, top + 2.72, 272, (c, W, H) => {
    const g = c.createLinearGradient(0, 0, W, H);
    g.addColorStop(0, css('--toy-blue'));
    g.addColorStop(1, css('--b3-mat'));
    c.fillStyle = g;
    c.fillRect(0, 0, W, H);
    c.fillStyle = css('--win-blue');
    c.fillRect(0, H * 0.72, W * 0.7, H * 0.28);
    c.fillStyle = css('--b3-paint');
    c.font = plain(58, 600);
    c.fillText('intel', 24, 74);
    c.font = plain(88, 700);
    c.save();
    c.translate(20, 186);
    c.scale(0.94, 1);
    c.fillText('CORE', 0, 0);
    c.restore();
    c.font = plain(52, 600);
    c.fillText('i9', W - 62, H - 22);
  });
  small(0.78, 0.14, THINGS.laptop.size[0]! / 2 - 0.58, top + 2.5, 624, (c, _, H) => {
    for (const [dy, ink] of [[2, css('--b3-steel', 0.28)], [0, css('--b3-rubber', 0.95)]] as const) {
      c.fillStyle = ink;
      c.font = plain(74, 500);
      c.fillText('SonicMaster', 118, H * 0.72 + dy);
      for (let i = 0; i < 5; i++) c.fillRect(16 + i * 18, H * (0.3 + (i % 2) * 0.16) + dy, 9, H * (0.42 - (i % 2) * 0.2));
    }
  });
  return g;
}

/** Half as wide as the gap along the back that the hinges stand in, and how deep the gap is. */
const GAP = { x: 3.02, d: 0.3 };
/** The lower half, seen from above, its back edge (near) let in between the hinges. */
function pan(w: number, d: number, r: number): Shape {
  const s = new Shape();
  const [x, y, n] = [w / 2, d / 2, GAP.d];
  s.moveTo(-x + r, -y); s.lineTo(-GAP.x, -y); s.lineTo(-GAP.x, -y + n); s.lineTo(GAP.x, -y + n); s.lineTo(GAP.x, -y); s.lineTo(x - r, -y);
  s.absarc(x - r, -y + r, r, -Math.PI / 2, 0, false);
  s.lineTo(x, y - r); s.absarc(x - r, y - r, r, 0, Math.PI / 2, false);
  s.lineTo(-x + r, y); s.absarc(-x + r, y - r, r, Math.PI / 2, Math.PI, false);
  s.lineTo(-x, -y + r); s.absarc(-x + r, -y + r, r, Math.PI, Math.PI * 1.5, false);
  return s;
}

export function buildLaptop(m: Look, wake: () => void): Laptop {
  const root = new Group();
  const [w, t, d] = THINGS.laptop.size as [number, number, number];
  // Its shell is a matt, fine-grained black.
  const cast = tiled(relief(256, 256, (c) => grain(c, 256, 256, 61, 70), 0.5), 5);
  const skin = kin({ normalMap: cast, normalScale: new Vector2(0.13, 0.13) });
  const [shell, edge] = [stuff('--b3-indie', 0.78, 0), stuff('--b3-indie-edge', 0.45, 0.5)];
  shell.userData.kin = skin;
  const at = (o: Mesh, x: number, y: number, z: number): Mesh => { o.position.set(x, y, z); root.add(o); return o; };
  const [low, high] = [0.085, LID.under - 0.01];
  at(put(slab(pan(w, d, 0.13), high - low, 0.045, 8), shell), 0, low, 0);
  // Its own two feet at the front, and at the back the owner's clip-on stands, folded away: a pad each, its two legs flat to it.
  for (const s of [-1, 1]) {
    at(put(slab(box(0.62, 0.15, 0.07), low + 0.01, 0.02), m.rubber), s * 2.75, 0, -d / 2 + 0.55);
    at(put(slab(box(0.56, 1.02, 0.12), 0.05, 0.012), m.black), s * 2.78, low - 0.05, d / 2 - 0.62);
    at(put(slab(box(0.3, 0.46, 0.05), 0.03, 0.008), m.black), s * 2.78, 0.012, d / 2 - 0.78);
    for (const [o, z, long] of [[0.2, 0.52, 0.86], [0.12, 0.62, 0.58]] as const) {
      for (const k of [-1, 1]) at(put(slab(box(0.05, long, 0.02), 0.03, 0.008), m.black), s * 2.78 + k * o, 0.004, d / 2 - z);
      at(put(slab(box(o * 2 + 0.05, 0.05, 0.02), 0.03, 0.008), m.black), s * 2.78, 0.004, d / 2 - z + long / 2);
    }
  }
  // What plugs in, as its user sits: one on the left, by the warm air's way out; the rest on the right.
  const port = (side: number, z: number, long: number, tall: number): void => {
    at(put(slab(box(0.02, long, 0.004), tall, 0), m.rubber), side * (w / 2 - 0.006), 0.2 - tall / 2, z);
    if (tall > 0.05) at(put(slab(box(0.02, long * 0.7, 0.002), tall * 0.24, 0), m.steel), side * (w / 2 - 0.004), 0.2 - tall * 0.12, z);
  };
  port(1, 1.92, 0.27, 0.105);
  for (let i = 0; i < 8; i++) at(put(slab(box(0.02, 0.105, 0), 0.105, 0), m.rubber), w / 2 - 0.006, 0.148, 1.32 - i * 0.15);
  for (const [z, long, tall] of [[1.98, 0.1, 0.1], [1.6, 0.3, 0.095], [1.18, 0.27, 0.105], [0.8, 0.27, 0.105], [0.47, 0.18, 0.055], [0.2, 0.07, 0.07]] as const) port(-1, z, long, tall);
  // A place for a finger under the lid's far edge.
  at(put(slab(box(1.5, 0.05, 0.02), 0.012, 0), edge), 0, high - 0.006, -d / 2 + 0.022);
  const keys = deck(d);
  keys.position.y = high;
  keys.rotation.y = Math.PI;
  root.add(keys);

  // ---- The hinges, bare since their cover broke off: a barrel each, of discs on a pin, screwed down.
  for (const s of [-1, 1]) {
    const x = s * 2.82;
    const disc = (r: number, wide: number, dx: number, mat = m.steel): void => void at(put(new CylinderGeometry(r, r, wide, 18).rotateZ(Math.PI / 2), mat), x + s * dx, LID.y, LID.z);
    disc(0.022, 0.4, 0);
    [[0.046, 0.05, 0.12], [0.05, 0.028, 0.075], [0.04, 0.03, 0.04], [0.05, 0.028, 0.005], [0.043, 0.07, -0.055], [0.034, 0.05, -0.13]].forEach(([r, l, q]) => disc(r!, l!, q!));
    at(put(slab(box(0.1, 0.16, 0.01), 0.03, 0.005), m.steel), s * 2.965, high - 0.075, LID.z - 0.06);
  }

  // ---- The lid, from its hinge: its back with the stickers, its rim, its glass.
  const lid = own(new Group());
  lid.position.set(0, LID.y, LID.z);
  const [mid, under] = [LID.past - LID.deep / 2, LID.under - LID.y];
  // Its inner half stops short of the hinges; only its thin back runs on over them, cut away where the lower half's corners are.
  const stop = -0.06;
  const far = LID.past - LID.deep;
  lid.add(put(slab(box(w, stop - far, [0.12, 0.12, 0, 0]), LID.thick - 0.03, 0.012, 8), shell, 0, under, (stop + far) / 2));
  const back = new Shape();
  { const [x, y, r] = [w / 2, LID.deep / 2, 0.12]; back.moveTo(-x, -y + 0.1); back.lineTo(-GAP.x + 0.02, -y + 0.1); back.lineTo(-GAP.x + 0.02, -y); back.lineTo(GAP.x - 0.02, -y); back.lineTo(GAP.x - 0.02, -y + 0.1); back.lineTo(x, -y + 0.1); back.lineTo(x, y - r); back.absarc(x - r, y - r, r, 0, Math.PI / 2, false); back.lineTo(-x + r, y); back.absarc(-x + r, y - r, r, Math.PI / 2, Math.PI, false); back.closePath(); }
  lid.add(put(slab(back, 0.034, 0.012, 8), shell, 0, under + LID.thick - 0.034, mid));
  // Where the cover was: a black strip with the clips it held on by, and what the hinges are screwed to.
  const strip = under + LID.thick - 0.05;
  lid.add(put(slab(box(5.9, 0.13, 0.01), 0.018, 0), m.rubber, 0, strip, stop + 0.06));
  const r = rng(19);
  for (let i = 0; i < 25; i++) {
    const [x, long] = [-2.1 + i * 0.175 + (r() - 0.5) * 0.05, 0.035 + r() * 0.07];
    lid.add(put(slab(box(long, 0.035 + r() * 0.045, 0.004), 0.016 + r() * 0.012, 0.003), i % 3 ? m.black : shell, x, strip - 0.016, stop + 0.04 + r() * 0.03));
    if (i % 4 === 1) lid.add(put(slab(box(0.05, 0.02, 0), 0.004, 0), edge, x + 0.08, strip - 0.004, stop + 0.09));
  }
  for (const s of [-1, 1]) {
    lid.add(put(slab(box(0.56, 0.1, 0.02), 0.02, 0.004), m.black, s * 2.42, strip - 0.02, stop + 0.055));
    for (const x of [2.24, 2.5]) lid.add(put(new CylinderGeometry(0.026, 0.026, 0.012, 14), m.steel, s * x, strip - 0.022, stop + 0.055));
  }
  const dark = stuff('--b3-rubber', 0.62);
  dark.onBeforeCompile = (s) => void (s.fragmentShader = s.fragmentShader.replace('#include <lights_fragment_end>', HUSH));
  dark.customProgramCacheKey = () => 'hush';
  const facing = (o: Mesh): Mesh => { o.rotation.z = Math.PI; o.castShadow = false; return o; };
  const inner = stop - far - 0.03;
  const rim = facing(put(plate(box(w - 0.03, inner, [0.1, 0.1, 0, 0]), w, inner), dark, 0, under - 0.001, (stop + far) / 2));
  // Over the screen the eye behind its shutter, whose dot shows it is shut; under it the maker's name, and dust.
  const [chin, brow] = [(SCREEN.z + SCREEN.h / 2 + stop) / 2, (SCREEN.z - SCREEN.h / 2 + far) / 2];
  const [bw, bh] = [6.6, 0.24];
  const name = facing(put(plate(box(bw, bh, 0), bw, bh), new MeshStandardMaterial({ transparent: true, roughness: 0.4, metalness: 0.3, polygonOffset: true, polygonOffsetFactor: -2, map: picture(2048, Math.round((2048 * bh) / bw), (c, W, H) => {
    c.fillStyle = css('--b3-steel', 0.92);
    c.font = plain(29, 400);
    c.textAlign = 'center';
    c.fillText('ASUS Vivobook', W / 2, H * 0.62);
    dust(c, W, H, 57, 420, 0.6);
  }) }), 0, under - 0.002, chin));
  const shut = facing(put(slab(box(0.2, 0.05, 0.024), 0.004, 0.001), m.black, 0.12, under - 0.001, brow));
  const dot = facing(put(slab(box(0.045, 0.045, 0.022), 0.005, 0.001), stuff('--b3-warm', 0.5), -0.06, under - 0.001, brow));
  // Small pads that keep the lid off the keys.
  for (const s of [-1, 1]) lid.add(put(slab(box(0.36, 0.035, 0.015), 0.01, 0.004), m.rubber, s * 1.06, under - 0.009, chin + 0.02), put(slab(box(0.32, 0.03, 0.014), 0.01, 0.004), m.rubber, s * 1.16, under - 0.009, brow));
  const px = 2048;
  const [ph, img] = [Math.round((px * LID.deep) / w), new Image()];
  const sheet = picture(px, ph, stickers(w, LID.deep, null), true, true);
  img.onload = () => {
    stickers(w, LID.deep, img)((sheet.image as HTMLCanvasElement).getContext('2d')!, px, ph);
    sheet.needsUpdate = true;
    wake();
  };
  img.src = worn;
  const art = put(plate(box(w - 0.03, LID.deep - 0.13, 0.1, 0, 0.05), w, LID.deep), new MeshStandardMaterial({ transparent: true, color: 0xd6d6d6, roughness: 0.7, map: sheet, polygonOffset: true, polygonOffsetFactor: -2 }), 0, t - LID.y + 0.0015, mid);
  art.castShadow = false;
  art.renderOrder = 1;
  lid.add(rim, name, shut, dot, art);
  root.add(lid);
  fuse(root);
  fuse(lid);
  shades(lid, 0.05);
  return { root, lid };
}
/** Where the screen goes: on the lid's inner side, its top at the lid's far edge, read from there. */
export function mount(screen: Object3D): Object3D {
  screen.rotation.z = Math.PI;
  screen.position.set(0, LID.under - LID.y - 0.004, SCREEN.z);
  return own(screen);
}
