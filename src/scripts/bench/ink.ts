// The Lab bench's drawings (DESIGN.md "Lab bench mockups"), in the hand for paper (src/scripts/rough.ts):
// every line twice, a little off the true line, hatching on the shaded side. The pieces and the mat are drawn at build
// time (components/Lab.astro) from a fixed seed each. Units are CSS pixels at the bench's own scale.
import type { Pt } from '../pen';
import { rng, rough, ring, hatch } from '../rough';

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

export type Kind = 'print' | 'cartridge' | 'tag' | 'notes';
export const SIZE: Record<Kind, { w: number; h: number }> = {
  print: { w: 200, h: 252 },
  cartridge: { w: 184, h: 214 },
  tag: { w: 236, h: 112 },
  notes: { w: 244, h: 206 },
};

/** A piece's outline: what its paper or shell fills, and what its shadow is. */
function outline(kind: Kind): Pt[] {
  const { w, h } = SIZE[kind];
  if (kind === 'cartridge')
    return [
      [0, 14],
      [14, 0],
      [w - 14, 0],
      [w, 14],
      [w, h],
      [0, h],
    ];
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
  } else if (kind === 'cartridge') {
    // Ribs to grip it by, a label let into its face, and the contacts along its foot.
    for (let i = 0; i < 6; i++) s += path('fine', rough(j, [[w / 2 - 34, 12 + i * 4.5], [w / 2 + 34, 12 + i * 4.5]], { jit: 0.25 }));
    s += path('line', rough(j, box(16, 48, w - 32, h - 104), { closed: true }));
    s += path('fine', rough(j, box(20, 52, w - 40, h - 112), { closed: true, jit: 0.3 }));
    s += path('line', rough(j, box(18, h - 38, w - 36, 26), { closed: true }));
    for (let x = 26; x < w - 24; x += 9) s += path('fine', rough(j, [[x, h - 34], [x, h - 16]], { jit: 0.2 }));
    s += hatch(j, `${id}-c`, w - 12, 16, 12, h - 16, 4);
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
