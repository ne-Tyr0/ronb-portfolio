// The bench: where the arm stands and where each thing lies, on a wide screen and on an upright phone. Plain JavaScript,
// so the engine's own check (scripts/engine-check.mjs) reads the same numbers. A unit is 5 cm: the cube is 5.7 cm, the
// phone (an iPhone 13 mini) 6.42 by 13.15, the pass 7.8 by 11.5, the mat 80 by 46. The bench is level at
// y 0; x goes right, z comes towards you. A flat thing lies face up (its y), its top away from you (its -z).
/** @typedef {'console'|'phone'|'card'|'folder'|'laptop'|'tools'} Kind */

/** @param {number} deg */
const rad = (deg) => (deg * Math.PI) / 180;
/** @param {number[]} axis @param {number} a @returns {number[]} */
const about = (axis, a) => [...axis.map((v) => v * Math.sin(a / 2)), Math.cos(a / 2)];
/** @param {number[]} a @param {number[]} b @returns {number[]} */
export const mul = (a, b) => {
  const [ax, ay, az, aw] = /** @type {[number, number, number, number]} */ (a);
  const [bx, by, bz, bw] = /** @type {[number, number, number, number]} */ (b);
  return [aw * bx + ax * bw + ay * bz - az * by, aw * by - ax * bz + ay * bw + az * bx, aw * bz + ax * by - ay * bx + az * bw, aw * bw - ax * bx - ay * by - az * bz];
};
/** Lying or standing, turned this many degrees to the left. @param {number} deg */
export const turned = (deg) => about([0, 1, 0], rad(deg));

/** The arm's bones: the shoulder's height and how far before the base it stands, the upper arm, how far the forearm runs over
 * the elbow, the forearm, and from the wrist to between the fingers' pads. */
export const ARM = { h: 2.5, a: 0.75, l1: 4.9, e: 0.6, l2: 4.35, d: 2.3 };
/** Its fingers: where the first bone turns (along the claw, out from its middle), that bone, then on to the pad's middle and
 * in to its face. The second bone stays level with the claw, so the pads close flat. */
export const HAND = { x: 1.12, y: 0.5, l: 1, tip: 0.36, pad: 0.16 };
/** How far a finger's first bone leans out for the pads to stand this far from the middle. @param {number} half */
export const lean = (half) => Math.asin(Math.max(-0.9, Math.min(0.97, (half - HAND.y + HAND.pad) / HAND.l)));
/** The pads' own middle is not always the claw's: the wider they stand, the shorter the hand. @param {number} half */
const short = (half) => ARM.d - (HAND.x + HAND.l * Math.cos(lean(half)) + HAND.tip);

// The hand on a thing with a face: over its far end, along it, dipping a little to it, so held up it hangs from the hand with
// nothing across it. x is the way the hand points, y the way its fingers open.
/** @param {number} z how far down the thing it holds @param {number} y @param {number} dip */
const flat = (z, y, dip) => ({ p: [0, y, z], q: mul(about([0, 1, 0], rad(-90)), about([0, 0, 1], rad(-dip))) });
/** The fingers open level: the hand's own roll is a quarter turn, as y is up out of facing(). @param {{p:number[],q:number[]}} g */
const level = (g) => ({ p: g.p, q: mul(g.q, about([1, 0, 0], rad(-90))) });
/** The pads' middle on that spot, whatever the hand's opening. @param {{p:number[],q:number[]}} g @param {number} half */
const pads = (g, half) => {
  const { p, q } = level(g);
  const [x, y, z, w] = /** @type {[number, number, number, number]} */ (q);
  const s = short(half);
  const way = [1 - 2 * (y * y + z * z), 2 * (x * y + w * z), 2 * (x * z - w * y)];
  return { p: p.map((v, i) => v + (way[i] ?? 0) * s), q };
};
/** Each thing: its size (across, thick or tall, down), and, if the arm carries it, how it is gripped, half its width there. */
/** @type {Record<Kind, { size: number[], grip?: {p:number[],q:number[]}, half: number }>} */
export const THINGS = {
  console: { size: [2.1, 0.46, 2.68], grip: pads(flat(-0.98, 0.23, 10), 1.05), half: 1.05 },
  phone: { size: [1.284, 0.153, 2.63], half: 0 },
  card: { size: [1.55, 0.1, 2.3], half: 0 },
  folder: { size: [5.6, 0.24, 3.7], half: 0 },
  // An ASUS Vivobook 16 (X1605VA), shut: 35.87 by 24.95 cm and 1.99 high, on its clip-on stands folded flat.
  laptop: { size: [7.17, 0.44, 4.99], half: 0 },
  tools: { size: [1.95, 0.014, 3.9], half: 0 },
};
/** What only lies about (desk.ts, jars.ts), at its real size, across, high and down: a glass 10 cm high on a coaster 10.5
 * across; a jar 3.9 cm across and 6 high.
 * @type {Record<'matcha'|'jar', number[]>} */
export const LOOSE = { matcha: [2.1, 2.1, 2.1], jar: [0.76, 1.17, 0.76] };
/** A jar, from the middle of its foot: half as wide as it is inside, its floor, how far up the beads may go, half the foot it
 * rocks on; and how large a bead is (8 mm). */
export const JAR = { r: 0.33, floor: 0.05, top: 0.86, foot: 0.34, bead: 0.16 };
/** The owner's two packs of beads: the year on each, and how many of each colour (tokens.css), counted from their photos.
 * @type {{ kind: 'beads2025'|'beads2026', year: number, beads: [string, number][] }[]} */
export const JARS = [
  { kind: 'beads2025', year: 2025, beads: [['--bead-sky', 10], ['--bead-yellow', 6], ['--bead-orange', 5], ['--bead-green', 4], ['--bead-red', 4], ['--bead-white', 3], ['--bead-pink', 3], ['--bead-magenta', 2], ['--bead-purple', 2]] },
  { kind: 'beads2026', year: 2026, beads: [['--bead-green', 14], ['--bead-yellow', 11], ['--bead-mist', 9], ['--bead-blush', 6], ['--bead-magenta', 3], ['--bead-orange', 3], ['--bead-purple', 2], ['--bead-red', 1]] },
];
/** The pencil (things.ts, extras): its middle on the cloth, x and z, and its turn in radians; its length and how thick. */
export const PENCIL = { wide: [-2.42, 6.1, 1.68], tall: [-4.5, 12.4, 1.5], long: 3.5, thick: 0.148 };
/** How far over the pass' top its hook is. */
export const HOOK = 0.3;
/** The foot of a dock: a thing leaning in one stands this far off the ground, its near edge in a lip this deep. */
export const DOCK = { up: 0.12, lip: 0.2 };

/** The mat, a cloth on the felt: its middle, how wide and deep, how thick. */
/** @type {Record<'wide'|'tall', { x: number, z: number, w: number, h: number }>} */
export const MATS = { wide: { x: 0, z: 3.4, w: 16, h: 9.2 }, tall: { x: 0, z: 6.4, w: 10.4, h: 16 } };
export const CLOTH = 0.036;
/** On the cloth, a thing stands that much higher than on the felt. @param {number} x @param {number} z */
export const under = (x, z, which = whichMat) => { const m = MATS[which]; return Math.abs(x - m.x) < m.w / 2 && Math.abs(z - m.z) < m.h / 2 ? CLOTH : 0; };
/** @type {'wide'|'tall'} */
let whichMat = 'wide';
/** Which of the two is laid out now. @param {'wide'|'tall'} w */
export const lay = (w) => { whichMat = w; };

/** lean: in a dock, its far end up this many degrees; up: on something else, this high; on: leaning against that. @typedef {{ kind: Kind, x: number, z: number, turn: number, lean?: number, up?: number, on?: Kind }} Place */
/** jar: which of the two. @typedef {{ kind: 'matcha'|'jar', x: number, z: number, turn: number, jar?: number }} Loose */
/** What stands for the owner's blog, each opening where it stands (moves.js says how).
 * @typedef {{ kind: 'cards'|'tape'|'printer'|'journal', x: number, z: number, turn: number }} Keep */
/** How large they are, shut: across, high, deep. @type {Record<Keep['kind'], [number, number, number]>} */
export const KEEPS = { cards: [2.2, 1.65, 2.15], tape: [1.95, 0.56, 2.6], printer: [1.6, 1.46, 1.86], journal: [2.3, 1.22, 3.1] };
/** How far a thing leaning on another is tipped, in radians: its right edge on the mat, its left up on the other's lid. As much
 * as clears the lid wherever it is over it, and no more. @param {Place} p @returns {number} */
export function tip(p) {
  const on = Object.values(LAYOUTS).find((l) => l.stay.includes(p))?.stay.find((o) => o.kind === p.on);
  if (!on) return 0;
  const [w = 0, , d = 0] = THINGS[p.kind].size;
  const [W = 0, H = 0, D = 0] = THINGS[on.kind].size;
  const [a, b] = [rad(p.turn), rad(on.turn)];
  let most = 0;
  for (let i = 0; i <= 40; i++) for (const [u, v] of [[W / 2, (i / 40 - 0.5) * D], [(i / 40 - 0.5) * W, D / 2], [(i / 40 - 0.5) * W, -D / 2]]) {
    const [x, z] = [on.x + (u ?? 0) * Math.cos(b) + (v ?? 0) * Math.sin(b) - p.x, on.z - (u ?? 0) * Math.sin(b) + (v ?? 0) * Math.cos(b) - p.z];
    const [r, s] = [w / 2 - (x * Math.cos(a) - z * Math.sin(a)), x * Math.sin(a) + z * Math.cos(a)];
    if (r > 0.3 && r < w && Math.abs(s) < d / 2) most = Math.max(most, Math.atan2(H + 0.004, r));
  }
  return most;
}
/** Where a thing is when nobody has it. @param {Place} p @returns {{ p: number[], q: number[] }} */
export function laid(p) {
  const a = p.lean ?? 0;
  if (p.on) {
    const t = tip(p);
    return { p: [p.x, CLOTH + ((THINGS[p.kind].size[0] ?? 0) / 2) * Math.sin(t), p.z], q: mul(turned(p.turn), about([0, 0, 1], -t)) };
  }
  const half = (THINGS[p.kind].size[2] ?? 0) / 2;
  return { p: [p.x, under(p.x, p.z) + (p.up ?? 0) + (a ? half * Math.sin(rad(a)) + DOCK.up : 0), p.z], q: a ? mul(turned(p.turn), about([1, 0, 0], rad(a))) : turned(p.turn) };
}
/** wide and tall: the arm's foot and where it may point (its turn in radians, how far out), Cael's place and turn, how near
 * the free arm may come to Cael; the things the arm carries, those that stay (read where they lie); where a thing is held up. */
export const LAYOUTS = {
  wide: {
    base: [-5.2, 0, -3.4],
    room: [-2.1, 0.45, 8.8],
    cael: { x: 5.2, z: -3.2, turn: -24 },
    shy: 3.2,
    /** @type {Place[]} */
    places: [
      { kind: 'console', x: -6.75, z: 1.2, turn: 16, lean: 40 },
    ],
    /** @type {Place[]} */
    stay: [
      { kind: 'laptop', x: -1.4, z: 1.35, turn: -5 },
      // Over the lid's one corner with nothing on it.
      { kind: 'folder', x: 4.3, z: 4.95, turn: -6, on: 'laptop' },
      { kind: 'card', x: -6.3, z: 6.3, turn: -8 },
      { kind: 'tools', x: -1, z: 6.02, turn: 6 },
      { kind: 'phone', x: -0.96, z: 6.17, turn: 3, up: 0.016 },
    ],
    /** @type {number[][]} */
    sling: [[-0.3, -1.75], [-0.62, -2.35], [-0.2, -2.95], [0.55, -2.9], [1.05, -2.4], [0.85, -1.85], [0.2, -1.95], [-0.35, -2.5], [0.15, -3.15], [0.95, -2.75], [0.7, -2.1], [0.15, -1.65]],
    show: { x: -0.6, y: 4.4, z: 1.9 },
    /** Where the hand that has the pass may go: x from and to, z from and to. */
    pull: [-7.4, -6.2, 6.1, 7.2],
    /** Where the folder lies when it has slipped off, and how high it is carried; where the phone waits for the list. */
    slid: { x: 5.1, z: 3.1, turn: 1.5, lift: 0.56 },
    off: { x: -4.05, z: 6.2, turn: 7 },
    /** @type {Loose[]} */
    loose: [
      { kind: 'matcha', x: 6.95, z: -0.13, turn: -4 },
      { kind: 'jar', jar: 0, x: 3.05, z: -0.3, turn: 6 },
      { kind: 'jar', jar: 1, x: 4.1, z: -0.52, turn: -9 },
    ],
    /** @type {Keep[]} */
    keeps: [
      { kind: 'cards', x: -1.35, z: -3.95, turn: 3 },
      { kind: 'tape', x: 9, z: 1.9, turn: -5 },
      { kind: 'printer', x: -9.15, z: 1.3, turn: 9 },
      { kind: 'journal', x: 1.2, z: -3.65, turn: -4 },
    ],
  },
  tall: {
    base: [-2.9, 0, -5.9],
    room: [-2.0, -0.35, 8.4],
    cael: { x: 2.7, z: -6.1, turn: -17 },
    shy: 3.0,
    /** @type {Place[]} */
    places: [
      { kind: 'console', x: -3.35, z: 0, turn: 10, lean: 40 },
    ],
    /** @type {Place[]} */
    stay: [
      { kind: 'laptop', x: -1.4, z: 4.3, turn: -4 },
      { kind: 'folder', x: 1.9, z: 7.6, turn: 4, on: 'laptop' },
      { kind: 'card', x: 3.5, z: 0.6, turn: -6 },
      { kind: 'tools', x: 4.1, z: 11.6, turn: -3 },
      { kind: 'phone', x: 4.06, z: 11.75, turn: 2, up: 0.016 },
    ],
    /** @type {number[][]} */
    sling: [[-0.3, -1.75], [-0.62, -2.35], [-0.2, -2.95], [0.55, -2.9], [1.05, -2.4], [0.85, -1.85], [0.2, -1.95], [-0.35, -2.5], [0.15, -3.15], [0.95, -2.75], [0.7, -2.1], [0.15, -1.65]],
    show: { x: 0, y: 4.3, z: 2.4 },
    pull: [3.45, 4.6, -1.15, -0.65],
    slid: { x: 0, z: 9.12, turn: 1, lift: 1.1 },
    off: { x: 1.9, z: 11.8, turn: 6 },
    /** @type {Loose[]} */
    loose: [
      { kind: 'matcha', x: -4.1, z: 9.58, turn: 3 },
      { kind: 'jar', jar: 0, x: -4.35, z: 7.15, turn: 8 },
      { kind: 'jar', jar: 1, x: -3.35, z: 7.32, turn: -5 },
    ],
    /** @type {Keep[]} */
    keeps: [
      { kind: 'cards', x: -1.12, z: -2.95, turn: 4 },
      { kind: 'tape', x: 3.94, z: 3.95, turn: -5 },
      { kind: 'printer', x: 1.16, z: -3.3, turn: -3 },
      { kind: 'journal', x: 1.225, z: 0.1, turn: 4 },
    ],
  },
};
/** The sling's loop as it first lies, from the pass' hook round to it again (from the pass, in its own place: x, z), and what
 * stands about that it goes round: x, how thick, z. @param {'wide'|'tall'} which @returns {number[]} */
export function packSling(which) {
  lay(which);
  const l = LAYOUTS[which];
  const at = /** @type {Place} */ (l.stay.find((p) => p.kind === 'card'));
  const r = laid(at);
  const [w, , h] = /** @type {[number, number, number]} */ (THINGS.card.size);
  const a = rad(at.turn);
  const way = l.sling.flatMap(([x = 0, z = 0]) => [at.x + x * Math.cos(a) + z * Math.sin(a), at.z - x * Math.sin(a) + z * Math.cos(a)]);
  const posts = [[l.base[0] ?? 0, 2.05, l.base[2] ?? 0], ...l.places.map((p) => [p.x, (THINGS[p.kind].size[0] ?? 0) * (p.lean ? 0.62 : 0.6) + 0.1, p.z]), ...l.loose.map((p) => [p.x, p.kind === 'jar' ? 0.5 : 1.15, p.z])];
  return [...r.p, ...r.q, w, h, HOOK, CLOTH + 0.02, l.sling.length, ...way, posts.length, ...posts.flat()];
}
/** Where the hand that swings the pass may be, near where it is asked to: the card hangs from it, so the nearer the folder,
 * the higher it goes over it. @param {'wide'|'tall'} which @param {number} x @param {number} y @param {number} z @returns {[number, number, number]} */
export function swing(which, x, y, z) {
  const l = LAYOUTS[which];
  const [a = 0, b = 0, c = 0, d = 0] = l.pull;
  const [u, w] = [Math.max(a, Math.min(b, x)), Math.max(c, Math.min(d, z))];
  const all = [...l.stay.filter((p) => p.kind !== 'card').map((p) => ({ x: p.x, z: p.z, size: THINGS[p.kind].size })), ...l.loose.map((p) => ({ x: p.x, z: p.z, size: /** @type {number[]} */ (LOOSE[p.kind]) }))];
  const off = Math.min(...all.map((o) => Math.hypot(Math.max(0, Math.abs(u - o.x) - (o.size[0] ?? 0) / 2), Math.max(0, Math.abs(w - o.z) - (o.size[2] ?? 0) / 2))));
  const t = Math.max(0, Math.min(1, (3.4 - off) / 2));
  const up = 1.3 + 2.5 * t * t * (3 - 2 * t);
  return [u, Math.max(up, Math.min(6.2, y)), w];
}
/** How steeply the camera looks down on what is held up, degrees. */
export const LOOK = 24;
/** A thing held up to the visitor: square to the eye.
 * @param {{x:number,y:number,z:number}} at @returns {{p:number[],q:number[]}} */
export const shown = (at) => ({ p: [at.x, at.y, at.z], q: about([1, 0, 0], rad(90 - LOOK)) });
/** What the engine is told, in its order (engine/src/lib.rs, setup). @param {'wide'|'tall'} which @returns {number[]} */
export function pack(which) {
  lay(which);
  const l = LAYOUTS[which];
  const out = [...l.base, ARM.h, ARM.a, ARM.l1, ARM.e, ARM.l2, ARM.d, ...l.room, l.cael.x, l.shy, l.cael.z, l.places.length];
  for (const p of l.places) {
    const t = THINGS[p.kind];
    const grip = t.grip ?? { p: [0, 0, 0], q: [0, 0, 0, 1] };
    const s = shown(l.show);
    const r = laid(p);
    out.push(...r.p, ...r.q, ...grip.p, ...grip.q, t.half, ...s.p, ...s.q, (t.size[2] ?? 0) * Math.sin(rad(p.lean ?? 0)) + (t.size[1] ?? 0), 0);
  }
  out.push(l.keeps.length, ...l.keeps.flatMap((k) => [k.x, KEEPS[k.kind][1], k.z]));
  return out;
}
