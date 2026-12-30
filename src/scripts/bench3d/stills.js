// The bench's ink drawing as pictures, shown from the first moment while the bench itself is being built (DESIGN.md "Bench:
// drawn at once"). scripts/ink-stills.mjs traces them off the bench; the page picks one by the shape of the screen, as fit()
// in index.ts places the camera. Sizes are in the bench's own units, where the camera looks: half: half of what must be seen,
// across and high; d: how far off the camera is, in halves of a unit's height. One picture serves a little nearer and further
// than it was drawn for: what is off is less than the pen strays.
/** What fit() keeps in the picture, half across and half high. */
export const HOLDS = { wide: [8.2, 5.6], tall: [5.3, 9.5] };
/** Tried in turn. from: the least width over height it is for. reach: half of what the picture shows, across and high. as: the
 * shape of screen it is drawn for. px, k: dots of a page to a unit, and dots of the picture to one of those.
 * @type {{ name: string, which: 'wide'|'tall', from: number, reach: [number, number], as: number, px: number, k: number }[]} */
export const STILLS = [
  { name: 'wide', which: 'wide', from: 1.3, reach: [15.2, 6.4], as: 1.5, px: 78, k: 1.25 },
  { name: 'squarish', which: 'wide', from: 1.1, reach: [8.3, 7.6], as: 1.2, px: 69, k: 1.5 },
  { name: 'square', which: 'wide', from: 0.92, reach: [8.3, 9.05], as: 1, px: 62, k: 1.5 },
  { name: 'tablet', which: 'tall', from: 0.53, reach: [8.8, 10.2], as: 0.7, px: 56, k: 1.5 },
  { name: 'phone', which: 'tall', from: 0, reach: [5.5, 13.4], as: 0.48, px: 37, k: 2.5 },
];
