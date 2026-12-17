// The nav console's moving hardware (DESIGN.md "Nav console"), drawn into its SVGs: the section toggles' ribbed paddle
// levers (after the shuttle's trim panel), the kill switch's bat toggle and its chrome flip cover (after the guarded
// toggle). Everything is seen from the front and lit from the top left, a little in front: a lever pointing up shows
// its shaded underside and a bright end, pointing down its lit top and a dark end, as a real one does. Units are each
// drawing's viewBox units; angles are radians.

const SVG = 'http://www.w3.org/2000/svg';

/** The light, as a unit vector: x right, y up, z out of the page. */
const LIGHT = (() => {
  const v = [-0.35, 0.75, 0.56];
  const n = Math.hypot(...v);
  return v.map((c) => c / n) as [number, number, number];
})();
const lit = (y: number, z: number): number => Math.max(0, Math.min(1, y * LIGHT[1] + z * LIGHT[2]));
/** A steel face's colour for how much light falls on it, 0 to 1: from the shadowed steel to the bright. */
const steel = (b: number): string => `color-mix(in oklch, var(--steel-hi) ${Math.round(12 + 88 * b)}%, var(--steel-lo))`;

const path = (g: Element, cls: string): SVGPathElement => {
  let p = g.querySelector<SVGPathElement>(`path.${cls}`);
  if (!p) {
    p = document.createElementNS(SVG, 'path');
    p.setAttribute('class', cls);
    g.append(p);
  }
  return p;
};
const n1 = (v: number): string => v.toFixed(1);

/** A section toggle's lever. Its pivot is the drawing's origin; length to the end of the paddle. */
export const LEVER = { length: 70, stem: 22, stemW: 7, bladeW0: 13, bladeW: 19, thick: 7, throw: (36 * Math.PI) / 180 };

/** Draw a section lever at angle a (positive: up, toward the top of the plate), into group g. */
export function drawLever(g: SVGGElement, a: number): void {
  const { length: L, stem: S, stemW, bladeW0, bladeW, thick } = LEVER;
  const sn = Math.sin(a);
  const cs = Math.cos(a);
  const y = (s: number): number => -s * sn;
  // Its shadow on the plate: the higher a point stands off the plate, the further down and right it falls.
  const z = L * cs;
  const sx = 0.2 * z;
  const sy = y(L) + 0.34 * z;
  path(g, 'lv-shadow').setAttribute(
    'd',
    `M${n1(-stemW / 2)},2 L${n1(sx - bladeW / 2)},${n1(sy)} L${n1(sx + bladeW / 2)},${n1(sy)} L${n1(stemW / 2)},2 Z`,
  );
  path(g, 'lv-stem').setAttribute('d', `M${n1(-stemW / 2)},0 V${n1(y(S))} H${n1(stemW / 2)} V0 Z`);
  const w0 = bladeW0 / 2;
  const w1 = bladeW / 2;
  const blade = path(g, 'lv-blade');
  blade.setAttribute('d', `M${n1(-w0)},${n1(y(S))} L${n1(-w1)},${n1(y(L))} H${n1(w1)} L${n1(w0)},${n1(y(S))} Z`);
  // The face toward you: its upper side when the lever points down, its underside when it points up.
  const face = a >= 0 ? lit(-cs, sn) : lit(cs, -sn);
  blade.style.fill = steel(face);
  // The ribs across it, each a dark groove with a lit edge above it; closer together as the lever points at you.
  let dark = '';
  let light = '';
  for (let s = S + 4; s < L - 2; s += 4.6) {
    const hw = w0 + ((w1 - w0) * (s - S)) / (L - S) - 1.3;
    const yy = y(s);
    dark += `M${n1(-hw)},${n1(yy)}H${n1(hw)}`;
    light += `M${n1(-hw)},${n1(yy - 0.9 * Math.abs(cs) * Math.sign(sn || 1))}H${n1(hw)}`;
  }
  path(g, 'lv-rib-l').setAttribute('d', light);
  path(g, 'lv-rib-d').setAttribute('d', dark);
  // The paddle's end, square to the lever: a strip as tall as the paddle is thick, foreshortened.
  const h = thick * Math.abs(cs);
  const end = path(g, 'lv-end');
  end.setAttribute('d', `M${n1(-w1)},${n1(y(L) - h / 2)} H${n1(w1)} V${n1(y(L) + h / 2)} H${n1(-w1)} Z`);
  end.style.fill = steel(lit(sn, cs));
}

/** The kill switch's bat toggle: a tapered round stem with a ball end, pivoting at (0, pivot). */
export const BAT = { pivot: 6, length: 40, ball: 6, throw: (30 * Math.PI) / 180 };

export function drawBat(g: SVGGElement, a: number): void {
  const { pivot: P, length: L, ball } = BAT;
  const sn = Math.sin(a);
  const cs = Math.cos(a);
  const ty = P - L * sn;
  const z = L * cs;
  path(g, 'bt-shadow').setAttribute(
    'd',
    `M-3.5,${n1(P + 2)} L${n1(0.2 * z - 6)},${n1(ty + 0.34 * z)} L${n1(0.2 * z + 6)},${n1(ty + 0.34 * z)} L3.5,${n1(P + 2)} Z`,
  );
  path(g, 'bt-stem').setAttribute('d', `M-3.4,${n1(P)} L-2.3,${n1(ty)} H2.3 L3.4,${n1(P)} Z`);
  const r = ball;
  path(g, 'bt-ball').setAttribute('d', `M${n1(-r)},${n1(ty)} a${r},${r} 0 1,0 ${n1(2 * r)},0 a${r},${r} 0 1,0 ${n1(-2 * r)},0 Z`);
}

/** The kill switch's flip cover: hinged across the top at y = hinge, this long, this wide. Angle 0 is shut over the
 *  toggle; it opens up and toward you, past upright, to `open`. */
export const COVER = { hinge: -46, length: 80, half: 22, open: (100 * Math.PI) / 180, detent: (70 * Math.PI) / 180 };

export function drawCover(g: SVGGElement, a: number): void {
  const { hinge: H, length: L, half: W } = COVER;
  const c = Math.cos(a);
  const yl = H + L * c;
  const out = c >= 0;
  const r = Math.min(11, Math.abs(yl - H) / 2);
  const d = out
    ? `M${-W},${H} V${n1(yl - r)} Q${-W},${n1(yl)} ${n1(-W + r)},${n1(yl)} H${n1(W - r)} Q${W},${n1(yl)} ${W},${n1(yl - r)} V${H} Z`
    : `M${-W},${H} V${n1(yl + r)} Q${-W},${n1(yl)} ${n1(-W + r)},${n1(yl)} H${n1(W - r)} Q${W},${n1(yl)} ${W},${n1(yl + r)} V${H} Z`;
  // Shut, it throws a shadow round its foot; open, a short one under the hinge.
  const shadow = path(g, 'cv-shadow');
  shadow.setAttribute('d', d);
  shadow.setAttribute('transform', `translate(3 ${n1(4 + 3 * Math.max(0, c))})`);
  const shell = path(g, 'cv-shell');
  shell.setAttribute('d', d);
  shell.setAttribute('fill', out ? 'url(#cg-chrome)' : 'url(#cg-chrome-in)');
  // Tipping toward you, the outside turns up into the light; past upright you see into it.
  const sheen = path(g, 'cv-sheen');
  sheen.setAttribute('d', d);
  sheen.style.opacity = String(out ? 0.35 * Math.sin(a) : 0);
  path(g, 'cv-lip').setAttribute('d', `M${n1(-W + r)},${n1(yl)} H${n1(W - r)}`);
}

export interface Tween {
  stop: () => void;
}

/** Run v from `from` to `to` over ms with an ease (0 to 1 in, 0 to 1 out), calling draw each frame. */
export function tween(from: number, to: number, ms: number, ease: (t: number) => number, draw: (v: number) => void, end?: () => void): Tween {
  let raf = 0;
  const t0 = performance.now();
  const step = (now: number): void => {
    const t = ms > 0 ? Math.min(1, (now - t0) / ms) : 1;
    draw(from + (to - from) * ease(t));
    if (t < 1) raf = requestAnimationFrame(step);
    else end?.();
  };
  if (ms <= 0) {
    draw(to);
    end?.();
  } else raf = requestAnimationFrame(step);
  return { stop: () => cancelAnimationFrame(raf) };
}
