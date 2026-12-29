// Ron Archive as a little receipt printer. Touched, it prints the newest post on its strip, line by line, up to where it can be
// read; the next follows on the same strip, and what was read before rolls up at its free end.
import { BufferGeometry, CircleGeometry, CylinderGeometry, DoubleSide, Float32BufferAttribute, Group, Mesh, MeshStandardMaterial, Shape, SphereGeometry } from 'three';
import type { Post } from '../../data/archive';
import { rimmed } from './clear';
import { letters } from './folder';
import { aged, byline, type Keep, mark, type Page, pages } from './keeps';
import { KEEPS } from './layout.js';
import { box, css, fuse, grain, own, picture, plate, put, relief, slab, stuff, tiled } from './make';
import { feed, PRINTER } from './moves.js';
import { mono } from './print';
import type { Which } from './room';
import { shades } from './shade';

const [W, , D] = KEEPS.printer;

// ---- What is printed. The strip's picture is as long as what shows of it: each post pushes the ones before it up.
const [PX, PY] = [900, 4096];
const K = PX / PRINTER.strip;
const M = 50;
const SET: Record<Which | 'low', { px: number; lead: number; foot: number }> = { wide: { px: 50, lead: 67, foot: 236 }, tall: { px: 52, lead: 69, foot: 236 }, low: { px: 56, lead: 72, foot: 130 } };
type Set = (typeof SET)[Which];
const [HEAD, BANNER] = [222, 232];
const rule = (c: CanvasRenderingContext2D, y: number): void => {
  for (let x = M; x < PX - M; x += 22) c.fillRect(x, y, 13, 5);
};
/** A post as it comes out, from there down; first: under the name of the place. How far down it came. */
function receipt(c: CanvasRenderingContext2D, page: Page, s: Set, y: number, first: boolean): number {
  const { post } = page;
  c.fillStyle = c.strokeStyle = css('--tape-ink');
  c.textBaseline = 'alphabetic';
  c.textAlign = 'left';
  if (first) {
    const spare = document.createElement('canvas').getContext('2d')!;
    const [ron, archive] = ['RON', 'ARCHIVE'].map((w) => letters(spare, w, 0, 0, 96)) as [number, number];
    const x = (PX - ron - archive - 42) / 2;
    letters(c, 'RON', x, y + 44, 96);
    letters(c, 'ARCHIVE', x + ron + 42, y + 44, 96);
    c.font = mono(34, 700);
    c.textAlign = 'center';
    c.fillText('Yaps, progress, fails', PX / 2, y + 194);
    y += BANNER;
  }
  rule(c, y + 4);
  // Its kind, white on black, as a printer with one ink says it loud.
  const word = post.kind.toUpperCase();
  const wide = letters(document.createElement('canvas').getContext('2d')!, word, 0, 0, 44);
  c.fillRect(M, y + 34, wide + 122, 82);
  c.fillStyle = c.strokeStyle = css('--bead-white');
  mark(c, post.kind, M + 22, y + 53, 44);
  letters(c, word, M + 90, y + 53, 44);
  c.fillStyle = css('--tape-ink');
  c.textAlign = 'right';
  c.font = mono(44, 700);
  c.fillText(post.day, PX - M, y + 90);
  c.font = mono(36, 700);
  c.fillText(`${page.n + 1} of ${page.posts}`, PX - M, y + 166);
  c.textAlign = 'left';
  c.fillText(page.at ? `part ${page.at + 1} of ${page.of}` : byline(post), M, y + 166);
  rule(c, y + 190);
  y += HEAD;
  for (const l of page.lines) {
    c.font = mono(s.px, l.bold ? 700 : 600);
    c.fillText(l.text, M + (l.first && !l.bold ? s.px * 1.2 : 0), y + s.lead * 0.78);
    y += s.lead;
  }
  if (page.at + 1 < page.of) {
    c.font = mono(36, 700);
    c.textAlign = 'right';
    c.fillText('more to come', PX - M, y + 46);
    c.textAlign = 'left';
  } else rule(c, y + 26);
  return y + s.foot;
}
const long = (page: Page, s: Set, first: boolean): number => (first ? BANNER : 0) + HEAD + page.lines.length * s.lead + s.foot;

/** Corners rounded off, each by its own. */
function round(pts: [number, number, number][]): Shape {
  const s = new Shape();
  pts.forEach(([x, y, r], i) => {
    const near = (j: number): [number, number] => {
      const [u, v] = pts[(j + pts.length) % pts.length]!;
      const d = Math.hypot(u - x, v - y);
      return [x + ((u - x) / d) * r, y + ((v - y) / d) * r];
    };
    const [a, b] = [near(i - 1), near(i + 1)];
    if (i) s.lineTo(...a);
    else s.moveTo(...a);
    s.quadraticCurveTo(x, y, ...b);
  });
  s.closePath();
  return s;
}

export function buildPrinter(posts: readonly Post[]): Keep {
  const root = own(new Group());
  const [BW, BD] = [1.6, 1.84];
  const { y: SY, z: SZ } = PRINTER.slot;
  const rough = tiled(relief(256, 256, (c, w, h) => grain(c, w, h, 9, 120), 1.4), 3);
  const shell = stuff('--b3-clay', 0.56, 0, { normalMap: rough });
  shell.normalScale.set(0.45, 0.45);
  const [black, dull, bright, cream] = [stuff('--b3-rubber', 0.6), stuff('--b3-black', 0.95), stuff('--b3-steel', 0.26, 0.92), stuff('--b3-key', 0.45)];
  /** Drawn from its side (up, and towards the back) and as wide as that. */
  const side = (s: Shape, w: number, m: MeshStandardMaterial, y = 0, z = 0, bevel = 0.05, x = 0): Mesh => {
    const o = put(slab(s, w, bevel, 14), m, x + w / 2, y, z);
    o.rotation.z = Math.PI / 2;
    return o;
  };

  // ---- Its body: two shells that meet in a dark seam, the upper one sloped to its slot.
  const F = BD / 2;
  root.add(put(slab(box(BW - 0.12, BD - 0.12, 0.1), 0.6, 0.01), dull));
  root.add(side(round([[0.045, -F + 0.03, 0.06], [0.33, -F, 0.03], [0.33, F, 0.03], [0.045, F - 0.03, 0.06]]), BW, shell));
  root.add(side(round([[0.352, -F, 0.03], [0.68, -F, 0.12], [SY - 0.02, -SZ - 0.05, 0.05], [SY - 0.02, F, 0.18], [0.352, F, 0.03]]), BW, shell));
  // The key that lets its lid go, on its right side, and slits for the heat behind it.
  const latch = put(slab(box(0.2, 0.36, 0.06), 0.045, 0.016, 8), black, BW / 2 - 0.006, 0.76, -0.16);
  latch.rotation.z = -Math.PI / 2;
  root.add(latch);
  for (let i = 0; i < 5; i++) {
    const o = put(slab(box(0.16, 0.024, 0.01), 0.004, 0), dull, BW / 2 - 0.0005, 0.52, -0.42 - i * 0.07);
    o.rotation.z = -Math.PI / 2;
    root.add(o);
  }

  // ---- The roll it prints on, under a clear lid.
  const LID = { y: SY - 0.026, z: SZ - 0.62, r: 0.47 };
  root.add(put(slab(box(BW - 0.04, LID.r * 2 + 0.1, 0.07, 0, -LID.z), 0.032, 0.01, 10), black, 0, LID.y));
  const roll = own(new Group());
  const R = 0.36;
  roll.position.set(0, LID.y - 0.06, LID.z);
  const white = stuff('--bead-white', 0.85);
  const reel = put(new CylinderGeometry(R, R, PRINTER.strip, 56, 1, true), white);
  reel.rotation.z = Math.PI / 2;
  roll.add(reel);
  // Its ends: the layers, and the cardboard they are wound on.
  const layers = new MeshStandardMaterial({ roughness: 0.9, map: picture(512, 512, (c, w) => {
    c.fillStyle = css('--bead-white');
    c.fillRect(0, 0, w, w);
    for (let i = 0; i < 46; i++) {
      c.strokeStyle = css('--b3-coffee', 0.08 + 0.12 * ((i * 7) % 5) / 5);
      c.lineWidth = 1.5;
      c.beginPath();
      c.arc(w / 2 + Math.sin(i) * 1.5, w / 2, 84 + i * 3.8, 0, Math.PI * 2);
      c.stroke();
    }
    c.fillStyle = css('--b3-cork');
    c.beginPath();
    c.arc(w / 2, w / 2, 80, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = css('--b3-black');
    c.beginPath();
    c.arc(w / 2, w / 2, 60, 0, Math.PI * 2);
    c.fill();
    c.fillRect(w / 2 - 9, w / 2 - 78, 18, 30);
  }) });
  for (const x of [-1, 1]) {
    const o = put(new CircleGeometry(R, 48), layers, (x * PRINTER.strip) / 2, 0, 0);
    o.rotation.y = (x * Math.PI) / 2;
    roll.add(o);
  }
  root.add(roll);
  const half = new Shape();
  half.absarc(0, 0, LID.r, -Math.PI / 2, Math.PI / 2, false);
  half.closePath();
  const lid = own(side(half, BW - 0.12, rimmed({ color: 0xffffff, opacity: 0.09, roughness: 0.1 }, 0.42) as unknown as MeshStandardMaterial, LID.y + 0.03, LID.z, 0.04));
  lid.castShadow = lid.receiveShadow = false;
  root.add(lid);

  // ---- Where the strip comes out: a dark gap, and in front of it the teeth to tear it on.
  root.add(put(slab(box(BW - 0.12, 0.13, 0.03), 0.02, 0.006, 8), dull, 0, SY - 0.026, SZ));
  root.add(put(slab(box(BW - 0.08, 0.045, 0.02), 0.075, 0.014, 8), black, 0, SY - 0.03, SZ - 0.062));
  const comb = new Shape();
  const [cw, n] = [1.44, 52];
  comb.moveTo(-cw / 2, 0);
  comb.lineTo(cw / 2, 0);
  for (let i = 0; i <= n; i++) {
    comb.lineTo(cw / 2 - (i / n) * cw, 0.052);
    if (i < n) comb.lineTo(cw / 2 - ((i + 0.5) / n) * cw, 0.074);
  }
  comb.closePath();
  const teeth = put(slab(comb, 0.014, 0.003), bright, 0, SY - 0.03, SZ + 0.03);
  teeth.rotation.x = Math.PI / 2;
  root.add(teeth);

  // ---- What it says on its slope: its name, a lamp, and the key to feed it.
  const face = new Group();
  const lean = Math.atan2(SY - 0.7, F - SZ - 0.05);
  face.position.set(0, (0.68 + SY - 0.02) / 2 - 0.004, (F + SZ + 0.05) / 2 - 0.002);
  face.rotation.x = lean;
  root.add(face);
  face.add(put(slab(box(1.36, 0.31, 0.07), 0.018, 0.006, 10), black));
  const said = (w: number, d: number, x: number, z: number, y: number, paint: (c: CanvasRenderingContext2D, w: number, h: number) => void): Mesh => {
    const o = put(plate(box(w, d, 0), w, d), new MeshStandardMaterial({ transparent: true, depthWrite: false, roughness: 0.6, map: picture(Math.round(w * 900), Math.round(d * 900), paint) }), x, y, z);
    o.castShadow = false;
    return o;
  };
  face.add(said(0.86, 0.17, -0.19, 0, 0.0195, (c, _, h) => {
    c.fillStyle = css('--b3-paint');
    const gap = h * 0.22;
    const ron = letters(c, 'RON', 0, h * 0.18, h * 0.64);
    letters(c, 'ARCHIVE', ron + gap, h * 0.18, h * 0.64);
  }));
  const glow = stuff('--bead-green', 0.4, 0, { emissive: stuff('--bead-green', 1).color, emissiveIntensity: 0.35 });
  face.add(own(put(new SphereGeometry(0.026, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), glow, 0.345, 0.017, 0)));
  const button = own(put(slab(box(0.17, 0.17, 0.085), 0.05, 0.016, 16), cream, 0.535, 0.012, 0));
  face.add(put(slab(box(0.21, 0.21, 0.105), 0.008, 0.003, 18), dull, 0.535, 0.016, 0), button);
  // Along its front: the three marks a post can have.
  const marks = said(0.44, 0.1, 0, F + 0.0015, 0.2, (c, w, h) => {
    c.fillStyle = c.strokeStyle = css('--b3-paint');
    (['yap', 'progress', 'fail'] as const).forEach((k, i) => mark(c, k, (i * (w - h * 0.8)) / 2 + h * 0.05, h * 0.15, h * 0.7));
  });
  marks.rotation.x = Math.PI / 2;
  root.add(marks);
  fuse(roll);
  fuse(root);
  shades(root, 0.05);

  // ---- The strip.
  const [STAND, WOUND] = [46, 120];
  const N = STAND + WOUND + 1;
  const strip = new BufferGeometry();
  const at = new Float32BufferAttribute(new Float32Array(N * 6), 3);
  const nor = new Float32BufferAttribute(new Float32Array(N * 6), 3);
  const uv = new Float32BufferAttribute(new Float32Array(N * 4), 2);
  strip.setAttribute('position', at);
  strip.setAttribute('normal', nor);
  strip.setAttribute('uv', uv);
  strip.setIndex(Array.from({ length: N - 1 }, (_, i) => [i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2]).flat());
  const inked = picture(PX, PY, () => {}, true, true);
  const front = new Mesh(strip, new MeshStandardMaterial({ map: inked, roughness: 0.72, shadowSide: DoubleSide }));
  const back = new Mesh(strip, new MeshStandardMaterial({ color: white.color, roughness: 0.85, side: 1 }));
  front.castShadow = front.receiveShadow = back.receiveShadow = true;
  const paper = own(new Group());
  for (const o of [front, back]) {
    o.frustumCulled = false;
    paper.add(own(o));
  }
  root.add(paper);

  let all: Page[] = [];
  let which: Which = 'wide';
  let low = false;
  let [now, to, open] = [0, 0, false];
  /** out: how much has come out since it was opened; from, len: where on that this post starts, and how long it is. */
  let [out, from, len, rows, beat] = [0, 0, 0, 0, 0];
  const stands = (): number => (low ? PRINTER.low : PRINTER.high);
  const draw = (): void => {
    const pts = feed(PRINTER.tab + out, stands(), STAND, WOUND);
    const h = PRINTER.strip / 2;
    pts.forEach(([y, z, a, s], i) => {
      at.setXYZ(i * 2, -h, y, z);
      at.setXYZ(i * 2 + 1, h, y, z);
      nor.setXYZ(i * 2, 0, Math.sin(a), Math.cos(a));
      nor.setXYZ(i * 2 + 1, 0, Math.sin(a), Math.cos(a));
      // From its foot up: what comes next is at the bottom of the picture.
      const v = Math.min(1 - 2 / PY, ((len - (out - from) + s) * K) / PY);
      uv.setXY(i * 2, 0, v);
      uv.setXY(i * 2 + 1, 1, v);
    });
    at.needsUpdate = nor.needsUpdate = uv.needsUpdate = true;
    roll.rotation.x = -out / R;
  };
  const blank = (c: CanvasRenderingContext2D, y: number, h: number, seed: number): void => {
    c.save();
    c.beginPath();
    c.rect(0, y, PX, h);
    c.clip();
    c.translate(0, y - 400);
    aged(c, PX, h + 800, seed, 0.25, '--bead-white');
    c.restore();
  };
  const load = (i: number, first: boolean): void => {
    now = i;
    const el = inked.image as HTMLCanvasElement;
    const c = el.getContext('2d')!;
    const s = SET[low ? 'low' : which];
    const px = Math.round(long(all[i]!, s, first));
    if (first) blank(c, 0, PY, 3);
    else {
      c.drawImage(el, 0, -px);
      blank(c, PY - px, px, 5 + i);
      // Its free end never carries words.
      blank(c, 0, 8, 3);
    }
    receipt(c, all[i]!, s, PY - px, first);
    // Two dots of its head no longer burn.
    c.fillStyle = css('--bead-white', 0.4);
    for (const x of [271, 688]) c.fillRect(x, PY - px, 2, px);
    inked.needsUpdate = true;
    from = first ? 0 : from + len;
    len = px / K;
    rows = 0;
  };
  return {
    kind: 'printer',
    root,
    touch: [
      { on: root, size: [W, 1.5, D], mid: [0, 0.75, 0] },
      { on: paper, size: [PRINTER.strip, 0.1, 0.1], mid: [0, SY, SZ] },
    ],
    low(on) {
      low = on;
      this.lay(which);
    },
    lay(w) {
      which = w;
      const s = SET[low ? 'low' : w];
      const lines = Math.floor((stands() * K - HEAD - s.foot + 40) / s.lead);
      all = pages(posts, { wide: PX - M * 2, lines, font: mono(s.px, 600), bold: mono(s.px, 700), indent: s.px * 1.2 });
      [now, to, open, out, from, len] = [0, 0, false, 0, 0, 0];
      load(0, true);
      draw();
    },
    want(on) {
      open = on;
    },
    turn(by) {
      to = (to + by + all.length) % all.length;
    },
    seen: () => {
      const h = stands();
      const a = (PRINTER.down * Math.PI) / 180;
      // On a phone on its side: the strip alone, as large as it goes.
      const mid = low ? h / 2 : h / 2 - 0.2;
      return { at: [0, SY + mid * Math.cos(a) + 0.02, SZ - mid * Math.sin(a) + 0.1], tall: h / 2 + (low ? 0.06 : 0.5), wide: 0.92, down: PRINTER.down };
    },
    shut: () => out === 0,
    tick(dt, still) {
      const goal = from + len;
      const busy = open && (out < goal || to !== now);
      button.position.y = 0.012 - (busy && out < from + 0.12 ? 0.02 : 0);
      beat += dt;
      glow.emissiveIntensity = busy ? (still || beat % 0.24 < 0.14 ? 2.2 : 0.5) : 0.35;
      if (!open) {
        if (!out) return false;
        // Wound back in, however much there is of it, in about the same time.
        out = still ? 0 : Math.max(0, out - dt * Math.max(3.4, goal * 1.15));
        if (!out) load(to, true);
        draw();
        return true;
      }
      if (!busy) return false;
      if (out >= goal) {
        load(to, false);
        return true;
      }
      if (!out && to !== now) load(to, true);
      if (still) out = from + len;
      else {
        // Line by line, each a short push and a shorter rest; hurried when the next is already asked for.
        rows += dt * (to === now ? 13 : 40);
        const [whole, part] = [Math.floor(rows), rows % 1];
        out = Math.min(goal, Math.max(out, from + (whole + Math.min(1, part * 1.5)) * PRINTER.row));
      }
      draw();
      return true;
    },
  };
}
