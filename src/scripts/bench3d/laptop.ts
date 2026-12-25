// The laptop: an ASUS TUF A14, shut on the mat with its stickers up, until it is opened (moves.js). Then there is a keyboard,
// and a screen with the owner's projects in a browser (browser.ts). Its size is the real one's (layout.js). The company names
// on it are fan stickers in the site's own cut letters: nobody's logo is drawn.
import { CylinderGeometry, Group, Mesh, MeshStandardMaterial, type Object3D } from 'three';
import ronMark from '../../assets/ta-mark.svg?raw';
import wordmark from '../../assets/ronsole/wordmark.svg?raw';
import { logo as abante } from '../../lib/abante';
import { widthOf } from '../../lib/glyphs';
import type { Look } from './arm';
import { HUSH } from './browser';
import { letters } from './folder';
import { THINGS } from './layout.js';
import { box, css, fuse, own, picture, plate, put, slab, stuff } from './make';
import { LID, SCREEN } from './moves.js';
import { mono } from './print';
import { shades } from './shade';

type C = CanvasRenderingContext2D;
export interface Laptop {
  root: Group;
  /** The part that turns up. */
  lid: Group;
}

/** Its stickers, on one clear sheet as large as the lid. Places are from the lid's middle, in the bench's own units. */
function stickers(w: number, d: number): (c: C, W: number, H: number) => void {
  return (c, W, H) => {
    const k = W / w;
    const paper = css('--b3-paint');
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

    // Where the folder leaves it free; one peeks out from under it.
    stick(-2.42, -1.62, -8, () => cutout(lines(ronMark, css('--b3-black')), [0, 0, 473, 512], 0.86));
    stick(-0.86, -1.72, 3, () => { label(1.9, 0.52, 0.07, css('--b3-clay')); word('ANTHROPIC', 1.6, css('--b3-leaf')); });
    stick(0.88, -1.66, -6, () => { label(1.24, 0.58, 0.06, css('--b3-paint')); word('NASA', 0.96, css('--b3-stick-red')); });
    stick(2.34, -1.72, 5, () => { label(1.2, 0.44, 0.22, css('--print-raised')); word('ORBIT', 0.84, css('--print-paper')); });
    stick(-1.72, -0.46, 5, () => cutout(lines(wordmark, css('--toy-violet')), [0, 0, 244.1, 67.9], 2.05));
    stick(0.62, -0.52, -7, () => cutout(abante.map(([n, p]) => [p, css(n === 'arrow' ? '--am-orange' : '--am-blue')] as const), [36, 70, 440, 372], 1.25));
    stick(-2.36, 0.86, -10, () => {
      label(1.2, 1.2, 0.6, css('--b3-black'));
      c.strokeStyle = paper;
      c.lineWidth = 0.02;
      c.beginPath();
      c.arc(0, 0, 0.5, 0, 7);
      c.stroke();
      word('OPENAI', 0.82, paper);
    });
    stick(-0.7, 0.62, 4, () => { label(1.5, 0.56, 0.05, css('--b3-stick-green')); word('NVIDIA', 1.2, css('--b3-black')); });
    stick(0.9, 0.62, -9, () => { label(1.06, 0.5, 0.25, css('--toy-red')); word('THWIP', 0.76, css('--toy-paper')); });
    stick(-0.62, 1.6, -3, () => { label(1.56, 0.46, 0.23, css('--print-ground')); word('SPACEX', 1.1, css('--print-paper')); });
    // The maker's own name, pressed into the lid.
    c.fillStyle = 'rgb(0 0 0 / 0.42)';
    c.font = mono(0.115 * k, 700);
    c.textAlign = 'center';
    c.fillText('TUF GAMING', (0.98 / w + 0.5) * W, (1.93 / d + 0.5) * H);
  };
}

/** The keys, row by row: what is on each, and how wide it is, by an ordinary key. Every row is 15 of them. */
const ROWS: readonly (readonly (readonly [string, number])[])[] = [
  [['ESC', 1.1], ...['F1', 'F2', 'F3', 'F4', 'F5', 'F6', 'F7', 'F8', 'F9', 'F10', 'F11', 'F12'].map((k) => [k, 1.07] as const), ['DEL', 1.06]],
  [...'`1234567890-='.split('').map((k) => [k, 1] as const), ['BACK', 2]],
  [['TAB', 1.5], ...'QWERTYUIOP[]'.split('').map((k) => [k, 1] as const), ['\\', 1.5]],
  [['CAPS', 1.75], ...'ASDFGHJKL;\''.split('').map((k) => [k, 1] as const), ['ENTER', 2.25]],
  [['SHIFT', 2.25], ...'ZXCVBNM,./'.split('').map((k) => [k, 1] as const), ['SHIFT', 2.75]],
  [['CTRL', 1.25], ['FN', 1], ['WIN', 1], ['ALT', 1.25], ['', 5.5], ['ALT', 1], ['CTRL', 1], ['<', 1], ['v', 1], ['>', 1]],
];
/** The side one types on, as its user sees it: x right, z towards them. */
function deck(m: Look, w: number, d: number): Group {
  const g = new Group();
  const [wide, pitch, top] = [5.46, 0.352, -d / 2 + 0.62];
  const unit = wide / 15;
  const dark = stuff('--b3-black', 0.62);
  const pale = stuff('--b3-grey', 0.55);
  const at: { x: number; z: number; t: string; w: number }[] = [];
  ROWS.forEach((row, j) => {
    let x = -wide / 2;
    for (const [t, n] of row) {
      const high = j ? pitch : pitch * 0.72;
      const k = put(slab(box(n * unit - 0.045, high - 0.045, 0.04), 0.012, 0.003, 2), 'WASD'.includes(t) && t ? pale : dark, x + (n * unit) / 2, 0, top + j * pitch + (j ? 0 : 0.05));
      k.castShadow = false;
      g.add(k);
      at.push({ x: k.position.x, z: k.position.z, t, w: n });
      x += n * unit;
    }
  });
  const [pw, ph] = [wide + 0.1, pitch * 6 + 0.2];
  const mid = top + 2.5 * pitch;
  const names = put(plate(box(pw, ph, 0), pw, ph), new MeshStandardMaterial({ transparent: true, roughness: 0.6, polygonOffset: true, polygonOffsetFactor: -2, map: picture(1536, Math.round((1536 * ph) / pw), (c, W, H) => {
    c.fillStyle = css('--b3-paint', 0.85);
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    for (const k of at) {
      c.font = mono(k.t.length > 1 ? 21 : 32, 700);
      c.fillText(k.t, (k.x / pw + 0.5) * W, ((k.z - mid) / ph + 0.5) * H);
    }
  }) }), 0, 0.0128, mid);
  names.castShadow = false;
  g.add(names);
  // Where the hands lie: the pad, and a note or two of the maker's.
  g.add(put(slab(box(2.7, 1.5, 0.06), 0.003, 0.001), stuff('--b3-dark', 0.38, 0.4), 0, 0, d / 2 - 0.98));
  for (const s of [-1, 1]) g.add(put(slab(box(0.24, 1.6, 0.02), 0.002, 0), m.rubber, s * (w / 2 - 0.16), 0, mid));
  return g;
}

export function buildLaptop(m: Look): Laptop {
  const root = new Group();
  const [w, t, d] = THINGS.laptop.size as [number, number, number];
  const metal = stuff('--b3-gun', 0.5, 0.72);
  const at = (o: Mesh, x: number, y: number, z: number, turn = 0): void => { o.position.set(x, y, z); o.rotation.y = turn; root.add(o); };
  // Its foot, with what plugs in at the sides, and where the warm air goes out at the hinge.
  for (const z of [-1, 1]) at(put(slab(box(w * 0.72, 0.16, 0.07), 0.035, 0.01), m.rubber), 0, 0, z * (d / 2 - 0.36));
  at(put(slab(box(w, d, 0.17), 0.19, 0.035), metal), 0, 0.03, 0);
  const port = (side: number, z: number, long: number, high: number): void => at(put(slab(box(0.02, long, 0.004), high, 0), m.rubber), side * (w / 2 - 0.006), 0.125 - high / 2, z);
  port(1, 1.7, 0.15, 0.09); // power
  port(1, 1.35, 0.3, 0.1); // a screen
  port(1, 0.98, 0.18, 0.055); // small USB
  port(1, 0.66, 0.26, 0.11); // large USB
  port(1, 0.36, 0.07, 0.07); // headphones
  port(-1, 1.3, 0.26, 0.11);
  port(-1, 0.98, 0.18, 0.055);
  port(-1, 0.7, 0.24, 0.03); // a card
  for (const x of [-1, 1]) for (let i = 0; i < 13; i++) at(put(slab(box(0.085, 0.02, 0), 0.11, 0), m.rubber), x * 1.75 + (i - 6) * 0.125, 0.07, d / 2 - 0.006);
  for (const x of [-1, 1]) at(put(new CylinderGeometry(0.052, 0.052, 1.1, 14).rotateZ(Math.PI / 2), m.black), x * 2.1, LID.y - 0.03, LID.z);
  const keys = deck(m, w, d);
  keys.position.y = 0.2205;
  keys.rotation.y = Math.PI;
  root.add(keys);

  // The lid, from its hinge: its back with the stickers, its rim, its glass.
  const lid = own(new Group());
  lid.position.set(0, LID.y, LID.z);
  const [deep, mid] = [d, d / 2 - LID.z];
  const under = 0.235 - LID.y;
  const back = put(slab(box(w, deep, 0.17), LID.thick, 0.02), metal, 0, under, mid - d / 2);
  lid.add(back);
  for (const x of [-1, 1]) for (const z of [-1, 1]) {
    const o = put(slab(box(0.24, 0.045, 0.022), 0.006, 0.002), m.black, x * (w / 2 - 0.23), t - LID.y - 0.003, mid - d / 2 + z * (d / 2 - 0.23));
    o.rotation.y = (x * z * Math.PI) / 4;
    lid.add(o);
  }
  const dark = stuff('--b3-glass', 0.4);
  dark.onBeforeCompile = (s) => void (s.fragmentShader = s.fragmentShader.replace('#include <lights_fragment_end>', HUSH));
  dark.customProgramCacheKey = () => 'hush';
  const glass = put(plate(box(w - 0.06, deep - 0.06, 0.15), w, d), dark, 0, under - 0.001, mid - d / 2);
  glass.rotation.z = Math.PI;
  const eye = put(plate(box(0.05, 0.05, 0.024), 0.05, 0.05), stuff('--b3-steel', 0.3, 1), 0, under - 0.002, SCREEN.z - SCREEN.h / 2 - 0.07);
  eye.rotation.z = Math.PI;
  const px = 2048;
  const art = put(plate(box(w - 0.06, d - 0.06, 0.15), w, d), new MeshStandardMaterial({ transparent: true, color: 0xcfcfcf, roughness: 0.78, map: picture(px, Math.round((px * d) / w), stickers(w, d)), polygonOffset: true, polygonOffsetFactor: -2 }), 0, t - LID.y + 0.0015, mid - d / 2);
  art.castShadow = false;
  art.renderOrder = 1;
  lid.add(glass, eye, art);
  root.add(lid);
  fuse(root);
  fuse(lid);
  shades(lid, 0.05);
  return { root, lid };
}
/** Where the screen goes: on the lid's inner side, its top at the lid's far edge, read from there. */
export function mount(screen: Object3D): Object3D {
  screen.rotation.z = Math.PI;
  screen.position.set(0, 0.235 - LID.y - 0.004, SCREEN.z);
  return own(screen);
}
