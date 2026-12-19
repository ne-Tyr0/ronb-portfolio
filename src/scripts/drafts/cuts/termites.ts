// Draft G, termites in the tear (/drafts/crash/, DESIGN.md "Tear into the bugs"): the bugs crawl in from the screen's
// edges along the lines the tear broke the blue screen on, two or three to a line from either side, and tunnel through
// it like termites in wood: along the crack, then off it, up or down to the next crack and along that, a gallery as
// tall as a bug behind each, its walls ragged. What is left is a lattice of blue between the galleries, and each
// termite eats its own part of it, a row at a time along the grain, until all of the screen is gone (the owner:
// "affect the entire blue screen", no drop). One done early helps the one with most left; each flies up into the
// formation when it is done.
import { time } from '../../tokens';
import type { Cut } from '../../crash/cut';
import { cut as crt } from '../../crash/cuts/crt';
import { Forager, bisect, bow, ease, hand, land, scene, size, span, type Spot } from '../../crash/cuts/chew';
import { frames, hash, snapBsod } from '../../crash/cuts/kit';

/** A screen's height falls in this share of the cut (the crumbs). The bugs come in one IN after another, at SPEED cells
 *  a second at least, their galleries done by GALLERY; then they eat their parts of the lattice, a disc of radius
 *  CLEAR (a share of a bug's height), a step up or down costing GRAIN steps along, aiming to be done by EAT; one not
 *  done keeps on until LAST at the latest. Each flies to the formation in FLY, or in what is left of the cut. At most
 *  LINES cracks are followed; cracks closer than MERGE rows are one. */
const FALL = 0.22;
const IN = 0.006;
const SPEED = 100;
const GALLERY = 0.36;
const CLEAR = 0.6;
const GRAIN = 3;
const EAT = 0.74;
const LAST = 0.88;
const FLY = 0.18;
const LINES = 8;
const MERGE = 7;

interface Path {
  pts: Spot[];
  len: number[];
  total: number;
  /** When it sets off, and when its gallery is done. */
  t0: number;
  t1: number;
}

/** The point at distance d along a path. */
function along(p: Path, d: number): Spot {
  let k = 0;
  while (k < p.len.length - 1 && d > (p.len[k] ?? 0)) d -= p.len[k++] ?? 0;
  const a = p.pts[k] ?? { x: 0, y: 0 };
  const b = p.pts[k + 1] ?? a;
  const u = Math.min(1, d / Math.max(1e-6, p.len[k] ?? 1));
  return { x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u };
}

export const cut: Cut = {
  ...crt,
  async into(s, from) {
    if (!s.dots || !s.state) return;
    const T = time('--crash-cut');
    const pic = from?.pic ?? snapBsod(s);
    const c = scene(s, pic, T * FALL);
    const { G, sheet, debris, swarm, to } = c;
    // The cracks: where the tear slipped the bands, as rows; evenly spread if it left too few.
    let lines: number[] = [];
    for (const y of from?.seams ?? []) {
      const r = Math.round((y - G.oy) / G.pitch);
      if (r > 3 && r < G.rows - 3 && !lines.some((l) => Math.abs(l - r) < MERGE)) lines.push(r);
    }
    if (lines.length < 4) lines = Array.from({ length: 5 }, (_, j) => Math.round(((j + 0.5) / 5) * G.rows));
    lines = lines.sort((a, b) => a - b).slice(0, LINES);
    // Each bug's way: in along a crack from one side, off it up or down to the next crack, along that a little.
    const paths: Path[] = swarm.list.map((bug, k) => {
      const { w, h } = size(bug.kind);
      const li = k % lines.length;
      const row = lines[li] ?? G.rows / 2;
      const left = (k + Math.floor(k / lines.length)) % 2 === 0;
      const deep = 0.12 + (Math.floor(k / lines.length) * 0.14 + hash(k * 3.7) * 0.08);
      const xa = left ? -w : G.cols;
      const xb = left ? G.cols * deep - w / 2 : G.cols * (1 - deep) - w / 2;
      const up = hash(k * 1.9) < 0.5 ? -1 : 1;
      const other = lines[li + up] ?? (up < 0 ? 0 : G.rows - h);
      const y = row - h / 2;
      const y2 = other - h / 2;
      const dir = left ? 1 : -1;
      const wob = 3 + hash(k * 6.1) * 3;
      const pts: Spot[] = [
        { x: xa, y },
        { x: xb, y },
        { x: xb + wob * dir, y: y + (y2 - y) * 0.35 },
        { x: xb - wob * dir, y: y + (y2 - y) * 0.7 },
        { x: xb, y: y2 },
        { x: xb + dir * (14 + hash(k * 8.3) * 16), y: y2 },
      ];
      const len = pts.slice(1).map((p, j) => Math.hypot(p.x - (pts[j]?.x ?? 0), p.y - (pts[j]?.y ?? 0)));
      const total = len.reduce((a, b) => a + b, 0);
      const t0 = 0.03 + k * IN;
      // Fast enough to be through by GALLERY.
      const v = Math.max(SPEED, total / Math.max(0.05, ((GALLERY - t0) * T) / 1000));
      return { pts, len, total, t0, t1: t0 + (total / v) * (1000 / T) };
    });
    // Each its part of the lattice: what the galleries will leave, in parts of the same count, wider than tall, each to
    // the termite that can get to it and clear it in the time it has.
    const dug = new Uint8Array(sheet.all);
    paths.forEach((p, k) => {
      const { w, h } = size(swarm.list[k]?.kind ?? 'beetle');
      const r = h / 2 + 0.6;
      for (let d = 0; d <= p.total; d += 1) {
        const at = along(p, d);
        const cx = at.x + w / 2;
        const cy = at.y + h / 2;
        for (let y = Math.max(0, Math.floor(cy - r)); y <= Math.min(G.rows - 1, Math.ceil(cy + r)); y++) {
          for (let x = Math.max(0, Math.floor(cx - r)); x <= Math.min(G.cols - 1, Math.ceil(cx + r)); x++) {
            if ((x + 0.5 - cx) ** 2 + (y + 0.5 - cy) ** 2 <= r * r) dug[y * G.cols + x] = 1;
          }
        }
      }
    });
    const left: number[] = [];
    for (let i = 0; i < sheet.all; i++) if (!dug[i]) left.push(i);
    const parts = bisect(left, swarm.list.length, G, GRAIN);
    // What the galleries were meant to dig goes to the nearest part too: a ragged wall leaves some of it.
    const mids = parts.map((c): Spot => {
      let x = 0;
      let y = 0;
      for (const i of c) {
        x += i % G.cols;
        y += Math.floor(i / G.cols);
      }
      return { x: x / Math.max(1, c.length), y: y / Math.max(1, c.length) };
    });
    for (let i = 0; i < sheet.all; i++) {
      if (!dug[i]) continue;
      const x = i % G.cols;
      const y = Math.floor(i / G.cols);
      let best = Infinity;
      let j = 0;
      mids.forEach((m, q) => {
        const d = (m.x - x) ** 2 + ((m.y - y) * GRAIN) ** 2;
        if (d < best) {
          best = d;
          j = q;
        }
      });
      parts[j]?.push(i);
    }
    const ends = paths.map((p, k): Spot => {
      const e = p.pts.at(-1) ?? { x: 0, y: 0 };
      const { w, h } = size(swarm.list[k]?.kind ?? 'beetle');
      return { x: e.x + w / 2, y: e.y + h / 2 };
    });
    const which = hand(ends, paths.map((p) => ((EAT - p.t1) * T) / 1000), parts, G, size('beetle').h * CLEAR);
    const eat = new Forager(sheet, swarm.list.length);
    const given: boolean[] = swarm.list.map(() => false);
    const homeAt: number[] = swarm.list.map(() => 2);
    const homeFrom: (Spot | null)[] = swarm.list.map(() => null);
    let swept = false;
    s.bugs('hidden');
    const done = await frames(T, s, (t, dt) => {
      const by = ((EAT - t) * T) / 1000;
      swarm.list.forEach((bug, k) => {
        const { w, h } = size(bug.kind);
        const home = homeAt[k] ?? 2;
        if (t >= home) {
          const goal = to[k] ?? { x: 0, y: 0 };
          const a = (homeFrom[k] ??= { x: bug.x, y: bug.y });
          Object.assign(bug, bow(a, { x: (a.x + goal.x) / 2, y: Math.min(a.y, goal.y) - 10 }, goal, ease.inOut(span(t, home, Math.min(1, home + FLY)))));
          bug.chew = false;
          return;
        }
        const p = paths[k];
        if (!p || t < p.t0) return;
        bug.on = true;
        bug.chew = true;
        if (t < p.t1) {
          // Its gallery, as tall as it is, its walls ragged.
          const d = p.total * span(t, p.t0, p.t1);
          Object.assign(bug, along(p, d));
          const r = (h / 2 + 0.6) * (1 + 0.12 * Math.sin(d * 0.3 + k));
          sheet.disc(bug.x + w / 2, bug.y + h / 2, r, (a) => 1 + 0.12 * Math.sin(a * 5 + d * 0.2), { flash: 0.04 });
          return;
        }
        // Then its part of the lattice, along the grain.
        if (!given[k]) {
          given[k] = true;
          eat.give(k, parts[which[k] ?? 0] ?? []);
        }
        const o = { grain: GRAIN, rim: (a: number): number => 1 + 0.12 * Math.sin(a * 5 + t * 7 + k) };
        const going = t < LAST && (eat.step(k, bug, dt, by, h * CLEAR, o) || (eat.help(k, swarm.list, ((LAST - t) * T) / 1000) && eat.step(k, bug, dt, by, h * CLEAR, o)));
        if (!going) {
          eat.finish(k);
          homeAt[k] = t;
        }
      });
      if (t >= LAST && !swept) {
        swept = true;
        eat.sweep();
      }
      sheet.paint();
      debris.step(dt);
      debris.draw();
      swarm.draw((t * T) / 1000);
    });
    await land(s, c, done);
  },
};
