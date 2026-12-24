// Letters cut the way the owner's RON wordmark is (src/assets/ron-mark.svg): heavy capitals on a height of 100, corners
// cut off, feet splayed, the counters sharp. R, O and N are the wordmark's own; the rest of the alphabet is drawn to stand
// beside them, so any name can be set in it (Work, src/components/Work.astro). NOISE is only passed through on the way to
// a letter (src/scripts/scramble.ts). Each: its width, its outline.
export type Glyph = readonly [width: number, d: string];

export const GLYPHS = {
  R: [80, 'M0 100L0 16L40 0L72 16L72 52L56 66L80 100L46 100L34 40L22 100Z'],
  O: [72, 'M0 22L22 0L50 0L72 22L72 78L50 100L22 100L0 78ZM22 30L30 22L42 22L50 30L50 70L42 78L30 78L22 70Z'],
  N: [70, 'M0 100L0 16L14 0L28 16L56 0L70 16L70 100L46 100L34 40L22 100Z'],
  A: [84, 'M0 100L22 18L42 0L62 18L84 100L56 100L51 78L33 78L28 100ZM42 34L37 58L47 58Z'],
  E: [62, 'M0 18L16 0L62 0L54 24L26 24L26 39L50 39L50 60L26 60L26 76L54 76L62 100L16 100L0 82Z'],
  T: [72, 'M0 0L72 0L72 14L60 26L49 26L49 100L23 100L23 26L12 26L0 14Z'],
  B: [74, 'M0 16L16 0L52 0L70 16L70 38L60 50L74 62L74 84L56 100L0 100ZM26 23L26 40L40 40L45 35L45 28L40 23ZM26 60L26 77L42 77L48 71L48 66L42 60Z'],
  C: [70, 'M0 22L22 0L70 0L60 26L34 26L26 34L26 66L34 74L60 74L70 100L22 100L0 78Z'],
  D: [74, 'M0 16L16 0L50 0L74 24L74 76L50 100L0 100ZM26 24L26 76L40 76L48 68L48 32L40 24Z'],
  F: [60, 'M0 18L16 0L60 0L52 24L26 24L26 42L48 42L48 64L26 64L26 100L0 100Z'],
  G: [74, 'M0 22L22 0L70 0L60 26L34 26L26 34L26 66L34 74L48 74L48 64L38 64L38 44L74 44L74 84L58 100L22 100L0 78Z'],
  H: [76, 'M0 14L13 0L26 14L26 38L50 38L50 14L63 0L76 14L76 100L50 100L50 62L26 62L26 100L0 100Z'],
  I: [28, 'M0 14L14 0L28 14L28 100L0 100Z'],
  J: [62, 'M34 14L48 0L62 14L62 80L44 100L16 100L0 82L0 62L26 62L26 74L34 74Z'],
  K: [78, 'M0 14L13 0L26 14L26 36L46 0L76 0L54 46L78 100L48 100L34 66L26 78L26 100L0 100Z'],
  L: [58, 'M0 14L13 0L26 14L26 76L50 76L58 100L16 100L0 82Z'],
  M: [96, 'M0 100L0 16L14 0L28 12L48 40L68 12L82 0L96 16L96 100L70 100L70 52L52 78L44 78L26 52L26 100Z'],
  P: [72, 'M0 100L0 16L16 0L52 0L72 18L72 46L52 64L26 64L26 100ZM26 24L26 42L40 42L46 36L46 30L40 24Z'],
  Q: [76, 'M0 22L22 0L50 0L72 22L72 74L76 80L76 100L22 100L0 78ZM22 30L30 22L42 22L50 30L50 70L42 78L30 78L22 70Z'],
  S: [68, 'M0 20L20 0L64 0L56 24L30 24L26 28L26 34L32 38L54 42L68 56L68 82L50 100L2 100L10 76L38 76L42 72L42 66L36 62L14 58L0 44Z'],
  U: [72, 'M0 14L13 0L26 14L26 68L32 76L40 76L46 68L46 14L59 0L72 14L72 78L50 100L22 100L0 78Z'],
  V: [82, 'M0 0L28 0L41 62L54 0L82 0L58 84L41 100L24 84Z'],
  W: [100, 'M0 0L26 0L32 60L42 28L50 16L58 28L68 60L74 0L100 0L90 84L76 100L62 84L50 52L38 84L24 100L10 84Z'],
  X: [78, 'M0 0L28 0L39 28L50 0L78 0L54 50L78 100L50 100L39 72L28 100L0 100L24 50Z'],
  Y: [78, 'M0 0L28 0L39 32L50 0L78 0L52 58L52 100L26 100L26 58Z'],
  Z: [66, 'M0 14L14 0L66 0L66 22L34 76L58 76L66 100L0 100L0 78L32 24L10 24Z'],
} as const satisfies Record<string, Glyph>;

/** What a letter flickers through: other cut letters, figures and marks. */
export const NOISE: readonly Glyph[] = [
  [74, 'M0 0L26 0L26 36L44 0L74 0L50 48L74 100L44 100L26 62L26 100L0 100Z'],
  [76, 'M0 0L28 0L38 30L48 0L76 0L54 50L76 100L48 100L38 70L28 100L0 100L22 50Z'],
  [70, 'M0 0L70 0L70 22L34 76L70 76L70 100L0 100L0 78L36 24L0 24Z'],
  [66, 'M0 14L14 0L66 0L58 24L26 24L26 38L66 38L66 86L52 100L0 100L8 76L40 76L40 62L0 62Z'],
  [66, 'M0 0L66 0L66 20L38 100L10 100L36 24L0 24Z'],
  [72, 'M44 0L66 0L66 58L72 58L72 78L66 78L66 100L42 100L42 78L0 78L0 58ZM42 36L28 58L42 58Z'],
  [72, 'M0 20L18 0L54 0L72 20L72 80L54 100L18 100L0 80ZM26 26L46 26L46 40L26 40ZM26 60L46 60L46 74L26 74Z'],
  [80, 'M14 0L34 0L34 24L46 24L46 0L66 0L66 24L80 24L80 42L66 42L66 58L80 58L80 76L66 76L66 100L46 100L46 76L34 76L34 100L14 100L14 76L0 76L0 58L14 58L14 42L0 42L0 24L14 24ZM34 42L34 58L46 58L46 42Z'],
  [70, 'M44 0L70 0L26 100L0 100Z'],
  [66, 'M0 0L66 0L66 100L0 100Z'],
  [70, 'M0 0L70 0L70 22L0 22ZM0 39L70 39L70 61L0 61ZM0 78L70 78L70 100L0 100Z'],
  [72, 'M0 14L36 0L72 14L36 100Z'],
  [74, 'M24 14L50 14L50 37L74 37L74 63L50 63L50 86L24 86L24 63L0 63L0 37L24 37Z'],
  [70, 'M0 0L30 0L70 50L30 100L0 100L40 50Z'],
];

/** The space between two words, on the same height. */
export const WORD = 34;
/** The space between two letters, set by eye, not by their boxes: the same air (AIR, averaged over their height, counted no
 *  deeper than DEEP) between every pair, nowhere nearer than NEAR, and tucked no further into one another than TUCK. Boxes set apart by one number left R and O twice as
 *  far apart as O and N, as R's bowl stands back over its foot and O's corners are cut. */
const AIR = 13;
const DEEP = 22;
const NEAR = 7;
const TUCK = -12;
/** How far a letter stands in from its box at each height, on its left and on its right. */
const sides = (c: string): [number[], number[]] => {
  const [w, d] = GLYPHS[c as keyof typeof GLYPHS];
  const p = (d.split('Z')[0]!.match(/[\d.]+ [\d.]+/g) ?? []).map((s) => s.split(' ').map(Number) as [number, number]);
  const left: number[] = [];
  const right: number[] = [];
  for (let y = 0.5; y < 100; y++) {
    const at = p.flatMap(([x0, y0], i) => {
      const [x1, y1] = p[(i + 1) % p.length]!;
      return (y0 - y) * (y1 - y) < 0 ? [x0 + ((x1 - x0) * (y - y0)) / (y1 - y0)] : [];
    });
    left.push(Math.min(...at, w));
    right.push(w - Math.max(...at, 0));
  }
  return [left, right];
};
export function between(a: string, b: string): number {
  const r = sides(a)[1];
  const l = sides(b)[0];
  const near = (gap: number): boolean => r.some((v, i) => l.some((w, k) => Math.hypot(Math.max(0, v + w + gap), i - k) < NEAR));
  const air = (gap: number): number => r.reduce((s, v, i) => s + Math.min(DEEP, v + l[i]! + gap), 0) / r.length;
  let gap = NEAR + 3;
  while (gap > TUCK && air(gap) > AIR && !near(gap - 0.5)) gap -= 0.5;
  return gap;
}
/** A word's width. */
export const widthOf = (word: string): number =>
  [...word].reduce((w, c, i, all) => w + GLYPHS[c as keyof typeof GLYPHS][0] + (i ? between(all[i - 1]!, c) : 0), 0);
