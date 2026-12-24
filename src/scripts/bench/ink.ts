// The Lab bench's drawings (DESIGN.md "Lab bench mockups"), in the hand for paper (src/scripts/rough.ts):
// every line twice, a little off the true line, hatching on the shaded side. The pieces and the mat are drawn as
// the Lab loads (draw.ts) from a fixed seed each. Units are CSS pixels at the bench's own scale.
import type { Pt } from '../pen';
import { rng, rough, ring, hatch } from '../rough';
import { PLACE } from './plate';

const f = (n: number): string => n.toFixed(1);
const box = (x: number, y: number, w: number, h: number): Pt[] => [
  [x, y],
  [x + w, y],
  [x + w, y + h],
  [x, y + h],
];
const path = (cls: string, d: string): string => `<path class="${cls}" d="${d}"/>`;
const poly = (cls: string, pts: Pt[]): string => `<path class="${cls}" d="M${pts.map(([x, y]) => `${f(x)} ${f(y)}`).join('L')}Z"/>`;
/** Points turned a radians about (cx, cy). */
const turn = (pts: Pt[], cx: number, cy: number, a: number): Pt[] =>
  pts.map(([x, y]) => [cx + (x - cx) * Math.cos(a) - (y - cy) * Math.sin(a), cy + (x - cx) * Math.sin(a) + (y - cy) * Math.cos(a)]);

export type Kind = 'print' | 'tag' | 'notes';
export const SIZE: Record<Kind, { w: number; h: number }> = {
  print: { w: 200, h: 252 },
  tag: { w: 236, h: 112 },
  notes: { w: 244, h: 206 },
};

/** A piece's outline: what its paper or shell fills, and what its shadow is. */
function outline(kind: Kind): Pt[] {
  const { w, h } = SIZE[kind];
  if (kind === 'tag')
    return [
      [0, 26],
      [26, 0],
      [w, 0],
      [w, h],
      [26, h],
      [0, h - 26],
    ];
  if (kind === 'notes') return box(0, 0, w - 10, h - 12);
  return box(0, 0, w, h);
}

/** A piece seen from above: its body (filled, so what is under it is hidden) and its shadow, hatched, which the page
 *  slides out from under it as it is lifted. */
export function piece(kind: Kind, seed: number, id: string): { body: string; shadow: string } {
  const j = rng(seed);
  const { w, h } = SIZE[kind];
  const out = outline(kind);
  let s = '';
  if (kind === 'notes') {
    // Two sheets under the top one, each a little further out.
    for (const o of [10, 5]) s += poly('fill', box(o, o + 2, w - 10, h - 12)) + path('line', rough(j, box(o, o + 2, w - 10, h - 12), { closed: true }));
  }
  s += poly('fill', out) + path('line', rough(j, out, { closed: true }));

  if (kind === 'print') {
    // The picture, inset, crossed as a drawing marks a picture still to come; two strips of tape hold it down.
    const pic = box(14, 14, w - 28, h - 78);
    s += hatch(j, `${id}-p`, 14, 14, w - 28, h - 78, 7);
    s += path('line', rough(j, pic, { closed: true }));
    s += path('fine', rough(j, [[14, 14], [w - 14, h - 64]]) + rough(j, [[w - 14, 14], [14, h - 64]]));
    for (const [cx, a] of [
      [22, -0.7],
      [w - 22, 0.7],
    ] as const) {
      const tape = turn(box(cx - 26, -8, 52, 16), cx, 0, a);
      s += poly('plate', tape) + path('fine', rough(j, tape, { closed: true, jit: 0.3 }));
    }
  } else if (kind === 'tag') {
    // An eyelet, and its string trailing off the end.
    s += path('line', ring(j, 28, h / 2, 10) + ring(j, 28, h / 2, 5.5, 12));
    s += path('line', rough(j, [[24, h / 2 - 4], [-10, h / 2 - 22], [-34, h / 2 - 14], [-52, h / 2 + 8], [-46, h / 2 + 30]], { jit: 0.6 }));
    s += path('fine', rough(j, [[48, 14], [48, h - 14]], { jit: 0.3 }));
    s += hatch(j, `${id}-t`, 0, h - 10, w, 10, 4);
  } else {
    // A ruled top sheet with its margin, and a binder clip over the top.
    for (let y = 106; y < h - 24; y += 18) s += path('fine', rough(j, [[12, y], [w - 22, y]], { jit: 0.25 }));
    s += path('fine', rough(j, [[38, 12], [38, h - 18]], { jit: 0.3 }));
    const cx = (w - 10) / 2;
    const clip: Pt[] = [
      [cx - 34, -8],
      [cx + 34, -8],
      [cx + 26, 18],
      [cx - 26, 18],
    ];
    s += poly('plate', clip) + path('line', rough(j, clip, { closed: true }));
    s += path('line', rough(j, [[cx - 18, -8], [cx - 22, -30], [cx - 8, -30], [cx - 10, -8]]) + rough(j, [[cx + 18, -8], [cx + 22, -30], [cx + 8, -30], [cx + 10, -8]]));
  }

  const sh = hatch(rng(seed + 7), `${id}-s`, -2, -2, w + 4, h + 4, 5);
  return { body: s, shadow: `${sh}${path('fine', rough(rng(seed + 9), out, { closed: true, jit: 0.3 }))}` };
}

/** The cutting mat's edge and its rulers: a tick every 50, a longer one every 250, along the top and the left. */
export function mat(w: number, h: number, seed: number): string {
  const j = rng(seed);
  let s = path('line', rough(j, box(0, 0, w, h), { closed: true, jit: 0.8, over: 3 }));
  let t = '';
  for (let x = 50; x < w; x += 50) t += rough(j, [[x, 0], [x, x % 250 ? 8 : 18]], { jit: 0.2 });
  for (let y = 50; y < h; y += 50) t += rough(j, [[0, y], [y % 250 ? 8 : 18, y]], { jit: 0.2 });
  return s + path('fine', t);
}

/** The plate RON's letters go back into (plate.ts): its edge, and three hollows with a bolt in each corner. */
export function plate(w: number, h: number, seed: number): string {
  const j = rng(seed);
  let s = path('line', rough(j, box(0, 0, w, h), { closed: true }));
  for (const i of [-1, 0, 1]) {
    const x = w / 2 + i * PLACE.gap - PLACE.w / 2;
    const y = PLACE.y - PLACE.h / 2;
    s += hatch(j, `plate-${i + 1}`, x, y, PLACE.w, PLACE.h, 9) + path('fine', rough(j, box(x, y, PLACE.w, PLACE.h), { closed: true }));
    for (const [bx, by] of [[14, 14], [PLACE.w - 14, 14], [PLACE.w - 14, PLACE.h - 14], [14, PLACE.h - 14]] as const)
      s += poly('fill', box(x + bx - 4, y + by - 4, 8, 8)) + path('fine', ring(j, x + bx, y + by, 4.5, 12));
  }
  return s;
}

/** What is drawn in the hand (held.ts): the back of a piece, or the sheet about the console. */
export type Held = Kind | 'tray';
/** One of them at its size, u times a piece's own: its hard shadow, its paper, and what makes it a tag or a page of notes. */
export function sheet(kind: Held, seed: number, w: number, h: number, u: number): string {
  const j = rng(seed);
  const cut = 26 * u;
  const out: Pt[] = kind === 'tag' ? [[0, cut], [cut, 0], [w, 0], [w, h], [cut, h], [0, h - cut]] : box(0, 0, w, h);
  const cast = 9 * u;
  let s = poly('cast', out.map(([x, y]): Pt => [x + cast, y + cast]));
  if (kind === 'notes')
    for (const o of [10, 5]) s += poly('fill', box(o, o, w, h)) + path('line', rough(j, box(o, o, w, h), { closed: true }));
  s += poly('fill', out) + path('line', rough(j, out, { closed: true }));
  if (kind === 'tag') {
    const [x, y] = [28 * u, h / 2];
    s += path('line', ring(j, x, y, 10 * u, 28) + ring(j, x, y, 5.5 * u, 20));
    s += path('line', rough(j, ([[-4, -4], [-38, -22], [-62, -14], [-80, 8], [-74, 30]] as Pt[]).map(([a, b]): Pt => [x + a * u, y + b * u]), { jit: 0.6 }));
    s += path('fine', rough(j, [[48 * u, 14 * u], [48 * u, h - 14 * u]], { jit: 0.3 }));
  } else if (kind === 'notes') {
    s += path('fine', rough(j, [[38, 12], [38, h - 12]], { jit: 0.3 }));
    const [cx, q] = [w / 2, Math.min(1, u * 0.7)];
    const at = (p: Pt[]): Pt[] => p.map(([a, b]): Pt => [cx + a * q, b * q]);
    const clip = at([[-34, -8], [34, -8], [26, 18], [-26, 18]]);
    s += poly('plate', clip) + path('line', rough(j, clip, { closed: true }));
    s += path('line', rough(j, at([[-18, -8], [-22, -30], [-8, -30], [-10, -8]])) + rough(j, at([[18, -8], [22, -30], [8, -30], [10, -8]])));
  }
  return s;
}
