// The laptop: an ASUS TUF A14, shut on the mat with its stickers up, until it is opened (moves.js). Then there is a keyboard,
// and Windows with the owner's projects in a browser (browser.ts). It is the real one's size (layout.js), and is built after
// photographs of it: the lid short of the back edge, a dark hinge block in a notch at each end, the vents along the back, its
// own rows of keys, the maker's mark dark on dark in the lid's corner. The company names on it are fan stickers in the site's
// own cut letters.
import { CylinderGeometry, Group, Mesh, MeshStandardMaterial, type Object3D, Shape, Vector2 } from 'three';
import ronMark from '../../assets/ta-mark.svg?raw';
import wordmark from '../../assets/ronsole/wordmark.svg?raw';
import { logo as abante } from '../../lib/abante';
import { widthOf } from '../../lib/glyphs';
import type { Look } from './arm';
import { HUSH } from './browser';
import { letters } from './folder';
import { THINGS } from './layout.js';
import { box, css, fuse, grain, kin, own, picture, plate, put, relief, slab, stuff, tiled } from './make';
import { LID, SCREEN } from './moves.js';
import { mono } from './print';
import { shades } from './shade';

type C = CanvasRenderingContext2D;
export interface Laptop {
  root: Group;
  /** The part that turns up. */
  lid: Group;
}

/** The mark's five bars, and its three letters, as straight cuts (100 and 118 high). */
const MARK = [[0, 17, 23, 30, 23, 85, 0, 72], [29, 33, 52, 46, 52, 119, 29, 106], [58, 47, 82, 25, 82, 98, 58, 119], [88, 21, 113, 0, 113, 25, 88, 46], [88, 53, 113, 31, 113, 55, 88, 77]];
const TUF = [[0, 0, 56, 0, 56, 20, 39, 20, 39, 100, 17, 100, 17, 20, 0, 20], [66, 0, 88, 0, 88, 74, 94, 80, 102, 80, 102, 0, 124, 0, 124, 84, 108, 100, 82, 100, 66, 84], [135, 0, 188, 0, 188, 20, 157, 20, 157, 41, 184, 41, 184, 60, 157, 60, 157, 100, 135, 100]];
const poly = (c: C, p: readonly number[]): void => {
  c.beginPath();
  for (let i = 0; i < p.length; i += 2) i ? c.lineTo(p[i]!, p[i + 1]!) : c.moveTo(p[i]!, p[i + 1]!);
  c.closePath();
  c.fill();
};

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
    stick(1.96, -0.42, 8, () => { label(1.2, 0.44, 0.22, css('--print-raised')); word('ORBIT', 0.84, css('--print-paper')); });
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
    // The maker's mark in its corner, read up the lid: a darker gloss on the same grey.
    stick(2.67, -1.42, -90, () => {
      c.fillStyle = css('--b3-black', 0.8);
      const s = 0.36 / 118;
      c.save();
      c.translate(-0.56, -0.18);
      c.scale(s, s);
      for (const p of MARK) poly(c, p);
      c.restore();
      c.translate(-0.12, -0.18);
      c.scale(0.0036, 0.0036);
      for (const p of TUF) poly(c, p);
    });
  };
}

/** The keys, row by row, as the real one has them: what is on each, and how wide it is, by an ordinary key. 15 to a row;
 * no name is a gap. */
const ROWS: readonly (readonly (readonly [string, number])[])[] = [
  [['', 2.05], ['VOL-', 1], ['VOL+', 1], ['MIC', 1], ['TUF', 1]],
  [['ESC', 1.05], ['', 0.45], ...['F1', 'F2', 'F3', 'F4', 'F5', 'F6', 'F7', 'F8', 'F9', 'F10', 'F11', 'F12'].map((k) => [k, 1] as const), ['DEL', 1.5]],
  [['`', 0.75], ...'1234567890-='.split('').map((k) => [k, 1] as const), ['BACK', 2.25]],
  [['TAB', 1.25], ...'QWERTYUIOP[]'.split('').map((k) => [k, 1] as const), ['\\', 1.75]],
  [['CAPS', 1.6], ...'ASDFGHJKL;\''.split('').map((k) => [k, 1] as const), ['ENTER', 2.4]],
  [['SHIFT', 2], ...'ZXCVBNM,./'.split('').map((k) => [k, 1] as const), ['SHIFT', 3]],
  [['CTRL', 1.05], ['FN', 1.05], ['WIN', 1.02], ['ALT', 1.02], ['SPACE', 5], ['ALT', 1], ['AI', 1.26], ['LEFT', 1.2], ['UP DOWN', 1.2], ['RIGHT', 1.2]],
];
/** The rows' middles from the first, and how deep each is. */
const DOWN = [0, 0.27, 0.6, 0.96, 1.32, 1.68, 2.04];
const DEEP = [0.14, 0.22, 0.32, 0.32, 0.32, 0.32, 0.32];
/** The side one types on, as its user sees it: x right, z towards them. */
function deck(m: Look, d: number): Group {
  const g = new Group();
  const [wide, top] = [5.56, -d / 2 + 0.62];
  const unit = wide / 15;
  const dark = stuff('--b3-black', 0.7);
  dark.color.multiplyScalar(0.4);
  const at: { x: number; z: number; t: string }[] = [];
  const key = (x: number, z: number, a: number, b: number, t: string): void => {
    const k = put(slab(box(a - 0.05, b - 0.012, 0.035), 0.014, 0.004, 2), dark, x, 0, z);
    k.castShadow = false;
    g.add(k);
    at.push({ x, z, t });
  };
  ROWS.forEach((row, j) => {
    let x = -wide / 2;
    for (const [t, n] of row) {
      const [a, z, mid] = [n * unit, top + DOWN[j]!, x + (n * unit) / 2];
      x += a;
      if (!t) continue;
      // The arrows are half as deep, the one up over the one down.
      if (t === 'UP DOWN') {
        key(mid, z - 0.075, a, 0.155, 'UP');
        key(mid, z + 0.085, a, 0.155, 'DOWN');
      } else if (t === 'LEFT' || t === 'RIGHT') key(mid, z + 0.085, a, 0.155, t);
      else key(mid, z, a, DEEP[j]!, t);
    }
  });
  // What wakes it: a key of six sides over the others.
  const six = new Shape();
  ([[-0.17, 0], [-0.1, 0.07], [0.1, 0.07], [0.17, 0], [0.1, -0.07], [-0.1, -0.07]] as const).forEach(([x, y], i) => (i ? six.lineTo(x, y) : six.moveTo(x, y)));
  const power = put(slab(six, 0.014, 0.004, 2), dark, -wide / 2 + 13.3 * unit, 0, top - 0.01);
  power.castShadow = false;
  g.add(power);
  at.push({ x: power.position.x, z: power.position.z, t: 'POWER' });

  const [pw, ph, mid] = [wide + 0.1, 2.5, top + 1.02];
  const names = put(plate(box(pw, ph, 0), pw, ph), new MeshStandardMaterial({ transparent: true, roughness: 0.6, emissive: 0x9fb4d8, emissiveIntensity: 0.25, polygonOffset: true, polygonOffsetFactor: -2, map: picture(2048, Math.round((2048 * ph) / pw), (c, W, H) => {
    c.fillStyle = c.strokeStyle = css('--b3-paint', 0.92);
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.lineWidth = 3;
    const tri = (x: number, y: number, dx: number, dy: number): void => poly(c, dx ? [x + dx * 8, y, x - dx * 6, y - 8, x - dx * 6, y + 8] : [x, y + dy * 8, x - 9, y - dy * 6, x + 9, y - dy * 6]);
    for (const k of at) {
      const [x, y] = [(k.x / pw + 0.5) * W, ((k.z - mid) / ph + 0.5) * H];
      if (k.t === 'SPACE') c.fillRect(x - 64, y - 26, 128, 4);
      else if (k.t === 'WIN') for (const a of [-1, 1]) for (const b of [-1, 1]) c.fillRect(x + a * 9 - 8, y + b * 9 - 8, 16, 16);
      else if (k.t === 'LEFT') tri(x, y, -1, 0);
      else if (k.t === 'RIGHT') tri(x, y, 1, 0);
      else if (k.t === 'UP') tri(x, y, 0, -1);
      else if (k.t === 'DOWN') tri(x, y, 0, 1);
      else if (k.t === 'TUF') { c.save(); c.translate(x - 13, y - 14); c.scale(0.23, 0.23); for (const p of MARK) poly(c, p); c.restore(); }
      else if (k.t === 'POWER') { c.beginPath(); c.arc(x, y + 1, 9, -0.9, Math.PI + 0.9); c.moveTo(x, y - 11); c.lineTo(x, y - 1); c.stroke(); }
      else if (k.t === 'ENTER' || k.t === 'BACK') {
        c.beginPath();
        if (k.t === 'ENTER') { c.moveTo(x + 24, y - 10); c.lineTo(x + 24, y + 2); }
        else c.moveTo(x + 26, y + 2);
        c.lineTo(x - 26, y + 2);
        c.stroke();
        tri(x - 24, y + 2, -1, 0);
      } else {
        // Wide letters, as the maker's are.
        const n = k.t.length;
        c.save();
        c.translate(x, y);
        c.scale(1.35, 1);
        c.font = `700 ${n > 1 ? 18 : 30}px 'Space Grotesk Variable', sans-serif`;
        c.fillText(k.t, 0, 1);
        c.restore();
      }
    }
  }) }), 0, 0.0148, mid);
  names.castShadow = false;
  g.add(names);
  // The pad reaches from the keys to the front lip: only a seam shows where it is.
  const [px, pz, pd] = [2.84, top + 2.3, d / 2 - 0.09];
  const seam = stuff('--b3-black', 0.9);
  for (const s of [-1, 1]) g.add(put(slab(box(0.012, pd - pz, 0), 0.001, 0), seam, (s * px) / 2, 0, (pz + pd) / 2));
  g.add(put(slab(box(px, 0.012, 0), 0.001, 0), seam, 0, 0, pz));
  // A lip to put a finger under the lid.
  g.add(put(slab(box(px * 0.94, 0.06, 0.02), 0.002, 0), m.black, 0, 0, d / 2 - 0.06));
  // What it says it is, by the right hand.
  const [aw, ah] = [1.24, 0.62];
  const says = put(plate(box(aw, ah, 0.03), aw, ah), new MeshStandardMaterial({ transparent: true, roughness: 0.5, polygonOffset: true, polygonOffsetFactor: -2, map: picture(620, 310, (c, W, H) => {
    c.fillStyle = css('--b3-black', 0.6);
    c.fillRect(0, 0, W, H);
    c.fillStyle = css('--b3-paint');
    c.font = "700 34px 'Space Grotesk Variable', sans-serif";
    c.fillText('ASUS TUF GAMING A14', 22, 48);
    for (let i = 0; i < 6; i++) {
      const [x, y] = [28 + (i % 3) * 142, 84 + Math.floor(i / 3) * 104];
      c.strokeStyle = css('--b3-paint', 0.9);
      c.lineWidth = 3;
      c.strokeRect(x, y, 52, 34);
      c.fillStyle = css('--b3-clay');
      c.fillRect(x + 9, y + 9, 18, 16);
      c.fillStyle = css('--b3-paint', 0.6);
      c.fillRect(x - 6, y + 48, 96, 5);
      c.fillRect(x - 6, y + 60, 68, 5);
    }
    for (const [ink, text, y] of [['--b3-stick-green', 'RTX', 74], ['--b3-clay', 'RYZEN', 180]] as const) {
      c.fillStyle = css(ink);
      c.fillRect(460, y, 136, 84);
      c.fillStyle = css('--b3-black');
      c.fillRect(468, y + 8, 120, 68);
      c.fillStyle = css('--b3-paint');
      c.font = mono(30, 700);
      c.textAlign = 'center';
      c.fillText(text, 528, y + 52);
      c.textAlign = 'left';
    }
  }) }), 2.22, 0.002, pz + 0.48);
  says.castShadow = false;
  g.add(says);
  return g;
}

/** The lid seen from above: a plain sheet, its hinge side let in for the two hinges. */
function sheet(w: number, h: number, r: number, inset = 0): Shape {
  const s = new Shape();
  const [x, y] = [w / 2 - inset, h / 2 - inset];
  const [a, b, n] = [HINGE.x - HINGE.w / 2 - 0.02 - inset, HINGE.x + HINGE.w / 2 + 0.02 + inset, HINGE.d + inset];
  s.moveTo(-x, -y);
  s.lineTo(-b, -y); s.lineTo(-b, -y + n); s.lineTo(-a, -y + n); s.lineTo(-a, -y);
  s.lineTo(a, -y); s.lineTo(a, -y + n); s.lineTo(b, -y + n); s.lineTo(b, -y);
  s.lineTo(x, -y);
  s.lineTo(x, y - r); s.lineTo(x - r, y); s.lineTo(-x + r, y); s.lineTo(-x, y - r);
  s.closePath();
  return s;
}
const HINGE = { x: 2.64, w: 0.43, d: 0.17 };

export function buildLaptop(m: Look): Laptop {
  const root = new Group();
  const [w, t, d] = THINGS.laptop.size as [number, number, number];
  // Its metal is blasted: fine, even, never a mirror.
  const cast = tiled(relief(256, 256, (c) => grain(c, 256, 256, 61, 70), 0.5), 5);
  const metal = stuff('--b3-gun', 0.5, 0.66);
  metal.userData.kin = kin({ normalMap: cast, normalScale: new Vector2(0.16, 0.16) });
  const at = (o: Mesh, x: number, y: number, z: number, turn = 0): void => { o.position.set(x, y, z); o.rotation.y = turn; root.add(o); };
  // Its foot, with what plugs in at the sides, and where the warm air goes out along the back.
  for (const z of [-1, 1]) at(put(slab(box(w * 0.72, 0.16, 0.07), 0.035, 0.01), m.rubber), 0, 0, z * (d / 2 - 0.36));
  at(put(slab(box(w, d, [0.17, 0.17, 0.2, 0.2]), 0.19, 0.04), metal), 0, 0.03, 0);
  const port = (side: number, z: number, long: number, high: number): void => {
    at(put(slab(box(0.02, long, 0.004), high, 0), m.rubber), side * (w / 2 - 0.006), 0.125 - high / 2, z);
    // What the plug meets inside.
    if (high > 0.04) at(put(slab(box(0.02, long * 0.7, 0.002), high * 0.24, 0), m.steel), side * (w / 2 - 0.004), 0.125 - high * 0.12, z);
  };
  port(1, 1.72, 0.12, 0.1); // power
  port(1, 1.37, 0.3, 0.1); // a screen
  port(1, 1.0, 0.18, 0.055); // small USB
  port(1, 0.67, 0.27, 0.11); // large USB
  port(1, 0.36, 0.07, 0.07); // headphones
  port(-1, 1.5, 0.27, 0.11);
  port(-1, 1.14, 0.18, 0.055);
  port(-1, 0.84, 0.24, 0.03); // a card
  for (const s of [-1, 1]) for (let i = 0; i < 6; i++) {
    // Large mouths at the sides with two ribs in each, and a fine comb between them.
    const x = s * (1.16 + i * 0.245);
    at(put(slab(box(0.2, 0.02, 0), 0.095, 0), m.rubber), x, 0.075, d / 2 - 0.006);
    for (const k of [-1, 1]) at(put(slab(box(0.012, 0.02, 0), 0.095, 0), m.black), x + k * 0.034, 0.075, d / 2 - 0.003);
  }
  for (let i = 0; i < 34; i++) at(put(slab(box(0.026, 0.02, 0), 0.075, 0), m.rubber), (i - 16.5) * 0.06, 0.085, d / 2 - 0.006);
  for (let i = 0; i < 62; i++) at(put(slab(box(0.03, 0.05, 0), 0.001, 0), m.rubber), (i - 30.5) * 0.07, 0.2202, d / 2 - 0.09);
  for (const x of [-1, 1]) at(put(new CylinderGeometry(0.06, 0.06, HINGE.w, 16).rotateZ(Math.PI / 2), m.black), x * HINGE.x, LID.y - 0.02, LID.z);
  const keys = deck(m, d);
  keys.position.y = 0.2205;
  keys.rotation.y = Math.PI;
  root.add(keys);

  // The lid, from its hinge: its back with the stickers, its rim, its glass.
  const lid = own(new Group());
  lid.position.set(0, LID.y, LID.z);
  const deep = LID.deep;
  const mid = LID.past - deep / 2;
  const under = 0.235 - LID.y;
  lid.add(put(slab(sheet(w, deep, 0.07), LID.thick, 0.022), metal, 0, under, mid));
  for (const x of [-1, 1]) lid.add(put(slab(box(HINGE.w, HINGE.d + 0.06, 0.03), LID.thick - 0.012, 0.03), m.black, x * HINGE.x, under + 0.004, LID.past - HINGE.d / 2 + 0.005));
  const dark = stuff('--b3-glass', 0.4);
  dark.onBeforeCompile = (s) => void (s.fragmentShader = s.fragmentShader.replace('#include <lights_fragment_end>', HUSH));
  dark.customProgramCacheKey = () => 'hush';
  const facing = (o: Mesh): Mesh => { o.rotation.z = Math.PI; o.castShadow = false; return o; };
  const glass = facing(put(plate(sheet(w, deep, 0.05, 0.03), w, deep), dark, 0, under - 0.001, mid));
  // Its eye over the screen, the maker's name under it, and small pads that keep the lid off the keys.
  const eye = facing(put(plate(box(0.05, 0.05, 0.024), 0.05, 0.05), stuff('--b3-steel', 0.3, 1), 0, under - 0.002, SCREEN.z - SCREEN.h / 2 - 0.045));
  const chin = (SCREEN.z + SCREEN.h / 2 + LID.past) / 2;
  const name = facing(put(plate(box(0.62, 0.21, 0), 0.62, 0.21), new MeshStandardMaterial({ transparent: true, roughness: 0.35, metalness: 0.6, map: picture(496, 168, (c, W, H) => {
    c.fillStyle = css('--b3-grey');
    c.transform(1, 0, -0.22, 1, 14, 0);
    const wide = W * 0.86;
    letters(c, 'ASUS', W * 0.05, H * 0.08, (wide / widthOf('ASUS')) * 100);
  }) }), 0, under - 0.003, chin));
  for (const x of [-1, 1]) lid.add(put(slab(box(0.5, 0.035, 0.015), 0.012, 0.004), m.rubber, x * 1.0, under - 0.012, LID.past - 0.06), put(slab(box(0.4, 0.03, 0.014), 0.012, 0.004), m.rubber, x * 2.4, under - 0.012, SCREEN.z - SCREEN.h / 2 - 0.05));
  const px = 2048;
  const art = put(plate(sheet(w, deep, 0.05, 0.03), w, deep), new MeshStandardMaterial({ transparent: true, color: 0xcfcfcf, roughness: 0.78, map: picture(px, Math.round((px * deep) / w), stickers(w, deep)), polygonOffset: true, polygonOffsetFactor: -2 }), 0, t - LID.y + 0.0015, mid);
  art.castShadow = false;
  art.renderOrder = 1;
  lid.add(glass, eye, name, art);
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
