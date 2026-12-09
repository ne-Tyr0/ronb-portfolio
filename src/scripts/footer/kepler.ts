// Two-body motion around a fixed focus, exact: from a position and a velocity to the conic and back to a
// position at any time, by Kepler's equation (no step-by-step integration, so an orbit never drifts off the
// line drawn for it). Units are the plate's; time in seconds. Screen axes: y points down.

export interface State {
  x: number;
  y: number;
  vx: number;
  vy: number;
}

export interface Orbit {
  mu: number;
  e: number;
  a: number; // negative for an escape (hyperbola)
  p: number; // semi-latus rectum
  q: number; // periapsis distance
  w: number; // direction of periapsis, radians
  dir: 1 | -1; // sense of motion
  n: number; // mean motion, radians per second
  m0: number; // mean anomaly at t0
  t0: number;
  bound: boolean;
  period: number; // seconds; Infinity when unbound
}

export interface Place {
  x: number;
  y: number;
  r: number;
  big: number; // eccentric (or hyperbolic) anomaly
  mean: number; // mean anomaly, unwrapped
}

const TAU = Math.PI * 2;

/** The conic through a state. */
export function elements(s: State, mu: number, t0: number): Orbit {
  const r = Math.hypot(s.x, s.y);
  const v2 = s.vx * s.vx + s.vy * s.vy;
  const h = s.x * s.vy - s.y * s.vx;
  const dir: 1 | -1 = h >= 0 ? 1 : -1;
  const rv = s.x * s.vx + s.y * s.vy;
  const ex = ((v2 - mu / r) * s.x - rv * s.vx) / mu;
  const ey = ((v2 - mu / r) * s.y - rv * s.vy) / mu;
  // Energy decides bound or not; the eccentricity is kept on the right side of 1 for it, so a near-radial
  // drop stays a (very thin) ellipse and an exact parabola counts as escaping.
  const energy = v2 / 2 - mu / r;
  const bound = energy < 0;
  const e0 = Math.hypot(ex, ey);
  const e = bound ? Math.min(e0, 1 - 1e-9) : Math.max(e0, 1 + 1e-9);
  const w = e0 < 1e-6 ? Math.atan2(s.y, s.x) : Math.atan2(ey, ex);
  const p = Math.max((h * h) / mu, 1e-9);
  const a = Math.abs(energy) > 1e-9 ? -mu / (2 * energy) : p / (1 - e * e);
  // Where the body is on the conic now, as an angle from periapsis in its own sense of motion.
  const lx = Math.cos(-w) * s.x - Math.sin(-w) * s.y;
  const ly = Math.sin(-w) * s.x + Math.cos(-w) * s.y;
  const nu = Math.atan2(dir * ly, lx);
  let n: number, m0: number;
  if (bound) {
    const E = 2 * Math.atan(Math.sqrt((1 - e) / (1 + e)) * Math.tan(nu / 2));
    m0 = E - e * Math.sin(E);
    n = Math.sqrt(mu / (a * a * a));
  } else {
    const H = 2 * Math.atanh(Math.sqrt((e - 1) / (e + 1)) * Math.tan(nu / 2));
    m0 = e * Math.sinh(H) - H;
    n = Math.sqrt(mu / (-a * -a * -a));
  }
  return { mu, e, a, p, q: p / (1 + e), w, dir, n, m0, t0, bound, period: bound ? TAU / n : Infinity };
}

/** A bound orbit given by its shape, with the body at mean anomaly m0 at t0. */
export function ellipse(mu: number, a: number, e: number, w: number, dir: 1 | -1, m0: number, t0: number): Orbit {
  const n = Math.sqrt(mu / (a * a * a));
  const p = a * (1 - e * e);
  return { mu, e, a, p, q: a * (1 - e), w, dir, n, m0, t0, bound: true, period: TAU / n };
}

// Newton's method on Kepler's equation, on the mean anomaly wrapped to one turn, then unwrapped again so the
// anomaly keeps counting with time.
const solveE = (m: number, e: number) => {
  const turns = Math.round(m / TAU);
  const mw = m - turns * TAU;
  let E = e > 0.8 ? (mw >= 0 ? Math.PI : -Math.PI) : mw + e * Math.sin(mw);
  for (let i = 0; i < 30; i++) {
    const d = (E - e * Math.sin(E) - mw) / (1 - e * Math.cos(E));
    E -= d;
    if (Math.abs(d) < 1e-10) break;
  }
  return E + turns * TAU;
};
const solveH = (m: number, e: number) => {
  let H = Math.asinh(m / e);
  for (let i = 0; i < 40; i++) {
    const f = e * Math.sinh(H) - H - m;
    const d = f / (e * Math.cosh(H) - 1);
    H -= d;
    if (Math.abs(d) < 1e-10) break;
  }
  return H;
};

/** Perifocal coordinates (periapsis along +x, motion toward +y) to the plate's. */
const toPlate = (o: Orbit, px: number, py: number) => ({
  x: Math.cos(o.w) * px - Math.sin(o.w) * o.dir * py,
  y: Math.sin(o.w) * px + Math.cos(o.w) * o.dir * py,
});

/** Where an orbit's body is at a given mean anomaly. */
export function atMean(o: Orbit, mean: number): Place {
  let px: number, py: number, big: number;
  if (o.bound) {
    big = solveE(mean, o.e);
    px = o.a * (Math.cos(big) - o.e);
    py = o.a * Math.sqrt(1 - o.e * o.e) * Math.sin(big);
  } else {
    big = solveH(mean, o.e);
    const A = -o.a;
    px = A * (o.e - Math.cosh(big));
    py = A * Math.sqrt(o.e * o.e - 1) * Math.sinh(big);
  }
  const { x, y } = toPlate(o, px, py);
  return { x, y, r: Math.hypot(x, y), big, mean };
}

/** Where an orbit's body is at time t. */
export const at = (o: Orbit, t: number): Place => atMean(o, o.m0 + o.n * (t - o.t0));

/** The velocity at time t (for a burn): the derivative of the position, numerically. */
export function velocity(o: Orbit, t: number): { vx: number; vy: number } {
  const dt = 1e-3;
  const a = at(o, t - dt);
  const b = at(o, t + dt);
  return { vx: (b.x - a.x) / (2 * dt), vy: (b.y - a.y) / (2 * dt) };
}

/** The conic as an SVG path: the whole ellipse, or the part of the hyperbola within reach of the focus. */
export function conic(o: Orbit, reach: number): string {
  const f = (v: number) => v.toFixed(2);
  if (o.bound) {
    const b = o.a * Math.sqrt(1 - o.e * o.e);
    const c = toPlate(o, -o.a * o.e, 0);
    const u = toPlate(o, o.a, 0);
    const deg = (o.w * 180) / Math.PI;
    return `M${f(c.x + u.x)} ${f(c.y + u.y)}A${f(o.a)} ${f(b)} ${f(deg)} 1 0 ${f(c.x - u.x)} ${f(c.y - u.y)}A${f(o.a)} ${f(b)} ${f(deg)} 1 0 ${f(c.x + u.x)} ${f(c.y + u.y)}Z`;
  }
  const A = -o.a;
  const hMax = Math.acosh(Math.max(1, (reach / A + 1) / o.e));
  const pts: string[] = [];
  for (let i = 0; i <= 96; i++) {
    const H = -hMax + (2 * hMax * i) / 96;
    const p = toPlate(o, A * (o.e - Math.cosh(H)), A * Math.sqrt(o.e * o.e - 1) * Math.sinh(H));
    pts.push(`${i ? 'L' : 'M'}${f(p.x)} ${f(p.y)}`);
  }
  return pts.join('');
}

/** The area swept from mean anomaly m1 to m2 on a bound orbit, as an SVG path from the focus. */
export function sweep(o: Orbit, m1: number, m2: number): string {
  const f = (v: number) => v.toFixed(2);
  const s = atMean(o, m1);
  const t = atMean(o, m2);
  const b = o.a * Math.sqrt(1 - o.e * o.e);
  const large = Math.abs(t.big - s.big) > Math.PI ? 1 : 0;
  const flag = o.dir > 0 ? 1 : 0;
  return `M0 0L${f(s.x)} ${f(s.y)}A${f(o.a)} ${f(b)} ${f((o.w * 180) / Math.PI)} ${large} ${flag} ${f(t.x)} ${f(t.y)}Z`;
}

/** Short marks across a bound orbit at equal times, from periapsis: twelve, like a dial. */
export function marks(o: Orbit, count = 12, len = 4, long = 7) {
  return Array.from({ length: count }, (_, k) => {
    const m = (TAU * k) / count;
    const p = atMean(o, m);
    const q = atMean(o, m + 1e-3);
    const tx = q.x - p.x;
    const ty = q.y - p.y;
    const l = Math.hypot(tx, ty) || 1;
    const nx = -ty / l;
    const ny = tx / l;
    const L = k % 3 === 0 ? long : len;
    return { k, x: p.x, y: p.y, nx, ny, x1: p.x - nx * L, y1: p.y - ny * L, x2: p.x + nx * L, y2: p.y + ny * L };
  });
}
