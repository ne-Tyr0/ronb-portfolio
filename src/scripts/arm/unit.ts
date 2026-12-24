// The arm's unit (DESIGN.md "Heavy"): the whole first screen is the arm's stage, and it hangs off the middle of the left
// edge with room to swing above and below. In px; w is the hero's width, drawH the stage's height (the floor
// less the header's foot). rig.ts sizes the arm with it, and Hero.astro sets it before first paint with the same
// numbers, so what is set out in the unit (the nav strip) does not jump when the arm's script arrives.
// On an upright stage it goes by the width: slim up to narrow px, and from there no smaller, up to where upright is more.
export const UNIT = { narrow: 480, slim: 0.21, wide: 0.142, upright: 0.17, tall: 4.15, min: 26, max: 520 } as const;

export const armUnit = (w: number, drawH: number): number =>
  Math.min(UNIT.max, Math.max(UNIT.min, Math.min(drawH > w ? Math.max(Math.min(w, UNIT.narrow) * UNIT.slim, w * UNIT.upright) : w * UNIT.wide, drawH / UNIT.tall)));
