// The bench: where each thing lies, on a wide screen and on an upright phone. Plain JavaScript,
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

/** Each thing: its size (across, thick or tall, down). @type {Record<Kind, { size: number[] }>} */
export const THINGS = {
  console: { size: [2.1, 0.46, 2.68] },
  phone: { size: [1.284, 0.153, 2.63] },
  card: { size: [1.55, 0.1, 2.3] },
  folder: { size: [5.6, 0.24, 3.7] },
  // An ASUS Vivobook 16 (X1605VA), shut: 35.87 by 24.95 cm and 1.99 high, on its clip-on stands folded flat.
  laptop: { size: [7.17, 0.44, 4.99] },
  tools: { size: [1.95, 0.014, 3.9] },
};
/** A name in metal, that may lie where the pass does (others.ts). */
export const PLATE = [2.4, 0.1, 1.16];
/** The tools as keys (keys.ts), three by three: how far apart (real ones are 0.38: these can be read), how high the tray's rim is, how
 * far one goes down; the whole, and where it lies in either layout. Held up it is by the clock, which answers. */
export const KEYS = { pitch: 0.66, tray: 0.2, travel: 0.125, held: { wide: { x: 1.6, y: 2.2, z: 2.6 }, tall: { x: -2.9, y: 3, z: 5.6 } }, size: [2.3, 0.44, 2.3], wide: { x: -1.2, z: 6.12, turn: 4 }, tall: { x: 3.68, z: 3.9, turn: -3 } };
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
export const PENCIL = { wide: [-2.85, 5.9, 1.68], tall: [-3.9, 12.7, 1.5], long: 3.5, thick: 0.148 };
/** The ESP32 clock (clock.ts): the kit's shut box, the screen leaning on it, the board; and how far it leans back, degrees. Board
 * and screen are half as large again as the real ones (5.15 by 2.85 cm, 2.7 square), so the time can be read from the bench. */
export const KIT = { box: [3.4, 0.85, 2.4], screen: [0.88, 0.1, 0.88], board: [1.6, 0.31, 0.9], plugs: 0.38, lean: 32 };
/** Each its middle and its turn: the box, the screen, the board, the plug in the laptop; and the way its cable takes there.
 * @typedef {{ box: number[], screen: number[], board: number[], jack: number[], lead: [number, number][] }} Kit */
/** Where the screen is, as it leans. @param {Kit} k @returns {{ p: number[], q: number[] }} */
export const propped = (k) => ({ p: [k.screen[0] ?? 0, CLOTH + ((KIT.screen[2] ?? 0) / 2) * Math.cos(rad(KIT.lean)) + 0.03, k.screen[1] ?? 0], q: mul(turned(k.screen[2] ?? 0), about([1, 0, 0], rad(90 - KIT.lean))) });
/** How far over the pass' top its hook is. */
export const HOOK = 0.3;
/** Half the 3x3. */
export const CUBE = 0.57;
/** The foot of a dock: a thing leaning in one stands this far off the ground, its near edge in a lip this deep. */
export const DOCK = { up: 0.12, lip: 0.2 };

/** The mat, a cloth on the felt: its middle, how wide and deep, how thick. */
/** @type {Record<'wide'|'tall', { x: number, z: number, w: number, h: number }>} */
export const MATS = { wide: { x: 0, z: 2.5, w: 15, h: 10.6 }, tall: { x: 0, z: 5.9, w: 9.9, h: 17 } };
export const CLOTH = 0.036;
/** On the cloth, a thing stands that much higher than on the felt. @param {number} x @param {number} z */
export const under = (x, z, which = whichMat) => { const m = MATS[which]; return Math.abs(x - m.x) < m.w / 2 && Math.abs(z - m.z) < m.h / 2 ? CLOTH : 0; };
/** @type {'wide'|'tall'} */
let whichMat = 'wide';
/** Which of the two is laid out now. @param {'wide'|'tall'} w */
export const lay = (w) => { whichMat = w; };

/** lean: in a dock, its far end up this many degrees; up: on something else, this high; on: leaning against that. @typedef {{ kind: Kind, x: number, z: number, turn: number, lean?: number, up?: number, on?: Kind }} Place */
/** jar: which of the two. @typedef {{ kind: 'matcha'|'jar', x: number, z: number, turn: number, jar?: number }} Loose */
/** What stands for the owner's blog, opening where it stands (moves.js says how).
 * @typedef {{ kind: 'journal', x: number, z: number, turn: number }} Keep */
/** How large it is, shut: across, high, deep. @type {Record<Keep['kind'], [number, number, number]>} */
export const KEEPS = { journal: [2.3, 1.22, 3.1] };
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
/** wide and tall: each thing where it lies; where one is held up; the 3x3 (puzzles.ts), its middle and its turn. */
export const LAYOUTS = {
  wide: {
    // On the box of the clock.
    cube: { x: 5.95, z: -1.05, turn: 24, up: 0.85 },
    /** @type {Kit} */
    kit: { box: [5.3, -0.95, -3], screen: [4.55, 0.75, 8], board: [6.05, 1.85, -6], jack: [2.76, 1.72, -5], lead: [[4.1, 1.9]] },
    /** @type {Place[]} */
    stay: [
      { kind: 'console', x: -5.85, z: -1.35, turn: 16, lean: 40 },
      { kind: 'laptop', x: -0.85, z: 1.75, turn: -5 },
      // Over the lid's one corner with nothing on it.
      { kind: 'folder', x: 3.75, z: 5.3, turn: -6, on: 'laptop' },
      { kind: 'card', x: -6.15, z: 6.4, turn: -8 },
      { kind: 'tools', x: -1.3, z: 6.35, turn: 6 },
      { kind: 'phone', x: -1.26, z: 6.5, turn: 3, up: 0.016 },
    ],
    /** @type {number[][]} */
    sling: [[-0.3, -1.75], [-0.62, -2.35], [-0.2, -2.95], [0.55, -2.9], [1.05, -2.4], [0.85, -1.85], [0.2, -1.95], [-0.35, -2.5], [0.15, -3.15], [0.95, -2.75], [0.7, -2.1], [0.15, -1.65]],
    show: { x: -0.6, y: 4.4, z: 1.9 },
    /** Where the hand that has the pass may go: x from and to, z from and to. */
    pull: [-7, -6, 6.2, 7.2],
    /** Where the folder lies when it has slipped off, and how high it is carried; where the phone waits for the list. */
    slid: { x: 4.1, z: 6.65, turn: -2, lift: 0.8 },
    off: { x: -4, z: 6.2, turn: 7 },
    /** @type {Loose[]} */
    loose: [
      { kind: 'matcha', x: 2.05, z: -1.7, turn: -4 },
      { kind: 'jar', jar: 0, x: -0.9, z: -1.75, turn: 6 },
      { kind: 'jar', jar: 1, x: 0.12, z: -1.95, turn: -9 },
    ],
    /** @type {Keep[]} */
    keeps: [
      { kind: 'journal', x: -5.95, z: 2, turn: 7 },
    ],
  },
  tall: {
    cube: { x: -2.4, z: 3.12, turn: 20, up: 0.85 },
    /** @type {Kit} */
    kit: { box: [-2.75, 2.95, 3], screen: [-3.55, 4.62, 8], board: [-1.7, 5, 180], jack: [2.72, 6.85, -4], lead: [[0.7, 5.15], [2.3, 5.55], [3.6, 6.2]] },
    /** @type {Place[]} */
    stay: [
      { kind: 'console', x: -3.35, z: -0.6, turn: 10, lean: 40 },
      { kind: 'laptop', x: -1, z: 8.5, turn: -4 },
      { kind: 'folder', x: 1.9, z: 11.8, turn: 4, on: 'laptop' },
      { kind: 'card', x: 3.7, z: 0.5, turn: -6 },
      { kind: 'tools', x: 3.6, z: 4, turn: -3 },
      { kind: 'phone', x: 3.56, z: 4.15, turn: 2, up: 0.016 },
    ],
    /** @type {number[][]} */
    sling: [[-0.3, -1.75], [-0.62, -2.35], [-0.2, -2.95], [0.55, -2.9], [1.05, -2.4], [0.85, -1.85], [0.2, -1.95], [-0.35, -2.5], [0.15, -3.15], [0.95, -2.75], [0.7, -2.1], [0.15, -1.65]],
    show: { x: 0, y: 4.3, z: 2.4 },
    pull: [3.5, 4.4, -1.2, -0.7],
    slid: { x: 0, z: 13.4, turn: 1, lift: 1.1 },
    off: { x: 1.72, z: 3.7, turn: 3 },
    /** @type {Loose[]} */
    loose: [
      { kind: 'matcha', x: 3.86, z: 8.3, turn: 3 },
      { kind: 'jar', jar: 0, x: -0.3, z: 3.35, turn: 8 },
      { kind: 'jar', jar: 1, x: 0.45, z: 2.45, turn: -5 },
    ],
    /** @type {Keep[]} */
    keeps: [
      { kind: 'journal', x: -0.2, z: -0.4, turn: 4 },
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
  const posts = [...l.stay.filter((p) => p.lean).map((p) => [p.x, (THINGS[p.kind].size[0] ?? 0) * 0.62 + 0.1, p.z]), ...l.loose.map((p) => [p.x, p.kind === 'jar' ? 0.5 : 1.15, p.z])];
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
const PASS = THINGS.card.size;
const PHONES = Object.values(LAYOUTS).map((l) => ({ l, p: /** @type {Place} */ (l.stay.find((p) => p.kind === 'phone')) })).map((o) => ({ ...o, was: { ...o.p } }));
/** The tools in a roll of canvas (roll.ts): how far apart the pockets are, the canvas before the first and after the last, how high it
 * is, how thick, how high the pockets; a tool drawn out; the straps, and how much is left rolled when it is open. Wound, each turn is
 * thick more than the last, round a core. Upright it is turned, so that its names read across. */
const POCKETS = { pitch: 0.46, edge: 0.14, tail: 0.44, high: 2.5, cloth: 0.022, mouth: 1.3, out: 0.3, strap: 1.72, left: 0.34, lift: 0.036 };
export const ROLL = {
  ...POCKETS, long: POCKETS.edge + 9 * POCKETS.pitch + POCKETS.tail, thick: 0.19, core: 0.13, size: [1.12, 1.12, 2.5],
  held: { wide: { x: 1.2, y: 2.4, z: 2.6 }, tall: { x: 0, y: 4.4, z: 2.4, turn: -90 } },
  wide: { x: -1.25, z: 6.1, turn: -150 }, tall: { x: 3.7, z: 3.85, turn: -165 },
};
/** @type {Record<'wide'|'tall', { x: number, y: number, z: number, turn?: number }> | null} */
let held = null;
/** Where the tools are held up. @param {'wide'|'tall'} which */
export const toolsUp = (which) => (held ?? { wide: LAYOUTS.wide.show, tall: LAYOUTS.tall.show })[which];
const LIST = THINGS.tools.size;
const LISTS = Object.entries(LAYOUTS).map(([w, l]) => ({ w: /** @type {'wide'|'tall'} */ (w), p: /** @type {Place} */ (l.stay.find((p) => p.kind === 'tools')) })).map((o) => ({ ...o, was: { ...o.p } }));
/** Some of it another way, as is being compared (choices.ts): a nameplate for the pass, the phone beside the list and not on it, and
 * something else that is the tools. @param {{ plate?: boolean, apart?: boolean, tools?: string }} how */
export function vary({ plate = false, apart = false, tools = '' }) {
  THINGS.card.size = plate ? PLATE : PASS;
  const other = tools === 'keys' ? KEYS : tools === 'roll' ? ROLL : null;
  held = other?.held ?? null;
  THINGS.tools.size = other?.size ?? LIST;
  for (const { w, p, was } of LISTS) Object.assign(p, other?.[w] ?? was);
  for (const { l, p, was } of PHONES) Object.assign(p, apart ? { ...l.off, up: 0 } : was);
}
