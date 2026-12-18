// The arm's unit (DESIGN.md "Nav strip on the home page"): as big as the sheet allows, the parked arm standing about
// 3.35u above the bench, within bounds. In px; w is the hero's width, drawH the sheet's height (the bench's top edge
// less the header's foot). rig.ts sizes the arm with it, and Hero.astro sets it before first paint with the same
// numbers, so what is set out in the unit (the nav strip) does not jump when the arm's script arrives.
export const UNIT = { narrow: 600, slim: 0.19, wide: 0.15, tall: 3.6, min: 26, max: 200 } as const;

export const armUnit = (w: number, drawH: number): number =>
  Math.min(UNIT.max, Math.max(UNIT.min, Math.min(w * (w < UNIT.narrow ? UNIT.slim : UNIT.wide), drawH / UNIT.tall)));
