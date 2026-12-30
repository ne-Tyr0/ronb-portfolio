// The macropad's bodies, to be had side by side (choices.ts): what the nine keys stand on, where, and what else is on it to
// turn, roll and switch. Each fits on the ground THINGS.tools.size gives it.
import { CatmullRomCurve3, CylinderGeometry, Group, type Material, Mesh, MeshStandardMaterial, Path, Shape, TubeGeometry, Vector3 } from 'three';
import type { Cap, Coat } from './caps';
import type { Choices } from './choices';
import { KEYS, THINGS } from './layout.js';
import { box, css, grain, own, picture, plate, put, relief, rng, slab, stuff, tiled } from './make';
import { mono } from './print';

export type Act = 'next' | 'back' | 'flip';
/** What can be worked besides the keys: what it does, how it goes, and where it is touched. */
export interface Part { act: Act; o: Group; size: [number, number, number]; mid: [number, number, number] }
export interface Pad {
  body: Group;
  cap: Cap;
  /** Where each key stands. */
  at: readonly (readonly [x: number, z: number])[];
  coat(i: number, group: string): Coat;
  /** How much a row's caps lean, the far one first. */
  lean?: readonly number[];
  parts: Part[];
}
const { tray: TOP } = KEYS;
const [W] = THINGS.tools.size as [number, number, number];

// ---- What they are made with.
const black = (): Material => stuff('--b3-black', 0.8);
/** Its far face is the ground's: x right, z towards the visitor. */
const at2 = (x: number, z: number, w: number, h: number, r: number, s: Shape | Path = new Shape()): Shape => box(w, h, r, x, -z, s);
const holed = (outer: Shape, holes: readonly (readonly [x: number, z: number, w: number, h: number, r: number])[]): Shape => {
  for (const [x, z, w, h, r] of holes) outer.holes.push(at2(x, z, w, h, r, new Path()) as Path);
  return outer;
};
const screw = (g: Group, x: number, y: number, z: number, r = 0.05): void => {
  g.add(put(new CylinderGeometry(r, r, 0.016, 24), stuff('--b3-steel', 0.3, 0.95), x, y + 0.004, z));
  g.add(put(new CylinderGeometry(r * 0.52, r * 0.52, 0.003, 6), black(), x, y + 0.0135, z));
};
/** A round with this many teeth, seen from the end: what a finger grips. */
const toothed = (r: number, teeth: number, deep: number): Shape => {
  const s = new Shape();
  for (let i = 0; i < teeth * 4; i++) {
    const a = (i / (teeth * 4)) * Math.PI * 2;
    const far = i % 4 < 2 ? r : r - deep;
    i ? s.lineTo(far * Math.cos(a), far * Math.sin(a)) : s.moveTo(far * Math.cos(a), far * Math.sin(a));
  }
  s.closePath();
  return s;
};
/** Metal that was turned: the light on it runs out from its middle. */
let spun: MeshStandardMaterial | null = null;
const turned = (): MeshStandardMaterial => (spun ??= new MeshStandardMaterial({ roughness: 0.3, metalness: 0.75, map: picture(256, 256, (c, w) => {
  const g = c.createConicGradient(0.5, w / 2, w / 2);
  for (let i = 0; i <= 8; i++) g.addColorStop(i / 8, css(i % 2 ? '--b3-grey' : '--b3-white'));
  c.fillStyle = g;
  c.fillRect(0, 0, w, w);
  c.strokeStyle = css('--b3-black', 0.09);
  for (let r = 6; r < w / 2; r += 3) {
    c.beginPath();
    c.arc(w / 2, w / 2, r, 0, 7);
    c.stroke();
  }
}) }));
/** A knob: its side, its face, and a groove that says how far round it is. */
export function knob(x: number, z: number, r: number, side: Material, face: Material, notch: Material, y = TOP): Part {
  const [o, h] = [own(new Group()), 0.225];
  o.add(put(slab(toothed(r, Math.round(r * 150), r * 0.045), h - 0.02, 0.012, 1), side));
  o.add(put(slab(new Shape().absarc(0, 0, r * 0.93, 0, Math.PI * 2, false) as Shape, 0.03, 0.012, 40), side, 0, h - 0.032));
  o.add(put(plate(new Shape().absarc(0, 0, r * 0.87, 0, Math.PI * 2, false) as Shape, r * 1.74, r * 1.74, 40), face, 0, h - 0.0012));
  o.add(put(slab(box(r * 0.1, r * 0.62, r * 0.05), 0.004, 0), notch, 0, h - 0.003, -r * 0.46));
  o.position.set(x, y, z);
  return { act: 'next', o, size: [r * 2, 0.26, r * 2], mid: [x, y + 0.13, z] };
}
/** A roller lying across, sunk in as far as its axle. */
export function roller(x: number, z: number, long: number, r = 0.15, ink: Material = stuff('--b3-steel', 0.24, 1), y = TOP - 0.02): Part {
  const o = own(new Group());
  const m = put(slab(toothed(r, 26, 0.012), long, 0.014, 1), ink);
  // It was made standing: laid down, it turns about its own length.
  m.rotation.z = Math.PI / 2;
  m.position.x = long / 2;
  o.userData.lies = true;
  o.add(m);
  o.position.set(x, y, z);
  return { act: 'back', o, size: [long + 0.08, 0.3, r * 2 + 0.06], mid: [x, y + 0.05, z] };
}
/** A slide switch: what it slides in belongs to the body, its thumb goes from side to side. */
export function slide(g: Group, x: number, z: number, thumb: Material, y = TOP): Part {
  g.add(put(slab(box(SLIDE.w, 0.13, 0.065), 0.012, 0.004), black(), x, y - 0.004, z));
  const o = own(new Group());
  o.add(put(slab(box(0.15, 0.105, 0.045), 0.055, 0.014), thumb, 0, 0.008));
  for (const by of [-0.03, 0, 0.03]) o.add(put(slab(box(0.01, 0.07, 0.004), 0.006, 0), black(), by, 0.06));
  o.position.set(x, y, z);
  o.userData.mid = x;
  return { act: 'flip', o, size: [0.6, 0.2, 0.24], mid: [x, y + 0.06, z] };
}
/** How long the slot is, and how far from its middle the thumb stops. */
export const SLIDE = { w: 0.34, by: 0.09 };

/** All that is printed on a body, on one clear sheet: 1 is a unit of the bench, its middle 0. */
function ink(g: Group, w: number, h: number, y: number, paint: (c: CanvasRenderingContext2D) => void, z = 0): void {
  const k = 420;
  const o = new Mesh(plate(box(w, h, 0), w, h), new MeshStandardMaterial({ transparent: true, depthWrite: false, roughness: 0.7, map: picture(Math.round(w * k), Math.round(h * k), (c, W, H) => {
    c.translate(W / 2, H / 2);
    c.scale(k, k);
    paint(c);
  }) }));
  o.position.set(0, y + 0.0015, z);
  o.receiveShadow = true;
  g.add(o);
}
const word = (c: CanvasRenderingContext2D, s: string, x: number, z: number, n = 0.062, to: CanvasTextAlign = 'center'): void => {
  c.save();
  // Letters are set in whole pixels, so they are set large and drawn small.
  c.translate(x, z);
  c.scale(0.01, 0.01);
  c.font = mono(n * 100, 700);
  c.letterSpacing = `${n * 6}px`;
  c.textAlign = to;
  c.textBaseline = 'middle';
  c.fillText(s, 0, 0);
  c.restore();
};
const pluses = (c: CanvasRenderingContext2D, x: number, z: number, across: number, down: number, by = 0.075): void => {
  for (let i = 0; i < across; i++) for (let j = 0; j < down; j++) {
    const [u, v] = [x + (i - (across - 1) / 2) * by, z + (j - (down - 1) / 2) * by];
    c.fillRect(u - 0.016, v - 0.004, 0.032, 0.008);
    c.fillRect(u - 0.004, v - 0.016, 0.008, 0.032);
  }
};
/** Drawn in squares: # is one. */
const squares = (c: CanvasRenderingContext2D, rows: readonly string[], x: number, z: number, by: number): void =>
  rows.forEach((row, j) => [...row].forEach((v, i) => v === '#' && c.fillRect(x + (i - row.length / 2) * by, z + (j - rows.length / 2) * by, by * 1.02, by * 1.02)));
const RA = ['####...###.', '#..##.##.##', '#..##.##.##', '####..#####', '#.##..##.##', '#..##.##.##', '#..##.##.##'];
/** What the switch says on either side of it. */
const sides = (c: CanvasRenderingContext2D, x: number, z: number): void => {
  word(c, 'NAMES', x - SLIDE.w / 2 - 0.04, z, 0.056, 'right');
  word(c, 'LOGOS', x + SLIDE.w / 2 + 0.05, z, 0.056, 'left');
};

/** Under the switch that has no cap: what will be learnt next. */
const next = (c: CanvasRenderingContext2D, x: number, z: number, n = 0.05): void => word(c, 'PYGAME: NEXT', x, z, n);

/** A flat dark plate in a smoky case: a roller and a knob at its far corners, the keys let into it. */
function flat(): Pad {
  const g = new Group();
  const p = 0.52;
  const [c0, c1, c2, c3] = [-1.5 * p, -0.5 * p, 0.5 * p, 1.5 * p];
  const at = [[c1, c0], [c2, c0], ...[c0, c1, c2, c3].map((x) => [x, c1]), ...[c0, c1, c2].map((x) => [x, c2])] as [number, number][];
  const smoke = stuff('--b3-grey', 0.28, 0, { transparent: true, opacity: 0.62 });
  g.add(put(slab(box(W - 0.1, W - 0.1, 0.2), 0.06, 0.02), stuff('--b3-rubber', 0.9)));
  g.add(put(slab(box(W, W, 0.24), 0.13, 0.05, 14), smoke, 0, 0.025));
  g.add(put(slab(box(W - 0.2, W - 0.2, 0.14), 0.03, 0), black(), 0, 0.075));
  const holes = at.map(([x, z]) => [x, z, 0.488, 0.488, 0.075] as const);
  g.add(put(slab(holed(box(W - 0.14, W - 0.14, 0.17), [...holes, [c0, c0, 0.45, 0.36, 0.05]]), TOP - 0.1, 0.012), stuff('--b3-satin', 0.55, 0.3), 0, 0.1));
  for (const x of [-1, 1]) for (const z of [-1, 1]) screw(g, x * 1.0, TOP, z * 1.0);
  ink(g, W - 0.14, W - 0.14, TOP, (c) => {
    c.fillStyle = css('--print-paper', 0.9);
    squares(c, RA, c3, c2 - 0.03, 0.026);
    next(c, c2, c2 + 0.305);
    pluses(c, c0 + 0.02, c3 + 0.02, 5, 3);
    sides(c, 0.42, c3 + 0.02);
  });
  return {
    body: g,
    cap: { foot: 0.465, top: 0.42, h: 0.17, round: 0.07, hollow: 0.028 },
    at,
    coat: () => ({ ground: '--b3-satin', ink: '--print-paper' }),
    parts: [roller(c0, c0, 0.4), knob(c3, c0, 0.225, stuff('--b3-steel', 0.34, 0.9), turned(), black()), slide(g, 0.42, c3 + 0.02, stuff('--b3-steel', 0.35, 0.9))],
  };
}

/** Shot with fine grit: a case that does not shine. */
const gritty = (name: string): MeshStandardMaterial => stuff(name, 0.72, 0, { normalMap: tiled(relief(128, 128, (c, w, h) => grain(c, w, h, 7, 150), 0.9), 2.6) });
/** The board inside, seen through a smoky window let into the case: its tracks, its chip, what else is on it, its socket. */
function window3(g: Group, x: number, z: number, w: number, h: number, seed = 5): void {
  const r = rng(seed);
  const floor = TOP - 0.085;
  g.add(put(plate(box(w, h, 0.03), w, h), new MeshStandardMaterial({ roughness: 0.5, map: picture(Math.round(w * 420), Math.round(h * 420), (c, W, H) => {
    c.fillStyle = css('--b3-pcb');
    c.fillRect(0, 0, W, H);
    // Tracks run straight, then slant, then straight again.
    c.strokeStyle = css('--b3-wire-blue');
    c.lineWidth = 3;
    for (let i = 0; i < 26; i++) {
      const [y, by, from, long] = [r() * H, (r() - 0.5) * H * 0.5, r() * W, W * (0.12 + r() * 0.3)];
      c.beginPath();
      c.moveTo(from - long, y);
      c.lineTo(from, y);
      c.lineTo(from + Math.abs(by), y + by);
      c.lineTo(from + Math.abs(by) + long, y + by);
      c.stroke();
    }
    c.fillStyle = css('--b3-pin');
    for (let i = 0; i < 34; i++) {
      c.beginPath();
      c.arc(r() * W, r() * H, 3.4, 0, 7);
      c.fill();
    }
  }) }), x, floor, z));
  const dark = stuff('--b3-glass', 0.4);
  const tin = stuff('--b3-steel', 0.3, 0.9);
  g.add(put(slab(box(0.2, 0.2, 0.008), 0.03, 0.005), dark, x - w * 0.12, floor, z));
  for (let i = -3; i <= 3; i++) for (const s of [-1, 1]) {
    g.add(put(slab(box(0.012, 0.03, 0), 0.01, 0), tin, x - w * 0.12 + i * 0.026, floor, z + s * 0.112));
    g.add(put(slab(box(0.03, 0.012, 0), 0.01, 0), tin, x - w * 0.12 + s * 0.112, floor, z + i * 0.026));
  }
  g.add(put(slab(box(0.15, 0.1, 0.03), 0.05, 0.012), tin, x + w / 2 - 0.13, floor, z - h / 2 + 0.07));
  g.add(put(slab(box(0.11, 0.05, 0.02), 0.03, 0.008), tin, x + w * 0.16, floor, z + h * 0.24));
  for (let i = 0; i < 9; i++) g.add(put(slab(box(0.034, 0.018, 0.002), 0.014, 0.002), i % 3 ? stuff('--b3-cork', 0.6) : dark, x - w * 0.42 + (i % 3) * 0.05, floor, z - h * 0.3 + Math.floor(i / 3) * h * 0.28));
  const lamp = put(slab(box(0.03, 0.02, 0.003), 0.014, 0.002), stuff('--b3-led', 0.4, 0, { emissive: 0xff2010, emissiveIntensity: 1.6 }), x + w * 0.34, floor, z + h * 0.18);
  g.add(lamp);
  const pane = put(slab(box(w + 0.03, h + 0.03, 0.05), 0.024, 0.01), stuff('--b3-glass', 0.08, 0, { transparent: true, opacity: 0.42, depthWrite: false }), x, TOP - 0.022, z);
  pane.castShadow = false;
  g.add(pane);
}
/** A black case like a small instrument's, taller than it is wide: a window on to its board, two knobs, and caps cut to the
 * finger's reach, each row leaning its own way. */
function tall(): Pad {
  const g = new Group();
  const [w, p, first] = [1.74, 0.5, -0.27];
  const at = Array.from({ length: 9 }, (_, i) => [((i % 3) - 1) * p, first + Math.floor(i / 3) * p] as [number, number]);
  const foot = z3(at);
  g.add(put(slab(box(w - 0.08, W - 0.08, 0.12), 0.05, 0.015), stuff('--b3-rubber', 0.9)));
  g.add(put(slab(box(w - 0.12, W - 0.12, 0.08), 0.03, 0), black(), 0, 0.07));
  const [ww, wh, wx, wz] = [0.82, 0.4, -0.34, -0.83];
  const rim = holed(box(w, W, 0.11), [[0, first + p, p * 3 + 0.03, p * 3 + 0.03, 0.05], [wx, wz, ww, wh, 0.045]]);
  g.add(put(slab(rim, TOP - 0.035, 0.035), gritty('--b3-satin'), 0, 0.035));
  window3(g, wx, wz, ww, wh);
  for (const x of [-1, 1]) for (const z of [-1, 1]) screw(g, x * (w / 2 - 0.075), TOP, z * (W / 2 - 0.065), 0.034);
  ink(g, w, W, TOP, (c) => {
    c.fillStyle = css('--print-paper', 0.85);
    sides(c, -0.34, foot);
    for (let i = 0; i < 9; i++) for (const x of [0.29, 0.62]) {
      const a = ((i / 8) * 1.5 + 0.75) * Math.PI;
      c.beginPath();
      c.arc(x + 0.193 * Math.cos(a), wz + 0.193 * Math.sin(a), 0.006, 0, 7);
      c.fill();
    }
    next(c, 0.5, foot, 0.044);
  });
  const metal = stuff('--b3-steel', 0.32, 0.9);
  const back = knob(0.29, wz, 0.15, metal, turned(), black());
  return {
    body: g,
    cap: { foot: 0.47, top: 0.345, h: 0.215, round: 0.07, hollow: 0.03 },
    at,
    lean: [0.05, 0, -0.045],
    coat: () => ({ ground: '--b3-satin', ink: '--print-paper' }),
    parts: [{ ...back, act: 'back' }, knob(0.62, wz, 0.15, metal, turned(), black()), slide(g, -0.34, foot, metal)],
  };
}
/** The strip left under the last row of keys. */
const z3 = (at: readonly (readonly [number, number])[]): number => (Math.max(...at.map(([, z]) => z)) + 0.25 + W / 2) / 2;

/** A caps' colour one sees the switch through. */
const clear = (ground: string): Coat => ({ ground, ink: '--print-paper', solid: 0.5 });

/** A chunky white one to carry about: a steel handle, two ridged knobs, a speaker, and clear coloured caps for what the site
 * is built with. */
function toy(): Pad {
  const g = new Group();
  const [p, h, mid, first] = [0.52, 1.94, 0.18, -0.265];
  const at = Array.from({ length: 9 }, (_, i) => [first + (i % 3) * p, -0.43 + Math.floor(i / 3) * p] as [number, number]);
  const white = stuff('--b3-white', 0.42);
  const [orange, sky] = [stuff('--bead-orange', 0.4), stuff('--bead-sky', 0.4)];
  const [left, low] = [-0.83, 0.985];
  g.add(put(slab(box(W - 0.14, h - 0.14, 0.14), 0.05, 0.015), stuff('--b3-rubber', 0.9), 0, 0, mid));
  g.add(put(slab(box(W - 0.2, h - 0.2, 0.14), 0.04, 0), black(), 0, 0.07, mid));
  // Its speaker: small holes, set like a honeycomb.
  for (let r = 0; r < 5; r++) for (let i = 0; i < 5 - (r % 2); i++) g.add(put(new CylinderGeometry(0.02, 0.02, 0.002, 16), black(), left + (i - 2 + (r % 2) / 2) * 0.075, TOP + 0.0005, 0.53 + r * 0.065));
  const rim = holed(at2(0, mid, W, h, 0.2), [[first + p, -0.43 + p, p * 3 - 0.02, p * 3 - 0.02, 0.1]]);
  g.add(put(slab(rim, TOP - 0.03, 0.03, 14), white, 0, 0.03));
  // The handle: a bent rod that comes out of its far side and lies there.
  const [far, reach] = [-0.79, W / 2 - 0.24];
  const rod = new CatmullRomCurve3([[-reach, far + 0.08], [-reach, far - 0.08], [-reach + 0.02, far - 0.19], [-reach + 0.12, far - 0.27], [0, far - 0.27], [reach - 0.12, far - 0.27], [reach - 0.02, far - 0.19], [reach, far - 0.08], [reach, far + 0.08]].map(([x, z]) => new Vector3(x, 0.125, z)), false, 'centripetal');
  g.add(put(new TubeGeometry(rod, 90, 0.045, 14), stuff('--b3-steel', 0.22, 0.95)));
  for (const x of [-reach, reach]) g.add(put(new CylinderGeometry(0.075, 0.075, 0.05, 28).rotateX(Math.PI / 2), black(), x, 0.125, far - 0.01));
  g.add(put(slab(box(0.78, 0.17, 0.085), 0.012, 0.005), orange, 0.72, TOP - 0.003, low));
  g.add(put(slab(box(0.5, 0.17, 0.03), 0.01, 0.004), stuff('--b3-steel', 0.4, 0.8), -0.24, TOP - 0.003, low));
  for (const x of [-0.45, -0.03]) screw(g, x, TOP + 0.006, low, 0.022);
  ink(g, W, h, TOP + 0.0085, (c) => {
    c.translate(0, -mid);
    c.fillStyle = css('--b3-black');
    next(c, -0.24, low, 0.045);
    word(c, 'NAMES', 0.445, low, 0.042);
    word(c, 'LOGOS', 1.0, low, 0.042);
  }, mid);
  ink(g, W, h, TOP, (c) => {
    c.translate(0, -mid);
    c.fillStyle = css('--b3-black');
    word(c, 'BACK', left, -0.66, 0.046);
    word(c, 'NEXT', left, 0.31, 0.046);
    squares(c, RA, left, low, 0.017);
  }, mid);
  const dot = stuff('--b3-white', 0.5);
  return {
    body: g,
    cap: { foot: 0.485, top: 0.4, h: 0.2, round: 0.11, hollow: -0.022 },
    at,
    coat: (i) => [clear('--bead-sky'), clear('--b3-wire-green'), clear('--bead-orange')][i] ?? { ground: '--b3-white', ink: '--b3-black' },
    parts: [{ ...knob(left, -0.43, 0.17, sky, sky, dot), act: 'back' }, knob(left, 0.08, 0.17, stuff('--bead-yellow', 0.4), stuff('--bead-yellow', 0.4), black()), slide(g, 0.72, low, white, TOP + 0.009)],
  };
}

/** What is best of all three: the plate and its smoky case, the window, the turned knob, the clear colours. */
function mixed(): Pad {
  const g = new Group();
  const p = 0.51;
  const at = Array.from({ length: 9 }, (_, i) => [-0.72 + (i % 3) * p, -0.28 + Math.floor(i / 3) * p] as [number, number]);
  const side = 0.8;
  g.add(put(slab(box(W - 0.1, W - 0.1, 0.2), 0.06, 0.02), stuff('--b3-rubber', 0.9)));
  g.add(put(slab(box(W, W, 0.24), 0.13, 0.05, 14), stuff('--b3-grey', 0.28, 0, { transparent: true, opacity: 0.62 }), 0, 0.025));
  g.add(put(slab(box(W - 0.2, W - 0.2, 0.14), 0.03, 0), black(), 0, 0.075));
  const [ww, wh, wx, wz] = [1.32, 0.42, -0.36, -0.77];
  const holes = at.map(([x, z]) => [x, z, 0.488, 0.488, 0.075] as const);
  g.add(put(slab(holed(box(W - 0.14, W - 0.14, 0.17), [...holes, [wx, wz, ww, wh, 0.05], [side, -0.12, 0.45, 0.36, 0.05]]), TOP - 0.1, 0.012), stuff('--b3-satin', 0.55, 0.3), 0, 0.1));
  window3(g, wx, wz, ww, wh, 9);
  for (const x of [-1, 1]) for (const z of [-1, 1]) screw(g, x * 1.02, TOP, z * 1.02, 0.034);
  ink(g, W - 0.14, W - 0.14, TOP, (c) => {
    c.fillStyle = css('--print-paper', 0.9);
    word(c, 'NAMES', side, 0.23, 0.05);
    word(c, 'LOGOS', side, 0.52, 0.05);
    squares(c, RA, side, 0.76, 0.022);
  });
  ink(g, W - 0.14, W - 0.14, TOP, (c) => {
    c.fillStyle = css('--print-paper', 0.9);
    next(c, 0.3, 1.032, 0.036);
  });
  return {
    body: g,
    cap: { foot: 0.465, top: 0.42, h: 0.17, round: 0.07, hollow: 0.028 },
    at,
    coat: (i) => [clear('--bead-sky'), clear('--b3-wire-green'), clear('--bead-orange')][i] ?? { ground: '--b3-satin', ink: '--print-paper' },
    parts: [roller(side, -0.12, 0.4), knob(side, wz, 0.21, stuff('--b3-steel', 0.34, 0.9), turned(), black()), slide(g, side, 0.375, stuff('--bead-orange', 0.4))],
  };
}

export const PADS: Readonly<Record<Choices['pad'], () => Pad>> = { plate: flat, tall, toy, mix: mixed };
