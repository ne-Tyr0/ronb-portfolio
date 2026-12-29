// The bench's ink drawing as pictures, shown from the first moment while the bench itself is being built (DESIGN.md "Bench:
// drawn at once"). scripts/ink-stills.mjs traces them off the bench; the page picks one by the shape of the screen, as fit()
// in index.ts places the camera. Sizes are in the bench's own units, where the camera looks: half: half of what must be seen,
// across and high; d: how far off the camera is, in halves of a unit's height. One picture serves a little nearer and further
// than it was drawn for: what is off is less than the pen strays.
/** What fit() keeps in the picture, half across and half high. */
export const HOLDS = { wide: [10.35, 6.7], tall: [5.3, 8.4] };
/** Tried in turn. from: the least width over height it is for. reach: half of what the picture shows, across and high. as: the
 * shape of screen it is drawn for. px, k: dots of a page to a unit, and dots of the picture to one of those.
 * @type {{ name: string, which: 'wide'|'tall', from: number, reach: [number, number], as: number, px: number, k: number }[]} */
export const STILLS = [
  { name: 'wide', which: 'wide', from: 1.3, reach: [18, 8.05], as: 1.5, px: 67, k: 1.25 },
  { name: 'squarish', which: 'wide', from: 1.1, reach: [10.8, 9.55], as: 1.2, px: 60, k: 1.5 },
  { name: 'square', which: 'wide', from: 0.92, reach: [10.8, 11.4], as: 1, px: 54, k: 1.5 },
  { name: 'tablet', which: 'tall', from: 0.53, reach: [9.2, 10.4], as: 0.7, px: 54, k: 1.5 },
  { name: 'phone', which: 'tall', from: 0, reach: [5.5, 13.4], as: 0.48, px: 37, k: 2.5 },
];
