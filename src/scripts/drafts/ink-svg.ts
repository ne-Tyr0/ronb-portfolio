// The strip's hardware (DESIGN.md "Nav strip"), drawn in the arm's own hand: every line twice, a little off the true
// line, overshooting its ends a touch, with fine hatching on the shaded side. Made at build time (src/components/drafts/
// Strip.astro) from a fixed seed per part, so each part wobbles its own way and the same way on every load. The parts
// that move are groups the page moves (src/scripts/drafts/nav-strip.ts): a push button's barrel slides up into its
// nut; the kill switch's cover folds up on its hinge and its toggle flips up. Units are the drawings' own; the page
// scales them with the arm.

/** A push button, hanging from the bar's rule: a nut, and a ribbed barrel that slides up into it. Its underside, out,
 *  is at y = BUTTON.bottom; pushed all the way in, it has gone up by BUTTON.travel. */
export const BUTTON = { half: 16, height: 48, nut: 7, barrel: 10, bottom: 37, travel: 21 } as const;
/** The most the arm's rod may slant from straight up to push a button (rad). */
export const BUTTON_CONE = 0.45;

/** The kill switch, hanging from the rule: a cover hinged along its top, and under it a toggle on a nut. The cover's
 *  lip is at y = hinge + length; the toggle's ball, down (off), at pivot + length, round radius ball. Open, the cover
 *  stands at COVER_OPEN (radians from hanging down); it springs open once pushed past COVER_DETENT. */
export const KILL = { half: 20, height: 44, hinge: 3, length: 34, coverHalf: 12, pivot: 16, bat: 12, ball: 3 } as const;
export const COVER_DETENT = 1.15;
export const COVER_OPEN = 1.75;

const f = (n: number): string => n.toFixed(2);

/** A small, fixed random source: the same wobble on every build. */
function rng(seed: number): (a: number) => number {
  let s = seed % 2147483647 || 1;
  return (a: number) => {
    s = (s * 16807) % 2147483647;
    return ((s / 2147483647) * 2 - 1) * a;
  };
}

type Pt = [number, number];

/** A line through points, inked twice, each pass a little off the true line and overshooting its ends. */
function rough(j: (a: number) => number, pts: Pt[], { closed = false, jit = 0.4, over = 1.1 } = {}): string {
  const P = closed ? [...pts, pts[0] as Pt] : pts;
  let d = '';
  for (let pass = 0; pass < 2; pass++) {
    for (let i = 0; i < P.length - 1; i++) {
      const [x1, y1] = P[i] as Pt;
      const [x2, y2] = P[i + 1] as Pt;
      const len = Math.hypot(x2 - x1, y2 - y1) || 1;
      const ux = (x2 - x1) / len;
      const uy = (y2 - y1) / len;
      const k = len > 6 ? 1 : 0.2;
      const o1 = Math.abs(j(over)) * k;
      const o2 = Math.abs(j(over)) * k;
      const a = [x1 - ux * o1 + j(jit), y1 - uy * o1 + j(jit)];
      const b = [x2 + ux * o2 + j(jit), y2 + uy * o2 + j(jit)];
      const mx = (a[0]! + b[0]!) / 2 - uy * j(jit * 1.4);
      const my = (a[1]! + b[1]!) / 2 + ux * j(jit * 1.4);
      d += `M${f(a[0]!)} ${f(a[1]!)}Q${f(mx)} ${f(my)} ${f(b[0]!)} ${f(b[1]!)}`;
    }
  }
  return d;
}

/** A loop round (cx, cy), a little more than once round, as a pen draws a circle. */
function ring(j: (a: number) => number, cx: number, cy: number, r: number, n = 18): string {
  const s = j(3) + 3;
  let d = '';
  for (let i = 0; i <= n; i++) {
    const a = s + (i / n) * Math.PI * 2 * 1.05;
    d += `${i ? 'L' : 'M'}${f(cx + Math.cos(a) * (r + j(0.25)))} ${f(cy + Math.sin(a) * (r + j(0.25)))}`;
  }
  return d;
}

/** A rounded box's outline as points. */
function box(x: number, y: number, w: number, h: number, r: number): Pt[] {
  const pts: Pt[] = [];
  const corners: [number, number, number][] = [
    [x + w - r, y + r, -90],
    [x + w - r, y + h - r, 0],
    [x + r, y + h - r, 90],
    [x + r, y + r, 180],
  ];
  for (const [cx, cy, a0] of corners) {
    for (let k = 0; k <= 3; k++) {
      const a = ((a0 + k * 30) * Math.PI) / 180;
      pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]);
    }
  }
  return pts;
}

/** Hatching across a box, slanted, clipped to it (the clip's id must be unique on the page). */
function hatch(j: (a: number) => number, id: string, x: number, y: number, w: number, h: number, gap: number): string {
  let d = '';
  for (let t = -h; t < w + h; t += gap) d += `M${f(x + t + j(0.3))} ${f(y + h)}L${f(x + t + h + j(0.3))} ${f(y)}`;
  return `<clipPath id="${id}"><rect x="${f(x)}" y="${f(y)}" width="${f(w)}" height="${f(h)}"/></clipPath><path class="hatch" clip-path="url(#${id})" d="${d}"/>`;
}

const ink = (d: string, cls = 'line'): string => `<path class="${cls}" d="${d}"/>`;

/** A section's push button. id makes its clip paths unique; seed its wobble. The barrel is [data-barrel]. */
export function button(id: string, seed: number): string {
  const j = rng(seed * 7919 + 17);
  const { nut, barrel: w, bottom } = BUTTON;
  const nw = 13;
  let barrel = ink(rough(j, [[-w, nut - 4], [-w, bottom - 3], [-w + 3, bottom], [w - 3, bottom], [w, bottom - 3], [w, nut - 4]]));
  for (let r = nut + 3.2; r < bottom - 3.5; r += 3.2) barrel += ink(rough(j, [[-w + 1, r], [w - 1, r]], { over: 0.2, jit: 0.25 }), 'fine');
  barrel += hatch(j, `${id}-h`, w * 0.35, nut + 1, w * 0.6, bottom - nut - 4, 1.8);
  // The barrel slides up inside the nut, so above the nut's foot it is hidden.
  let s = `<clipPath id="${id}-c"><rect x="${-BUTTON.half}" y="${nut}" width="${BUTTON.half * 2}" height="${BUTTON.height}"/></clipPath>`;
  s += `<g clip-path="url(#${id}-c)"><g data-barrel><path class="fill" d="M${-w} ${nut - 4}V${bottom - 3}L${-w + 3} ${bottom}H${w - 3}L${w} ${bottom - 3}V${nut - 4}Z"/>${barrel}</g></g>`;
  s += `<path class="fill" d="M${-nw} 0L${-nw * 0.8} ${nut}H${nw * 0.8}L${nw} 0Z"/>`;
  s += ink(rough(j, [[-nw, 0], [-nw * 0.8, nut], [nw * 0.8, nut], [nw, 0]]));
  s += ink(rough(j, [[-nw * 0.3, 0.5], [-nw * 0.26, nut]], { over: 0.3 }), 'fine') + ink(rough(j, [[nw * 0.3, 0.5], [nw * 0.26, nut]], { over: 0.3 }), 'fine');
  return s;
}

/** The kill switch: hinge, toggle ([data-stem] and [data-ball], down), cover ([data-cover], closed). */
export function guard(id: string, seed: number): string {
  const j = rng(seed * 104729 + 3);
  const { hinge, length, coverHalf: cw, pivot, bat, ball } = KILL;
  let s = '';
  // The toggle, behind the cover: its nut, its stem (drawn hanging down), its ball.
  s += `<circle class="fill" cx="0" cy="${pivot}" r="5.5"/>` + ink(ring(j, 0, pivot, 5.5)) + ink(ring(j, 0, pivot, 2.4, 12), 'fine');
  s += `<g data-stem>${ink(rough(j, [[-2, pivot + 2], [-1.3, pivot + bat], [1.3, pivot + bat], [2, pivot + 2]], { over: 0.3 }))}</g>`;
  s += `<g data-ball><circle class="fill" cx="0" cy="${pivot + bat}" r="${ball}"/>${ink(ring(j, 0, pivot + bat, ball, 12))}</g>`;
  // The cover, hinged along its top.
  let cover = `<path class="fill" d="M${-cw} ${hinge}H${cw}V${hinge + length}H${-cw}Z"/>`;
  cover += ink(rough(j, box(-cw, hinge, cw * 2, length, 3), { closed: true }));
  cover += hatch(j, `${id}-h`, cw * 0.4, hinge + 2, cw * 0.55, length - 4, 2);
  cover += ink(rough(j, [[-4, hinge + length - 5], [4, hinge + length - 5]], { over: 0.3 }));
  s += `<g data-cover>${cover}</g>`;
  // The hinge, over all.
  s += ink(rough(j, [[-cw - 3, hinge], [cw + 3, hinge]], { over: 0.3 }));
  s += ink(ring(j, -cw - 3, hinge, 2, 10), 'fine') + ink(ring(j, cw + 3, hinge, 2, 10), 'fine');
  return s;
}
