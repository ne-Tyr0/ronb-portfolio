// Draft E, they chew the words (/drafts/crash/, DESIGN.md "Tear into the bugs"): the bugs come out of the culprit's
// frame one by one and each flies to a run of the words on the torn blue screen. They eat them in reading order, a
// letter at a time for the headline, a word at a time for the small type: a bug sits on the letter and chomps across
// it, the letter going under it and dropping crumbs, until the words are holes in their own shapes. Then each clears
// its own share of the blue round where it finished, out from the holes, until the whole screen is gone (the owner:
// "affect the entire blue screen", no drop); each flies up into the formation as its share is done.
import { time } from '../../tokens';
import type { Cut } from '../../crash/cut';
import { cut as crt } from '../../crash/cuts/crt';
import { Forager, bow, ease, hand, inked, land, scene, shares, size, span, spread, type Bug, type Spot } from '../../crash/cuts/chew';
import { frames, hash, snapBsod } from '../../crash/cuts/kit';
import type { Grid } from '../../crash/dots';

/** A screen's height falls in this share of the cut (the crumbs). The bugs leave the frame one every OUT; they eat
 *  words until WORDS at the latest, and their shares of the rest, a disc of radius CLEAR (a share of a bug's width),
 *  aiming to be done by EAT; one not done keeps on, as fast as it goes, until LAST at the latest. Each flies to the
 *  formation in FLY as its share is done, or in what is left of the cut. */
const FALL = 0.22;
const OUT = 0.011;
const WORDS = 0.36;
const EAT = 0.74;
const LAST = 0.88;
const CLEAR = 0.65;
const FLY = 0.18;
/** A letter takes this long to eat and this much more for each of its cells, ms; the bugs chomp 12 times a second. */
const PER_LETTER = 40;
const PER_CELL = 1.1;
const CHOMP = 12;
/** Ink in one row longer than this many cells is a line, not a letter. */
const LINE = 30;

interface Chunk {
  cells: number[];
  x0: number;
  x1: number;
  cy: number;
  ink: number[];
  ms: number;
}

/** The words as bites: the inked cells in groups (8 ways), cut into a letter's width for big type and a word's for
 *  small, each with the blue a cell round it, so the hole has the letter's shape. In reading order. */
function chunks(ink: Uint8Array, G: Grid, skip: (c: number, r: number) => boolean): Chunk[] {
  const { cols, rows } = G;
  const seen = new Uint8Array(ink.length);
  const blobs: number[][] = [];
  for (let i = 0; i < ink.length; i++) {
    if (!ink[i] || seen[i] || skip(i % cols, Math.floor(i / cols))) continue;
    const blob: number[] = [];
    const stack = [i];
    seen[i] = 1;
    while (stack.length) {
      const j = stack.pop() ?? 0;
      blob.push(j);
      const c = j % cols;
      const r = Math.floor(j / cols);
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const cc = c + dx;
          const rr = r + dy;
          if (cc < 0 || rr < 0 || cc >= cols || rr >= rows) continue;
          const k = rr * cols + cc;
          if (!ink[k] || seen[k] || skip(cc, rr)) continue;
          seen[k] = 1;
          stack.push(k);
        }
      }
    }
    blobs.push(blob);
  }
  const box = (b: number[]): { x0: number; x1: number; y0: number; y1: number } => {
    let x0 = cols;
    let x1 = 0;
    let y0 = rows;
    let y1 = 0;
    for (const j of b) {
      const c = j % cols;
      const r = Math.floor(j / cols);
      x0 = Math.min(x0, c);
      x1 = Math.max(x1, c);
      y0 = Math.min(y0, r);
      y1 = Math.max(y1, r);
    }
    return { x0, x1, y0, y1 };
  };
  const boxes = blobs.map((b) => ({ b, ...box(b) }));
  // Reading order: by line (a blob's middle row, to a few rows), then along it.
  boxes.sort((a, b) => Math.round((a.y0 + a.y1) / 6) - Math.round((b.y0 + b.y1) / 6) || a.x0 - b.x0);
  const stamp = new Int32Array(ink.length).fill(-1);
  const out: Chunk[] = [];
  for (const { b, x0, x1, y0, y1 } of boxes) {
    const tall = y1 - y0 + 1;
    const wide = tall >= 6 ? Math.max(3, Math.round(tall * 0.55)) : 9;
    for (let sx = x0; sx <= x1; sx += wide) {
      const id = out.length;
      const cells: number[] = [];
      const inks: number[] = [];
      for (const j of b) {
        const c = j % cols;
        if (c < sx || c >= sx + wide) continue;
        inks.push(j);
        const r = Math.floor(j / cols);
        for (let dy = -1; dy <= 1; dy++) {
          for (let dx = -1; dx <= 1; dx++) {
            const cc = c + dx;
            const rr = r + dy;
            if (cc < 0 || rr < 0 || cc >= cols || rr >= rows) continue;
            const k = rr * cols + cc;
            if (stamp[k] === id) continue;
            stamp[k] = id;
            cells.push(k);
          }
        }
      }
      if (!inks.length) continue;
      let a = cols;
      let z = 0;
      for (const k of cells) {
        a = Math.min(a, k % cols);
        z = Math.max(z, k % cols);
      }
      out.push({ cells, x0: a, x1: z, cy: (y0 + y1 + 1) / 2, ink: inks, ms: PER_LETTER + cells.length * PER_CELL });
    }
  }
  return out;
}

/** The chunks shared out in reading order, a run each, as even in time as they go. */
function share(list: Chunk[], n: number): Chunk[][] {
  const total = list.reduce((a, c) => a + c.ms, 0);
  const runs: Chunk[][] = Array.from({ length: n }, () => []);
  let k = 0;
  let sum = 0;
  for (const c of list) {
    if (sum >= (total / n) * (k + 1) && k < n - 1) k++;
    runs[k]?.push(c);
    sum += c.ms;
  }
  return runs;
}

type Leg =
  | { kind: 'fly'; a: number; b: number; from: Spot; to: Spot }
  | { kind: 'chew'; a: number; b: number; c: Chunk; y: number };

export const cut: Cut = {
  ...crt,
  async into(s, from) {
    if (!s.dots || !s.state) return;
    const T = time('--crash-cut');
    const pic = from?.pic ?? snapBsod(s);
    const c = scene(s, pic, T * FALL);
    const { G, sheet, debris, swarm, to } = c;
    const ink = inked(pic, G);
    // The tear's hairlines are not words: a run of ink longer than any letter is wiped.
    for (let r = 0; r < G.rows; r++) {
      let run = 0;
      for (let col = 0; col <= G.cols; col++) {
        if (col < G.cols && ink[r * G.cols + col]) {
          run++;
          continue;
        }
        if (run >= LINE) for (let x = col - run; x < col; x++) ink[r * G.cols + x] = 0;
        run = 0;
      }
    }
    // The culprit's frame is where they come out, not a word to eat.
    const fr = c.from;
    const side = 9;
    const skip = (x: number, y: number): boolean => Math.abs(x - fr.x) <= side && Math.abs(y - fr.y) <= side;
    const runs = share(chunks(ink, G, skip), swarm.list.length);
    // Each bug's legs: out of the frame to its first letter, a chew across each, a hop to the next.
    const legs: Leg[][] = runs.map((run, k) => {
      const bug = swarm.list[k];
      const { w, h } = size(bug?.kind ?? 'beetle');
      let at: Spot = { x: fr.x - w / 2, y: fr.y - h / 2 };
      let t = 0.02 + k * OUT;
      const out: Leg[] = [];
      for (const ch of run) {
        const dest = { x: ch.x0 - w / 2, y: ch.cy - h / 2 };
        const d = Math.hypot(dest.x - at.x, dest.y - at.y);
        const fly = (out.length ? 0.012 : 0.05) + (d / G.cols) * 0.06;
        out.push({ kind: 'fly', a: t, b: t + fly, from: at, to: dest });
        t += fly;
        const chew = Math.min(WORDS - t, ch.ms / T);
        if (chew <= 0) break;
        out.push({ kind: 'chew', a: t, b: t + chew, c: ch, y: dest.y });
        t += chew;
        at = { x: ch.x1 - w / 2, y: dest.y };
      }
      return out;
    });
    // A bug with no words to eat comes out of the frame in its turn and goes straight to its share.
    const ended = legs.map((l, k) => l.at(-1)?.b ?? 0.02 + k * OUT);
    // Each bug's share of the rest: the part of the screen round where its words end.
    const ends = legs.map((l, k): Spot => {
      const last = l.at(-1);
      const { w, h } = size(swarm.list[k]?.kind ?? 'beetle');
      const at = last?.kind === 'chew' ? { x: last.c.x1 - w / 2, y: last.y } : last?.kind === 'fly' ? last.to : { x: fr.x - w / 2, y: fr.y - h / 2 };
      return { x: at.x + w / 2, y: at.y + h / 2 };
    });
    const seeds = spread(G, swarm.list.length, 4);
    const parts = shares(G, seeds);
    const which = hand(ends, ended.map((e) => ((EAT - e) * T) / 1000), parts, G, size('beetle').w * CLEAR);
    const eat = new Forager(sheet, swarm.list.length);
    const given: boolean[] = swarm.list.map(() => false);
    const homeAt: number[] = swarm.list.map(() => 2);
    const homeFrom: (Spot | null)[] = swarm.list.map(() => null);
    const inkAt = (i: number): number => (ink[i] ? 1 : 0);
    let swept = false;
    s.bugs('hidden');
    const done = await frames(T, s, (t, dt) => {
      swarm.list.forEach((bug: Bug, k) => {
        const { w } = size(bug.kind);
        const mine = legs[k] ?? [];
        const home = homeAt[k] ?? 2;
        if (t >= home) {
          // Up into the formation.
          const goal = to[k] ?? { x: 0, y: 0 };
          const a = (homeFrom[k] ??= { x: bug.x, y: bug.y });
          Object.assign(bug, bow(a, { x: (a.x + goal.x) / 2, y: Math.min(a.y, goal.y) - 10 }, goal, ease.inOut(span(t, home, Math.min(1, home + FLY)))));
          bug.on = true;
          bug.chew = false;
          return;
        }
        const leg = mine.find((l) => t >= l.a && t < l.b);
        bug.on = t >= (mine[0]?.a ?? 1);
        bug.chew = leg?.kind === 'chew';
        if (leg?.kind === 'fly') return void Object.assign(bug, bow(leg.from, { x: (leg.from.x + leg.to.x) / 2, y: Math.min(leg.from.y, leg.to.y) - 4 }, leg.to, ease.inOut(span(t, leg.a, leg.b))));
        if (leg?.kind === 'chew') {
          // Across the letter in chomps; what is behind its middle is eaten.
          const steps = Math.max(1, Math.round(((leg.b - leg.a) * T * CHOMP) / 1000));
          const u = Math.ceil(span(t, leg.a, leg.b) * steps) / steps;
          const mid = leg.c.x0 + (leg.c.x1 + 1 - leg.c.x0) * u;
          bug.x = mid - w / 2;
          bug.y = leg.y;
          for (const i of leg.c.cells) {
            if (i % G.cols > mid || !sheet.eat(i)) continue;
            // A crumb now and then, as it chomps.
            if (hash(i * 1.7) < 0.12) {
              const cx = G.ox + (i % G.cols) * G.pitch;
              const cy = G.oy + Math.floor(i / G.cols) * G.pitch;
              debris.crumb(cx, cy, (hash(i) - 0.5) * 90, -40 - hash(i * 3.1) * 70, inkAt(i));
            }
          }
          return;
        }
        if (t < (ended[k] ?? 1)) return;
        // Its share of the rest, from where its words end, cleared by EAT; then it helps, or goes home.
        if (!given[k]) {
          given[k] = true;
          eat.give(k, parts[which[k] ?? 0] ?? []);
          if (!mine.length) Object.assign(bug, { x: fr.x - w / 2, y: fr.y - size(bug.kind).h / 2 });
        }
        bug.on = true;
        bug.chew = true;
        // Its share done, it helps the bug with most left, while there is time.
        const by = ((EAT - t) * T) / 1000;
        const rim = (a: number): number => 1 + 0.18 * Math.sin(a * 3 + k + t * 9);
        const going = t < LAST && (eat.step(k, bug, dt, by, w * CLEAR, { rim }) || (eat.help(k, swarm.list, ((LAST - t) * T) / 1000) && eat.step(k, bug, dt, by, w * CLEAR, { rim })));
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
