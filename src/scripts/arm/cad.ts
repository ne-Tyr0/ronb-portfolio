// Look A: the arm as a CAD drawing (DESIGN.md "Redesign brief"). Hairline outlines with true arcs, hidden edges dashed
// where the joint housings cover the links, centre lines, and live dimensions: each joint's angle, the upper arm's
// length, the reach envelope, the target with its coordinates and the gap left to close. Every number is measured from
// the arm as drawn.
import { L, R, UP, DOWN, degrees, gap, wrap, type Frame, type Geometry, type Look, type Vec } from './rig';
import { hose, parts, pathD, svgEl } from './shapes';
import { px } from '../tokens';

const n1 = (v: number): number => Math.round(v * 10) / 10;
const M = (p: Vec): string => `M${n1(p.x)} ${n1(p.y)}`;
const Ln = (p: Vec): string => `L${n1(p.x)} ${n1(p.y)}`;
const at = (p: Vec, r: number, a: number): Vec => ({ x: p.x + r * Math.cos(a), y: p.y + r * Math.sin(a) });
const ring = (p: Vec, r: number): string =>
  `M${n1(p.x - r)} ${n1(p.y)}a${n1(r)} ${n1(r)} 0 1 0 ${n1(2 * r)} 0a${n1(r)} ${n1(r)} 0 1 0 ${n1(-2 * r)} 0`;
const four = (v: number): string => String(Math.max(0, Math.round(v))).padStart(4, '0');
const anchor = (a: number): string => (Math.cos(a) > 0.35 ? 'start' : Math.cos(a) < -0.35 ? 'end' : 'middle');
/** Distance from p to the segment ab. */
const toSeg = (p: Vec, a: Vec, b: Vec): number => {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const l = dx * dx + dy * dy;
  const t = l ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / l)) : 0;
  return Math.hypot(p.x - a.x - dx * t, p.y - a.y - dy * t);
};

export function createCad(layer: HTMLElement): Look {
  const svg = svgEl('svg', 'ws-look ws-cad', layer);
  svg.dataset.for = 'a';
  const clip = svgEl('clipPath', '', svgEl('defs', '', svg));
  clip.id = 'ws-cad-discs';
  const discs = [0, 1, 2, 3].map(() => svgEl('circle', '', clip));
  const sheetClip = svgEl('clipPath', '', svg.querySelector('defs') ?? svg);
  sheetClip.id = 'ws-cad-sheet';
  const sheetRect = svgEl('rect', '', sheetClip);
  const env = svgEl('path', 'ws-env', svg);
  env.setAttribute('clip-path', 'url(#ws-cad-sheet)');
  const hoseLine = svgEl('path', 'ws-phantom', svg);
  const body = svgEl('g', '', svg);
  const hidden = svgEl('path', 'ws-hidden', svg);
  hidden.setAttribute('clip-path', 'url(#ws-cad-discs)');
  const centre = svgEl('path', 'ws-centre', svg);
  const dims = svgEl('path', 'ws-dim', svg);
  const heads = svgEl('path', 'ws-head', svg);
  const gapLine = svgEl('path', 'ws-gap', svg);
  const marks = svgEl('path', 'ws-aim', svg);
  const texts = svgEl('g', 'ws-text', svg);
  const pool: SVGTextElement[] = [];
  let shapes: SVGPathElement[] = [];
  let key = '';
  let hs = 8;
  let lh = 11;
  let used = 0;

  const label = (p: Vec, s: string, side: string, rot = 0): void => {
    let t = pool[used];
    if (!t) {
      t = svgEl('text', '', texts);
      pool.push(t);
    }
    used++;
    t.setAttribute('x', `${n1(p.x)}`);
    t.setAttribute('y', `${n1(p.y)}`);
    t.setAttribute('text-anchor', side);
    if (rot) t.setAttribute('transform', `rotate(${n1(rot)} ${n1(p.x)} ${n1(p.y)})`);
    else t.removeAttribute('transform');
    if (t.textContent !== s) t.textContent = s;
    t.removeAttribute('display');
  };
  // An arrowhead with its tip at p, pointing along a.
  const head = (p: Vec, a: number): string => {
    const b = at(p, -hs, a);
    return `${M(p)}${Ln(at(b, hs * 0.32, a + Math.PI / 2))}${Ln(at(b, hs * 0.32, a - Math.PI / 2))}Z`;
  };

  return {
    el: svg,
    size(g: Geometry) {
      svg.setAttribute('viewBox', `0 0 ${g.w} ${g.h}`);
      hs = px('--ws-label') * 0.75;
      lh = px('--ws-label');
      for (const [k, v] of [['x', g.wall], ['y', g.top], ['width', g.w - g.wall], ['height', g.bench - g.top]] as const) sheetRect.setAttribute(k, `${n1(v)}`);
    },
    draw(f: Frame) {
      const { u } = f.g;
      const [j0, j1, j2, j3] = f.j;
      const [a0, a1, a2, a3] = f.a;
      used = 0;

      // The parts, back to front, each filled with the ground so it hides what is behind it.
      const ps = parts(f);
      const k = ps.map((p) => p.id).join();
      if (k !== key) {
        key = k;
        body.replaceChildren();
        shapes = ps.map((p) => svgEl('path', `ws-p ws-${p.role}`, body));
      }
      ps.forEach((p, i) => shapes[i].setAttribute('d', pathD(p.o)));

      // Hidden edges: the links run on under the housings, dashed.
      hidden.setAttribute('d', ps.filter((p) => p.role === 'link' || p.id === 'block').map((p) => pathD(p.o)).join(''));
      const rs = [R.j0, R.j1, R.j2, R.wrist];
      discs.forEach((c, i) => {
        c.setAttribute('cx', `${n1(f.j[i].x)}`);
        c.setAttribute('cy', `${n1(f.j[i].y)}`);
        c.setAttribute('r', `${n1(rs[i] * u)}`);
      });

      // The hose as a phantom line, the reach envelope round J1.
      const [h0, h1, h2] = hose(f);
      hoseLine.setAttribute('d', `${M(h0)}Q${n1(h1.x)} ${n1(h1.y)} ${n1(h2.x)} ${n1(h2.y)}`);
      env.setAttribute('d', ring(j1, f.reach));
      label(at(j1, f.reach + 0.12 * u, -0.35), `R ${Math.round(f.reach)}`, 'start');

      // Centre lines: each link's axis, run on past its far joint to be the reference its next angle is read from.
      const arcR = [0.78, 0.7, 0.6, 0.42].map((r) => r * u);
      const axis = (p: Vec, a: number, q: Vec, past: number): string => `${M(at(p, 0.2 * u, a + Math.PI))}${Ln(at(q, past, a))}`;
      centre.setAttribute(
        'd',
        `${M(at(j0, 0.2 * u, DOWN))}${Ln(at(j0, arcR[0] + 0.2 * u, UP))}` +
          axis(j0, a0, j1, arcR[1] + 0.2 * u) +
          axis(j1, a1, j2, arcR[2] + 0.2 * u) +
          axis(j2, a2, j3, arcR[3] + 0.2 * u) +
          axis(j3, a3, f.tcp, 0.25 * u),
      );

      // Joint angles: an arc from the reference to the link, an arrowhead, the value. The value sits off the arc's
      // middle where that is clear of the arm; where it is not, it moves round to clear space on a leader.
      let d = '';
      let hd = '';
      const s = 0.1 * u;
      for (const p of [...f.j, f.tcp]) d += `${M({ x: p.x - s, y: p.y })}${Ln({ x: p.x + s, y: p.y })}${M({ x: p.x, y: p.y - s })}${Ln({ x: p.x, y: p.y + s })}`;
      const solid: [Vec, Vec, number][] = [
        [{ x: f.g.wall, y: j0.y }, j0, 0.5 * u],
        [j0, j1, R.base0 * u],
        [j1, j2, R.upper1 * u],
        [j2, j3, R.fore * u],
        [j3, f.tcp, 0.32 * u],
        [j0, j0, R.j0 * u],
        [j1, j1, R.j1 * u],
        [j2, j2, R.j2 * u],
      ];
      const placed: [Vec, Vec, number][] = [];
      const clearance = (p: Vec, text: string, side: string): number => {
        const w = text.length * 0.62 * lh;
        const x0 = side === 'start' ? p.x : side === 'end' ? p.x - w : p.x - w / 2;
        // The sheet's edges count as obstacles too.
        const { wall, top, bench, w: sw } = f.g;
        let c = Math.min(x0 - wall - 0.15 * u, sw - 0.15 * u - (x0 + w), p.y - top - lh, bench - lh - p.y);
        for (const x of [x0, x0 + w / 2, x0 + w]) {
          const q = { x, y: p.y };
          for (const [a, b, r] of [...solid, ...placed]) c = Math.min(c, toSeg(q, a, b) - r - lh / 2);
        }
        return c;
      };
      const refs = [UP, a0, a1, a2];
      f.j.forEach((p, i) => {
        const from = refs[i];
        const sw = wrap(f.a[i] - from);
        const r = arcR[i];
        if (Math.abs(sw) > 0.03) {
          const e = at(p, r, f.a[i]);
          d += `${M(at(p, r, from))}A${n1(r)} ${n1(r)} 0 0 ${sw > 0 ? 1 : 0} ${n1(e.x)} ${n1(e.y)}`;
          hd += head(e, f.a[i] + (sw > 0 ? Math.PI / 2 : -Math.PI / 2));
        }
        const mid = from + sw / 2;
        const text = `J${i} ${degrees(sw)}°`;
        let best = { score: -Infinity, a: mid, rr: r + 0.16 * u };
        for (let k = 0; k <= 18; k++) {
          const a = mid + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 0.35;
          for (const rr of [r + 0.16 * u, r + 0.55 * u]) {
            const c = clearance(at(p, rr, a), text, anchor(a));
            const score = Math.min(c, 0.3 * u) - Math.ceil(k / 2) * 0.02 * u - (rr - r) * 0.1;
            if (score > best.score) best = { score, a, rr };
          }
        }
        const q = at(p, best.rr, best.a);
        if (Math.abs(wrap(best.a - mid)) > 0.01 || best.rr > r + 0.2 * u) d += `${M(at(p, r, mid))}${Ln(at(p, best.rr - 0.08 * u, best.a))}`;
        const side = anchor(best.a);
        const w = text.length * 0.62 * lh;
        const x0 = side === 'start' ? q.x : side === 'end' ? q.x - w : q.x - w / 2;
        placed.push([{ x: x0, y: q.y }, { x: x0 + w, y: q.y }, lh / 2]);
        label(q, text, side);
      });

      // The upper arm's length, dimensioned on its outer side.
      const nx = Math.sin(a1);
      const ny = -Math.cos(a1);
      const off = 0.82 * u;
      const out = (p: Vec, r: number): Vec => ({ x: p.x + nx * r, y: p.y + ny * r });
      const o1 = out(j1, off);
      const o2 = out(j2, off);
      d += `${M(out(j1, R.j1 * u + 0.06 * u))}${Ln(out(j1, off + 0.1 * u))}${M(out(j2, R.j2 * u + 0.06 * u))}${Ln(out(j2, off + 0.1 * u))}${M(o1)}${Ln(o2)}`;
      hd += head(o1, a1 + Math.PI) + head(o2, a1);
      const rot = (a1 * 180) / Math.PI + (Math.cos(a1) < 0 ? 180 : 0);
      label(out({ x: (j1.x + j2.x) / 2, y: (j1.y + j2.y) / 2 }, off + 0.16 * u), `L1 ${Math.round(L.upper * u)}`, 'middle', rot);
      dims.setAttribute('d', d);
      heads.setAttribute('d', hd);

      // The target: a crosshair with its coordinates, a queued grip, the tool centre, and the gap still to close.
      let m = ring(f.tcp, 0.05 * u);
      if (f.aim) {
        const p = f.aim;
        const r = 0.09 * u;
        const k2 = 0.3 * u;
        m += ring(p, r);
        for (const a of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) m += `${M(at(p, r * 1.6, a))}${Ln(at(p, k2, a))}`;
        label({ x: p.x + 0.36 * u, y: p.y - 0.3 * u }, `X ${four(p.x)}  Y ${four(p.y)}`, 'start');
      }
      if (f.cmd) {
        const p = f.cmd;
        const r = 0.12 * u;
        m += `${M({ x: p.x, y: p.y - r })}${Ln({ x: p.x + r, y: p.y })}${Ln({ x: p.x, y: p.y + r })}${Ln({ x: p.x - r, y: p.y })}Z`;
        label({ x: p.x + 0.2 * u, y: p.y + 0.3 * u }, f.card.held ? 'DROP' : 'GRIP', 'start');
      }
      marks.setAttribute('d', m);
      let gp = '';
      if (f.target) {
        const e = gap(f.tcp, f.target);
        if (e > 0.2 * u) {
          gp = `${M(f.tcp)}${Ln(f.target)}`;
          const a = Math.atan2(f.target.y - f.tcp.y, f.target.x - f.tcp.x) - Math.PI / 2;
          label(at({ x: (f.tcp.x + f.target.x) / 2, y: (f.tcp.y + f.target.y) / 2 }, 0.16 * u, a), `GAP ${Math.round(e)}`, anchor(a));
        }
      }
      gapLine.setAttribute('d', gp);
      for (let i = used; i < pool.length; i++) pool[i].setAttribute('display', 'none');
    },
  };
}
