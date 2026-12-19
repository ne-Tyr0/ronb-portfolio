// Draft D, signal tear (/drafts/crash/, DESIGN.md "Crash cuts"): the frozen screen loses its signal. It changes in
// steps, a field at a time (--crash-field), as a broken signal does: bands of it slip sideways over the dark, rows
// stall and repeat the rows above, the picture rolls, torn hairlines flash across; worse and worse. Then it drops out
// band by band from the foot up, each band sagging a row, a hairline tearing along its top, and falling away under its
// own weight. Into, the dot screen is what was under it; out, the page's dark, where the logo intro starts. All the
// rows move in steps of the dot grid's pitch, so the tear lines up with the dots.
import { px, time, token } from '../../tokens';
import type { Cut, Stage } from '../../crash/cut';
import { canvasOf, frames, gridOf, hash, pictures, type Pic } from '../../crash/cuts/kit';

/** The tearing takes this share of the cut, the drop the rest; the drop releases its last band this far into its own
 *  share, a band falls a screen in this share of it, and sags this long before it goes. */
const TEAR = 0.4;
const RELEASE = 0.62;
const FALL = 0.3;
const SAG = 0.05;
/** At its worst: bands slipping, rows repeating, hairlines, how far a band slips (a share of the width), and how
 *  often the picture rolls. A band is 2 to 16 rows of the grid; a falling one 3 to 12. */
const WORST = { slips: 7, repeats: 3, tears: 2, slip: 0.2, roll: 0.45 };
const SLIP_ROWS = [2, 16] as const;
const BAND_ROWS = [3, 12] as const;

interface Band {
  y: number;
  h: number;
  /** When it lets go, as a share of the drop. */
  at: number;
}

/** The picture's rows y to y + h (CSS px), drawn at (x, to). */
function rows(g: CanvasRenderingContext2D, pic: Pic, y: number, h: number, x: number, to: number): void {
  const sy = Math.max(0, y);
  const sh = Math.min(pic.h, y + h) - sy;
  if (sh <= 0) return;
  g.drawImage(pic.c, 0, sy * pic.dpr, pic.c.width, sh * pic.dpr, x, to + (sy - y), pic.w, sh);
}

/** One field of the torn signal, at strength k (0 to 1). n numbers the field, so it holds still until the next. */
function torn(g: CanvasRenderingContext2D, pic: Pic, n: number, k: number, unit: number, ink: string, ground: string, hair: number, within?: Band[]): void {
  const { w, h } = pic;
  const r = (j: number): number => hash(n * 97.3 + j * 13.7);
  const snap = (v: number): number => Math.round(v / unit) * unit;
  // Some fields come through clean, fewer as it gets worse.
  if (r(1) < 0.35 * (1 - k)) return;
  // The picture rolls: it jumps up some rows, the top coming round at the foot.
  if (!within && r(2) < WORST.roll * k) {
    const dy = snap((2 + r(3) * 10 * k) * unit);
    g.fillStyle = ground;
    g.fillRect(0, 0, w, h);
    rows(g, pic, dy, h - dy, 0, 0);
    rows(g, pic, 0, dy, 0, h - dy);
  }
  const span = (j: number): { y: number; bh: number } => {
    const bh = snap((SLIP_ROWS[0] + r(j + 1) * (SLIP_ROWS[1] - SLIP_ROWS[0])) * unit);
    const band = within?.[Math.floor(r(j + 2) * within.length)];
    const y = band ? band.y + snap(r(j + 3) * Math.max(0, band.h - bh)) : snap(r(j + 3) * h);
    return { y, bh: band ? Math.min(bh, band.h) : bh };
  };
  // Bands slip sideways over the dark.
  for (let j = 0; j < 1 + Math.round(WORST.slips * k); j++) {
    const { y, bh } = span(10 + j * 5);
    const dx = snap((r(14 + j * 5) - 0.5) * 2 * (0.02 + WORST.slip * k) * w);
    g.fillStyle = ground;
    g.fillRect(0, y, w, bh);
    rows(g, pic, y, bh, dx, y);
  }
  // Rows stall: a band shows the rows above it again.
  for (let j = 0; j < Math.round(WORST.repeats * k); j++) {
    const { y, bh } = span(60 + j * 5);
    rows(g, pic, y - bh, bh, 0, y);
  }
  // Torn hairlines across.
  g.fillStyle = ink;
  for (let j = 0; j < 1 + Math.round(WORST.tears * k); j++) {
    const x0 = r(90 + j * 3) * w * 0.6;
    g.fillRect(x0, snap(r(91 + j * 3) * h), (0.3 + r(92 + j * 3) * 0.7) * w, hair);
  }
}

/** The screen cut into bands from the top, each to let go at its time: the foot first. */
function bands(h: number, unit: number): Band[] {
  const out: Band[] = [];
  for (let y = 0, j = 0; y < h; j++) {
    const bh = Math.min(h - y, Math.round(BAND_ROWS[0] + hash(j * 7.1 + 3) * (BAND_ROWS[1] - BAND_ROWS[0])) * unit);
    out.push({ y, h: bh, at: 0 });
    y += bh;
  }
  const n = out.length;
  out.forEach((b, j) => {
    const fromFoot = n - 1 - j;
    b.at = Math.max(0, (fromFoot / Math.max(1, n - 1)) * RELEASE + (hash(j * 5.3) - 0.5) * 0.04);
  });
  return out;
}

async function run(s: Stage, pic: Pic, T: number, under?: () => void): Promise<void> {
  const { g, w, h } = canvasOf(s);
  const unit = gridOf(s).pitch;
  const field = time('--crash-field');
  const ink = token('--c-text');
  const ground = token('--c-ground');
  const hair = px('--hair');
  const list = bands(h, unit);
  const drop = T * (1 - TEAR);
  // A screen's height in FALL of the drop, from rest: y = a t^2 / 2.
  const a = (2 * h) / ((FALL * drop) / 1000) ** 2;
  g.drawImage(pic.c, 0, 0, w, h);
  under?.();
  let shown = -1;
  await frames(T, s, (t) => {
    const ms = t * T;
    const n = Math.floor(ms / field);
    if (t < TEAR) {
      // The signal holds still until the next field.
      if (n === shown) return;
      shown = n;
      g.drawImage(pic.c, 0, 0, w, h);
      torn(g, pic, n, t / TEAR, unit, ink, ground, hair);
      return;
    }
    // The drop: the bands still up keep tearing; the rest fall.
    const u = (ms - T * TEAR) / drop;
    g.clearRect(0, 0, w, h);
    const up = list.filter((b) => u < b.at);
    for (const b of list) {
      const since = u - b.at;
      const jog = Math.round((hash(n * 3.1 + b.y) - 0.5) * 2) * unit;
      if (since < -SAG) rows(g, pic, b.y, b.h, 0, b.y);
      else if (since < 0) rows(g, pic, b.y, b.h, jog, b.y + unit);
      else {
        const sec = (since * drop) / 1000;
        const y = b.y + unit + (a * sec * sec) / 2;
        if (y >= h) continue;
        rows(g, pic, b.y, b.h, jog, y);
        // A hairline tears along its top as it lets go.
        if (since * drop < field * 2) {
          g.fillStyle = ink;
          g.fillRect(0, y, w, hair);
        }
      }
    }
    if (up.length) {
      g.save();
      g.beginPath();
      for (const b of up) g.rect(0, b.y, w, b.h);
      g.clip();
      torn(g, pic, n, 0.5, unit, ink, ground, hair, up);
      g.restore();
    }
    if (t >= 1) g.clearRect(0, 0, w, h);
  });
}

const pics = pictures();

export const cut: Cut = {
  ready: pics.ready,
  async into(s) {
    await run(s, pics.take(s, 'into'), time('--crash-cut'));
    s.fx.hidden = true;
  },
  async out(s) {
    await run(s, pics.take(s, 'out'), time('--crash-cut-out'), () => {
      s.tube.style.visibility = 'hidden';
    });
  },
};
