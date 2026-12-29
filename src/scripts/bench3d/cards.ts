// Ron Archive as a box of index cards: a drawer of enamelled steel, a card for every post, filed behind tabs by what kind it
// is. Touched, the drawer slides out and the newest card comes up out of it; a long post runs on over the card's back.
import { CylinderGeometry, DoubleSide, Group, Mesh, MeshStandardMaterial, SphereGeometry } from 'three';
import type { Kind, Post } from '../../data/archive';
import { letters } from './folder';
import { aged, byline, INK, type Keep, mark, type Page, pages, pose, stamp } from './keeps';
import { KEEPS } from './layout.js';
import { box, css, fuse, grain, own, picture, plate, put, relief, rng, slab, stuff, tiled } from './make';
import { BOX, drawer, index } from './moves.js';
import { Part } from './opens';
import { mono, sans } from './print';
import { shades } from './shade';
import type { Which } from './room';

const [W, H, D] = KEEPS.cards;
const [CW, CH] = BOX.card as [number, number];
const KINDS: readonly Kind[] = ['yap', 'progress', 'fail'];

/** A sheet standing on its edge that faces the visitor: made lying, then stood up; its foot on y 0. */
const stand = <T extends Mesh>(o: T): T => {
  o.rotation.x = Math.PI / 2;
  return o;
};
// ---- What is printed on a card: ruled like the shop's own, the head over a red line, the words on the blue ones.
const PX = 1400;
const PY = Math.round((PX * CH) / CW);
const SET: Record<Which | 'low', { px: number; lead: number; head: number }> = { wide: { px: 41, lead: 55, head: 156 }, tall: { px: 51, lead: 67, head: 168 }, low: { px: 54, lead: 70, head: 170 } };
const SIDE = 74;
const room = (s: (typeof SET)[Which]): number => Math.floor((PY - s.head - 62) / s.lead);
function face(page: Page | null, s: (typeof SET)[Which]): (c: CanvasRenderingContext2D, w: number, h: number) => void {
  return (c, w, h) => {
    aged(c, w, h, 11 + (page ? page.n * 7 + page.at : 0));
    c.fillStyle = css('--bead-red', 0.55);
    c.fillRect(0, s.head, w, 3.5);
    c.fillStyle = css('--b3-cord', 0.3);
    for (let y = s.head + s.lead; y < h - 20; y += s.lead) c.fillRect(0, y, w, 2.5);
    if (!page) return;
    const { post } = page;
    c.textBaseline = 'alphabetic';
    if (page.at) {
      c.fillStyle = css('--tape-ink', 0.9);
      c.font = mono(s.px * 0.8, 600);
      c.fillText(`${post.day}, page ${page.at + 1} of ${page.of}`, SIDE, s.head - 44);
    } else {
      stamp(c, post.kind, SIDE, s.head - 116, 84, page.n + 3);
      c.textAlign = 'right';
      c.fillStyle = css('--tape-ink');
      c.font = mono(s.px * 0.86, 700);
      c.fillText(post.day, w - SIDE, s.head - 78);
      c.fillStyle = css('--tape-ink', 0.9);
      c.font = mono(s.px * 0.74, 600);
      c.fillText(byline(post), w - SIDE, s.head - 28);
      c.textAlign = 'left';
    }
    c.fillStyle = css('--tape-ink');
    page.lines.forEach((l, i) => {
      c.font = sans(s.px, l.bold ? 700 : 500);
      c.fillText(l.text, SIDE + (l.first && !l.bold ? s.px : 0), s.head + (i + 1) * s.lead - s.px * 0.26);
    });
    c.fillStyle = css('--tape-ink', 0.9);
    c.font = mono(s.px * 0.7, 600);
    c.textAlign = 'right';
    c.fillText(page.at + 1 < page.of ? 'more on the back' : `${page.n + 1} of ${page.posts}`, w - SIDE, h - 22);
    c.textAlign = 'left';
  };
}

export function buildCards(posts: readonly Post[]): Keep {
  const root = own(new Group());
  // Baked enamel: smooth, with the faint pull of the paint in it.
  const paint = (name: string, rough = 0.42): MeshStandardMaterial => {
    const m = stuff(name, rough, 0.12, { normalMap: pull });
    m.normalScale.set(0.22, 0.22);
    return m;
  };
  const pull = tiled(relief(256, 256, (c, w, h) => {
    grain(c, w, h, 9, 90);
    c.filter = 'blur(3px)';
    c.drawImage(c.canvas, 0, 0);
  }, 2.2), 1.6);
  const [enamel, steel, black, leaf] = [paint('--b3-sage'), stuff('--b3-steel', 0.3, 0.9), stuff('--b3-black', 0.8), stuff('--b3-leaf', 0.85)];

  // ---- The box: a folded sheet of steel, open in front.
  const FOOT = 0.05;
  const T = 0.055;
  const ring = box(W, H - FOOT, 0.09);
  ring.holes.push(box(W - T * 2, H - FOOT - T * 2, 0.05));
  const shell = stand(put(slab(ring, D - 0.02, 0.014, 12), enamel, 0, FOOT + (H - FOOT) / 2, -D / 2));
  root.add(shell, stand(put(slab(box(W - 0.04, H - FOOT - 0.04, 0.07), 0.04, 0.01), enamel, 0, FOOT + (H - FOOT) / 2, -D / 2)));
  // A pressed panel on its lid and sides, as they were made to stack.
  const lip = (w: number, h: number): Mesh => put(slab(box(w, h, 0.12), 0.022, 0.011, 14), enamel);
  const top = lip(W - 0.36, D - 0.36);
  top.position.y = H - 0.008;
  root.add(top);
  for (const s of [-1, 1]) {
    const o = lip(H - 0.5, D - 0.42);
    o.rotation.z = (-s * Math.PI) / 2;
    o.position.set(s * (W / 2 - 0.008), H / 2 + 0.03, 0);
    root.add(o);
    for (const z of [-1, 1]) root.add(put(new CylinderGeometry(0.1, 0.12, 0.055, 24), black, s * (W / 2 - 0.2), 0.0275, z * (D / 2 - 0.22)));
  }

  // ---- The drawer: its front, a tray behind it, and the cards.
  const tray = own(new Group());
  root.add(tray);
  const [fw, fh] = [W - T * 2 - 0.03, H - FOOT - T * 2 - 0.03];
  const mid = FOOT + (H - FOOT) / 2;
  const F = D / 2 - 0.015;
  tray.add(stand(put(slab(box(fw, fh, 0.05), 0.07, 0.018, 10), enamel, 0, mid, F - 0.07)));
  const [deep, low] = [D - 0.2, 0.62];
  const floor = mid - fh / 2;
  tray.add(put(slab(box(fw - 0.03, deep, 0.01), 0.025, 0.004), enamel, 0, floor, F - 0.07 - deep / 2));
  for (const s of [-1, 1]) {
    const o = put(slab(box(low, deep, [0.12, 0.01, 0.01, 0.01]), 0.022, 0.006), enamel, s * (fw / 2 - 0.02), floor + low / 2, F - 0.07 - deep / 2);
    o.rotation.z = Math.PI / 2;
    tray.add(o);
  }
  tray.add(stand(put(slab(box(fw - 0.03, 0.9, 0.03), 0.025, 0.006), enamel, 0, floor + 0.45, F - 0.07 - deep)));
  // Its label in a steel frame, and the pull under it.
  const label = picture(900, 300, (c, w, h) => {
    aged(c, w, h, 4, 1.3);
    c.fillStyle = css('--tape-ink');
    const gap = letters(c, 'RON', 74, 64, 98) + 40;
    letters(c, 'ARCHIVE', 74 + gap, 64, 98);
    c.font = mono(40, 700);
    KINDS.forEach((k, i) => {
      const x = [76, 312, 640][i]!;
      c.fillStyle = c.strokeStyle = css(INK[k]);
      mark(c, k, x, 213, 34);
      c.fillStyle = css('--tape-ink', 0.85);
      c.fillText(['Yaps', 'Progress', 'Fails'][i]!, x + 52, 243);
    });
  });
  const [lw, lh, ly] = [1.26, 0.42, mid + 0.27];
  const frame = box(lw + 0.1, lh + 0.1, 0.05);
  frame.holes.push(box(lw - 0.05, lh - 0.05, 0.02));
  tray.add(stand(put(slab(frame, 0.03, 0.013, 8), steel, 0, ly, F)));
  const word = stand(put(plate(box(lw, lh, 0), lw, lh), new MeshStandardMaterial({ map: label, roughness: 0.8 }), 0, ly, F + 0.008));
  word.castShadow = false;
  tray.add(word);
  const cup = stuff('--b3-steel', 0.3, 0.9);
  cup.side = DoubleSide;
  const pullAt = mid - 0.36;
  const shellCup = put(new SphereGeometry(1, 40, 14, 0, Math.PI, 0, Math.PI / 2), cup, 0, pullAt, F);
  shellCup.scale.set(0.34, 0.19, 0.19);
  tray.add(shellCup, stand(put(slab(box(0.86, 0.13, 0.065), 0.022, 0.01, 12), steel, 0, pullAt + 0.02, F - 0.006)));
  const screw = (x: number, y: number): void => {
    const o = put(new CylinderGeometry(0.034, 0.038, 0.02, 20), steel, x, y, F + 0.02);
    o.rotation.x = Math.PI / 2;
    const slot = put(slab(box(0.052, 0.009, 0), 0.004, 0), black, x, y, F + 0.0285);
    slot.rotation.set(Math.PI / 2, 0.5 + x * 9, 0, 'YXZ');
    tray.add(o, stand(slot));
  };
  for (const s of [-1, 1]) screw(s * 0.385, pullAt + 0.02);

  // The cards: some a little higher than others, some a little askew, none the same white.
  const r = rng(23);
  const base = BOX.foot + 0.002;
  const whites = [leaf, stuff('--bead-white', 0.85), stuff('--b3-sand', 0.85)];
  const lean = (o: Mesh, z: number): void => {
    const g = new Group();
    g.position.set((r() - 0.5) * 0.03, base + r() * 0.014, z);
    g.rotation.set(BOX.lean + (r() - 0.5) * 0.02, (r() - 0.5) * 0.012, 0);
    o.rotation.x = Math.PI / 2;
    o.position.y += CH / 2;
    g.add(o);
    tray.add(g);
  };
  const card = slab(box(CW, CH, 0.05), 0.013, 0.003, 5);
  const from = D / 2;
  const tabs: Record<Kind, { z: number; x: number; tone: string }> = { yap: { z: -0.27, x: -0.6, tone: '--b3-cord' }, progress: { z: -0.76, x: 0, tone: '--b3-sage' }, fail: { z: -1.18, x: 0.6, tone: '--b3-clay' } };
  for (const k of KINDS) {
    const t = tabs[k];
    const s = box(CW, CH, [0.03, 0.03, 0.05, 0.05]);
    const tab = box(0.6, 0.24, [0.05, 0.05, 0, 0], t.x, CH / 2 + 0.05);
    lean(put(slab([s, tab], 0.018, 0.003, 6), stuff(t.tone, 0.8)), from + t.z);
    const words = picture(384, 112, (c, w, h) => {
      aged(c, w, h, 31, 0.8);
      c.fillStyle = css('--tape-ink');
      const n = k === 'progress' ? 34 : 46;
      letters(c, k.toUpperCase(), k === 'progress' ? 96 : 118, (h - n) / 2, n);
      c.fillStyle = c.strokeStyle = css(INK[k]);
      mark(c, k, 34, h / 2 - 21, 42);
    });
    const p = put(plate(box(0.52, 0.135, 0.01), 0.52, 0.135), new MeshStandardMaterial({ map: words, roughness: 0.8 }), t.x, CH / 2 + 0.095, 0.0195);
    p.castShadow = false;
    lean(p, from + t.z);
    // As many behind it as fit; the first place is the one that comes up.
    const [a, b] = [BOX.slots[k] - 0.035, k === 'yap' ? -0.72 : k === 'progress' ? -1.14 : -1.62];
    const n = k === 'fail' ? 7 : 13;
    for (let i = 0; i < n; i++) lean(put(card, whites[r() < 0.7 ? 0 : r() < 0.7 ? 1 : 2]!), from + a + ((b - a) * i) / (n - 1) + (r() - 0.5) * 0.008);
  }
  fuse(tray);

  // ---- The one that is read.
  const mine = own(new Group());
  root.add(mine);
  const sheet = put(card, stuff('--b3-leaf', 0.85), 0, 0, 0);
  sheet.rotation.x = Math.PI / 2;
  mine.add(sheet);
  const sides = [0, 1].map((i) => {
    const map = picture(PX, PY, face(null, SET.wide), true, true);
    const o = put(plate(box(CW, CH, 0.05), CW, CH), new MeshStandardMaterial({ map, roughness: 0.82 }), 0, 0, i ? -0.0015 : 0.0145);
    o.rotation.set(Math.PI / 2, 0, i ? Math.PI : 0);
    o.castShadow = false;
    mine.add(o);
    return map;
  });
  fuse(root);
  shades(root, 0.05);

  const [out, up, over] = [new Part(0.85), new Part(1.05), new Part(0.62)];
  let all: Page[] = [];
  let which: Which = 'wide';
  let flat = false;
  const set = (): (typeof SET)['wide'] => SET[flat ? 'low' : which];
  let [now, to, open] = [0, 0, false];
  const print = (i: number, page: Page | null): void => {
    const t = sides[i]!;
    const el = t.image as HTMLCanvasElement;
    face(page, set())(el.getContext('2d')!, el.width, el.height);
    t.needsUpdate = true;
  };
  /** The two sides of the card that page is on. */
  const front = (i: number): number => i - (all[i]!.at % 2);
  const load = (i: number): void => {
    now = i;
    const f = front(i);
    const back = all[f + 1];
    print(0, all[f]!);
    print(1, back && back.post === all[f]!.post ? back : null);
    over.at = i - f;
  };
  const show = (): void => {
    const o = drawer(out.at);
    tray.position.z = o;
    pose(mine, index(all[now]!.post.kind, o, up.at, over.at));
  };
  return {
    kind: 'cards',
    root,
    touch: [
      { on: root, size: [W + 0.1, H + 0.06, D + 0.1], mid: [0, H / 2, 0] },
      { on: tray, size: [W, H, D], mid: [0, H / 2, 0] },
      { on: mine, size: [CW, CH, 0.06], mid: [0, 0, 0] },
    ],
    low(on) {
      flat = on;
      this.lay(which);
    },
    lay(w) {
      which = w;
      const s = set();
      all = pages(posts, { wide: PX - SIDE * 2, lines: room(s), font: sans(s.px, 500), bold: sans(s.px, 700), indent: s.px });
      for (const p of [out, up, over]) p.at = 0;
      [to, open] = [0, false];
      load(0);
      show();
    },
    want(on) {
      open = on;
    },
    turn(by) {
      to = (to + by + all.length) % all.length;
    },
    seen: (w) => ({ at: [0, flat ? 2.28 : 2.12, 2.24], tall: flat ? 0.6 : w === 'wide' ? 0.98 : 1.2, wide: 0.99, down: 24 }),
    shut: () => out.at < 0.02,
    tick(dt, still) {
      const same = front(to) === front(now);
      let moving = up.to(open && out.at > 0.78 && same ? 1 : 0, dt, still);
      moving = out.to(open || up.at > 0 ? 1 : 0, dt, still) || moving;
      if (same && to !== now) {
        now = to;
        moving = true;
      }
      if (same) moving = over.to(now - front(now), dt, still) || moving;
      // Filed away; the next one is taken.
      else if (up.at === 0) {
        load(to);
        moving = true;
      }
      if (moving) show();
      return moving;
    },
  };
}
