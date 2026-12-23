// The workshop's things (DESIGN.md "The machine on the bench"), in the pen of the arm: one for each project, and the tools
// about them. Each is drawn round its middle, with what it is solid with (circles, for bodies.ts) and where it hangs from.
import { Pen, rect, round, type Pt } from '../pen';

export interface Thing {
  w: number;
  h: number;
  svg: string;
  /** What it is solid with: x, y, r. */
  body: [number, number, number][];
  /** Where its string is tied. */
  hook: Pt;
}
/** A box with its corners cut by c. */
export const cut = (x0: number, y0: number, x1: number, y1: number, c: number): Pt[] => [
  [x0 + c, y0], [x1 - c, y0], [x1, y0 + c], [x1, y1 - c], [x1 - c, y1], [x0 + c, y1], [x0, y1 - c], [x0, y0 + c],
];
const move = (pts: Pt[], x: number, y: number): Pt[] => pts.map(([a, b]): Pt => [a + x, b + y]);

function handheld(): Thing {
  const p = new Pen(11, 'hh', { w: 2 });
  let s = p.part(cut(-96, -158, 96, 158, 20), 1.3);
  s += p.hatch([[70, -150], [92, -130], [92, 134], [70, 152]], -0.8, 6);
  s += p.part(cut(-76, -134, 70, -14, 8), 1) + p.part(rect(-62, -122, 56, -28), 0.8);
  // On its screen: a town's roofs, a line shot to the corner, someone on the end of it.
  s += p.line([[-62, -44], [-48, -44], [-48, -62], [-30, -62], [-30, -38], [-12, -38], [-12, -54], [6, -54], [6, -36], [24, -36], [24, -70], [42, -70], [42, -48], [56, -48]], 0.8);
  s += p.line([[48, -120], [6, -78]], 0.7) + p.disc(2, -74, 6, 0.8, 0) + p.line([[2, -68], [-8, -58]], 0.7) + p.line([[-2, -66], [6, -56]], 0.7);
  s += p.part([[-70, 34], [-52, 34], [-52, 16], [-34, 16], [-34, 34], [-16, 34], [-16, 52], [-34, 52], [-34, 70], [-52, 70], [-52, 52], [-70, 52]], 1);
  s += p.disc(24, 58, 14, 1) + p.disc(56, 34, 14, 1);
  s += p.part(cut(-34, 92, -8, 102, 4), 0.8) + p.part(cut(2, 92, 28, 102, 4), 0.8);
  for (let i = 0; i < 5; i++) s += p.line([[34 + i * 9, 140], [48 + i * 9, 116]], 0.9);
  s += p.disc(0, -158, 9, 1, 0) + p.disc(0, -158, 4, 0.7, 0);
  return { w: 200, h: 330, svg: s, body: [[-48, -110, 48], [48, -110, 48], [-48, -20, 48], [48, -20, 48], [-48, 60, 48], [48, 60, 48], [-48, 110, 48], [48, 110, 48]], hook: [0, -158] };
}
function lamp(): Thing {
  const p = new Pen(23, 'lamp', { w: 2 });
  let s = p.disc(0, 26, 84, 1.2);
  s += p.hatch(move(round(80), 0, 26).filter(([x, y]) => x + y > 40), -0.8, 7);
  // The filament: a line of thought.
  s += p.line([[-16, -52], [-20, -6], [-34, 22], [-18, 34], [-8, 6], [4, 40], [14, 6], [24, 34], [36, 18], [20, -8], [16, -52]], 1.2);
  for (const x of [-52, 0, 52]) s += p.line([[x * 0.45, -62], [x * 1.5, -8], [x * 1.62, 36], [x * 0.9, 96], [0, 118]], 0.9);
  s += p.line([[-86, 26], [0, 44], [86, 26]], 0.9) + p.disc(0, 118, 7, 0.9, 0);
  s += p.part([[-34, -58], [34, -58], [28, -96], [-28, -96]], 1.1) + p.hatch([[4, -58], [34, -58], [28, -96], [4, -96]], 0, 6);
  s += p.part(cut(-20, -122, 20, -96, 6), 1.1) + p.disc(0, -126, 7, 1, 0);
  return { w: 180, h: 260, svg: s, body: [[0, 26, 86], [0, -76, 34], [0, -106, 20]], hook: [0, -126] };
}
function satellite(): Thing {
  const p = new Pen(37, 'sat', { w: 2 });
  let s = '';
  for (const k of [-1, 1]) {
    const pane = rect(Math.min(k * 74, k * 206), -44, Math.max(k * 74, k * 206), 44);
    s += p.line([[k * 46, 0], [k * 76, 0]], 2.4) + p.part(pane, 1.1) + p.hatch(pane, -0.8, 11);
    for (const x of [107, 140, 173]) s += p.line([[k * x, -44], [k * x, 44]], 0.8);
    s += p.line([[k * 74, 0], [k * 206, 0]], 0.8);
  }
  s += p.part(cut(-46, -64, 46, 64, 6), 1.3) + p.hatch(rect(12, -60, 44, 60), 0, 5) + p.part(rect(-34, -50, 2, -22), 0.8) + p.disc(-16, 8, 13, 0.9) + p.line([[-34, 38], [2, 38]], 0.8) + p.line([[-34, 47], [-8, 47]], 0.8);
  s += p.part([[-44, 76], [44, 76], [24, 98], [-24, 98]], 1.1) + p.line([[0, 98], [0, 122]], 1.2) + p.disc(0, 126, 6, 0.9, 0) + p.line([[-46, 74], [0, 122], [46, 74]], 0.7);
  s += p.line([[0, -64], [0, -88]], 1.4) + p.disc(0, -92, 7, 1, 0);
  return { w: 420, h: 236, svg: s, body: [[0, -28, 44], [0, 28, 44], [0, 92, 30], [-100, 0, 40], [-164, 0, 42], [100, 0, 40], [164, 0, 42]], hook: [0, -92] };
}
function gear(r: number, n: number, seed: number): Thing {
  const p = new Pen(seed, `gear${seed}`, { w: 1.8 });
  const pts: Pt[] = [];
  for (let i = 0; i < n; i++) for (const [t, k] of [[0, 0.84], [0.18, 0.84], [0.28, 1], [0.62, 1], [0.72, 0.84]] as const) pts.push([Math.cos(((i + t) / n) * Math.PI * 2) * r * k, Math.sin(((i + t) / n) * Math.PI * 2) * r * k]);
  return { w: r * 2, h: r * 2, svg: p.part(pts, 1) + p.loop(0, 0, r * 0.62, 0.9) + p.hatch(round(r * 0.6), -0.8, 6) + p.disc(0, 0, r * 0.26, 1), body: [[0, 0, r]], hook: [0, -r * 0.7] };
}
function spanner(): Thing {
  const p = new Pen(51, 'span', { w: 1.8 });
  const s = p.part([[-13, -62], [-34, -84], [-34, -120], [-14, -98], [14, -98], [34, -120], [34, -84], [13, -62], [11, 78], [24, 92], [24, 118], [0, 130], [-24, 118], [-24, 92], [-11, 78]], 1.2) + p.disc(0, 106, 11, 0.9, 0) + p.hatch([[2, -58], [12, -58], [10, 76], [2, 76]], -0.8, 5) + p.line([[-5, -50], [-5, 66]], 0.7);
  return { w: 70, h: 254, svg: s, body: [[0, -92, 30], [0, -50, 15], [0, -18, 14], [0, 14, 14], [0, 46, 14], [0, 76, 15], [0, 106, 25]], hook: [0, 106] };
}
function driver(): Thing {
  const p = new Pen(63, 'driv', { w: 1.8 });
  const s = p.part([[-5, -10], [5, -10], [5, -112], [9, -126], [-9, -126], [-5, -112]], 1) + p.part(cut(-17, -14, 17, 96, 9), 1.2) + p.hatch(rect(3, -8, 16, 90), 0, 5) + p.line([[-8, 0], [-8, 84]], 0.8) + p.line([[-17, 8], [17, 8]], 0.8) + p.disc(0, 84, 4, 0.8, 0);
  return { w: 40, h: 226, svg: s, body: [[0, 78, 18], [0, 46, 18], [0, 12, 18], [0, -24, 8], [0, -52, 8], [0, -80, 8], [0, -112, 10]], hook: [0, 84] };
}
function floppy(): Thing {
  const p = new Pen(77, 'flop', { w: 1.8 });
  const s = p.part([[-62, -62], [48, -62], [62, -48], [62, 62], [-62, 62]], 1.2) + p.part(rect(-34, -62, 32, -20), 0.9) + p.part(rect(6, -56, 22, -26), 0.8) + p.part(rect(-44, 2, 44, 62), 0.9) + p.line([[-34, 18], [34, 18]], 0.7) + p.line([[-34, 32], [34, 32]], 0.7) + p.line([[-34, 46], [10, 46]], 0.7) + p.hatch(rect(-34, -62, 6, -20), -0.8, 6);
  return { w: 128, h: 128, svg: s, body: [[-31, -31, 31], [31, -31, 31], [-31, 31, 31], [31, 31, 31], [0, 0, 40]], hook: [0, -58] };
}
function tape(): Thing {
  const p = new Pen(89, 'tape', { w: 1.8 });
  return { w: 116, h: 116, svg: p.disc(0, 0, 56, 1.2) + p.hatch(round(54), -0.8, 6) + p.disc(0, 0, 33, 1) + p.loop(0, 0, 40, 0.7) + p.part([[52, 4], [78, 8], [76, 26], [50, 24]], 0.9), body: [[0, 0, 57]], hook: [0, -52] };
}
export const THINGS = { handheld: handheld(), lamp: lamp(), satellite: satellite(), gear: gear(52, 11, 41), cog: gear(34, 8, 43), spanner: spanner(), driver: driver(), floppy: floppy(), tape: tape() };
export type ThingId = keyof typeof THINGS;
