// Ron Archive as a pocket tape recorder, lying on the typed sheets of what is on its tape. Touched, its key goes down, the
// reels turn, and the sheet with the newest post slides out from under it and up to be read.
import { CircleGeometry, CylinderGeometry, Group, MeshStandardMaterial, Path, Shape, SphereGeometry } from 'three';
import type { Post } from '../../data/archive';
import { rimmed } from './clear';
import { letters } from './folder';
import { aged, byline, type Keep, type Page, pages, pose, stamp } from './keeps';
import { KEEPS } from './layout.js';
import { box, css, fuse, grain, own, picture, plate, put, relief, rng, slab, stuff, tiled } from './make';
import { TAPE, transcript } from './moves.js';
import { Part } from './opens';
import { mono } from './print';
import type { Which } from './room';
import { shades } from './shade';

const [W, , D] = KEEPS.tape;
const [SW, SD] = TAPE.sheet as [number, number];

// ---- What is typed on a sheet.
const PX = 1200;
const PY = Math.round((PX * SD) / SW);
const SET: Record<Which | 'low', { px: number; lead: number }> = { wide: { px: 42, lead: 59 }, tall: { px: 46, lead: 63 }, low: { px: 66, lead: 84 } };
const [SIDE, HEAD, FOOT] = [92, 300, 92];
type Set = (typeof SET)[Which];
const room = (s: Set): number => Math.floor((PY - HEAD - FOOT) / s.lead);
const face = (page: Page | null, s: Set) => (c: CanvasRenderingContext2D, w: number, h: number): void => {
  aged(c, w, h, 41 + (page ? page.n * 5 + page.at : 0), 0.8);
  if (!page) return;
  const { post } = page;
  const ink = css('--tape-ink');
  c.textBaseline = 'alphabetic';
  c.fillStyle = ink;
  c.font = mono(s.px * 0.8, 700);
  c.fillText('Transcript', SIDE, 92);
  c.textAlign = 'right';
  c.fillText(`${page.n + 1} of ${page.posts}`, w - SIDE, 92);
  c.fillRect(SIDE, 116, w - SIDE * 2, 4);
  c.font = mono(s.px * 0.9, 700);
  c.fillText(post.day, w - SIDE, 186);
  c.font = mono(s.px * 0.8, 600);
  c.fillText(page.at ? `sheet ${page.at + 1} of ${page.of}` : byline(post), w - SIDE, 240);
  c.textAlign = 'left';
  stamp(c, post.kind, SIDE, 148, 96, page.n + 8);
  c.fillStyle = ink;
  page.lines.forEach((l, i) => {
    c.font = mono(s.px, l.bold ? 700 : 600);
    c.fillText(l.text, SIDE + (l.first && !l.bold ? s.px * 1.2 : 0), HEAD + (i + 0.8) * s.lead);
  });
  if (page.at + 1 < page.of) {
    c.font = mono(s.px * 0.76, 600);
    c.textAlign = 'right';
    c.fillText('more on the next sheet', w - SIDE, h - 44);
    c.textAlign = 'left';
  }
};

const ring = (r: number, hole: number): Shape => {
  const s = new Shape();
  s.absarc(0, 0, r, 0, Math.PI * 2, false);
  const p = new Path();
  p.absarc(0, 0, hole, 0, Math.PI * 2, true);
  s.holes.push(p);
  return s;
};

export function buildTape(posts: readonly Post[]): Keep {
  const root = own(new Group());
  const r = rng(77);
  const leaf = stuff('--b3-leaf', 0.88);

  // ---- The sheets it lies on; the one on top is the one that comes out.
  const sheet = slab(box(SW, SD, 0.02), 0.006, 0);
  for (let i = 0; i < 4; i++) {
    const o = put(sheet, i % 2 ? leaf : stuff('--bead-white', 0.88), (r() - 0.5) * 0.03, i * 0.0072, (r() - 0.5) * 0.03);
    o.rotation.y = (r() - 0.5) * 0.045;
    root.add(o);
  }
  const mine = own(new Group());
  root.add(mine);
  mine.add(put(sheet, leaf));
  const typed = picture(PX, PY, face(null, SET.wide), true, true);
  const words = put(plate(box(SW, SD, 0.02), SW, SD), new MeshStandardMaterial({ map: typed, roughness: 0.88 }), 0, 0.0075, 0);
  words.castShadow = false;
  mine.add(words);

  // ---- The recorder: a black shell under a face of brushed metal.
  const rec = own(new Group());
  rec.position.y = TAPE.pile;
  rec.rotation.y = 0.05;
  root.add(rec);
  const [RW, RH, RD] = TAPE.body as [number, number, number];
  const rough = tiled(relief(256, 256, (c, w, h) => grain(c, w, h, 5, 120), 1.4), 3);
  const shell = stuff('--b3-black', 0.62, 0, { normalMap: rough });
  shell.normalScale.set(0.5, 0.5);
  // Drawn over a belt one way: long scratches, hardly there.
  const brushed = tiled(relief(512, 512, (c, w, h) => {
    c.fillStyle = 'rgb(128 128 128)';
    c.fillRect(0, 0, w, h);
    for (let i = 0; i < 2600; i++) {
      const v = 128 + Math.round((r() - 0.5) * 90);
      c.fillStyle = `rgb(${v} ${v} ${v} / 0.4)`;
      c.fillRect(r() * w - 90, r() * h, 60 + r() * 260, 1);
    }
  }, 0.9), 0.8);
  const metal = stuff('--b3-steel', 0.36, 0.82, { normalMap: brushed });
  metal.normalScale.set(0.35, 0.35);
  const [bright, black, dull, cream] = [stuff('--b3-steel', 0.24, 0.92), stuff('--b3-rubber', 0.7), stuff('--b3-black', 0.95), stuff('--b3-key', 0.5)];
  const TOP = RH;
  rec.add(put(slab(box(RW, RD, 0.17), 0.25, 0.05, 14), shell));
  rec.add(put(slab(box(RW - 0.05, RD - 0.05, 0.15), 0.03, 0, 14), black, 0, 0.235, 0));
  const lid = box(RW, RD, 0.17);
  const DOOR = { w: 1.12, d: 0.78, z: 0.2 };
  lid.holes.push(box(DOOR.w, DOOR.d, 0.06, 0, -DOOR.z));
  rec.add(put(slab(lid, TOP - 0.262, 0.045, 14), metal, 0, 0.262, 0));

  // The loudspeaker: a field of drilled holes with rounded ends.
  const hole = new CircleGeometry(0.0235, 12);
  hole.rotateX(-Math.PI / 2);
  for (let j = 0; j < 7; j++) for (let i = 0; i < 15; i++) {
    const [x, z] = [(i - 7) * 0.079, -0.93 + j * 0.076];
    if (Math.hypot(Math.max(0, Math.abs(x) - 0.33), z + 0.702) > 0.25) continue;
    const o = put(hole, dull, x, TOP + 0.0016, z);
    o.castShadow = false;
    rec.add(o);
  }
  // Beside it a small lamp, and the counter behind its window.
  const lamp = stuff('--bead-red', 0.35, 0, { emissive: stuff('--bead-red', 1).color, emissiveIntensity: 0 });
  const LINE = -0.345;
  rec.add(put(new CylinderGeometry(0.043, 0.046, 0.016, 28), bright, -0.53, TOP + 0.006, LINE));
  const bulb = own(put(new SphereGeometry(0.03, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), lamp, -0.53, TOP + 0.012, LINE));
  rec.add(bulb);
  const frame = box(0.4, 0.15, 0.035);
  frame.holes.push(box(0.345, 0.1, 0.012));
  rec.add(put(slab(frame, 0.02, 0.009, 8), black, 0.4, TOP - 0.002, LINE));
  let count = -1;
  const digits = picture(220, 64, () => {}, true, true);
  const wheel = put(plate(box(0.355, 0.106, 0), 0.355, 0.106), new MeshStandardMaterial({ map: digits, roughness: 0.6 }), 0.4, TOP + 0.003, LINE);
  wheel.castShadow = false;
  rec.add(wheel);
  const counted = (n: number): void => {
    if (n === count) return;
    count = n;
    const el = digits.image as HTMLCanvasElement;
    const c = el.getContext('2d')!;
    const third = el.width / 3;
    [...String(n % 1000).padStart(3, '0')].forEach((d, i) => {
      const g = c.createLinearGradient(0, 0, 0, el.height);
      g.addColorStop(0, css('--b3-rubber'));
      g.addColorStop(0.5, css('--b3-satin'));
      g.addColorStop(1, css('--b3-rubber'));
      c.fillStyle = g;
      c.fillRect(i * third, 0, third - 3, el.height);
      c.fillStyle = css('--b3-paint');
      c.font = mono(52, 700);
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(d, (i + 0.5) * third - 1, el.height / 2 + 3);
    });
    digits.needsUpdate = true;
  };
  // What is printed on the metal.
  const print = (text: string, x: number, z: number, w: number, d: number, px: number): void => {
    const map = picture(Math.round(w * 520), Math.round(d * 520), (c, a, b) => {
      c.fillStyle = css('--tape-ink');
      c.font = mono(px, 700);
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(text, a / 2, b / 2 + 1);
    });
    const o = put(plate(box(w, d, 0), w, d), new MeshStandardMaterial({ map, transparent: true, roughness: 0.6, depthWrite: false }), x, TOP + 0.002, z);
    o.castShadow = false;
    rec.add(o);
  };
  print('Play', -0.34, LINE, 0.26, 0.1, 36);
  print('Tape', 0.09, LINE, 0.26, 0.1, 36);

  // ---- The tape in its bed, behind a window in a black frame.
  const door = box(DOOR.w + 0.1, DOOR.d + 0.08, 0.07);
  door.holes.push(box(DOOR.w - 0.06, DOOR.d - 0.06, 0.045));
  rec.add(put(slab(door, 0.036, 0.015, 10), black, 0, TOP - 0.006, DOOR.z));
  const pane = own(put(slab(box(DOOR.w - 0.05, DOOR.d - 0.05, 0.045), 0.012, 0.004), rimmed({ color: 0xffffff, opacity: 0.05, roughness: 0.06 }, 0.5), 0, TOP + 0.004, DOOR.z));
  pane.castShadow = false;
  pane.receiveShadow = false;
  rec.add(pane);
  const cas = new Group();
  cas.position.set(0, 0.272, DOOR.z);
  rec.add(cas);
  const [CW, CD, CH] = [1.0, 0.655, 0.115];
  const body = box(CW, CD, 0.05);
  const SEE = { w: 0.72, d: 0.2, z: 0.085 };
  body.holes.push(box(SEE.w, SEE.d, 0.07, 0, -SEE.z));
  cas.add(put(slab(body, CH, 0.014, 8), cream), put(slab(box(CW - 0.1, CD - 0.1, 0), 0.02, 0), stuff('--b3-grey', 0.6)));
  for (const x of [-1, 1]) for (const z of [-1, 1]) {
    const o = put(new CylinderGeometry(0.017, 0.017, 0.006, 16), bright, x * (CW / 2 - 0.045), CH + 0.001, z * (CD / 2 - 0.045));
    o.castShadow = false;
    cas.add(o);
  }
  const [lw, ld] = [0.8, 0.25];
  const tag = put(plate(box(lw, ld, 0.02), lw, ld), new MeshStandardMaterial({ roughness: 0.8, map: picture(1024, 320, (c, w, h) => {
    aged(c, w, h, 8, 0.7);
    c.fillStyle = css('--b3-clay');
    c.fillRect(0, h - 74, w, 74);
    c.fillStyle = css('--tape-ink');
    const long = letters(document.createElement('canvas').getContext('2d')!, 'ARCHIVE', 0, 0, 118);
    const ron = letters(document.createElement('canvas').getContext('2d')!, 'RON', 0, 0, 118);
    const x = (w - long - ron - 50) / 2;
    letters(c, 'RON', x, 66, 118);
    letters(c, 'ARCHIVE', x + ron + 50, 66, 118);
    c.fillStyle = css('--b3-paint');
    c.font = mono(42, 700);
    c.textAlign = 'center';
    c.fillText('Yaps, progress, fails', w / 2, h - 23);
  }) }), 0, CH + 0.0015, -0.17);
  tag.castShadow = false;
  cas.add(tag);
  const reels = [-1, 1].map((s) => {
    const g = own(new Group());
    g.position.set(s * 0.205, 0.024, SEE.z);
    const pack = own(put(new CylinderGeometry(1, 1, 0.03, 48), stuff('--b3-coffee', 0.32, 0.1), 0, 0.016, 0));
    const hub = put(slab(ring(0.074, 0.046), 0.05, 0.005, 24), stuff('--b3-paint', 0.45), 0, 0.012, 0);
    g.add(pack, hub);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const t = put(slab(box(0.022, 0.012, 0), 0.046, 0.002), stuff('--b3-paint', 0.45), Math.cos(a) * 0.038, 0.012, Math.sin(a) * 0.038);
      t.rotation.y = -a;
      g.add(t);
    }
    // A mark on the tape's edge, so one sees it turn.
    const nick = put(slab(box(0.05, 0.01, 0), 0.003, 0), cream, 0.098, 0.031, 0);
    nick.castShadow = false;
    g.add(nick);
    const pin = put(new CylinderGeometry(0.024, 0.024, 0.05, 18), dull, s * 0.205, 0.045, SEE.z);
    cas.add(g, pin);
    return { g, pack };
  });

  // ---- The keys, in a well along its near edge; the one to record is the red one.
  const KEY = { w: 0.3, d: 0.27, z: 0.835 };
  rec.add(put(slab(box(1.3, 0.33, 0.045), 0.012, 0.004, 8), black, 0, TOP - 0.005, KEY.z));
  const signs: ((c: CanvasRenderingContext2D) => void)[] = [
    (c) => { for (const x of [28, 62]) { c.moveTo(x + 34, 34); c.lineTo(x, 64); c.lineTo(x + 34, 94); c.closePath(); } },
    (c) => c.rect(38, 38, 52, 52),
    (c) => { c.moveTo(42, 30); c.lineTo(96, 64); c.lineTo(42, 98); c.closePath(); },
    (c) => c.arc(64, 64, 28, 0, Math.PI * 2),
  ];
  const keys = signs.map((sign, i) => {
    const g = i === 2 ? own(new Group()) : new Group();
    g.position.set((i - 1.5) * 0.318, TOP + 0.004, KEY.z);
    const red = i === 3;
    g.add(put(slab(box(KEY.w, KEY.d, 0.035), 0.09, 0.022, 8), red ? stuff('--b3-clay', 0.42) : bright));
    const map = picture(128, 128, (c) => {
      c.fillStyle = css(red ? '--b3-paint' : '--tape-ink');
      c.beginPath();
      sign(c);
      c.fill();
    });
    const o = put(plate(box(0.15, 0.15, 0), 0.15, 0.15), new MeshStandardMaterial({ map, transparent: true, depthWrite: false, roughness: 0.6 }), 0, 0.0915, 0);
    o.castShadow = false;
    g.add(o);
    rec.add(g);
    return g;
  });
  const play = keys[2]!;
  const high = play.position.y;
  // How loud: a ribbed wheel that looks out of its side.
  const ribs = new Shape();
  for (let i = 0; i < 72; i++) {
    const a = (i / 72) * Math.PI * 2;
    const q = 0.15 - (i % 2) * 0.007;
    if (i) ribs.lineTo(Math.cos(a) * q, Math.sin(a) * q);
    else ribs.moveTo(q, 0);
  }
  rec.add(put(slab(ribs, 0.07, 0.004), black, -(RW / 2 - 0.105), 0.1, -0.5));
  // An eye for a strap, at its far corner.
  const eye = put(slab(ring(0.055, 0.03), 0.03, 0.01, 20), bright, RW / 2 - 0.2, 0.17, -RD / 2 - 0.008);
  rec.add(eye);
  fuse(rec);
  fuse(root);
  shades(root, 0.05);

  // ---- How it goes.
  const [press, up] = [new Part(0.2), new Part(1.35)];
  let all: Page[] = [];
  let which: Which = 'wide';
  let low = false;
  let [now, to, open] = [0, 0, false];
  let [spin, turned, run] = [0, 0, 0];
  const load = (i: number): void => {
    now = i;
    const el = typed.image as HTMLCanvasElement;
    face(all[i]!, SET[low ? 'low' : which])(el.getContext('2d')!, el.width, el.height);
    typed.needsUpdate = true;
  };
  const show = (): void => {
    play.position.y = high - 0.042 * press.at;
    lamp.emissiveIntensity = press.at > 0.5 ? 1.6 : 0;
    pose(mine, transcript(which, up.at));
  };
  const wind = (): void => {
    // From one reel on to the other, as far as the posts have come.
    const k = all.length > 1 ? now / (all.length - 1) : 0;
    const [a, b] = [0.2 - 0.09 * k, 0.11 + 0.09 * k];
    reels.forEach(({ g, pack }, i) => {
      pack.scale.set(i ? b : a, 1, i ? b : a);
      g.rotation.y = -turned * (i ? a / b : 1);
    });
  };
  return {
    kind: 'tape',
    root,
    touch: [
      { on: root, size: [W, 0.62, D], mid: [0, 0.3, 0] },
      { on: mine, size: [SW, 0.05, SD], mid: [0, 0, 0] },
    ],
    low(on) {
      low = on;
      this.lay(which);
    },
    lay(w) {
      which = w;
      const s = SET[low ? 'low' : w];
      all = pages(posts, { wide: PX - SIDE * 2, lines: room(s), font: mono(s.px, 600), bold: mono(s.px, 700), indent: s.px * 1.2 });
      for (const p of [press, up]) p.at = 0;
      [to, open, spin, run] = [0, false, 0, 0];
      load(0);
      show();
      wind();
      counted(0);
    },
    want(on) {
      open = on;
    },
    turn(by) {
      to = (to + by + all.length) % all.length;
    },
    seen: (w) => (w === 'wide' ? { at: [low ? 1.45 : 1.12, 0.67, 0.12], tall: low ? 1.02 : 1.33, wide: 2.1, down: TAPE.down } : { at: [0, 1.05, -0.55], tall: 2.25, wide: 1.15, down: TAPE.down }),
    shut: () => up.at === 0 && press.at === 0,
    live: () => spin > 0.05,
    tick(dt, still) {
      const same = to === now;
      const playing = open && same;
      let moving = press.to(playing ? 1 : up.at > 0.5 && !open ? 1 : 0, dt, still);
      moving = up.to(playing && press.at > 0.9 ? 1 : 0, dt, still) || moving;
      if (!same && up.at === 0) {
        load(to);
        moving = true;
      }
      if (moving) show();
      // On at the pace of speech; wound on fast to the next.
      const pace = still || !open ? 0 : same ? (press.at > 0.9 ? 1.7 : 0) : 15;
      spin += (pace - spin) * (1 - Math.exp(-dt * (pace < spin ? 7 : 4)));
      if (spin > 0.05) {
        turned += spin * dt;
        run += (spin / 1.7) * dt;
        wind();
        counted(Math.floor(run));
      }
      return moving;
    },
  };
}
