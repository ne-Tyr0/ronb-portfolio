// The arm as flat outlines, for the two drawn looks (A CAD and B ink): every part back to front, each a closed outline
// in px. Links keep their two circles, so the CAD look can draw true arcs and the ink look can sample them.
import { CARD, R, type Frame, type Vec } from './rig';

export type Pt = [number, number];
export type Outline =
  | { kind: 'hull'; a: Pt; ra: number; b: Pt; rb: number }
  | { kind: 'circle'; c: Pt; r: number }
  | { kind: 'poly'; pts: Pt[] };
export type Role = 'frame' | 'link' | 'housing' | 'hub' | 'tool' | 'pad' | 'card' | 'label';
export interface Part {
  id: string;
  role: Role;
  o: Outline;
}

const TAU = Math.PI * 2;
const hull = (a: Pt, ra: number, b: Pt, rb: number): Outline => ({ kind: 'hull', a, ra, b, rb });
const circle = (c: Pt, r: number): Outline => ({ kind: 'circle', c, r });
const poly = (pts: Pt[]): Outline => ({ kind: 'poly', pts });
export const pt = (v: Vec): Pt => [v.x, v.y];

/** A frame at o turned to angle a: (x along, y across) in u to px. sx squeezes x, for a tool change. */
export function local(o: Vec, a: number, u: number, sx = 1): (x: number, y: number) => Pt {
  const c = Math.cos(a);
  const s = Math.sin(a);
  return (x, y) => [o.x + (x * sx * c - y * s) * u, o.y + (x * sx * s + y * c) * u];
}

const NS = 'http://www.w3.org/2000/svg';
export function svgEl<K extends keyof SVGElementTagNameMap>(tag: K, cls: string, parent: Element): SVGElementTagNameMap[K] {
  const e = document.createElementNS(NS, tag);
  if (cls) e.setAttribute('class', cls);
  parent.append(e);
  return e;
}

/** The hose: a quadratic Bézier from the base, up over the upper arm, into the elbow. */
export function hose(f: Frame): [Vec, Vec, Vec] {
  const { u, j0 } = f.g;
  const [, j1, j2] = f.j;
  const n = { x: Math.sin(f.a[1]), y: -Math.cos(f.a[1]) }; // the upper arm's outer side
  return [
    { x: j0.x - 0.3 * u, y: j0.y - 0.36 * u },
    { x: (j1.x + j2.x) / 2 + n.x * 1.15 * u, y: (j1.y + j2.y) / 2 + n.y * 1.15 * u },
    { x: j2.x - 0.12 * u + n.x * 0.1 * u, y: j2.y - 0.28 * u },
  ];
}

export function quad(h: [Vec, Vec, Vec], t: number): Pt {
  const s = 1 - t;
  return [s * s * h[0].x + 2 * s * t * h[1].x + t * t * h[2].x, s * s * h[0].y + 2 * s * t * h[1].y + t * t * h[2].y];
}

/** The ribbed base block: a trapezoid from the wall plate to J0. */
export function block(f: Frame): Pt[] {
  const { u, wall, j0 } = f.g;
  return [
    [wall + 0.16 * u, j0.y - 0.55 * u],
    [j0.x, j0.y - 0.42 * u],
    [j0.x, j0.y + 0.42 * u],
    [wall + 0.16 * u, j0.y + 0.55 * u],
  ];
}

/** Every part of the arm, back to front. */
export function parts(f: Frame): Part[] {
  const { u, wall, j0 } = f.g;
  const [, j1, j2, j3] = f.j;
  const out: Part[] = [];
  const add = (id: string, role: Role, o: Outline): void => {
    out.push({ id, role, o });
  };
  if (!f.card.held) card(f, add);
  add('plate', 'frame', poly([[wall, j0.y - 0.95 * u], [wall + 0.16 * u, j0.y - 0.95 * u], [wall + 0.16 * u, j0.y + 0.8 * u], [wall, j0.y + 0.8 * u]]));
  add('bolt0', 'hub', circle([wall + 0.08 * u, j0.y - 0.8 * u], 0.035 * u));
  add('bolt1', 'hub', circle([wall + 0.08 * u, j0.y + 0.65 * u], 0.035 * u));
  add('block', 'frame', poly(block(f)));
  add('link0', 'link', hull(pt(j0), R.base0 * u, pt(j1), R.base1 * u));
  add('j0', 'housing', circle(pt(j0), R.j0 * u));
  add('hub0', 'hub', circle(pt(j0), R.hub0 * u));
  add('link1', 'link', hull(pt(j1), R.upper1 * u, pt(j2), R.upper2 * u));
  add('j1', 'housing', circle(pt(j1), R.j1 * u));
  add('hub1', 'hub', circle(pt(j1), R.hub1 * u));
  add('link2', 'link', hull(pt(j2), R.fore * u, pt(j3), R.fore * u));
  const F = local(j2, f.a[2], u);
  add('band', 'housing', poly([F(0.5, -0.19), F(0.78, -0.19), F(0.78, 0.19), F(0.5, 0.19)]));
  add('j2', 'housing', circle(pt(j2), R.j2 * u));
  add('hub2', 'hub', circle(pt(j2), R.hub2 * u));
  if (f.card.held) card(f, add);
  tool(f, add);
  add('wrist', 'housing', circle(pt(j3), R.wrist * u));
  add('hub3', 'hub', circle(pt(j3), 0.09 * u));
  return out;
}

function tool(f: Frame, add: (id: string, role: Role, o: Outline) => void): void {
  const { u } = f.g;
  const T = local(f.j[3], f.a[3], u, 0.15 + 0.85 * f.ext);
  const g = f.grip;
  const box = (x0: number, x1: number, y0: number, y1: number): Outline => poly([T(x0, y0), T(x1, y0), T(x1, y1), T(x0, y1)]);
  add('flange', 'tool', box(0, 0.12, -0.19, 0.19));
  if (f.tool === 'gripper') {
    // Two parallel fingers that slide shut, rubber pads on their inner faces.
    const h = 0.03 + 0.17 * (1 - g);
    add('palm', 'housing', box(0.1, 0.4, -0.27, 0.27));
    for (const k of [-1, 1]) {
      const i = h * k;
      const o = (h + 0.08) * k;
      add(`finger${k}`, 'tool', poly([T(0.36, i), T(1, i), T(1, i + 0.045 * k), T(0.94, o), T(0.36, o)]));
      add(`pad${k}`, 'pad', box(0.66, 0.98, i - 0.022 * k, i));
    }
  } else if (f.tool === 'claw') {
    // Two curved jaws that swing on pivots.
    add('body', 'housing', poly([T(0.1, -0.21), T(0.4, -0.15), T(0.4, 0.15), T(0.1, 0.21)]));
    const al = 0.15 + 0.5 * (1 - g);
    for (const k of [-1, 1]) {
      const p: Pt = [0.36, 0.12 * k];
      const kn: Pt = [p[0] + 0.4 * Math.cos(k * al), p[1] + 0.4 * Math.sin(k * al)];
      const tip: Pt = [kn[0] + 0.38 * Math.cos(k * (al - 0.62)), kn[1] + 0.38 * Math.sin(k * (al - 0.62))];
      add(`jaw${k}a`, 'tool', hull(T(...p), 0.075 * u, T(...kn), 0.06 * u));
      add(`jaw${k}b`, 'tool', hull(T(...kn), 0.06 * u, T(...tip), 0.035 * u));
      add(`pin${k}`, 'hub', circle(T(...p), 0.035 * u));
    }
  } else {
    // The hand from the owner's sketch: three jointed fingers that curl in, the middle one behind.
    add('palm', 'housing', poly([T(0.08, -0.19), T(0.14, -0.25), T(0.36, -0.25), T(0.36, 0.25), T(0.14, 0.25), T(0.08, 0.19)]));
    const fingers: [number, number][] = [[0, 0], [-1, -0.17], [1, 0.17]];
    for (const [k, by] of fingers) {
      const t1 = k * (0.5 - 0.6 * g);
      const t2 = t1 - k * (0.2 + 0.5 * g) + (k === 0 ? 0.25 * g : 0);
      const b: Pt = [0.32, by];
      const kn: Pt = [b[0] + 0.34 * Math.cos(t1), b[1] + 0.34 * Math.sin(t1)];
      const tip: Pt = [kn[0] + 0.28 * Math.cos(t2), kn[1] + 0.28 * Math.sin(t2)];
      add(`f${k}a`, 'tool', hull(T(...b), 0.065 * u, T(...kn), 0.055 * u));
      add(`f${k}b`, 'tool', hull(T(...kn), 0.055 * u, T(...tip), 0.04 * u));
      add(`k${k}`, 'hub', circle(T(...kn), 0.03 * u));
    }
  }
}

function card(f: Frame, add: (id: string, role: Role, o: Outline) => void): void {
  const C = local(f.card, f.card.a, f.g.u);
  const w = CARD.w / 2;
  const h = CARD.h / 2;
  const cut = CARD.cut;
  // The outline with its cut corner and the write-protect notch on the left edge, then the label.
  add('card', 'card', poly([C(-w, -h), C(w - cut, -h), C(w, -h + cut), C(w, h), C(-w, h), C(-w, 0.03), C(-w + 0.025, 0.03), C(-w + 0.025, -0.07), C(-w, -0.07)]));
  add('label', 'label', poly([C(-w + 0.055, -h + 0.13), C(w - 0.045, -h + 0.13), C(w - 0.045, h - 0.045), C(-w + 0.055, h - 0.045)]));
}

const n1 = (v: number): number => Math.round(v * 10) / 10;
const P = (x: number, y: number): string => `${n1(x)} ${n1(y)}`;

/** An outline as an SVG path, with true arcs. */
export function pathD(o: Outline): string {
  if (o.kind === 'circle') return circleD(o.c, o.r);
  if (o.kind === 'poly') return `M${o.pts.map((p) => P(p[0], p[1])).join('L')}Z`;
  return hullD(o.a, o.ra, o.b, o.rb);
}

export function circleD(c: Pt, r: number): string {
  return `M${P(c[0] - r, c[1])}a${n1(r)} ${n1(r)} 0 1 0 ${n1(2 * r)} 0a${n1(r)} ${n1(r)} 0 1 0 ${n1(-2 * r)} 0Z`;
}

/** The hull of two circles: along the tangent on one side, round b's far end, back along the other tangent, round a. */
function hullD(a: Pt, ra: number, b: Pt, rb: number): string {
  const d = Math.hypot(b[0] - a[0], b[1] - a[1]);
  if (d <= Math.abs(ra - rb) + 0.01) return ra >= rb ? circleD(a, ra) : circleD(b, rb);
  const th = Math.atan2(b[1] - a[1], b[0] - a[0]);
  const be = Math.acos((ra - rb) / d);
  const at = (c: Pt, r: number, t: number): string => P(c[0] + r * Math.cos(t), c[1] + r * Math.sin(t));
  return (
    `M${at(a, ra, th + be)}L${at(b, rb, th + be)}` +
    `A${n1(rb)} ${n1(rb)} 0 ${2 * be > Math.PI ? 1 : 0} 0 ${at(b, rb, th - be)}` +
    `L${at(a, ra, th - be)}A${n1(ra)} ${n1(ra)} 0 ${2 * be < Math.PI ? 1 : 0} 0 ${at(a, ra, th + be)}Z`
  );
}

/** Points round an outline about `step` px apart, starting at the same place on the part every frame. */
export function sample(o: Outline, step: number): Pt[] {
  const out: Pt[] = [];
  if (o.kind === 'circle') {
    const n = Math.max(12, Math.round((TAU * o.r) / step));
    for (let i = 0; i < n; i++) {
      const t = -Math.PI / 2 + (i / n) * TAU;
      out.push([o.c[0] + o.r * Math.cos(t), o.c[1] + o.r * Math.sin(t)]);
    }
    return out;
  }
  if (o.kind === 'poly') {
    const ps = o.pts;
    ps.forEach((a, i) => {
      const b = ps[(i + 1) % ps.length];
      const n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / step));
      for (let k = 0; k < n; k++) out.push([a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n]);
    });
    return out;
  }
  const { a, ra, b, rb } = o;
  const d = Math.hypot(b[0] - a[0], b[1] - a[1]);
  if (d <= Math.abs(ra - rb) + 0.01) return sample(circle(ra >= rb ? a : b, Math.max(ra, rb)), step);
  const th = Math.atan2(b[1] - a[1], b[0] - a[0]);
  const be = Math.acos((ra - rb) / d);
  const on = (c: Pt, r: number, t: number): Pt => [c[0] + r * Math.cos(t), c[1] + r * Math.sin(t)];
  const mix = (p: Pt, q: Pt, k: number): Pt => [p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k];
  const side = Math.sqrt(Math.max(0, d * d - (ra - rb) ** 2));
  const legs = [side, rb * 2 * be, side, ra * (TAU - 2 * be)];
  const total = legs[0] + legs[1] + legs[2] + legs[3];
  const n = Math.max(16, Math.round(total / step));
  for (let i = 0; i < n; i++) {
    let s = (i / n) * total;
    let leg = 0;
    while (leg < 3 && s > legs[leg]) s -= legs[leg++];
    const k = legs[leg] ? s / legs[leg] : 0;
    if (leg === 0) out.push(mix(on(a, ra, th + be), on(b, rb, th + be), k));
    else if (leg === 1) out.push(on(b, rb, th + be - k * 2 * be));
    else if (leg === 2) out.push(mix(on(b, rb, th - be), on(a, ra, th - be), k));
    else out.push(on(a, ra, th - be - k * (TAU - 2 * be)));
  }
  return out;
}
