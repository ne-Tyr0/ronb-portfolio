// Draft F, they multiply (/drafts/crash/, DESIGN.md "Tear into the bugs"): one bug breaks out of the culprit's frame
// and the whole torn blue screen is its to eat. Every so often each bug shudders and splits in two, and what it has
// left to eat splits with it, along its longer side: the half it is in stays with it, the new bug takes the other.
// After the last split there are 24, each eating its own part of the screen, a hole round itself that grows as it
// goes, its rim ragged like a bite out of paper, until all of the screen is gone (the owner: "affect the entire blue
// screen", no drop). A bug done early helps the one with most left; each flies up into the formation when it is done.
import { time } from '../../tokens';
import type { Cut } from '../../crash/cut';
import { cut as crt } from '../../crash/cuts/crt';
import { Forager, bow, ease, land, scene, size, span, type Bug, type Spot } from '../../crash/cuts/chew';
import { frames, hash, snapBsod } from '../../crash/cuts/kit';

/** A screen's height falls in this share of the cut (the crumbs). The first bug comes out at BORN; the splits come at
 *  SPLITS (24 bugs after the last, where only the eight with most left split); a bug shudders for SHAKE before it
 *  splits. They aim to be done by EAT; one not done keeps on until LAST at the latest. Each flies to the formation in
 *  FLY, or in what is left of the cut. */
const FALL = 0.22;
const BORN = 0.03;
const SPLITS = [0.12, 0.2, 0.27, 0.33, 0.39] as const;
const SHAKE = 0.025;
const EAT = 0.74;
const LAST = 0.88;
const FLY = 0.18;
/** How wide its hole is at the start, cells, and at the end, a share of the screen's shorter side; how fast the bugs go
 *  at most, cells a second, while there is one and once they are many. */
const HOLE = 3.5;
const WIDE = 0.075;
const FAST = [60, 200] as const;

export const cut: Cut = {
  ...crt,
  async into(s, from) {
    if (!s.dots || !s.state) return;
    const T = time('--crash-cut');
    const pic = from?.pic ?? snapBsod(s);
    const c = scene(s, pic, T * FALL);
    const { G, sheet, debris, swarm, to } = c;
    const n = swarm.list.length;
    const wide = Math.max(HOLE + 2, Math.min(G.cols, G.rows) * WIDE);
    const eat = new Forager(sheet, n);
    const rims = swarm.list.map((_, k) => {
      const a = hash(k * 2.3) * 6.28;
      const b = hash(k * 5.9) * 6.28;
      return (x: number): number => 1 + 0.16 * Math.sin(3 * x + a) + 0.09 * Math.sin(7 * x + b);
    });
    // Who is out, and when each bug was born (or 2: not yet).
    let out = 0;
    let split = 0;
    const born: number[] = swarm.list.map(() => 2);
    const shakes: number[] = swarm.list.map(() => 2);
    const homeAt: number[] = swarm.list.map(() => 2);
    const homeFrom: (Spot | null)[] = swarm.list.map(() => null);
    const mid = (b: Bug): Spot => {
      const { w, h } = size(b.kind);
      return { x: b.x + w / 2, y: b.y + h / 2 };
    };

    /** Bug p splits: its cells in two along their longer side; it keeps the half it is in, bug q takes the other. */
    const halve = (p: number, q: number): void => {
      const a = swarm.list[p];
      const b = swarm.list[q];
      if (!a || !b) return;
      const cells = eat.cells(p);
      let x0 = Infinity;
      let x1 = -Infinity;
      let y0 = Infinity;
      let y1 = -Infinity;
      for (const i of cells) {
        const x = i % G.cols;
        const y = Math.floor(i / G.cols);
        x0 = Math.min(x0, x);
        x1 = Math.max(x1, x);
        y0 = Math.min(y0, y);
        y1 = Math.max(y1, y);
      }
      const across = x1 - x0 >= y1 - y0;
      const along = (i: number): number => (across ? i % G.cols : Math.floor(i / G.cols));
      const sorted = [...cells].sort((u, v) => along(u) - along(v));
      const half = Math.floor(sorted.length / 2);
      const lo = sorted.slice(0, half);
      const hi = sorted.slice(half);
      const m = mid(a);
      const line = along(sorted[half] ?? 0);
      const mine = (across ? m.x : m.y) < line;
      eat.give(p, mine ? lo : hi);
      eat.give(q, mine ? hi : lo);
      Object.assign(b, { x: a.x, y: a.y, on: true });
    };

    let swept = false;
    s.bugs('hidden');
    const done = await frames(T, s, (t, dt) => {
      if (!out && t >= BORN) {
        // Out of the frame, the whole screen its to eat.
        const b = swarm.list[0];
        if (b) Object.assign(b, { x: c.from.x - size(b.kind).w / 2, y: c.from.y - size(b.kind).h / 2, on: true });
        eat.give(0, Array.from({ length: sheet.all }, (_, i) => i));
        born[0] = t;
        out = 1;
      }
      const next = SPLITS[split];
      if (next !== undefined && out) {
        // Which bugs split next: all of them, but at the last only the eight with most left.
        const room = Math.min(out, n - out);
        const order = Array.from({ length: out }, (_, k) => k).sort((u, v) => eat.cells(v).length - eat.cells(u).length);
        const who = order.slice(0, room);
        if (t >= next - SHAKE) for (const k of who) shakes[k] = next;
        if (t >= next) {
          who.forEach((p, j) => {
            const q = out + j;
            halve(p, q);
            born[q] = t;
            shakes[p] = 2;
          });
          out += room;
          split++;
        }
      }
      const by = ((EAT - t) * T) / 1000;
      const fast = FAST[0] + (FAST[1] - FAST[0]) * span(t, SPLITS[0], SPLITS[SPLITS.length - 1] ?? 0.4);
      const r = HOLE + (wide - HOLE) * span(t, BORN, 0.45);
      swarm.list.forEach((bug, k) => {
        if (t < (born[k] ?? 2)) return;
        const home = homeAt[k] ?? 2;
        if (t >= home) {
          const goal = to[k] ?? { x: 0, y: 0 };
          const a = (homeFrom[k] ??= { x: bug.x, y: bug.y });
          Object.assign(bug, bow(a, { x: (a.x + goal.x) / 2, y: Math.min(a.y, goal.y) - 10 }, goal, ease.inOut(span(t, home, Math.min(1, home + FLY)))));
          bug.chew = false;
          return;
        }
        bug.chew = true;
        // It shudders before it splits, and eats nothing.
        if (t >= (shakes[k] ?? 2) - SHAKE && t < (shakes[k] ?? 2)) {
          bug.x += Math.round(t * 400) % 2 ? 0.6 : -0.6;
          return;
        }
        const o = { rim: rims[k], fast };
        const going = t < LAST && (eat.step(k, bug, dt, by, r, o) || (split >= SPLITS.length && eat.help(k, swarm.list, ((LAST - t) * T) / 1000) && eat.step(k, bug, dt, by, r, o)));
        if (!going && split >= SPLITS.length) {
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
