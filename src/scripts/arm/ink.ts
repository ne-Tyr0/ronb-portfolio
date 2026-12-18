// The ink look (DESIGN.md "Robot arm: the ink claw"): the owner's pen sketch of the arm, drawn live on the hero
// in the text colour. Every line is a pen stroke: it swells and thins with pressure, tapers at both ends and strays a
// little from the true line. Housings are loose overlapping loops round a hatched hub; links carry a heavy stroke on
// the side away from the light (top left, as in the sketch) and hatching under it; the base block is cross-hatched;
// the forearm is a sleeve with a label and a knurled cuff; the claw is the sketch's claw. While anything moves the
// lines boil (a fresh wobble every --arm-boil, like hand-drawn animation); at rest they hold still.
import type { Frame, Geometry } from './rig';
import { CARD, CLAW, FORE, HOUSING, L, LINK, PLATES, ROD_IN, cardOutline, talon, talonAngle } from './parts';
import { basis, clamp, place, smooth, type Basis, type Vec } from './math';
import { rgba, token } from '../color';
import { easing, px, time } from '../tokens';

export interface Ink {
  size(g: Geometry): void;
  draw(f: Frame): void;
}

/** Toward the light: top left. */
const LIGHT = { x: -0.6, y: -0.8 };

const hash = (n: number): number => {
  const s = Math.sin(n * 12.9898 + 78.233) * 43758.5453;
  return s - Math.floor(s);
};
// The noise only ever hashes whole numbers, and along a stroke the same few over and over (a pen line takes a point
// every few px, each a small step along the noise), so it remembers them: the same values, a sine fewer each time.
const HASHED = 1024;
const hashedAt = new Float64Array(HASHED).fill(Number.NaN);
const hashed = new Float64Array(HASHED);
const hashWhole = (i: number): number => {
  const k = i & (HASHED - 1);
  if (hashedAt[k] === i) return hashed[k];
  const v = hash(i);
  hashedAt[k] = i;
  hashed[k] = v;
  return v;
};
const noise = (x: number): number => {
  const i = Math.floor(x);
  const f = x - i;
  const t = f * f * (3 - 2 * f);
  return hashWhole(i) * (1 - t) + hashWhole(i + 1) * t;
};
/** Smooth noise in [-1, 1]. */
const wob = (x: number): number => noise(x) * 2 - 1;

/** Points every step px along a polyline. */
function resample(pts: readonly Vec[], step: number): Vec[] {
  const out: Vec[] = [{ ...pts[0] }];
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1];
    const b = pts[i];
    const n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / step));
    for (let k = 1; k <= n; k++) out.push({ x: a.x + ((b.x - a.x) * k) / n, y: a.y + ((b.y - a.y) * k) / n });
  }
  return out;
}

/** Add a polygon to a path, wound the same way as every other, so overlapping strokes add up under nonzero fill. */
function polygon(path: Path2D, pts: readonly Vec[]): void {
  const n = pts.length;
  let area = 0;
  for (let i = 0; i < n; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % n];
    area += a.x * b.y - b.x * a.y;
  }
  if (area < 0) {
    path.moveTo(pts[n - 1].x, pts[n - 1].y);
    for (let i = n - 2; i >= 0; i--) path.lineTo(pts[i].x, pts[i].y);
  } else {
    path.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < n; i++) path.lineTo(pts[i].x, pts[i].y);
  }
  path.closePath();
}

// A pen stroke's outline, worked out in place every frame: its length along the way, and the outline's points (down
// its left edge, then back up its right).
let strokeCum = new Float64Array(256);
let strokeX = new Float64Array(512);
let strokeY = new Float64Array(512);

/** Points round an ellipse (centre c, radii rx and ry in px, turned by rot) from angle t0 to t1. */
function ellipse(c: Vec, rx: number, ry: number, rot: number, t0: number, t1: number, step = 4): Vec[] {
  const n = Math.max(6, Math.ceil((Math.max(rx, ry) * Math.abs(t1 - t0)) / step));
  const cr = Math.cos(rot);
  const sr = Math.sin(rot);
  const out: Vec[] = [];
  for (let k = 0; k <= n; k++) {
    const t = t0 + ((t1 - t0) * k) / n;
    const x = rx * Math.cos(t);
    const y = ry * Math.sin(t);
    out.push({ x: c.x + x * cr - y * sr, y: c.y + x * sr + y * cr });
  }
  return out;
}

function shape(pts: readonly Vec[]): Path2D {
  const s = new Path2D();
  s.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) s.lineTo(pts[i].x, pts[i].y);
  s.closePath();
  return s;
}

/** How far a side faces away from the light, 0 to 1, from its outward normal. */
const shade = (n: Vec): number => smooth(0.25, -0.55, n.x * LIGHT.x + n.y * LIGHT.y);
/** A part's side (1 its clockwise side, -1 the other) as an outward normal on the sheet. */
const sideNormal = (b: Basis, side: number): Vec => ({ x: -side * Math.sin(b.a), y: side * Math.cos(b.a) });
/** How much of a part's shadow hatching one side carries (1 its clockwise side, -1 the other): all of it on the side
 *  away from the light, and as the part turns through the light the hatching fades from one side to the other, so
 *  the shadow never jumps across. */
const darkWeight = (b: Basis, side: 1 | -1): number =>
  smooth(-0.3, 0.3, side * (shade(sideNormal(b, 1)) - shade(sideNormal(b, -1))));
/** The face each part's painted details are on (its label, the upper arm's flange): fixed to the part, as on a real
 *  machine, so they never swap sides as the arm turns. The face shown at rest: the upper arm's -1, the forearm's and
 *  the claw's 1. The forearm and the claw mount turn far enough for the light to swing round them, so their shadow
 *  (hatching and the heavier wall line) is fixed too, on the face opposite the label, as at rest. */
const FACE = { upper: -1, fore: 1, claw: 1 } as const;
const local = (b: Basis, pts: readonly (readonly [number, number])[]): Vec[] => pts.map(([x, y]) => place(b, x, y));

export function createInk(layer: HTMLElement, boilSeconds: number): Ink {
  const canvas = document.createElement('canvas');
  canvas.className = 'arm-ink';
  layer.append(canvas);
  const ctx = canvas.getContext('2d');
  const INK = rgba('--c-text', 1);
  const GROUND = token('--c-ground');
  const HATCH_A = Number.parseFloat(token('--arm-hatch-o')) || 0.85;
  const ECHO_A = Number.parseFloat(token('--arm-echo')) || 0.55;
  // The target marks close in on what the claw is going for over a small state change's time.
  const LOCK = time('--dur-base') / 1000;
  const lockEase = easing('--ease-out');
  const LINE = px('--arm-ink-w');
  const ECHO = px('--arm-ink-echo');
  const HATCH = px('--arm-ink-hatch');
  const HOSE = px('--arm-ink-hose');
  const WOBBLE = px('--arm-wobble');
  let dpr = 1;
  let seed = 0;
  let beat = -1;
  // The strokes waiting to be inked, and the drawing's scale: the unit, the line width, hatching, the pen's stray.
  let path = new Path2D();
  let u = 1;
  let lw = 1;
  let hw = 1;
  let gap = 3;
  let amp = 1;

  /** A pen stroke through pts: width w px, swelling with pressure, tapering at the ends, straying by noise. */
  const stroke = (pts: readonly Vec[], w: number, id: number, stray = 1): void => {
    const n = pts.length;
    if (n < 2) return;
    if (strokeCum.length < n) {
      strokeCum = new Float64Array(n * 2);
      strokeX = new Float64Array(n * 4);
      strokeY = new Float64Array(n * 4);
    }
    const cum = strokeCum;
    cum[0] = 0;
    for (let i = 1; i < n; i++) cum[i] = cum[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
    const total = cum[n - 1];
    if (total < 0.5) return;
    const base = id * 13.37 + seed;
    // The outline: the left edge forward (0 to n - 1), then the right edge back (n to 2n - 1).
    const xs = strokeX;
    const ys = strokeY;
    const m = n * 2;
    for (let i = 0; i < n; i++) {
      const a = pts[Math.max(0, i - 1)];
      const b = pts[Math.min(n - 1, i + 1)];
      const tl = Math.hypot(b.x - a.x, b.y - a.y) || 1;
      const nx = -(b.y - a.y) / tl;
      const ny = (b.x - a.x) / tl;
      const t = cum[i] / total;
      const off = amp * stray * (0.75 * wob(base + cum[i] / 46) + 0.25 * wob(base * 1.9 + cum[i] / 11));
      const press = 0.72 + 0.5 * noise(base * 0.7 + cum[i] / 64);
      const end = smooth(0, 1, Math.min(1, t / 0.12, (1 - t) / 0.18));
      const h = (w * press * (0.22 + 0.78 * end)) / 2;
      const cx = pts[i].x + nx * off;
      const cy = pts[i].y + ny * off;
      xs[i] = cx + nx * h;
      ys[i] = cy + ny * h;
      xs[m - 1 - i] = cx - nx * h;
      ys[m - 1 - i] = cy - ny * h;
    }
    // Wound as every other stroke (see polygon).
    let area = 0;
    for (let i = 0; i < m; i++) {
      const j = (i + 1) % m;
      area += xs[i] * ys[j] - xs[j] * ys[i];
    }
    if (area < 0) {
      path.moveTo(xs[m - 1], ys[m - 1]);
      for (let i = m - 2; i >= 0; i--) path.lineTo(xs[i], ys[i]);
    } else {
      path.moveTo(xs[0], ys[0]);
      for (let i = 1; i < m; i++) path.lineTo(xs[i], ys[i]);
    }
    path.closePath();
  };
  /** A straight pen line from a to b, run on past both ends by over px, as a quick hand does. */
  const line = (a: Vec, b: Vec, w: number, id: number, over = 0): void => {
    const l = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    const dx = ((b.x - a.x) / l) * over;
    const dy = ((b.y - a.y) / l) * over;
    stroke(resample([{ x: a.x - dx, y: a.y - dy }, { x: b.x + dx, y: b.y + dy }], 5), w, id);
  };
  /** A closed outline, one pen line per side. */
  const outline = (pts: readonly Vec[], w: number, id: number, over: number): void => {
    for (let i = 0; i < pts.length; i++) line(pts[i], pts[(i + 1) % pts.length], w, id + i, over);
  };
  /** A loose loop round an ellipse: it starts anywhere, goes round once and runs on a little past its start. */
  const loop = (c: Vec, rx: number, ry: number, rot: number, w: number, id: number, turn = 1.1, wander = 0.015): void => {
    const t0 = hash(id * 1.7 + seed * 0.013) * Math.PI * 2;
    const pts = ellipse(c, rx, ry, rot, t0, t0 + turn * Math.PI * 2).map((p, k) => {
      const s = 1 + wander * wob(id * 3.1 + k * 0.21 + seed * 0.05);
      return { x: c.x + (p.x - c.x) * s, y: c.y + (p.y - c.y) * s };
    });
    stroke(pts, w, id, 0.5);
  };
  /** Fill the waiting strokes with ink. */
  const ink = (alpha = 1): void => {
    if (!ctx) return;
    ctx.globalAlpha = alpha;
    ctx.fillStyle = INK;
    ctx.fill(path);
    ctx.globalAlpha = 1;
    path = new Path2D();
  };
  /** Paint the sheet's ground over a shape, so it hides what is behind it. */
  const cover = (s: Path2D): void => {
    if (!ctx) return;
    ctx.fillStyle = GROUND;
    ctx.fill(s);
  };
  /** Parallel pen hatching inside a shape (and inside within, if given), gap px apart, at an angle, from an anchor
   *  that moves with the part, so the hatching rides on it. */
  const hatch = (clip: Path2D, at: Vec, angle: number, step: number, reach: number, id: number, alpha = HATCH_A, within?: Path2D): void => {
    if (!ctx) return;
    ctx.save();
    if (within) ctx.clip(within);
    ctx.clip(clip);
    ctx.beginPath();
    const dx = Math.cos(angle);
    const dy = Math.sin(angle);
    const k = Math.ceil(reach / step);
    for (let i = -k; i <= k; i++) {
      const o = i * step + step * 0.22 * wob(id * 1.3 + i * 0.71 + seed * 0.37);
      const bow = step * 0.4 * wob(id * 2.1 + i * 0.53 + seed * 0.61);
      const ox = at.x - dy * o;
      const oy = at.y + dx * o;
      const s0 = reach * (0.85 + 0.3 * hash(id + i * 1.31 + seed * 0.07));
      const s1 = reach * (0.85 + 0.3 * hash(id + i * 2.17 + seed * 0.11));
      ctx.moveTo(ox - dx * s0, oy - dy * s0);
      ctx.quadraticCurveTo(ox - dy * bow, oy + dx * bow, ox + dx * s1, oy + dy * s1);
    }
    ctx.lineWidth = hw;
    ctx.lineCap = 'round';
    ctx.strokeStyle = INK;
    ctx.globalAlpha = alpha;
    ctx.stroke();
    ctx.restore();
  };

  /** A joint housing: the outer loops, the face ring with its bolts, and the hub hatched up and down the page. */
  const housing = (c: Vec, h: (typeof HOUSING)[number], turn: number, id: number): void => {
    const disc = new Path2D();
    disc.arc(c.x, c.y, h.r * u * 1.02, 0, Math.PI * 2);
    cover(disc);
    const hub = new Path2D();
    hub.arc(c.x, c.y, h.hub * u, 0, Math.PI * 2);
    hatch(hub, c, Math.PI / 2, Math.max(2.4, 0.026 * u), h.hub * u, id);
    loop(c, h.r * u, h.r * u, 0, lw * 1.15, id + 1, 1.12);
    loop(c, h.face * u, h.face * u, 0, lw * 0.9, id + 3, 1.05);
    loop(c, h.hub * u, h.hub * u, 0, lw, id + 4, 1.08, 0.01);
    // The side away from the light, a heavier arc low and right.
    stroke(ellipse(c, h.r * u * 0.985, h.r * u * 0.985, 0, -0.35, 1.9), lw * 2.2, id + 5, 0.4);
    // Bolts on the face ring: they turn with the joint.
    for (let k = 0; k < 6; k++) {
      const a = turn + (k * Math.PI) / 3 + Math.PI / 6;
      const m = ((h.face + h.r) / 2) * u;
      loop({ x: c.x + Math.cos(a) * m, y: c.y + Math.sin(a) * m }, 0.022 * u, 0.022 * u, 0, lw * 0.75, id + 10 + k, 1.2, 0);
    }
    ink();
    loop({ x: c.x + 0.012 * u, y: c.y - 0.008 * u }, h.r * u * 0.97, h.r * u * 0.99, 0.3, ECHO * (lw / LINE), id + 2, 0.85);
    ink(ECHO_A);
  };

  /** A hose: a tube along its points, two walls and rings round it, over a ground fill. */
  const tube = (pts: readonly Vec[], r: number, id: number): void => {
    const n = pts.length;
    const side = (s: number): Vec[] =>
      pts.map((p, i) => {
        const a = pts[Math.max(0, i - 1)];
        const b = pts[Math.min(n - 1, i + 1)];
        const l = Math.hypot(b.x - a.x, b.y - a.y) || 1;
        return { x: p.x - ((b.y - a.y) / l) * r * s, y: p.y + ((b.x - a.x) / l) * r * s };
      });
    const one = side(1);
    const two = side(-1);
    cover(shape([...one, ...[...two].reverse()]));
    // The wall away from the light is the heavier one.
    const heavier = shade({ x: one[n >> 1].x - two[n >> 1].x, y: one[n >> 1].y - two[n >> 1].y }) > 0.5;
    stroke(resample(one, 5), lw * (heavier ? 1.8 : 1), id);
    stroke(resample(two, 5), lw * (heavier ? 1 : 1.8), id + 1);
    const ring = resample(pts, Math.max(4, 0.075 * u));
    for (let i = 1; i < ring.length - 1; i++) {
      const a = ring[i - 1];
      const b = ring[i + 1];
      const d = Math.hypot(b.x - a.x, b.y - a.y) || 1;
      const nx = (-(b.y - a.y) / d) * r * 0.85;
      const ny = ((b.x - a.x) / d) * r * 0.85;
      line({ x: ring[i].x + nx, y: ring[i].y + ny }, { x: ring[i].x - nx, y: ring[i].y - ny }, lw * 0.55, id + 10 + i);
    }
    ink();
  };

  /** A cylinder seen side on, along a part from x0 to x1 (u), radius r: the far rim as a whole ellipse, two walls and
   *  the near rim's arc, hatching along its shaded wall (dark: the part's side, fixed, so it never swaps). */
  const cylinder = (b: Basis, x0: number, x1: number, r: number, rim: number, id: number, dark: number): void => {
    const far = ellipse(place(b, x0, 0), rim * u, r * u, b.a, Math.PI / 2, Math.PI * 1.5);
    const near = ellipse(place(b, x1, 0), rim * u, r * u, b.a, -Math.PI / 2, Math.PI / 2);
    const body = shape([...far, ...near]);
    cover(body);
    const band = shape(local(b, [
      [x0 - rim, dark * r * 0.3],
      [x1 + rim, dark * r * 0.3],
      [x1 + rim, dark * r * 1.1],
      [x0 - rim, dark * r * 1.1],
    ]));
    hatch(band, place(b, x0, dark * r), b.a, Math.max(2.4, 0.03 * u), (x1 - x0 + r) * u, id, HATCH_A, body);
    loop(place(b, x0, 0), rim * u, r * u, b.a, lw, id + 1, 1.05, 0.01);
    for (const side of [-1, 1]) {
      line(place(b, x0, side * r), place(b, x1, side * r), lw * (side === dark ? 2.3 : 1), id + 2 + side, 0.015 * u);
    }
    stroke(near, lw, id + 4, 0.5);
    ink();
  };

  /** A knurled ring along a part from x0 to x1 (u), radius r: ticks round it, crowded at the sides as on a real one. */
  const knurl = (b: Basis, x0: number, x1: number, r: number, rim: number, id: number): void => {
    const far = ellipse(place(b, x0, 0), rim * u, r * u, b.a, -Math.PI / 2, Math.PI / 2);
    const near = ellipse(place(b, x1, 0), rim * u, r * u, b.a, -Math.PI / 2, Math.PI / 2);
    cover(shape([...far, ...[...near].reverse()]));
    stroke(far, lw, id, 0.5);
    stroke(near, lw * 1.25, id + 1, 0.5);
    line(place(b, x0, -r), place(b, x1, -r), lw, id + 2);
    line(place(b, x0, r), place(b, x1, r), lw, id + 3);
    const ticks = Math.max(8, Math.round(r * u * 0.28));
    for (let k = 1; k < ticks; k++) {
      const t = -Math.PI / 2 + (Math.PI * k) / ticks;
      const y = r * Math.sin(t);
      const x = rim * Math.cos(t);
      line(place(b, x0 + x, y), place(b, x1 + x, y), lw * 0.6, id + 5 + k);
    }
    ink();
  };

  /** The SIM card: its cut-corner outline, the punch-out line of the smaller sizes, and the chip's contacts. */
  const sim = (c: { x: number; y: number; a: number }, id: number): void => {
    const b = basis({ x: c.x, y: c.y }, c.a, u);
    const out = cardOutline().map((p) => place(b, p.x, p.y));
    cover(shape(out));
    outline(out, lw * 1.1, id, 0.012 * u);
    ink();
    const w = CARD.w / 2 - 0.04;
    outline(
      local(b, [
        [-w, -0.06],
        [w - 0.04, -0.06],
        [w, -0.02],
        [w, 0.19],
        [-w, 0.19],
      ]),
      ECHO * (lw / LINE),
      id + 10,
      0,
    );
    ink(ECHO_A);
    const cw = 0.085;
    const ch = 0.07;
    const cy = 0.065;
    const pad = local(b, [
      [-cw, cy - ch],
      [cw, cy - ch],
      [cw, cy + ch],
      [-cw, cy + ch],
    ]);
    hatch(shape(pad), place(b, 0, cy), c.a + Math.PI / 4, Math.max(2, 0.022 * u), cw * 2 * u, id + 20, HATCH_A * 0.6);
    outline(pad, lw * 0.9, id + 30, 0.006 * u);
    for (const x of [-0.022, 0.022]) line(place(b, x, cy - ch), place(b, x, cy + ch), lw * 0.7, id + 40 + x * 100);
    for (const y of [-0.024, 0.024]) {
      line(place(b, -cw, cy + y), place(b, -0.022, cy + y), lw * 0.7, id + 50 + y * 100);
      line(place(b, 0.022, cy + y), place(b, cw, cy + y), lw * 0.7, id + 60 + y * 100);
    }
    ink();
  };

  return {
    size(g: Geometry): void {
      dpr = Math.min(2, devicePixelRatio || 1);
      canvas.width = Math.max(1, Math.round(g.w * dpr));
      canvas.height = Math.max(1, Math.round(g.h * dpr));
      canvas.style.width = `${g.w}px`;
      canvas.style.height = `${g.h}px`;
    },

    draw(f: Frame): void {
      if (!ctx) return;
      const { g } = f;
      u = g.u;
      const k = clamp(u / 150, 0.7, 1.3);
      lw = LINE * k;
      hw = HATCH * k;
      amp = WOBBLE * k;
      gap = Math.max(2.6, 0.032 * u);
      // A fresh wobble on each beat, only while something moves; at rest the drawing holds still.
      if (f.moving) {
        const n = Math.floor(f.t / boilSeconds);
        if (n !== beat) {
          beat = n;
          seed = hash(n * 0.618) * 1000;
        }
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, g.w, g.h);
      path = new Path2D();
      const [j0, j1, j2, j3] = f.j;
      const [a0, a1, a2, a3] = f.a;

      // The base block: three plates stepping out from the wall, hatched (the wall plate twice), with fins and the
      // bracket's notches.
      const plates = PLATES.map((p) => ({ x0: j0.x + p.x0 * u, x1: j0.x + p.x1 * u, y0: j0.y + p.y0 * u, y1: g.bench }));
      plates.forEach((p, i) => {
        const r = new Path2D();
        r.rect(p.x0, p.y0, p.x1 - p.x0, p.y1 - p.y0);
        cover(r);
        hatch(r, { x: p.x0, y: p.y1 }, -1.05, gap * (i === 0 ? 0.8 : 1.15), (p.y1 - p.y0) * 1.2, 10 + i);
        if (i === 0) hatch(r, { x: p.x0, y: p.y1 }, 0.55, gap * 1.4, (p.y1 - p.y0) * 1.2, 14, HATCH_A * 0.7);
      });
      plates.forEach((p, i) => {
        line({ x: p.x0, y: p.y0 }, { x: p.x1, y: p.y0 }, lw, 20 + i, 0.03 * u);
        line({ x: p.x1, y: p.y0 }, { x: p.x1, y: p.y1 }, lw * (i === 2 ? 2.2 : 1.2), 24 + i, 0.02 * u);
        if (i > 0) {
          for (const t of [0.35, 0.7]) {
            const x = p.x0 + (p.x1 - p.x0) * t;
            line({ x, y: p.y0 + 0.08 * u }, { x, y: p.y1 - 0.05 * u }, lw * 0.6, 28 + i * 3 + t * 10);
          }
        }
      });
      for (const [n, y] of [plates[0].y0 + 0.14 * u, plates[0].y1 - 0.3 * u].entries()) {
        const x = plates[0].x0;
        const notch = new Path2D();
        notch.rect(x, y, 0.09 * u, 0.12 * u);
        cover(notch);
        line({ x, y }, { x: x + 0.09 * u, y }, lw, 40 + n * 3);
        line({ x: x + 0.09 * u, y }, { x: x + 0.09 * u, y: y + 0.12 * u }, lw, 41 + n * 3);
        line({ x, y: y + 0.12 * u }, { x: x + 0.09 * u, y: y + 0.12 * u }, lw, 42 + n * 3);
      }
      ink();

      // The base cable: a heavy line from under J0 round the outside of the base link, with a glint along it.
      const cable = f.hoses[0];
      if (cable.length > 1) {
        stroke(cable, Math.max(HOSE * k * 1.3, 0.035 * u), 60, 0.6);
        ink();
        const glint = cable.map((p) => ({ x: p.x + LIGHT.x * 0.007 * u, y: p.y + LIGHT.y * 0.007 * u }));
        stroke(glint.slice(2, -2), Math.max(0.8, lw * 0.45), 61, 0.3);
        cover(path);
        path = new Path2D();
      }

      // The base link: a waisted body from J0 up to J1, under the two housings.
      const b0 = basis(j0, a0, u);
      {
        const r0 = LINK.base0;
        const r1 = LINK.base1;
        const nx = (r0 - r1) / L.base;
        const ny = Math.sqrt(1 - nx * nx);
        const edge = (s: number): Vec[] => {
          const pts: Vec[] = [];
          for (let i = 0; i <= 12; i++) {
            const t = i / 12;
            const x = r0 * nx + (L.base + (r1 - r0) * nx) * t;
            const y = s * (r0 * ny + (r1 - r0) * ny * t - 0.06 * Math.sin(Math.PI * t));
            pts.push(place(b0, x, y));
          }
          return pts;
        };
        const right = edge(1);
        const left = edge(-1);
        const body = shape([...right, ...[...left].reverse()]);
        cover(body);
        for (const s of [1, -1] as const) {
          const w = darkWeight(b0, s);
          if (w < 0.02) continue;
          const band = shape(local(b0, [
            [0, s * 0.08],
            [L.base, s * 0.08],
            [L.base, s * 0.5],
            [0, s * 0.5],
          ]));
          hatch(band, j0, a0 + 0.12, gap * 1.1, L.base * u, 70, HATCH_A * w, body);
        }
        stroke(right, lw * (1 + 1.4 * shade(sideNormal(b0, 1))), 73);
        stroke(left, lw * (1 + 1.4 * shade(sideNormal(b0, -1))), 71);
        ink();
      }
      housing(j0, HOUSING[0], a0, 100);

      // The hose over the upper arm, its ends under the housings.
      const hose = f.hoses[1];
      if (hose.length > 1) tube(hose, Math.max(2.5, 0.045 * u), 300);

      // The upper arm: a long tapered beam, a heavy flange line along its painted face, hatched along its dark side.
      const b1 = basis(j1, a1, u);
      {
        const body = shape(local(b1, [
          [0, -LINK.upper1],
          [L.upper, -LINK.upper2],
          [L.upper, LINK.upper2],
          [0, LINK.upper1],
        ]));
        cover(body);
        for (const d of [1, -1] as const) {
          const w = darkWeight(b1, d);
          if (w < 0.02) continue;
          const band = shape(local(b1, [
            [0.35, d * 0.01],
            [L.upper - 0.3, d * 0.01],
            [L.upper - 0.3, d * LINK.upper2],
            [0.35, d * LINK.upper1],
          ]));
          hatch(band, j1, a1 + d * 0.95, gap * 1.05, L.upper * u * 0.6, 400, HATCH_A * w);
        }
        // The flange and its rib are on the upper arm's painted face.
        const s = -FACE.upper;
        for (const side of [-1, 1]) {
          const w = lw * (1 + 1.5 * shade(sideNormal(b1, side)));
          line(place(b1, 0.2, side * LINK.upper1), place(b1, L.upper - 0.2, side * LINK.upper2), w, 402 + side, 0.02 * u);
        }
        stroke(resample([place(b1, 0.45, -s * 0.085), place(b1, L.upper - 0.42, -s * 0.1)], 5), lw * 2.4, 405);
        line(place(b1, 0.5, -s * 0.14), place(b1, L.upper - 0.5, -s * 0.16), lw * 0.6, 406);
        ink();
        stroke(resample([place(b1, 0.25, -s * (LINK.upper1 + 0.012)), place(b1, L.upper - 0.25, -s * (LINK.upper2 + 0.016))], 5), ECHO * k, 407);
        ink(ECHO_A);
      }
      housing(j1, HOUSING[1], a1, 500);

      // The forearm: a neck, a sleeve with its label, a knurled cuff.
      const b2 = basis(j2, a2, u);
      {
        const neck = shape(local(b2, [
          [FORE.neck0, -FORE.neckW0],
          [FORE.neck1 + 0.02, -FORE.neckW1],
          [FORE.neck1 + 0.02, FORE.neckW1],
          [FORE.neck0, FORE.neckW0],
        ]));
        cover(neck);
        for (const side of [-1, 1]) {
          const w = lw * (side === -FACE.fore ? 2.3 : 1);
          line(place(b2, FORE.neck0, side * FORE.neckW0), place(b2, FORE.neck1, side * FORE.neckW1), w, 602 + side);
        }
        ink();
        cylinder(b2, FORE.neck1, FORE.sleeve1, FORE.sleeveW, 0.055, 610, -FACE.fore);
        const lit = FACE.fore;
        outline(
          local(b2, [
            [1.04, lit * 0.06],
            [1.24, lit * 0.06],
            [1.24, lit * 0.19],
            [1.04, lit * 0.19],
          ]),
          lw * 0.8,
          620,
          0.008 * u,
        );
        line(place(b2, 1.09, lit * 0.1), place(b2, 1.19, lit * 0.1), lw * 0.6, 625);
        ink();
        knurl(b2, FORE.sleeve1, FORE.cuff1, FORE.cuffW, 0.055, 640);
      }
      housing(j2, HOUSING[2], a2, 700);

      // The claw: the mount cylinder with its label and flange, the knurled collar, the yoke with its rivets, the
      // card if it holds one, then the two talons.
      const b3 = basis(j3, a3, u);
      {
        cylinder(b3, 0, CLAW.mount1, CLAW.mountW, 0.05, 800, -FACE.claw);
        const lit = FACE.claw;
        outline(
          local(b3, [
            [0.08, lit * 0.04],
            [0.21, lit * 0.04],
            [0.21, lit * 0.15],
            [0.08, lit * 0.15],
          ]),
          lw * 0.8,
          810,
          0.008 * u,
        );
        loop(place(b3, 0, 0), 0.04 * u, 0.16 * u, a3, lw * 0.8, 815, 1.05, 0.01);
        ink();
        knurl(b3, CLAW.mount1, CLAW.collar1, CLAW.collarW, 0.045, 820);
        const bar = local(b3, [
          [CLAW.collar1, -CLAW.yokeW],
          [CLAW.yoke1, -CLAW.yokeW],
          [CLAW.yoke1, CLAW.yokeW],
          [CLAW.collar1, CLAW.yokeW],
        ]);
        cover(shape(bar));
        outline(bar, lw * 1.1, 840, 0.012 * u);
        for (const side of [-1, 1]) {
          const cheek = local(b3, [
            [CLAW.yoke1, side * CLAW.armIn],
            [CLAW.arm1, side * CLAW.armIn],
            [CLAW.arm1, side * CLAW.yokeW],
            [CLAW.yoke1, side * CLAW.yokeW],
          ]);
          const cp = shape(cheek);
          cover(cp);
          hatch(cp, place(b3, CLAW.yoke1, side * CLAW.yokeW), a3 + side * 0.8, gap * 0.9, 0.3 * u, 850 + side);
          for (let i = 0; i < 3; i++) line(cheek[i], cheek[i + 1], lw, 852 + side * 4 + i, 0.008 * u);
          for (const [n, [x, y]] of [
            [(CLAW.collar1 + CLAW.yoke1) / 2, side * 0.27],
            [CLAW.pivotX, side * CLAW.pivotY],
          ].entries()) {
            const c = place(b3, x, y);
            const dot = new Path2D();
            dot.arc(c.x, c.y, 0.024 * u, 0, Math.PI * 2);
            cover(dot);
            loop(c, 0.024 * u, 0.024 * u, 0, lw * 0.8, 860 + side * 3 + n, 1.2, 0);
          }
        }
        ink();
        // The press pin: a rod that slides out of the yoke between the talons, a pad on its tip.
        if (f.pin > 0.001) {
          const tip = CLAW.yoke1 + 0.04 + (CLAW.hold + CLAW.pin - CLAW.yoke1 - 0.04) * f.pin;
          const rod = local(b3, [
            [CLAW.yoke1, -0.03],
            [tip - 0.04, -0.03],
            [tip - 0.04, 0.03],
            [CLAW.yoke1, 0.03],
          ]);
          cover(shape(rod));
          line(rod[0], rod[1], lw * 0.9, 1010, 0.006 * u);
          line(rod[3], rod[2], lw * 0.9, 1011, 0.006 * u);
          const pad = local(b3, [
            [tip - 0.04, -0.07],
            [tip, -0.07],
            [tip, 0.07],
            [tip - 0.04, 0.07],
          ]);
          cover(shape(pad));
          outline(pad, lw, 1012, 0.006 * u);
          ink();
        }
        // The rod: a telescoping rod out of the yoke between the talons, in tubes (more the further out it is), each
        // thinner than the last, a collar where each comes out of the one before, and a pad on its tip. It reaches the
        // switches along the top.
        if (f.rod > ROD_IN + 0.005) {
          const x0 = CLAW.yoke1;
          const tip = CLAW.hold + f.rod;
          const span = tip - x0;
          const n = clamp(Math.ceil(span / 0.7), 2, 6);
          for (let i = 0; i < n; i++) {
            const w = 0.046 - i * (0.024 / (n - 1));
            const a0 = x0 + (span * i) / n;
            const a1 = i === n - 1 ? tip - 0.03 : x0 + (span * (i + 1)) / n + 0.02;
            if (a1 <= a0) continue;
            const tube = local(b3, [
              [a0, -w],
              [a1, -w],
              [a1, w],
              [a0, w],
            ]);
            cover(shape(tube));
            line(tube[0], tube[1], lw * 0.9, 1020 + i * 4, 0.006 * u);
            line(tube[3], tube[2], lw * 0.9, 1021 + i * 4, 0.006 * u);
            if (i > 0) {
              const collar = local(b3, [
                [a0, -(w + 0.014)],
                [a0 + 0.025, -(w + 0.014)],
                [a0 + 0.025, w + 0.014],
                [a0, w + 0.014],
              ]);
              cover(shape(collar));
              outline(collar, lw * 0.8, 1022 + i * 4, 0.004 * u);
            }
          }
          const pad = local(b3, [
            [tip - 0.03, -0.055],
            [tip, -0.055],
            [tip, 0.055],
            [tip - 0.03, 0.055],
          ]);
          cover(shape(pad));
          outline(pad, lw, 1040, 0.005 * u);
          ink();
        }
        if (f.card.held) sim(f.card, 900);
        const angle = talonAngle(f.grip);
        for (const side of [-1, 1] as const) {
          const t = talon(side, angle);
          const outer = t.outer.map((p) => place(b3, p.x, p.y));
          const inner = t.inner.map((p) => place(b3, p.x, p.y));
          const spine = t.spine.map((p) => place(b3, p.x, p.y));
          const body = shape([...outer, ...[...inner].reverse()]);
          cover(body);
          hatch(body, spine[8], a3 + side * 1.2, gap * 0.85, 0.5 * u, 870 + side);
          stroke(outer, lw * (side === -FACE.claw ? 2.5 : 1.2), 880 + side);
          stroke(inner, lw * 0.9, 884 + side);
          stroke(spine.slice(3, 12), lw * 0.5, 888 + side, 0.4);
        }
        ink();
      }

      if (!f.card.held) sim(f.card, 950);

      // The pointer: a pen cross, and a ring where a grip is headed.
      if (f.aim) {
        const r = 0.07 * u;
        line({ x: f.aim.x - r, y: f.aim.y - r }, { x: f.aim.x + r, y: f.aim.y + r }, lw, 990);
        line({ x: f.aim.x - r, y: f.aim.y + r }, { x: f.aim.x + r, y: f.aim.y - r }, lw, 991);
      }
      // Corner marks framing what the claw is going for (the card, or the spot), from the click until it gets there.
      // They close in on it as the move begins, then hold.
      if (f.target) {
        const tg = f.target;
        const k = LOCK > 0 ? lockEase(Math.min(1, tg.t / LOCK)) : 1;
        const grow = 1 + 0.4 * (1 - k);
        const hx = (tg.hw + 0.08) * grow;
        const hy = (tg.hh + 0.08) * grow;
        const leg = Math.min(0.1, hx * 0.6, hy * 0.6);
        const b = basis(tg, tg.a, u);
        for (const [n, [sx, sy]] of [[-1, -1], [1, -1], [1, 1], [-1, 1]].entries()) {
          const c = place(b, sx * hx, sy * hy);
          line(c, place(b, sx * (hx - leg), sy * hy), lw * 0.9, 992 + n * 2);
          line(c, place(b, sx * hx, sy * (hy - leg)), lw * 0.9, 993 + n * 2);
        }
      }
      ink();
    },
  };
}
