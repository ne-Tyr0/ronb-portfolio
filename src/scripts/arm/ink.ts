// Look B: the owner's ink sketch, by night (DESIGN.md "Redesign brief"). The same parts as the CAD look, drawn the way
// a hand draws them: outlines that wobble and run on past their start, a second lighter pass, hatched hubs and base,
// shading along each link's underside and a thick hose. While the arm moves the lines boil (fresh wobble every
// --ws-boil, like hand-drawn animation); at rest they hold still.
import { type Frame, type Geometry, type Look } from './rig';
import { block, hose, parts, pathD, quad, sample, svgEl, type Outline, type Part, type Pt } from './shapes';
import { px } from '../tokens';

const n1 = (v: number): number => Math.round(v * 10) / 10;
const hash = (n: number): number => {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return (s - Math.floor(s)) * 2 - 1;
};
const noise = (x: number): number => {
  const i = Math.floor(x);
  const f = x - i;
  const t = f * f * (3 - 2 * f);
  return hash(i) * (1 - t) + hash(i + 1) * t;
};

/** A pen line through pts, each point pushed across the line by noise. Closed lines run on a few points past the start. */
function pen(pts: Pt[], seed: number, amp: number, closed: boolean, over = 3): string {
  const n = pts.length;
  if (n < 2) return '';
  const m = closed ? n + over : n;
  let d = '';
  for (let k = 0; k < m; k++) {
    const i = k % n;
    const a = pts[closed ? (i - 1 + n) % n : Math.max(0, i - 1)];
    const b = pts[closed ? (i + 1) % n : Math.min(n - 1, i + 1)];
    const nx = a[1] - b[1];
    const ny = b[0] - a[0];
    const l = Math.hypot(nx, ny) || 1;
    const w = amp * (0.7 * noise(k * 0.11 + seed) + 0.3 * noise(k * 0.43 + seed * 1.7 + 5));
    d += `${k ? 'L' : 'M'}${n1(pts[i][0] + (nx / l) * w)} ${n1(pts[i][1] + (ny / l) * w)}`;
  }
  return d;
}

/** Parallel hatching across a circle, each stroke stopping a little short of the edge, as a pen does. */
function hatchCircle(c: Pt, r: number, sp: number, ang: number, seed: number): string {
  const dx = Math.cos(ang);
  const dy = Math.sin(ang);
  let d = '';
  let k = 0;
  for (let t = -r + sp / 2; t < r; t += sp, k++) {
    const h = Math.sqrt(r * r - t * t) * 0.9;
    const s0 = h * (1 + 0.12 * noise(k * 1.3 + seed));
    const s1 = h * (1 + 0.12 * noise(k * 2.1 + seed + 9));
    const ox = c[0] - dy * t;
    const oy = c[1] + dx * t;
    d += `M${n1(ox - dx * s0)} ${n1(oy - dy * s0)}L${n1(ox + dx * s1)} ${n1(oy + dy * s1)}`;
  }
  return d;
}

/** Shading along a link's underside: three strokes following its taper. */
function shade(o: Outline, seed: number, amp: number): string {
  if (o.kind !== 'hull') return '';
  const { a, ra, b, rb } = o;
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const d = Math.hypot(dx, dy) || 1;
  const nx = -dy / d;
  const ny = dx / d;
  let out = '';
  for (let k = 0; k < 3; k++) {
    const share = 0.45 + k * 0.17;
    const t0 = 0.14 + k * 0.08;
    const t1 = 0.86 - k * 0.06;
    const pts: Pt[] = [];
    for (let i = 0; i <= 8; i++) {
      const t = t0 + ((t1 - t0) * i) / 8;
      const r = (ra + (rb - ra) * t) * share;
      pts.push([a[0] + dx * t + nx * r, a[1] + dy * t + ny * r]);
    }
    out += pen(pts, seed + k * 3.3, amp * 0.6, false);
  }
  return out;
}

/** The base block's ribs: vertical strokes between its sloping top and bottom edges. */
function ribs(f: Frame, sp: number, seed: number): string {
  const [tl, tr, br, bl] = block(f);
  let d = '';
  let k = 0;
  for (let x = tl[0] + sp; x < tr[0] - sp / 2; x += sp, k++) {
    const t = (x - tl[0]) / (tr[0] - tl[0]);
    const top = tl[1] + (tr[1] - tl[1]) * t + sp * 0.4;
    const bot = bl[1] + (br[1] - bl[1]) * t - sp * 0.4;
    const j = noise(k * 1.7 + seed) * sp * 0.15;
    d += `M${n1(x + j)} ${n1(top)}L${n1(x - j)} ${n1(bot)}`;
  }
  return d;
}

/** Ruled lines across the card's label. */
function ruled(o: Outline, seed: number, amp: number): string {
  if (o.kind !== 'poly' || o.pts.length !== 4) return '';
  const [tl, tr, br, bl] = o.pts;
  let d = '';
  [0.3, 0.52, 0.74].forEach((t, k) => {
    const a: Pt = [tl[0] + (bl[0] - tl[0]) * t, tl[1] + (bl[1] - tl[1]) * t];
    const b: Pt = [tr[0] + (br[0] - tr[0]) * t, tr[1] + (br[1] - tr[1]) * t];
    d += pen([a, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], b], seed + k, amp * 0.5, false);
  });
  return d;
}

interface Group {
  fill: SVGPathElement;
  hatch: SVGPathElement;
  line: SVGPathElement;
  echo: SVGPathElement;
}

export function createInk(layer: HTMLElement, boil: number): Look {
  const svg = svgEl('svg', 'ws-look ws-ink', layer);
  svg.dataset.for = 'b';
  const hoseA = svgEl('path', 'ws-hose', svg);
  const hoseB = svgEl('path', 'ws-echo', svg);
  const body = svgEl('g', '', svg);
  const mark = svgEl('path', 'ws-line', svg);
  let groups: Group[] = [];
  let key = '';
  let seed = 0;
  let wob = 1.5;
  let step = 6;

  const hatchFor = (p: Part, f: Frame, s: number, sp: number): string => {
    const o = p.o;
    if (p.role === 'hub' && o.kind === 'circle') {
      const small = o.r < sp * 2.5;
      return hatchCircle(o.c, o.r, small ? sp * 0.6 : sp, -Math.PI / 4, s) + (small ? '' : hatchCircle(o.c, o.r * 0.55, sp, Math.PI / 4, s + 4));
    }
    if (p.role === 'pad' && o.kind === 'poly') return pen(o.pts, s, wob * 0.3, true, 0);
    if (p.id === 'block') return ribs(f, sp * 1.6, s);
    if (p.role === 'link') return shade(o, s, wob);
    if (p.role === 'label') return ruled(o, s, wob);
    return '';
  };

  return {
    el: svg,
    size(g: Geometry) {
      svg.setAttribute('viewBox', `0 0 ${g.w} ${g.h}`);
      wob = px('--ws-wobble') + 0.004 * g.u;
      step = Math.max(4, g.u * 0.05);
    },
    draw(f: Frame) {
      const { u } = f.g;
      if (f.moving) seed = Math.floor(f.t / boil);
      const ps = parts(f);
      const k = ps.map((p) => p.id).join();
      if (k !== key) {
        key = k;
        body.replaceChildren();
        groups = ps.map(() => {
          const g = svgEl('g', '', body);
          return { fill: svgEl('path', 'ws-fill', g), hatch: svgEl('path', 'ws-hatch', g), line: svgEl('path', 'ws-line', g), echo: svgEl('path', 'ws-echo', g) };
        });
      }
      const sp = Math.max(2.6, u * 0.03);
      ps.forEach((p, i) => {
        const g = groups[i];
        const s = seed * 7.13 + i * 13.7;
        const pts = sample(p.o, step);
        g.fill.setAttribute('d', pathD(p.o));
        g.hatch.setAttribute('d', hatchFor(p, f, s, sp));
        g.line.setAttribute('d', pen(pts, s, wob, true));
        g.echo.setAttribute('d', pen(pts, s + 31.4, wob * 1.4, true, 2));
      });

      // The hose: a thick stroke, and a thin one along its edge for the tube.
      const h = hose(f);
      const hp: Pt[] = [];
      for (let i = 0; i <= 32; i++) hp.push(quad(h, i / 32));
      hoseA.setAttribute('d', pen(hp, seed * 3.1, wob, false));
      const edge = hp.map((p, i): Pt => {
        const a = hp[Math.max(0, i - 1)];
        const b = hp[Math.min(hp.length - 1, i + 1)];
        const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
        return [p[0] + ((a[1] - b[1]) / l) * 0.07 * u, p[1] + ((b[0] - a[0]) / l) * 0.07 * u];
      });
      hoseB.setAttribute('d', pen(edge, seed * 3.1 + 8, wob, false));

      // The pointer: a small hand-drawn cross.
      let m = '';
      if (f.aim) {
        const r = 0.12 * u;
        const { x, y } = f.aim;
        m = pen([[x - r, y - r], [x, y], [x + r, y + r]], seed + 50, wob * 0.6, false) + pen([[x + r, y - r], [x, y], [x - r, y + r]], seed + 60, wob * 0.6, false);
      }
      mark.setAttribute('d', m);
    },
  };
}
