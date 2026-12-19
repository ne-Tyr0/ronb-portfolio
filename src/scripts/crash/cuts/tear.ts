// The signal tear (DESIGN.md "Tear into the bugs"): the blue screen's signal breaks while the dump hangs. It changes in
// steps, a field at a time (--crash-field), as a broken signal does: bands slip sideways over the dark, rows stall and
// repeat the rows above, the picture rolls, torn hairlines flash across; worse and worse, until it freezes, torn, and
// the bugs eat through what it left (a Torn). After the game the bugs patch it back clean (cuts/back.ts), with no tear
// (the owner: "a non-glitchy blue-screen"). Everything moves in steps of the dot grid, so the tears line up with the
// dots. It draws on the crash screen's own canvas (fx), over everything.
import { px, time, token } from '../../tokens';
import type { Grid } from '../dots';
import type { Stage } from '../cut';
import { canvasOf, copy, frames, gridOf, hash, type Pic } from './kit';

export interface Torn {
  /** The blue screen as the tear froze it: bands slipped sideways over the dark, a hairline along each tear. */
  pic: Pic;
  /** And as it was before it tore. */
  base: Pic;
  /** Where it tore, CSS px from the top: the edges of the slipped bands, top to bottom. */
  seams: number[];
  /** The middle of the culprit's frame on it, CSS px from the top left (the blue screen is not shown in the game). */
  frame: { x: number; y: number } | null;
}

/** The middle of the culprit's frame on the blue screen, as it shows now. */
function culprit(s: Stage): { x: number; y: number } | null {
  const o = s.root.getBoundingClientRect();
  const r = s.bsod.querySelector('.culprit')?.getBoundingClientRect();
  return r && r.width ? { x: r.left + r.width / 2 - o.left, y: r.top + r.height / 2 - o.top } : null;
}

/** At its worst: bands slipping, rows repeating, hairlines, how far a band slips (a share of the width), and how
 *  often the picture rolls. A band is 2 to 16 rows of the grid. */
const WORST = { slips: 7, repeats: 3, tears: 2, slip: 0.2, roll: 0.45 };
const SLIP_ROWS = [2, 16] as const;
/** The frame it freezes on: this many bands left slipped, each 3 to 14 rows tall, slipped this share of the width. */
const FROZEN = { bands: 6, rows: [3, 14] as const, slip: [0.03, 0.14] as const };
/** The tear is at its worst this far in, and holds there until it freezes. */
const PEAK = 0.85;

/** The picture's rows y to y + h (CSS px), drawn at (x, to). */
function rows(g: CanvasRenderingContext2D, pic: Pic, y: number, h: number, x: number, to: number): void {
  const sy = Math.max(0, y);
  const sh = Math.min(pic.h, y + h) - sy;
  if (sh <= 0) return;
  g.drawImage(pic.c, 0, sy * pic.dpr, pic.c.width, sh * pic.dpr, x, to + (sy - y), pic.w, sh);
}

interface Ink {
  unit: number;
  oy: number;
  ink: string;
  ground: string;
  hair: number;
}

/** One field of the torn signal, at strength k (0 to 1), over what is drawn. n numbers the field, so it holds still
 *  until the next. */
function field(g: CanvasRenderingContext2D, pic: Pic, n: number, k: number, o: Ink): void {
  const { w, h } = pic;
  const r = (j: number): number => hash(n * 97.3 + j * 13.7);
  const snap = (v: number): number => Math.round(v / o.unit) * o.unit;
  const row = (v: number): number => o.oy + Math.round((v - o.oy) / o.unit) * o.unit;
  // Some fields come through clean, fewer as it gets worse.
  if (r(1) < 0.35 * (1 - k)) return;
  // The picture rolls: it jumps up some rows, the top coming round at the foot.
  if (r(2) < WORST.roll * k) {
    const dy = snap((2 + r(3) * 10 * k) * o.unit);
    g.fillStyle = o.ground;
    g.fillRect(0, 0, w, h);
    rows(g, pic, dy, h - dy, 0, 0);
    rows(g, pic, 0, dy, 0, h - dy);
  }
  const span = (j: number): { y: number; bh: number } => ({
    bh: snap((SLIP_ROWS[0] + r(j + 1) * (SLIP_ROWS[1] - SLIP_ROWS[0])) * o.unit),
    y: row(r(j + 3) * h),
  });
  // Bands slip sideways over the dark.
  for (let j = 0; j < 1 + Math.round(WORST.slips * k); j++) {
    const { y, bh } = span(10 + j * 5);
    const dx = snap((r(14 + j * 5) - 0.5) * 2 * (0.02 + WORST.slip * k) * w);
    g.fillStyle = o.ground;
    g.fillRect(0, y, w, bh);
    rows(g, pic, y, bh, dx, y);
  }
  // Rows stall: a band shows the rows above it again.
  for (let j = 0; j < Math.round(WORST.repeats * k); j++) {
    const { y, bh } = span(60 + j * 5);
    rows(g, pic, y - bh, bh, 0, y);
  }
  // Torn hairlines across.
  g.fillStyle = o.ink;
  for (let j = 0; j < 1 + Math.round(WORST.tears * k); j++) {
    const x0 = r(90 + j * 3) * w * 0.6;
    g.fillRect(x0, row(r(91 + j * 3) * h), (0.3 + r(92 + j * 3) * 0.7) * w, o.hair);
  }
}

/** The torn frame the signal freezes on, from a seed: some bands left slipped sideways over the dark, a hairline torn
 *  along the top of each. */
function freeze(base: Pic, G: Grid, o: Ink, seed: number): { pic: Pic; seams: number[] } {
  const pic = copy(base);
  const g = pic.c.getContext('2d');
  if (!g) return { pic, seams: [] };
  g.setTransform(pic.dpr, 0, 0, pic.dpr, 0, 0);
  const r = (j: number): number => hash(seed * 31.7 + j * 7.3);
  const bands: { y: number; h: number }[] = [];
  for (let j = 0; bands.length < FROZEN.bands && j < 80; j++) {
    const h = Math.round(FROZEN.rows[0] + r(j * 3) * (FROZEN.rows[1] - FROZEN.rows[0]));
    const y = Math.floor(r(j * 3 + 1) * (G.rows - h));
    // Apart from each other, with whole rows between.
    if (bands.some((b) => y < b.y + b.h + 3 && y + h + 3 > b.y)) continue;
    bands.push({ y, h });
  }
  const seams: number[] = [];
  bands.forEach((b, k) => {
    const y = G.oy + b.y * G.pitch;
    const h = b.h * G.pitch;
    const side = r(k * 5 + 2) < 0.5 ? -1 : 1;
    const dx = side * Math.round(((FROZEN.slip[0] + r(k * 5 + 3) * (FROZEN.slip[1] - FROZEN.slip[0])) * base.w) / G.pitch) * G.pitch;
    g.fillStyle = o.ground;
    g.fillRect(0, y, base.w, h);
    rows(g, base, y, h, dx, y);
    g.fillStyle = o.ink;
    g.fillRect(0, y, base.w, o.hair);
    seams.push(y, y + h);
  });
  return { pic, seams: seams.sort((a, b) => a - b) };
}

function inks(G: Grid): Ink {
  return { unit: G.pitch, oy: G.oy, ink: token('--c-text'), ground: token('--c-ground'), hair: px('--hair') };
}

/** The torn frame a tear of this blue screen would freeze on, made but not shown (for /drafts/crash/, to start from
 *  the end of a game). */
export function frozen(s: Stage, base: Pic): Torn {
  const G = gridOf(s);
  const f = freeze(base, G, inks(G), Math.floor(Math.random() * 1000));
  return { pic: f.pic, base, seams: f.seams, frame: culprit(s) };
}

/** The signal tears over T ms, worse and worse, and freezes; under() runs once its first field covers the screen.
 *  Null if the run was skipped. */
export async function tear(s: Stage, base: Pic, T: number, under?: () => void): Promise<Torn | null> {
  const { g, w, h } = canvasOf(s);
  const G = gridOf(s);
  const o = inks(G);
  const step = time('--crash-field');
  const frozen = freeze(base, G, o, Math.floor(Math.random() * 1000));
  const frame = culprit(s);
  g.drawImage(base.c, 0, 0, w, h);
  under?.();
  let shown = -1;
  const done = await frames(T, s, (t) => {
    if (t >= 1) return void g.drawImage(frozen.pic.c, 0, 0, w, h);
    // The signal holds still until the next field.
    const n = Math.floor((t * T) / step);
    if (n === shown) return;
    shown = n;
    g.drawImage(base.c, 0, 0, w, h);
    field(g, base, n, Math.min(1, t / PEAK), o);
  });
  return done ? { pic: frozen.pic, base, seams: frozen.seams, frame } : null;
}
