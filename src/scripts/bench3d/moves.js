// How the things that open by themselves move, as plain numbers: the page draws by them (opens.ts) and the phasing test
// (scripts/phase-check.mjs) asks the same ones. Each is a place and a turn for how far along it is, 0 (at rest) to 1.
import { CLOTH, KEEPS, LAYOUTS, laid, LOOK, mul, shown, THINGS, tip, turned } from './layout.js';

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
 * @param {Which} which @param {Pose} from @param {number} t @param {number} first @returns {Pose} */
function lifted(which, from, t, first = 0) {
  const to = shown(LAYOUTS[which].show);
  const [k, up] = [soft((t - first) / (1 - first)), 1 - (1 - soft(t * 1.12)) ** 1.35];
  return { p: from.p.map((v, i) => mix(v, to.p[i] ?? 0, i === 1 ? up : k)), q: slerp(from.q, to.q, soft((t - 0.08) / 0.92)) };
}
/** The phone: up to be read (t), or out of the list's way (off). @param {Which} which @param {number} t @param {number} off @returns {Pose} */
export function phone(which, t, off) {
  const f = at(which, 'phone');
  const rest = laid(f);
  if (off <= 0) return lifted(which, rest, t);
  const b = LAYOUTS[which].off;
  const k = soft((off - 0.08) / 0.84);
  return { p: [mix(f.x, b.x, k), mix(rest.p[1] ?? 0, CLOTH, k) + 0.4 * Math.sin(Math.PI * unit(off)) ** 1.5, mix(f.z, b.z, k)], q: turned(mix(f.turn, b.turn, k)) };
}
/** The list under it. @param {Which} which @param {number} t @returns {Pose} */
export const tools = (which, t) => lifted(which, laid(at(which, 'tools')), t, 0.16);

// ---- What stands for the blog. Each of these is in the thing's own place: x right, y up, z out towards the visitor.
/** @param {number} a radians @returns {number[]} */
const nod = (a) => [Math.sin(a / 2), 0, 0, Math.cos(a / 2)];
const EYE = (-LOOK * Math.PI) / 180;
/** The card box: how far its drawer comes out, a card's size, how high the cards stand over the ground and how far they lean
 * back, where in the drawer each kind's cards are (from its front), and where one is held up. */
export const BOX = { out: 1.5, card: [1.9, 1.16], foot: 0.15, lean: -0.07, slots: { yap: -0.36, progress: -0.84, fail: -1.26 }, show: [0, 2.32, 2.3] };
/** @param {number} t */
export const drawer = (t) => soft(t) * BOX.out;
/** A card, up out of the drawer and over to the eye; over: to its other side. @param {'yap'|'progress'|'fail'} kind
 * @param {number} out how far the drawer is @param {number} t @param {number} over @returns {Pose} */
export function index(kind, out, t, over = 0) {
  const [X = 0, Y = 0, Z = 0] = BOX.show;
  const [y, z] = [BOX.foot + (BOX.card[1] ?? 0) / 2, KEEPS.cards[2] / 2 + BOX.slots[kind] + out];
  const [up, k] = [1.34 * soft(t / 0.52), soft((t - 0.4) / 0.6)];
  const a = (Math.PI * soft(over)) / 2;
  return { p: [X * k, mix(y + up, Y, k), mix(z, Z, k) + 0.25 * Math.sin(2 * a)], q: mul(nod(mix(BOX.lean, EYE, k)), [0, Math.sin(a), 0, Math.cos(a)]) };
}
/** The tape recorder: its size, how thick the typed sheets under it are and how large, how steeply one looks down on it, and
 * where the sheet on top is read: beside it, or on an upright screen over its far half. */
export const TAPE = { body: [1.6, 0.44, 2.3], sheet: [1.95, 2.6], pile: 0.037, down: 52, clear: 1.98, show: { wide: [2.02, 0.98, 0.42], tall: [0, 1.7, -1.2] } };
/** That sheet: out from under it to the right, then up. @param {Which} which @param {number} t @returns {Pose} */
export function transcript(which, t) {
  const [X = 0, Y = 0, Z = 0] = TAPE.show[which];
  const [out, k] = [TAPE.clear * soft(t / 0.46), soft((t - 0.36) / 0.64)];
  return { p: [mix(out, X, soft((t - 0.64) / 0.36)), mix(TAPE.pile - 0.0084, Y, k), Z * k], q: nod((k * (90 - TAPE.down) * Math.PI) / 180) };
}
/** The receipt printer: how wide its strip is, where that comes out, how much hangs out at rest, how steeply it is read, how far
 * it stands up before it rolls (low: on a phone on its side), and how much one line pushes out. */
export const PRINTER = { strip: 1.34, slot: { y: 1, z: 0.4 }, tab: 0.2, down: 22, high: 2.5, low: 1.3, row: 0.1 };
/** The strip, so much of it out: up from the slot, over to face the eye, and what is past its height wound up behind it.
 * @param {number} long @param {number} high @param {number} stand steps up to there @param {number} wound and in the roll
 * @returns {[number, number, number, number][]} height, depth, how far it leans back, how far along it is */
export function feed(long, high, stand = 46, wound = 120) {
  const [up, rest] = [Math.min(long, high), Math.max(0, long - high)];
  // Of what is wound up only the outer turns show.
  const seen = Math.min(rest, 5);
  /** @type {[number, number, number, number][]} */
  const out = [];
  let [y, z, curl, s] = [PRINTER.slot.y, PRINTER.slot.z, 0, 0];
  for (let i = 0; i <= stand + wound; i++) {
    const to = i <= stand ? (up * i) / stand : up + (seen * (i - stand)) / wound;
    const [d, end] = [to - s, long - to];
    // Paper off a roll never lies quite flat again: its free end bends back.
    curl += d * (to > high ? soft((to - high) / 0.12) / Math.sqrt(0.02 + 0.0045 * end) : end < 0.6 ? 1.5 * (1 - end / 0.6) ** 2 : 0);
    const a = ((PRINTER.down * Math.PI) / 180) * soft(to / 0.7) + curl;
    y += d * Math.cos(a);
    z -= d * Math.sin(a);
    s = to;
    out.push([y, z, a, s]);
  }
  return out;
}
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
