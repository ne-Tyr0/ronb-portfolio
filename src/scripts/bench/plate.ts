// Where RON's plate and letters are on the Lab's mat (plan.ts moves them, components/Plan.astro and ink.ts draw them). Px of the mat.
import { GLYPHS } from '../../lib/glyphs';
import type { Cut } from '../loose';

/** The plate's place on the mat, and its places' (from its top left), px of the mat. */
export const PLATE = { x: 1870, y: 1255, w: 408, h: 200 } as const;
export const PLACE = { w: 116, h: 146, y: 112, gap: 126 } as const;
/** The letters: their height, and where they fall, out of order: from the plate's middle and top, and how they lie. */
export const TALL = 130;
export const LIES: Record<Cut, readonly [x: number, y: number, a: number]> = { N: [-112, -86, -0.16], R: [16, -86, 0.12], O: [138, -92, 0.3] };
export const wide = (c: Cut): number => Math.round((GLYPHS[c][0] * TALL) / 100);
/** What there is to see of it: the letters and the plate, and the slip under it. */
export const VIEW = { x0: PLATE.x - 26, x1: PLATE.x + PLATE.w + 26, y0: PLATE.y - 176, plate: PLATE.y + PLATE.h + 14, slip: PLATE.y + PLATE.h + 215 } as const;
