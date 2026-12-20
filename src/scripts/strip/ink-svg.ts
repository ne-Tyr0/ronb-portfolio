// The strip's hardware (DESIGN.md "Nav strip"), drawn in the arm's own hand: every line twice, a little off the true
// line, overshooting its ends a touch, with fine hatching on the shaded side. Made at build time (src/components/
// Strip.astro) from a fixed seed per part, so each part wobbles its own way and the same way on every load. The parts
// that move are groups the page moves (src/scripts/strip): a push button's barrel slides up into its
// nut; the kill switch's guard swings aside on its pin. Units are the drawings' own; the page scales them with the arm.

/** A push button, hanging from the bar's rule: a nut, and a ribbed barrel that slides up into it. Its underside, out,
 *  is at y = BUTTON.bottom; pushed all the way in, it has gone up by BUTTON.travel. */
export const BUTTON = { half: 16, height: 48, nut: 7, barrel: 10, bottom: 37, travel: 21 } as const;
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
 *    the button's underside); ring: the striped warning disc on it, its radius
 *  - open: at the detent (radians from hanging down, to the left); detent: nudged this far, it flies there
 *  - nudge: where the rod meets the shut disc to open it, x; lift: where it meets the open disc to knock it off, x (both
 *    in the drawing's units, from the button's middle) */
export const GUARD = {
  pin: 5,
  r: 4.5,
  R: 15,
  L: 26,
  ring: 10.5,
  open: 1,
  detent: 0.2,
  nudge: 6,
  lift: -22,
} as const;

const f = (n: number): string => n.toFixed(2);

export type Pt = [number, number];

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

/** A small, fixed random source: the same wobble on every build. */
export function rng(seed: number): (a: number) => number {
  let s = seed % 2147483647 || 1;
  return (a: number) => {
    s = (s * 16807) % 2147483647;
    return ((s / 2147483647) * 2 - 1) * a;
  };
}

/** A line through points, inked twice, each pass a little off the true line and overshooting its ends. */
export function rough(j: (a: number) => number, pts: Pt[], { closed = false, jit = 0.4, over = 1.1 } = {}): string {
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
export function ring(j: (a: number) => number, cx: number, cy: number, r: number, n = 18): string {
  const s = j(3) + 3;
  let d = '';
  for (let i = 0; i <= n; i++) {
    const a = s + (i / n) * Math.PI * 2 * 1.05;
    d += `${i ? 'L' : 'M'}${f(cx + Math.cos(a) * (r + j(0.25)))} ${f(cy + Math.sin(a) * (r + j(0.25)))}`;
  }
  return d;
}

/** Hatching across a box, slanted, clipped to it (the clip's id must be unique on the page). */
export function hatch(j: (a: number) => number, id: string, x: number, y: number, w: number, h: number, gap: number): string {
  let d = '';
  for (let t = -h; t < w + h; t += gap) d += `M${f(x + t + j(0.3))} ${f(y + h)}L${f(x + t + h + j(0.3))} ${f(y)}`;
  return `<clipPath id="${id}"><rect x="${f(x)}" y="${f(y)}" width="${f(w)}" height="${f(h)}"/></clipPath><path class="hatch" clip-path="url(#${id})" d="${d}"/>`;
}

export const ink = (d: string, cls = 'line'): string => `<path class="${cls}" d="${d}"/>`;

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
  const j = rng(seed * 104729 + 3);
  const { R, L, ring: rr } = GUARD;
  const [depthAt, faceAt] = plateTransforms(a);
  const outline = plateOutline();
  const d = `M${outline.map(([x, y]) => `${f(x)} ${f(y)}`).join('L')}Z`;
  const foot = L + R;
  let s = '';
  // The button, as the sections'.
  s += button(`${id}-b`, seed);
  // The plate's thickness: the outline again, a little down and to the right, shaded.
  s += `<g data-plate-depth transform="${depthAt}">`;
  s += `<clipPath id="${id}-dc"><path d="${d}"/></clipPath>`;
  s += `<path class="fill" d="${d}"/>`;
  let shade = '';
  for (let t = -foot; t < R * 2 + foot; t += 1.5) shade += `M${f(-R + t + j(0.3))} ${f(foot)}L${f(-R + t + foot + 6 + j(0.3))} ${f(-6)}`;
  s += `<path class="hatch" clip-path="url(#${id}-dc)" d="${shade}"/>`;
  s += ink(rough(j, outline, { closed: true, jit: 0.3, over: 0.4 }), 'fine');
  s += '</g>';
  // The face: the outline; on the disc, a warning disc of bands; at the top, the pin.
  s += `<g data-plate transform="${faceAt}">`;
  s += `<path class="fill" d="${d}"/>`;
  s += `<clipPath id="${id}-fc"><circle cx="0" cy="${L}" r="${rr}"/></clipPath>`;
  let stripes = '';
  for (let b = -rr * 2; b < rr * 2; b += 6) {
    for (let k = 0; k < 3.2; k += 0.7) {
      const x0 = b + k + j(0.12);
      stripes += `M${f(x0 - rr)} ${f(L + rr)}L${f(x0 + rr)} ${f(L - rr)}`;
    }
  }
  s += `<path class="stripe" clip-path="url(#${id}-fc)" d="${stripes}"/>`;
  s += ink(ring(j, 0, L, rr, 22), 'fine');
  s += ink(rough(j, outline, { closed: true }));
  s += `<circle class="fill" cx="0" cy="0" r="2.4"/>` + ink(ring(j, 0, 0, 2.4, 12)) + ink(ring(j, 0, 0, 3.5, 14), 'fine');
  s += `<circle class="pin" cx="0" cy="0" r="0.8"/>`;
  s += '</g>';
  return s;
}
