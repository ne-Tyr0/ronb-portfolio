// What holds the journal's pages: two boards of frosted plastic with its name printed on them, a title page showing through,
// six metal rings, a white elastic round it, and tabs standing out at the side. How it moves is in moves.js (JOURNAL).
import { type Mesh, type MeshStandardMaterial, type Texture, Curve, FrontSide, Group, Path, TubeGeometry, Vector3 } from 'three';
import type { Post } from '../../data/archive';
import { rimmed } from './clear';
import { INK, mark } from './keeps';
import { box, css, grain, own, picture, plate, put, relief, rng, slab, stuff, tiled, tone } from './make';
import { JOURNAL } from './moves.js';
import { hand, sans, typed } from './print';

type C = CanvasRenderingContext2D;
const [CW, CD] = JOURNAL.cover as [number, number];
const [PW, PD] = JOURNAL.page as [number, number];
const { half: HALF, board: BOARD } = JOURNAL;
/** The rings: how far in from the spine they go through, and where along it. Two threes, as in a real one. */
export const RINGS = { in: 0.15, at: [-0.98, -0.74, -0.5, 0.5, 0.74, 0.98] } as const;

/** Rather square than round: it goes over and under the covers, and down through the holes. */
class Ring extends Curve<Vector3> {
  override getPoint(t: number, p = new Vector3()): Vector3 {
    const a = t * Math.PI * 2;
    const side = (v: number, r: number): number => Math.sign(v) * Math.abs(v) ** 0.52 * r;
    return p.set(side(Math.cos(a), RINGS.in + 0.012), side(Math.sin(a), HALF + 0.03), 0);
  }
}
export function rings(): Group {
  const g = new Group();
  const steel = stuff('--b3-steel', 0.2, 0.95);
  const wire = new TubeGeometry(new Ring(), 72, 0.017, 10, true);
  for (const z of RINGS.at) g.add(put(wire, steel, 0, 0, z));
  return g;
}

/** A board of the cover, to the right of the spine or to its left: clouded plastic, with the holes for the rings. */
export function boards(): { board(s: 1 | -1): Mesh } {
  const fog = relief(256, 256, (c, w, h) => grain(c, w, h, 41, 90), 0.8);
  const m = rimmed({ color: tone('--b3-paint'), opacity: 0.2, roughness: 0.42, normalMap: tiled(fog, 5), side: FrontSide }, 0.7, 2);
  m.normalScale.set(0.35, 0.35);
  return {
    board(s) {
      const round = 0.09;
      const shape = box(CW, CD, s > 0 ? [0.02, round, round, 0.02] : [round, 0.02, 0.02, round]);
      for (const z of RINGS.at) {
        const hole = new Path();
        hole.absarc(s * (RINGS.in - CW / 2), z, 0.034, 0, Math.PI * 2, true);
        shape.holes.push(hole);
      }
      const o = own(put(slab(shape, BOARD, 0.012, 10), m, (s * CW) / 2, -HALF, 0));
      o.castShadow = false;
      return o;
    },
  };
}

const [W, H] = [1050, 1500];
/** Printed on the front, and on the page beneath it. Both face out, as it lies shut; `sky` is drawn when its picture is there. */
export function face(posts: readonly Post[]): { print: Mesh; title: Mesh; sky(img: CanvasImageSource, w: number, h: number): void } {
  const ink = css('--tape-ink');
  const letters = picture(W, H, (c) => {
    c.fillStyle = ink;
    c.textBaseline = 'alphabetic';
    // As broad as the cover is, both lines.
    const [x, wide] = [150, 735];
    let y = 96;
    for (const word of ['RON', 'ARCHIVE']) {
      c.font = sans(100, 700);
      const px = Math.min(330, (100 * wide) / c.measureText(word).width);
      c.font = sans(px, 700);
      y += px * 0.72;
      c.fillText(word, x - px * 0.05, y);
      y += px * 0.1 + 22;
    }
    c.font = typed(27);
    ['Yap, progress and fail,', 'kept by Ron Araneta', 'and Cael, Ron’s Claude.'].forEach((l, i) => c.fillText(l, x + 4, y + 34 + i * 36));
    c.textAlign = 'right';
    c.fillText('ron-archive', W - 66, y + 34);
    c.fillText('.vercel.app', W - 66, y + 70);
  });
  const print = own(put(plate(box(CW, CD, 0.05), CW, CD), rimmed({ map: letters, roughness: 0.5 }, 0)));
  print.castShadow = false;

  let shot: { img: CanvasImageSource; w: number; h: number } | null = null;
  const draw = (c: C): void => {
    const q = rng(52);
    c.fillStyle = css('--b3-leaf');
    c.fillRect(0, 0, W, H);
    // Blue all over the lower part, and the photograph in it.
    const top = 590;
    c.fillStyle = css('--b3-blue');
    c.fillRect(0, top, W, H - top);
    if (shot) {
      const k = Math.max(W / shot.w, (H - top) / shot.h);
      c.save();
      c.beginPath();
      c.rect(0, top, W, H - top);
      c.clip();
      c.globalCompositeOperation = 'screen';
      c.drawImage(shot.img, W / 2 - (shot.w * k) / 2, top + (H - top) / 2 - (shot.h * k) / 2, shot.w * k, shot.h * k);
      c.restore();
    }
    // A band across it, with a mark for each kind of day.
    c.fillStyle = css('--b3-slate');
    c.fillRect(0, 1210, W, 128);
    (['yap', 'progress', 'fail'] as const).forEach((k, i) => {
      const x = 170 + i * 280;
      c.fillStyle = c.strokeStyle = css('--b3-paint');
      mark(c, k, x, 1246, 54);
      c.font = typed(38);
      c.fillText(k, x + 74, 1288);
    });
    // Stickers: how many there are, and since when.
    const spot = (x: number, y: number, r: number, turn: number, name: string, by: () => void): void => {
      c.save();
      c.translate(x, y);
      c.rotate(turn);
      c.shadowColor = css('--b3-coffee', 0.5);
      c.shadowBlur = 10;
      c.shadowOffsetY = 4;
      c.fillStyle = css(name);
      c.beginPath();
      c.arc(0, 0, r, 0, 7);
      c.fill();
      c.shadowColor = 'transparent';
      c.fillStyle = c.strokeStyle = ink;
      c.textAlign = 'center';
      by();
      c.restore();
    };
    spot(850, 730, 104, -0.16, '--bead-orange', () => {
      c.font = sans(92, 700);
      c.fillText(String(posts.length), 0, 22);
      c.font = typed(30);
      c.fillText('so far', 0, 60);
    });
    c.save();
    c.translate(300, 1120);
    c.rotate(-0.07);
    c.fillStyle = css('--bead-yellow');
    c.fillRect(-150, -58, 300, 96);
    c.fillStyle = ink;
    c.font = hand(84);
    c.textAlign = 'center';
    c.fillText(posts[0]?.day.replace(/^.*?([A-Za-z]+ \d{4})$/, '$1') ?? '', 0, 16);
    c.restore();
    c.textAlign = 'left';
    for (let i = 0; i < 500; i++) {
      c.fillStyle = css(q() > 0.5 ? '--b3-paint' : '--b3-coffee', 0.05 + q() * 0.1);
      c.fillRect(q() * W, q() * H, 1 + q() * 3, 1 + q() * 3);
    }
  };
  const page = picture(W, H, draw, true, true);
  const title = own(put(plate(box(PW, PD, 0.02), PW, PD), stuffed(page)));
  title.castShadow = false;
  return {
    print,
    title,
    sky(img, w, h) {
      shot = { img, w, h };
      draw((page.image as HTMLCanvasElement).getContext('2d')!);
      page.needsUpdate = true;
    },
  };
}
const stuffed = (map: Texture): MeshStandardMaterial => {
  const m = stuff('--b3-paint', 0.9).clone();
  m.map = map;
  m.userData = {};
  return m;
};

/** Index tabs glued to pages further in: they stand out past the cover, one below the other. */
export function tabs(): Group {
  const g = new Group();
  const tab = (name: keyof typeof INK, paint: string, i: number): void => {
    const [w, d] = [0.36, 0.5];
    const look = picture(216, 300, (c, a, b) => {
      c.fillStyle = css(paint);
      c.fillRect(0, 0, a, b);
      c.fillStyle = css('--b3-paint', 0.28);
      c.fillRect(a * 0.66, 0, 3, b);
      c.translate(a * 0.79, b / 2);
      c.rotate(Math.PI / 2);
      c.fillStyle = css('--tape-ink');
      c.font = hand(70);
      c.textAlign = 'center';
      c.fillText(name, 0, 12);
    });
    const [x, y, z] = [CW + 0.075 - w / 2, -0.03 - i * 0.034, -0.95 + i * 0.56];
    const card = put(slab(box(w, d, [0, 0.05, 0.05, 0]), 0.006, 0.001), stuff(paint, 0.7), x, y - 0.0066, z);
    const top = own(put(plate(box(w, d, [0, 0.05, 0.05, 0]), w, d), stuffed(look), x, y, z));
    top.castShadow = false;
    g.add(card, top);
  };
  tab('yap', '--bead-yellow', 0);
  tab('progress', '--bead-sky', 1);
  tab('fail', '--bead-pink', 2);
  return g;
}

/** A band of white elastic round the whole of it, down its right side. Turned and stretched as moves.js says. */
export function elastic(): { root: Group; set(at: { turn: number; reach: number }): void } {
  const { in: inner, up, y, wide, thick } = JOURNAL.elastic;
  const weave = picture(64, 512, (c, w, h) => {
    c.fillStyle = css('--b3-paint');
    c.fillRect(0, 0, w, h);
    for (let v = 0; v < h; v += 4) {
      c.fillStyle = css('--b3-coffee', v % 8 ? 0.16 : 0.05);
      c.fillRect(0, v, w, 2);
    }
    for (const u of [0, 15, 47, 62]) {
      c.fillStyle = css('--b3-coffee', 0.2);
      c.fillRect(u, 0, 2, h);
    }
  });
  const cloth = stuffed(weave);
  const root = own(new Group());
  root.position.set(CW / 2 - inner, y, 0);
  const long = own(put(slab(box(wide, CD + 0.03, 0), thick, 0.003), cloth));
  const ends = [-1, 1].map((s) => {
    const o = own(put(slab(box(wide, up, 0, 0, -up / 2), thick, 0.003), cloth, 0, 0, s * (CD / 2 + 0.012)));
    o.rotation.x = Math.PI / 2;
    return o;
  });
  root.add(long, ...ends);
  return {
    root,
    set({ turn, reach }) {
      root.rotation.z = turn;
      long.position.y = up * reach - thick / 2;
      for (const o of ends) o.scale.z = reach;
    },
  };
}
