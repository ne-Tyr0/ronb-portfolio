// What stands on the bench for Ron Archive, the owner's blog: a thing that opens where it stands and shows its newest posts.
// It is the journal (journal.ts); three others stood beside it to be picked from (design/put-away). Here is how a post is set
// on paper, the blog's stamps and marks, and what opens when. How it moves is in moves.js, where it stands in layout.js.
import { type Group, type Object3D, Quaternion, Vector3 } from 'three';
import type { Kind, Post } from '../../data/archive';
import { letters } from './folder';
import { buildJournal } from './journal';
import { KEEPS, LAYOUTS, under } from './layout.js';
import { css, own, rng } from './make';
import { contacts, type Which } from './room';
import type { Noise } from './sound';

/** What a close look must hold: its middle in the thing's own place, half as high and half as wide as that, how steeply. */
export interface Seen { at: [number, number, number]; tall: number; wide: number; down: number }
export interface Keep {
  kind: string;
  root: Group;
  /** Where it can be touched. */
  touch: { on: Object3D; size: [number, number, number]; mid: [number, number, number] }[];
  /** The other shape of screen: shut, and its posts set anew for how large they will be read. */
  lay(which: Which): void;
  /** A phone on its side: little height to read in, so its posts are set larger. */
  low?(on: boolean): void;
  /** Its pictures are sent for, the ones not seen until it is opened. */
  gather?(): void;
  want(open: boolean): void;
  /** The next post, or the one before. */
  turn(by: number): void;
  seen(which: Which): Seen;
  /** There is something here that can be leant in to. */
  over?(p: Vector3): boolean;
  /** Leant in to it, or, if that is so already or there is nothing there, back from it. Whether that changed anything. */
  lean?(p: Vector3 | null): boolean;
  /** Shut, all of it back in its place. */
  shut(): boolean;
  /** Something in it still runs, though it moves nothing that throws a shadow. */
  live?(): boolean;
  /** still: at once. */
  tick(dt: number, still: boolean): boolean;
}
export interface Keeps {
  all: readonly Keep[];
  /** The dark under them, for the shape of screen they were last laid for. */
  dark(): Object3D;
  has(kind: string | null): boolean;
  low(on: boolean): void;
  gather(): void;
  live(): boolean;
  want(kind: string | null): void;
  turn(kind: string, by: number): void;
  over(kind: string, p: Vector3): boolean;
  lean(kind: string, p: Vector3 | null): boolean;
  /** What a close look at it holds, on the bench, and the way it faces, in degrees. */
  seen(kind: string): { at: Vector3; tall: number; wide: number; down: number; side: number };
  calm(): boolean;
  lay(which: Which): void;
  /** clear: nothing is in its way. */
  tick(dt: number, clear: boolean): boolean;
}

// ---- A post on paper.
export interface Line { text: string; bold: boolean; first: boolean }
/** One side of paper: some of a post's lines, and which part of it this is. */
export interface Page { post: Post; at: number; of: number; lines: Line[]; n: number; posts: number }
type C = CanvasRenderingContext2D;
let pad: C | null = null;
/** Each post broken into lines this wide and pages of so many lines. indent: how far a paragraph's first line is set in. */
export function pages(posts: readonly Post[], o: { wide: number; lines: number; font: string; bold: string; indent?: number }): Page[] {
  const c = (pad ??= document.createElement('canvas').getContext('2d')!);
  return posts.flatMap((post, n) => {
    const all: Line[] = [];
    const set = (text: string, bold: boolean): void => {
      c.font = bold ? o.bold : o.font;
      const room = (): number => o.wide - (first && !bold ? (o.indent ?? 0) : 0);
      // The first words start at the edge; the paragraphs after them are set in.
      let [line, first] = ['', all.some((l) => !l.bold)];
      const end = (): void => {
        all.push({ text: line, bold, first });
        [line, first] = ['', false];
      };
      for (let w of text.split(/\s+/)) {
        if (line && c.measureText(`${line} ${w}`).width > room()) end();
        // Longer than a line by itself (an address): cut where it runs out.
        while (c.measureText(w).width > room()) {
          let k = w.length - 1;
          while (k > 1 && c.measureText(w.slice(0, k)).width > room()) k--;
          line = w.slice(0, k);
          w = w.slice(k);
          end();
        }
        line = line ? `${line} ${w}` : w;
      }
      if (line) end();
    };
    if (post.title) set(post.title, true);
    for (const p of post.text) set(p, false);
    const of = Math.max(1, Math.ceil(all.length / o.lines));
    // No side with a line or two left over: the last takes some from the one before.
    const from = (at: number): number => (at && at === of - 1 ? Math.min(at * o.lines, all.length - Math.min(4, o.lines - 1)) : at * o.lines);
    return Array.from({ length: of }, (_, at) => ({ post, at, of, lines: all.slice(from(at), at === of - 1 ? all.length : from(at + 1)), n, posts: posts.length }));
  });
}
/** Whose words they are: Cael is Claude, and says so. */
export const byline = (p: Post): string => (p.by === 'Cael' ? 'by Cael, Ron’s Claude' : p.by ? `by ${p.by}` : '');
export const INK: Record<Kind, string> = { yap: '--b3-blue', progress: '--b3-matcha-deep', fail: '--bead-red' };
/** The blog's mark for each kind of day: a stroke, a full square, a cross. */
export function mark(c: C, kind: Kind, x: number, y: number, s: number): void {
  c.save();
  c.lineWidth = s * 0.2;
  c.lineCap = 'square';
  c.beginPath();
  if (kind === 'progress') c.fillRect(x + s * 0.08, y + s * 0.08, s * 0.84, s * 0.84);
  else {
    c.moveTo(x + s * 0.85, y + s * 0.12);
    c.lineTo(x + s * 0.15, y + s * 0.88);
    if (kind === 'fail') {
      c.moveTo(x + s * 0.15, y + s * 0.12);
      c.lineTo(x + s * 0.85, y + s * 0.88);
    }
    c.stroke();
  }
  c.restore();
}
/** The blog's rubber stamp for a kind, this high, from its top left: a rough box a little askew, its ink worn where the
 * rubber did not reach. How wide it came out. */
export function stamp(c: C, kind: Kind, x: number, y: number, high: number, seed = 5): number {
  const word = kind.toUpperCase();
  const r = rng(seed * 97 + word.length);
  const el = document.createElement('canvas');
  const wide = Math.ceil(letters(el.getContext('2d')!, word, 0, 0, high * 0.46) + high * 0.68);
  const m = Math.ceil(high * 0.16);
  el.width = wide + m * 2;
  el.height = high + m * 2;
  const k = el.getContext('2d')!;
  k.fillStyle = k.strokeStyle = css(INK[kind]);
  k.lineJoin = 'round';
  // The box, cut by hand: its sides never quite straight, gone over twice.
  for (let pass = 0; pass < 2; pass++) {
    const j = (): number => (r() - 0.5) * high * 0.055;
    k.lineWidth = high * (pass ? 0.035 : 0.075);
    k.beginPath();
    const [a, b, A, B] = [m, m, m + wide, m + high];
    const pts: [number, number][] = [];
    for (let i = 0; i < 6; i++) pts.push([a + (i / 6) * wide, b]);
    for (let i = 0; i < 3; i++) pts.push([A, b + (i / 3) * high]);
    for (let i = 0; i < 6; i++) pts.push([A - (i / 6) * wide, B]);
    for (let i = 0; i < 3; i++) pts.push([a, B - (i / 3) * high]);
    pts.forEach(([u, v], i) => (i ? k.lineTo(u + j(), v + j()) : k.moveTo(u + j(), v + j())));
    k.closePath();
    k.stroke();
  }
  letters(k, word, m + high * 0.34, m + high * 0.27, high * 0.46);
  k.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < wide * high * 0.006; i++) {
    k.globalAlpha = 0.25 + r() * 0.6;
    const s = high * (0.006 + r() * r() * 0.03);
    k.fillRect(m + r() * wide, m + r() * high, s * (1 + r()), s);
  }
  c.save();
  c.translate(x + wide / 2, y + high / 2);
  c.rotate(-0.03 + r() * 0.018);
  c.globalAlpha = 0.9;
  c.drawImage(el, -el.width / 2, -el.height / 2);
  c.restore();
  return wide;
}
/** Old paper: its fibres, and darker towards its edges. */
export function aged(c: C, w: number, h: number, seed: number, by = 1): void {
  const r = rng(seed);
  c.fillStyle = css('--b3-leaf');
  c.fillRect(0, 0, w, h);
  for (let i = 0; i < 900; i++) {
    c.fillStyle = r() > 0.5 ? css('--b3-coffee', 0.05 * r() * by) : css('--b3-paint', 0.25 * r());
    c.fillRect(r() * w, r() * h, 1 + r() * 9, 1 + r() * 1.4);
  }
  for (const [x0, y0, x1, y1] of [[0, 0, w * 0.09, 0], [w, 0, w * 0.91, 0], [0, 0, 0, h * 0.13], [0, h, 0, h * 0.87]] as const) {
    const g = c.createLinearGradient(x0, y0, x1, y1);
    g.addColorStop(0, css('--b3-milk', 0.42 * by));
    g.addColorStop(1, css('--b3-milk', 0));
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
  }
}
export const pose = (o: Object3D, at: { p: number[]; q: number[] }): void => {
  o.position.set(at.p[0]!, at.p[1]!, at.p[2]!);
  o.quaternion.set(at.q[0]!, at.q[1]!, at.q[2]!, at.q[3]!);
};

// ---- All of them.
export function buildKeeps(posts: readonly Post[], still: boolean, heard: (what: Noise) => void): Keeps {
  const all: Keep[] = [buildJournal(posts, heard)];
  const by = (kind: string | null): Keep | undefined => all.find((k) => k.kind === kind);
  for (const k of all) own(k.root);
  let which: Which = 'wide';
  let wanted: string | null = null;
  let flat = false;
  let dark: Object3D | null = null;
  const q = new Quaternion();
  return {
    all,
    dark: () => dark!,
    has: (kind) => !!by(kind),
    low(on) {
      if (on === flat) return;
      flat = on;
      for (const k of all) k.low?.(on);
    },
    gather() {
      for (const k of all) k.gather?.();
    },
    want(kind) {
      wanted = kind;
    },
    turn: (kind, n) => by(kind)?.turn(n),
    over: (kind, p) => !!by(kind)?.over?.(p),
    lean: (kind, p) => !!by(kind)?.lean?.(p),
    seen(kind) {
      const k = by(kind)!;
      const s = k.seen(which);
      const l = LAYOUTS[which].keeps.find((p) => p.kind === kind)!;
      return { ...s, at: new Vector3(...s.at).applyQuaternion(q.setFromAxisAngle(new Vector3(0, 1, 0), (l.turn * Math.PI) / 180)).add(k.root.position), side: l.turn };
    },
    live: () => all.some((k) => k.live?.()),
    calm: () => all.every((k) => k.shut()),
    lay(w) {
      which = w;
      wanted = null;
      for (const l of LAYOUTS[w].keeps) {
        const k = by(l.kind);
        if (!k) continue;
        k.root.position.set(l.x, under(l.x, l.z, w), l.z);
        k.root.rotation.y = (l.turn * Math.PI) / 180;
        k.lay(w);
      }
      dark = contacts(LAYOUTS[w].keeps.map((l) => {
        const [x, , z] = KEEPS[l.kind];
        return { x: l.x, y: under(l.x, l.z, w) + 0.012, z: l.z, turn: (l.turn * Math.PI) / 180, w: x * 0.8, h: z * 0.8 };
      })).o;
    },
    tick(dt, clear) {
      let moving = false;
      for (const k of all) {
        k.want(k.kind === wanted && clear);
        moving = k.tick(dt, still) || moving;
      }
      return moving;
    },
  };
}
