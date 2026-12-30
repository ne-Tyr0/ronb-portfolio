// How the things that open by themselves move, as plain numbers: the page draws by them (opens.ts) and the phasing test
// (scripts/phase-check.mjs) asks the same ones. Each is a place and a turn for how far along it is, 0 (at rest) to 1.
import { CLOTH, LAYOUTS, laid, mul, ROLL, shown, THINGS, tip, toolsUp, turned } from './layout.js';

/** @param {number} x */
const unit = (x) => Math.max(0, Math.min(1, x));
/** @param {number} t */
const soft = (t) => { const x = unit(t); return x * x * x * (x * (6 * x - 15) + 10); };
/** @param {number} a @param {number} b @param {number} k */
const mix = (a, b, k) => a + (b - a) * k;
/** @param {number[]} a @param {number[]} b @param {number} k @returns {number[]} */
const slerp = (a, b, k) => {
  let d = a.reduce((s, v, i) => s + v * (b[i] ?? 0), 0);
  const s = d < 0 ? -1 : 1;
  d = Math.min(1, d * s);
  const t = Math.acos(d);
  const [u, w] = t < 1e-4 ? [1 - k, k] : [Math.sin((1 - k) * t) / Math.sin(t), Math.sin(k * t) / Math.sin(t)];
  return a.map((v, i) => v * u + (b[i] ?? 0) * w * s);
};
/** @typedef {'wide'|'tall'} Which @typedef {{ p: number[], q: number[] }} Pose */
/** @param {Which} which @param {string} kind */
const at = (which, kind) => /** @type {import('./layout.js').Place} */ (LAYOUTS[which].stay.find((p) => p.kind === kind));

/** The laptop's lid turns on its near edge, so it opens to whoever stands behind the bench: how far, in degrees; where the
 * hinge is in the laptop's own place; the lid's underside when it is shut, its own thickness, how deep it is, and how far its
 * back runs past the hinge. */
export const LID = { open: 118, y: 0.355, z: 2.38, under: 0.325, thick: 0.115, deep: 4.94, past: 0.1 };
/** The screen on the lid's inner side: across, down, its middle from the hinge. A 16 inch 16:10. */
export const SCREEN = { w: 6.89, h: 4.31, z: -2.495 };
/** @param {number} t radians */
export const lid = (t) => (soft(t) * LID.open * Math.PI) / 180;

/** The folder slips off the laptop: up a little, over, and down flat beside it. @param {Which} which @param {number} t @returns {Pose} */
export function slid(which, t) {
  const f = at(which, 'folder');
  const b = LAYOUTS[which].slid;
  const k = soft((t - 0.04) / 0.72);
  const a = tip(f) * (1 - soft(t / 0.55));
  const up = b.lift * soft(t / 0.3) * (1 - soft((t - 0.64) / 0.36));
  const half = (THINGS.folder.size[0] ?? 0) / 2;
  return { p: [mix(f.x, b.x, k), CLOTH + half * Math.sin(a) + up, mix(f.z, b.z, k)], q: mul(turned(mix(f.turn, b.turn, k)), [0, 0, -Math.sin(a / 2), Math.cos(a / 2)]) };
}
/** Up to the visitor's eyes: off the mat at once, then over and round; first: how much of the way it only rises.
 * @param {Which} which @param {Pose} from @param {number} t @param {number} first @param {{ x: number, y: number, z: number, turn?: number }} show @returns {Pose} */
function lifted(which, from, t, first = 0, show = LAYOUTS[which].show) {
  const to = shown(show);
  if (show.turn) to.q = mul(to.q, turned(show.turn));
  const [k, up] = [soft((t - first) / (1 - first)), 1 - (1 - soft(t * 1.12)) ** 1.35];
  return { p: from.p.map((v, i) => mix(v, to.p[i] ?? 0, i === 1 ? up : k)), q: slerp(from.q, to.q, soft((t - 0.08) / 0.92)) };
}
/** The handheld, up out of its dock. @param {Which} which @param {number} t @returns {Pose} */
export const handheld = (which, t) => lifted(which, laid(at(which, 'console')), t, 0.1);
/** The phone: up to be read (t), or out of the list's way (off). @param {Which} which @param {number} t @param {number} off @returns {Pose} */
export function phone(which, t, off) {
  const f = at(which, 'phone');
  const rest = laid(f);
  const b = LAYOUTS[which].off;
  // It may lie there anyway.
  if (off <= 0 || (f.x === b.x && f.z === b.z)) return lifted(which, rest, t);
  const k = soft((off - 0.08) / 0.84);
  return { p: [mix(f.x, b.x, k), mix(rest.p[1] ?? 0, CLOTH, k) + 0.4 * Math.sin(Math.PI * unit(off)) ** 1.5, mix(f.z, b.z, k)], q: turned(mix(f.turn, b.turn, k)) };
}
/** The list under it. @param {Which} which @param {number} t @returns {Pose} */
export const tools = (which, t) => lifted(which, laid(at(which, 'tools')), t, 0.16, toolsUp(which));

// ---- The tool roll. Its canvas is as long as it is, wound or not: what is not yet unrolled is a coil standing on the rest.
/** How far from the coil's middle the canvas is, with so much of it still inside. @param {number} rest */
const round = (rest) => Math.sqrt(ROLL.core ** 2 + (Math.max(0, rest) * ROLL.thick) / Math.PI);
/** How much of it lies open, and how far its straps are undone, which go first. @param {number} t */
export const rolled = (t) => ({ u: (ROLL.long - ROLL.left) * soft((t - 0.16) / 0.84), strap: soft(t / 0.42) });
/** Where the canvas is, so far along it, and which way it faces. @param {number} u @param {number} s */
export function coil(u, s) {
  if (s <= u) return { x: s, y: 0, turn: 0 };
  const [out, r] = [round(ROLL.long - u), round(ROLL.long - s)];
  const turn = ((2 * Math.PI) / ROLL.thick) * (out - r);
  return { x: u + r * Math.sin(turn), y: out - r * Math.cos(turn), turn };
}
/** How a strap leans, bit by bit, done up: close round the roll, over the step its outer edge makes. */
const BITS = 72;
const SNUG = (() => {
  const out = round(ROLL.long), way = [], step = 0.01;
  let [x, y, gone] = [0, 0, 0];
  for (let a = step; way.length <= BITS; a += step) {
    const r = out + 0.02 - ROLL.thick * (1 - a / (2 * Math.PI)) * soft(a / 1.1);
    const [X, Y] = [r * Math.sin(a), out + 0.02 - r * Math.cos(a)];
    const far = Math.hypot(X - x, Y - y), last = Number(way.at(-1) ?? 0);
    let lean = Math.atan2(Y - y, X - x);
    while (lean < last - Math.PI) lean += 2 * Math.PI;
    gone += far;
    while (way.length <= BITS && (way.length * ROLL.strap) / BITS <= gone) way.push(lean);
    [x, y] = [X, Y];
  }
  return way;
})();
/** The same for a strap: up round the roll from its edge, and, undone (k), curled away behind it. @param {number} k */
export function strapAt(k) {
  const bit = ROLL.strap / BITS;
  let [x, y] = [0, -0.018];
  const way = SNUG.map((a, i) => {
    const lean = mix(a, (-5.6 * i) / BITS, k), here = { x, y, turn: -lean };
    x -= Math.cos(lean) * bit;
    y += Math.sin(lean) * bit;
    return here;
  });
  /** @param {number} l */
  return (l) => {
    const f = Math.min(BITS - 1e-6, Math.max(0, l / bit)), i = Math.floor(f);
    const [a, b] = [way[i], way[i + 1]];
    return a && b ? { x: mix(a.x, b.x, f - i), y: mix(a.y, b.y, f - i), turn: mix(a.turn, b.turn, f - i) } : { x: 0, y: 0, turn: 0 };
  };
}

// ---- What stands for the blog, in its own place: x right, y up, z out towards the visitor.
/** @param {number} a radians @returns {number[]} */
const nod = (a) => [Math.sin(a / 2), 0, 0, Math.cos(a / 2)];
/** The journal: its boards and pages, half as thick as it is shut, how thick a board is, how steeply it is read, its strap (up its
 * edge, over its front, how broad), its stamp, when in its stroke that is down on the page, and where it is held up. */
export const JOURNAL = { cover: [2.1, 3], page: [1.97, 2.84], half: 0.2, board: 0.045, down: 56, strap: { rise: 0.42, over: 0.66, band: 0.34 }, stamp: [1.06, 0.36], hit: 0.46, show: { wide: [-0.75, 2.3, 1.5], tall: [-0.18, 2, 0.6] } };
/** The whole of it, up to the eye. @param {Which} which @param {number} t @returns {Pose} */
export function bound(which, t) {
  const [X = 0, Y = 0, Z = 0] = JOURNAL.show[which];
  const [k, go, up] = [soft((t - 0.1) / 0.5), soft((t - 0.06) / 0.36), soft(t / 0.36)];
  return { p: [X * soft((t - 0.14) / 0.34), Y * up, Z * go], q: nod((k * (90 - JOURNAL.down) * Math.PI) / 180) };
}
/** Its front board, about the middle of the spine. @param {number} t */
export const opened = (t) => Math.PI * soft((t - 0.4) / 0.6);
/** The strap: off its stud first, then down behind. @param {number} t */
export const strapped = (t) => ({ flap: mix(Math.PI / 2, 0.2, soft(t / 0.2)), side: mix(Math.PI / 2, -1.8, soft((t - 0.29) / 0.3)) });
/** The rubber stamp: off the cover to wait below the pages, and from there down on one of them (spot: across, along) and back.
 * @param {number} t @param {number} ink @param {number[]} spot @returns {Pose} */
export function press(t, ink, [sx = 0, sz = 0] = []) {
  const { half } = JOURNAL;
  const k = soft((t - 0.02) / 0.34);
  const go = soft(ink / 0.36) - soft((ink - 0.56) / 0.44);
  const hit = soft((ink - 0.3) / 0.16) - soft((ink - 0.52) / 0.14);
  const [x, y, z] = [0.04 * (1 - k), mix(half * 2 + 0.004, 1, k) + 0.35 * Math.sin(Math.PI * k), mix(0.98, 2.45, k)];
  return { p: [mix(x, sx, go), mix(y, half + 0.75, go) - 0.752 * hit, mix(z, sz, go)], q: nod(0.3 * go * (1 - hit)) };
}
