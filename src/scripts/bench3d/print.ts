// The words on the things themselves: set on small canvases that become their paper, their screens, their labels. The same
// words are on the page as text (bench.astro), for whoever cannot see the canvas.

import type { Post } from '../../data/archive';

export interface Paper {
  name: string;
  line: string;
  facts: readonly (readonly [string, string])[];
}
/** A way to reach the owner, on the phone (handset.ts); without an address, not open yet. */
export interface Channel { name: string; who: string; line: string; href?: string }
export interface Words {
  channels: readonly Channel[];
  tools: readonly (readonly [string, readonly string[]])[];
  /** What each of them has gone into: as the clock says it, in one line or two, and in a sentence. */
  made: Readonly<Record<string, { on: string; and?: string; say: string }>>;
  console: Paper;
  card: Paper;
  folder: Portfolio;
  /** The blog's newest posts (data/archive.ts). */
  archive: readonly Post[];
}
/** What is on the folder's four papers (folder.ts). */
export interface Portfolio {
  role: string;
  line: string;
  facts: readonly (readonly [string, string])[];
  projects: readonly Paper[];
  skills: readonly string[];
  how: string;
  learning: readonly (readonly [string, readonly string[]])[];
}
export const sans = (px: number, w = 600): string => `${w} ${px}px 'Space Grotesk Variable', sans-serif`;
export const mono = (px: number, w = 400): string => `${w} ${px}px 'Space Mono', monospace`;
/** Typed on a machine, and written by hand. */
export const typed = (px: number): string => `${px}px 'Special Elite', monospace`;
export const hand = (px: number): string => `${px}px 'Reenie Beanie', cursive`;

/** Words broken to fit this width; the last line's foot. */
export function write(c: CanvasRenderingContext2D, text: string, x: number, y: number, wide: number, lead: number): number {
  let line = '';
  for (const w of text.split(' ')) {
    const more = line ? `${line} ${w}` : w;
    if (line && c.measureText(more).width > wide) {
      c.fillText(line, x, y);
      y += lead;
      line = w;
    } else line = more;
  }
  c.fillText(line, x, y);
  return y;
}
/** Name, line, and its facts under hairlines, from y down. ink: its colour at some strength. k: how large it is all set. */
export function sheet(c: CanvasRenderingContext2D, p: Paper, x: number, y: number, wide: number, k: number, ink: (a: number) => string, big = 1): number {
  c.textAlign = 'left';
  if (big) {
    c.fillStyle = ink(1);
    c.font = sans(46 * k * big, 700);
    c.letterSpacing = `${-1.4 * k * big}px`;
    y = write(c, p.name, x, y + 38 * k * big, wide, 46 * k * big);
    c.letterSpacing = '0px';
    y += 14 * k;
  }
  c.fillStyle = ink(0.92);
  c.font = sans(23 * k, 500);
  y = write(c, p.line, x, y + 22 * k, wide, 29 * k) + 21 * k;
  // The facts' names take as much room as the longest one, and a gap.
  c.font = mono(16.5 * k, 700);
  const label = Math.max(0, ...p.facts.map(([a]) => c.measureText(a).width)) + 18 * k;
  for (const [a, b] of p.facts) {
    c.fillStyle = ink(0.32);
    c.fillRect(x, y, wide, Math.max(1, 1.5 * k));
    c.fillStyle = ink(0.72);
    c.font = mono(16.5 * k, 700);
    c.fillText(a, x, y + 25 * k);
    c.fillStyle = ink(1);
    c.font = sans(19.5 * k, 500);
    y = write(c, b, x + label, y + 25 * k, wide - label, 24 * k) + 13 * k;
  }
  return y;
}
/** The same, set as large as it goes above the foot. */
export function filled(c: CanvasRenderingContext2D, p: Paper, x: number, y: number, wide: number, foot: number, most: number, ink: (a: number) => string, big = 1): void {
  let k = most;
  c.globalAlpha = 0;
  while (k > most / 3 && sheet(c, p, x, y, wide, k, ink, big) > foot) k *= 0.96;
  c.globalAlpha = 1;
  sheet(c, p, x, y, wide, k, ink, big);
}
