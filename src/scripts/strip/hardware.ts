// The strip's hardware (DESIGN.md "Nav strip", "One pen"), in the hero's pen (src/scripts/pen.ts). Drawn at build time
// (components/Strip.astro) from a fixed seed per part, so it is the same on every load. The parts that move are groups
// the page moves (src/scripts/strip, src/scripts/reach): a push button's barrel slides up into its collar; the kill
// switch's guard swings aside on its pin. Units are the drawings' own; the page scales them with the arm.
import { Pen, rect, type PenOptions, type Pt, type Vec } from '../pen';

/** A push button, hanging from the bar's rule: a heavy housing, bolted on, and under it a broad cap on a thick spring,
 *  face down, that a rod pushes up (src/scripts/weight.ts). The cap's face, out, is at y = BUTTON.bottom; pushed home, it
 *  has gone up by BUTTON.travel; latched, for the section you are in, by BUTTON.latch. half: half the drawing's width;
 *  nut: the housing's foot; coil: the spring's length, out; push: how far either side of the middle a rod may meet it. */
export const BUTTON = { half: 24, height: 58, nut: 13, coil: 20, push: 9, bottom: 45, travel: 15, latch: 10 } as const;
/** The most the arm's rod may slant from straight up to push a button (rad). */
export const BUTTON_CONE = 0.45;
/** Kill's button takes the rod at more of a slant: it sits at the strip's far end, where the arm cannot come straight up
 *  under it (up to 0.8 rad on wide screens); its barrel is guided, so it still goes straight in (rad). */
export const KILL_CONE = 0.85;

/** The kill switch: a push button like the sections', behind a guard. The guard is a teardrop plate, as a keyhole's
 *  cover is, on a pin just under the rule over the button's middle, hanging in front of the button by its own weight:
 *  a small round about the pin, a disc over the button's underside. Nudged up under the disc right of the middle, it
 *  swings aside to the left, in the page's own plane, and a detent in the pin holds it there; nudged up again, it is
 *  knocked off the detent and swings back down. Its shape keeps it under the rule all the way up to the detent and a
 *  little past: the small round turns about the pin, and the disc's top stays below the rule. In the plate's own
 *  units, from the pin:
 *  - pin: the pin, this far under the rule
 *  - r: the small round's radius; R: the disc's; L: from the pin to the disc's centre (shut, the disc's foot is under
 *    the button's face); ring: the warning disc on it, its radius
 *  - open: at the detent (radians from hanging down, to the left); detent: nudged this far, it flies there
 *  - nudge: where the rod meets the shut disc to open it, x; lift: where it meets the open disc to knock it off, x (both
 *    in the drawing's units, from the button's middle) */
export const GUARD = {
  pin: 5,
  r: 5,
  R: 19,
  L: 30,
  ring: 13.5,
  open: 1,
  detent: 0.2,
  nudge: 8,
  lift: -25,
} as const;

/** The guard plate's outline, about its pin: over the small round, down its right side, round the disc's foot, and
 *  up its left side (the two rounds' outer tangents). */
export function plateOutline(): Pt[] {
  const { r, R, L } = GUARD;
  const b = Math.asin((R - r) / L);
  const pts: Pt[] = [];
  for (let i = 0; i <= 10; i++) {
    const a = Math.PI + b + (i / 10) * (Math.PI - 2 * b);
    pts.push([Math.cos(a) * r, Math.sin(a) * r]);
  }
  for (let i = 0; i <= 24; i++) {
    const a = -b + (i / 24) * (Math.PI + 2 * b);
    pts.push([Math.cos(a) * R, L + Math.sin(a) * R]);
  }
  return pts;
}

/** A point of the plate (about its pin) with the plate swung a radians aside, in the drawing's units. */
export const swung = ([x, y]: Pt, a: number): Pt => [x * Math.cos(a) - y * Math.sin(a), GUARD.pin + x * Math.sin(a) + y * Math.cos(a)];

/** The plate's bounds, swung a radians aside, in the drawing's units. */
export function plateBox(a: number): { x0: number; y0: number; x1: number; y1: number } {
  const pts = plateOutline().map((p) => swung(p, a));
  const xs = pts.map((p) => p[0]);
  const ys = pts.map((p) => p[1]);
  return { x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs), y1: Math.max(...ys) };
}

/** The pen at the drawing's scale: the hero's line, once the page has scaled the two alike. */
const HAND: PenOptions = { w: 1.15, amp: 0.5, step: 3, gap: 3, dp: 2 };

/** A section's push button. id makes its clip paths unique; seed its wobble. The parts that move are the cap
 *  ([data-barrel]) and its spring ([data-spring]), squeezed between the cap and the housing. */
export function button(id: string, seed: number): string {
  const p = new Pen(seed * 79 + 17, id, HAND);
  const { half, height, nut, coil, bottom } = BUTTON;
  const top = nut + coil;
  // The spring: a thick wire going down in turns, over the stem.
  const turns = 4;
  let spring = '';
  for (let i = 0; i < turns; i++) {
    const y = nut + (coil * i) / turns;
    spring += p.cover([[-9.5, y + 0.4], [9.5, y + 2.8], [9.5, y + 5], [-9.5, y + 2.6]]) + p.line([[-9.5, y + 0.4], [9.5, y + 2.8]], 1.1) + p.line([[-9.5, y + 2.6], [9.5, y + 5]], 1.5);
  }
  const cap: Pt[] = [[-15, top], [15, top], [18, top + 3], [18, bottom - 3], [14.5, bottom], [-14.5, bottom], [-18, bottom - 3], [-18, top + 3]];
  const barrel = p.part(rect(-4.5, nut - 24, 4.5, top), 0.8) + p.part(cap, 1.2, 1.8) + p.line([[-17, top + 5.5], [17, top + 5.5]], 0.6);
  const housing: Pt[] = [[-20, 0], [20, 0], [20, nut - 4], [16, nut], [-16, nut], [-20, nut - 4]];
  // The stem slides up inside the housing, so above the housing's foot it is hidden.
  return (
    `<clipPath id="${id}-c"><rect x="${-half}" y="${nut - 1}" width="${half * 2}" height="${height}"/></clipPath>` +
    `<g clip-path="url(#${id}-c)"><g data-barrel>${barrel}</g><g data-spring>${spring}</g></g>` +
    p.part(housing, 1.2, 1.6) +
    [-14.5, 14.5].map((x) => p.disc(x, nut * 0.42, 1.9, 0.8, 0)).join('')
  );
}

/** How far the plate's thickness shows below and to the right of its face, as light from the top left. */
export const PLATE_DEPTH: Pt = [1.3, 1.7];

/** The guard's two groups' transforms, swung a radians aside: its thickness, then its face. */
export const plateTransforms = (a: number): [string, string] => {
  const deg = ((a * 180) / Math.PI).toFixed(3);
  return [`translate(${PLATE_DEPTH[0]} ${GUARD.pin + PLATE_DEPTH[1]}) rotate(${deg})`, `translate(0 ${GUARD.pin}) rotate(${deg})`];
};

/** The kill switch: the push button ([data-barrel]), and the guard plate, swung by the page: its thickness
 *  ([data-plate-depth]) and its face ([data-plate]), each a group drawn about the pin, hanging shut (or swung a
 *  radians aside, as a still). */
export function killSwitch(id: string, seed: number, a = 0): string {
  const p = new Pen(seed * 97 + 3, `${id}-p`, HAND);
  const { L, ring } = GUARD;
  const [depthAt, faceAt] = plateTransforms(a);
  const outline = plateOutline();
  // Two warning bands across the disc, its ring, and the pin.
  const band = (x: number): Pt[] => [[x - ring, L + ring], [x - ring + 6, L + ring], [x + ring + 6, L - ring], [x + ring, L - ring]];
  let s = button(`${id}-b`, seed);
  s += `<g data-plate-depth transform="${depthAt}">${p.cover(outline)}${p.line([...outline.slice(8), outline[0]!], 1.3, 0.4)}</g>`;
  s += `<g data-plate transform="${faceAt}">${p.cover(outline)}`;
  s += `<clipPath id="${id}-f"><circle cx="0" cy="${L}" r="${ring}"/></clipPath>`;
  s += `<g clip-path="url(#${id}-f)">${[-12, 0, 12].map((x) => p.cover(band(x - 3), 'p-band')).join('')}</g>`;
  s += p.loop(0, L, ring, 0.9) + p.line([...outline, outline[0]!], 1.1, 0.4);
  s += `${p.disc(0, 0, 2.2, 0.9, 0)}</g>`;
  return s;
}

// ---- The guard pushed by a rod: the same for the hero's arm and the arms out of view.

/** Where the disc's underside is to a rod straight under it at x, the plate swung a aside (the drawing's units, for the
 *  face; its thickness shows PLATE_DEPTH further on). Pushed up right of the disc's middle, it swings away to the left;
 *  the underside rises as it goes, so the rod can follow it. */
export const discY = (x: number, a: number): number => {
  const { pin, R, L } = GUARD;
  const dx = x + L * Math.sin(a);
  return pin + L * Math.cos(a) + Math.sqrt(Math.max(0, R * R - dx * dx));
};
/** Whether a rod at x is under the disc at all. */
export const underDisc = (x: number, a: number): boolean => Math.abs(x + GUARD.L * Math.sin(a)) <= GUARD.R;
/** The angle between lo and hi at which the disc's underside, at x, has risen to y. */
export const discAngle = ({ x, y }: Vec, lo: number, hi: number): number => {
  for (let i = 0; i < 24; i++) {
    const m = (lo + hi) / 2;
    if (discY(x, m) > y) lo = m;
    else hi = m;
  }
  return (lo + hi) / 2;
};
