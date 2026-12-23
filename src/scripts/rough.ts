// The hand for things on paper (the Lab's pieces, the Say hello stamp, an empty picture's frame), drawn at build time:
// every line twice, a little off the true line and overshooting its ends, with fine hatching. The machinery is drawn
// with the pen (src/scripts/pen.ts).
import type { Pt } from './pen';

const f = (n: number): string => n.toFixed(2);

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
