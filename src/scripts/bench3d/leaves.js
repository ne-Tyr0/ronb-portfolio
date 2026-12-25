// How the drawing folder opens and its papers spread, as plain numbers: the page draws by them (folder.ts) and the phasing test
// (scripts/phase-check.mjs) asks the same ones. In the folder's own place: x right, y up from the cloth, z towards the
// visitor, its back board's middle at 0. The cover's hinge is on the near edge, so it opens to the visitor. It is
// opened only when it lies flat on the mat (moves.js).

/** Across, the back board down, the cover down (shorter, so the papers' heads show), their thickness. */
export const FOLD = { w: 5.6, back: 3.7, front: 3.2, board: 0.055, cover: 0.03 };
/** Where the spine starts, and how high it is: a strip that stands while the folder is shut and lies flat when it is open. */
export const SPINE = { y: 0.06, z: 1.85, h: 0.145 };
export const SHEET = { w: 2.55, h: 3.3 };
/** The papers, the top one first: x, z and turn in the pile, then spread; and between which shares of the way each moves. */
export const SHEETS = [
  { name: 'file', pile: [-1.42, -0.17, 0], out: [-1.4, -0.12, 0.9], when: [0, 0.3] },
  { name: 'projects', pile: [-0.5, -0.17, 0], out: [1.37, -0.14, -1.1], when: [0, 0.34] },
  { name: 'skills', pile: [0.42, -0.17, 0], out: [-1.37, 3.6, -1.2], when: [0.16, 0.66] },
  { name: 'learning', pile: [1.34, -0.17, 0], out: [1.41, 3.65, 1], when: [0.32, 0.95] },
];
/** @param {number} x */
const unit = (x) => Math.max(0, Math.min(1, x));
/** @param {number} t */
const soft = (t) => t * t * t * (t * (6 * t - 15) + 10);
/** One paper, this far spread: where it is, its turn in degrees, and how much its corners have come up.
 * @param {number} i @param {number} spread @returns {{ x: number, y: number, z: number, turn: number, curl: number }} */
export function paper(i, spread) {
  const s = /** @type {{ pile: [number, number, number], out: [number, number, number], when: [number, number] }} */ (/** @type {unknown} */ (SHEETS[i]));
  const t = unit((spread - s.when[0]) / (s.when[1] - s.when[0]));
  const k = soft(t);
  const [a, b] = [s.pile, s.out];
  // Every paper keeps its own height all the way, so none can cut through another; the pile only comes closer together.
  const y = 0.088 + (SHEETS.length - 1 - i) * 0.022 * (1 - 0.6 * unit(spread));
  return { x: a[0] + (b[0] - a[0]) * k, y, z: a[1] + (b[1] - a[1]) * k, turn: a[2] + (b[2] - a[2]) * k + 2.4 * Math.sin(Math.PI * k) * Math.sign(b[0] - a[0]), curl: 0.06 + 0.94 * soft(unit((spread - 0.7) / 0.3)) };
}
/** The cover, this far open (0 to 1): its hinge (y, z), how far it has turned over, in radians, and how far the spine leans out.
 * @param {number} open */
export function cover(open) {
  const out = (unit(open) * Math.PI) / 2;
  return { y: SPINE.y + SPINE.h * Math.cos(out), z: SPINE.z + SPINE.h * Math.sin(out), turn: out * 2, spine: out };
}
/** A place on the cover, this far from its hinge, in the hinge's own frame; the board gives a little as it is swung (bend).
 * @param {number} r @param {number} bend @returns {{ y: number, z: number, a: number }} */
export function along(r, bend) {
  const k = bend / FOLD.front;
  const a = -k * r;
  return Math.abs(k) < 1e-5 ? { y: 0, z: -r, a: 0 } : { y: (Math.cos(a) - 1) / k, z: Math.sin(a) / k, a };
}
/** How much it gives, by how far over it is and which way it goes (-1 to 1). @param {number} turn @param {number} way */
export const give = (turn, way) => 0.24 * Math.sin(turn) * way;
