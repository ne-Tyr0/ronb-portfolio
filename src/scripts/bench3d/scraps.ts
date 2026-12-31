// What a page of the journal is made of: the paper itself, and what is taped, glued, sewn and scribbled on to it. All painted
// here but the photographs (NASA's, src/assets/bench/SOURCES.md) and the owner's own projects.
import type { Post } from '../../data/archive';
import { css, relief, rng } from './make';
import { typed } from './print';

type C = CanvasRenderingContext2D;
type Point = readonly [number, number];

/** Fine hairs of pulp, lying every way. */
const hairs = (c: C, w: number, h: number, q: () => number, n: number, ink: (i: number) => string, long = 26): void => {
  c.lineCap = 'round';
  for (let i = 0; i < n; i++) {
    const [x, y, a, s] = [q() * w, q() * h, q() * 7, 5 + q() * q() * long];
    c.strokeStyle = ink(i);
    c.lineWidth = 0.5 + q() * 1.1;
    c.beginPath();
    c.moveTo(x, y);
    c.quadraticCurveTo(x + Math.cos(a) * s * 0.5 + (q() - 0.5) * 8, y + Math.sin(a) * s * 0.5 + (q() - 0.5) * 8, x + Math.cos(a) * s, y + Math.sin(a) * s);
    c.stroke();
  }
};
const cloud = (c: C, x: number, y: number, r: number, name: string, a: number): void => {
  const g = c.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, css(name, a));
  g.addColorStop(1, css(name, 0));
  c.fillStyle = g;
  c.fillRect(x - r, y - r, r * 2, r * 2);
};
/** Heavy uncoated paper: uneven, with its fibres showing, a little foxed, handled at the edges. Each made once. */
const made = new Map<string, HTMLCanvasElement>();
export function paper(c: C, w: number, h: number, kind: number): void {
  const key = `${w} ${h} ${kind}`;
  if (!made.has(key)) {
    const el = Object.assign(document.createElement('canvas'), { width: w, height: h });
    const k = el.getContext('2d')!;
    const q = rng(kind * 17 + 3);
    k.fillStyle = css('--b3-leaf');
    k.fillRect(0, 0, w, h);
    for (let i = 0; i < 90; i++) cloud(k, q() * w, q() * h, (0.05 + q() * 0.2) * w, ['--b3-milk', '--b3-paint', '--b3-cork'][i % 3]!, i % 3 === 2 ? 0.05 + q() * 0.08 : 0.16 + q() * 0.26);
    hairs(k, w, h, q, 4200, (i) => css(i % 3 ? '--b3-coffee' : '--b3-paint', i % 3 ? 0.09 + q() * 0.17 : 0.3 + q() * 0.5), 34);
    // Bits of bark in the pulp.
    for (let i = 0; i < 700; i++) {
      k.fillStyle = css('--b3-coffee', 0.12 + q() * 0.3);
      k.fillRect(q() * w, q() * h, 1 + q() * 3, 1 + q() * 2);
    }
    hairs(k, w, h, q, 70, () => css(q() > 0.4 ? '--b3-coffee' : '--b3-blue', 0.3 + q() * 0.25), 44);
    for (let i = 0; i < 26; i++) cloud(k, q() * w, q() * h, 4 + q() * q() * 22, '--b3-cork', 0.2 + q() * 0.3);
    // Folded once and opened again, and creased at a corner or two.
    const crease = (x0: number, y0: number, x1: number, y1: number, by: number): void => {
      const n = 26;
      const at = Array.from({ length: n + 1 }, () => (q() - 0.5) * 5);
      for (const [d, name, a, wide] of [[-9, '--b3-coffee', 0.05, 18], [-3, '--b3-coffee', 0.22, 3], [1, '--b3-paint', 0.85, 3]] as const) {
        k.strokeStyle = css(name, a * by);
        k.lineWidth = wide;
        k.beginPath();
        at.forEach((o, i) => k.lineTo(x0 + ((x1 - x0) * i) / n + (Math.abs(x1 - x0) < w / 2 ? o : 0), y0 + ((y1 - y0) * i) / n + o + d));
        k.stroke();
      }
    };
    const y = h * (0.36 + q() * 0.3);
    crease(0, y, w, y + 14, 1);
    for (let i = 0; i < 5; i++) crease(w * q(), h * q(), w * q(), h * q(), 0.35);
    crease(w * 0.8, 0, w, h * (0.1 + q() * 0.06), 0.9);
    crease(0, h * 0.93, w * 0.16, h, 0.9);
    for (const [x0, y0, x1, y1] of [[0, 0, w * 0.05, 0], [w, 0, w * 0.95, 0], [0, 0, 0, h * 0.04], [0, h, 0, h * 0.95]] as const) {
      const g = k.createLinearGradient(x0, y0, x1, y1);
      g.addColorStop(0, css('--b3-cork', 0.32));
      g.addColorStop(1, css('--b3-cork', 0));
      k.fillStyle = g;
      k.fillRect(0, 0, w, h);
    }
    made.set(key, el);
  }
  c.drawImage(made.get(key)!, 0, 0);
}
/** The same paper to the touch: how its surface stands up in the light. */
export const tooth = (): ReturnType<typeof relief> =>
  relief(512, 512, (c, w, h) => {
    const q = rng(77);
    c.fillStyle = 'rgb(128 128 128)';
    c.fillRect(0, 0, w, h);
    for (let i = 0; i < 9000; i++) {
      c.fillStyle = `rgb(${q() > 0.5 ? '70 70 70' : '190 190 190'} / ${0.1 + q() * 0.2})`;
      c.fillRect(q() * w, q() * h, 1 + q() * 2.4, 1 + q() * 2.4);
    }
    hairs(c, w, h, q, 900, () => `rgb(${q() > 0.4 ? '225 225 225' : '50 50 50'} / ${0.12 + q() * 0.3})`, 34);
  }, 1.5);

/** A shape's outline, its sides cut clean or torn: up to how far, for the top, right, bottom and left. */
function outline(c: C, w: number, h: number, q: () => number, torn: readonly [number, number, number, number]): void {
  const corner: Point[] = [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]];
  c.beginPath();
  corner.forEach(([x, y], i) => {
    const [X, Y] = corner[(i + 1) % 4]!;
    const by = torn[i]!;
    const n = by ? Math.ceil(Math.hypot(X - x, Y - y) / 11) : 1;
    let drift = 0;
    for (let j = 0; j < n; j++) {
      drift = drift * 0.86 + (q() - 0.5) * by * 0.8;
      const off = by ? -Math.abs(drift) - q() * by * 0.3 : 0;
      const k = j / n;
      const [ox, oy] = [[0, -off], [off, 0], [0, off], [-off, 0]][i] as [number, number];
      c.lineTo(x + (X - x) * k + ox, y + (Y - y) * k + oy);
    }
  });
  c.closePath();
}
/** Something flat, laid here and turned so: its shade falls on the page, and what paints it is kept to its shape. */
function laid(c: C, x: number, y: number, turn: number, shape: () => void, ground: string, paint: () => void, lift = 8): void {
  c.save();
  c.translate(x, y);
  c.rotate(turn);
  c.shadowColor = css('--b3-coffee', 0.5);
  c.shadowBlur = lift * 1.7;
  c.shadowOffsetY = lift * 0.7;
  c.fillStyle = ground;
  shape();
  c.fill();
  c.shadowColor = 'transparent';
  c.clip();
  paint();
  c.restore();
}
/** A sheet of see-through paper, the colours of an evening sky on it, one or more of its sides torn. */
export function vellum(c: C, x: number, y: number, w: number, h: number, turn: number, seed: number, torn: readonly [number, number, number, number] = [0, 26, 0, 0]): void {
  const sky = c.createLinearGradient(0, -h / 2, 0, h / 2);
  for (const [k, name, a] of [[0, '--bead-sky', 0.62], [0.36, '--bead-pink', 0.55], [0.62, '--bead-orange', 0.55], [0.82, '--bead-yellow', 0.55], [1, '--bead-blush', 0.7]] as const) sky.addColorStop(k, css(name, a));
  const milk = css('--b3-paint', 0.5);
  laid(c, x, y, turn, () => outline(c, w, h, rng(seed), torn), milk, () => {
    c.fillStyle = sky;
    c.fillRect(-w, -h, w * 2, h * 2);
    // Where it is torn, its white inside shows.
    c.strokeStyle = css('--b3-paint', 0.9);
    c.lineWidth = 10;
    outline(c, w, h, rng(seed), torn);
    c.stroke();
    const q = rng(seed + 1);
    for (let i = 0; i < 5; i++) {
      c.strokeStyle = css(i % 2 ? '--b3-paint' : '--b3-coffee', i % 2 ? 0.4 : 0.09);
      c.lineWidth = 2;
      c.beginPath();
      c.moveTo((q() - 0.5) * w, -h / 2 + q() * h);
      c.lineTo((q() - 0.5) * w * 1.4, -h / 2 + q() * h);
      c.stroke();
    }
  }, 6);
}
/** Squared paper torn off its block. */
export function squared(c: C, x: number, y: number, w: number, h: number, turn: number, seed: number): void {
  const torn = [7, 0, 20, 14] as const;
  laid(c, x, y, turn, () => outline(c, w, h, rng(seed), torn), css('--b3-paint'), () => {
    for (let i = 0, k = -w / 2; k < w / 2; i++, k += 22) {
      c.fillStyle = css('--b3-blue', i % 5 ? 0.24 : 0.5);
      c.fillRect(k, -h / 2, 1.6, h);
    }
    for (let i = 0, k = -h / 2; k < h / 2; i++, k += 22) {
      c.fillStyle = css('--b3-blue', i % 5 ? 0.24 : 0.5);
      c.fillRect(-w / 2, k, w, 1.6);
    }
  }, 5);
}
/** A piece of cloth cut with pinking shears. */
export function swatch(c: C, x: number, y: number, w: number, h: number, turn: number, name: string, thread: string): void {
  const tooth = 15;
  const shape = (): void => {
    c.beginPath();
    const [nx, ny] = [Math.round(w / tooth), Math.round(h / tooth)];
    for (let i = 0; i < nx * 2; i++) c.lineTo(-w / 2 + (i * w) / nx / 2, -h / 2 + (i % 2 ? -8 : 0));
    for (let i = 0; i < ny * 2; i++) c.lineTo(w / 2 + (i % 2 ? 8 : 0), -h / 2 + (i * h) / ny / 2);
    for (let i = 0; i < nx * 2; i++) c.lineTo(w / 2 - (i * w) / nx / 2, h / 2 + (i % 2 ? 8 : 0));
    for (let i = 0; i < ny * 2; i++) c.lineTo(-w / 2 + (i % 2 ? -8 : 0), h / 2 - (i * h) / ny / 2);
    c.closePath();
  };
  laid(c, x, y, turn, shape, css(name), () => {
    // A check, and over it the weave: one thread over, one under.
    c.fillStyle = css(thread, 0.4);
    for (let k = -w; k < w; k += 46) {
      c.fillRect(k, -h, 20, h * 2);
      c.fillRect(-w, k, w * 2, 20);
    }
    for (let j = 0, v = -h / 2 - 8; v < h / 2 + 8; j++, v += 4) {
      for (let u = -w / 2 - 8 + (j % 2) * 4; u < w / 2 + 8; u += 8) {
        c.fillStyle = css(j % 2 ? '--b3-black' : '--b3-paint', 0.13);
        c.fillRect(u, v, 4, 3);
      }
    }
  }, 6);
}
/** Paper tape with something printed on it, or a film that shines in all colours. Its ends are torn. */
export function washi(c: C, x: number, y: number, w: number, turn: number, seed: number, kind: 'film' | 'check' | 'plain' = 'plain', name = '--b3-sand'): void {
  const h = 52;
  const torn = [0, 9, 0, 9] as const;
  laid(c, x, y, turn, () => outline(c, w, h, rng(seed), torn), kind === 'film' ? css('--b3-paint', 0.55) : css(name, 0.84), () => {
    if (kind === 'film') {
      const g = c.createLinearGradient(-w / 2, -h, w / 2, h);
      ['--bead-sky', '--bead-pink', '--bead-yellow', '--bead-green', '--bead-sky', '--bead-purple', '--bead-pink', '--b3-paint'].forEach((n, i) => g.addColorStop(i / 7, css(n, 0.62)));
      c.fillStyle = g;
      c.fillRect(-w / 2, -h / 2, w, h);
      c.fillStyle = css('--b3-paint', 0.45);
      for (let k = -w; k < w; k += 58) {
        c.beginPath();
        c.moveTo(k, h);
        c.lineTo(k + 16, h);
        c.lineTo(k + 60, -h);
        c.lineTo(k + 44, -h);
        c.fill();
      }
      return;
    }
    if (kind === 'check') {
      c.fillStyle = css('--b3-paint', 0.72);
      for (let i = 0, k = -w / 2; k < w / 2; i++, k += 13) for (let j = i % 2; j < 4; j += 2) c.fillRect(k, -h / 2 + j * 13, 13, 13);
    }
    const q = rng(seed + 2);
    for (let i = 0; i < 40; i++) {
      c.fillStyle = css(q() > 0.5 ? '--b3-paint' : '--b3-coffee', 0.05 + q() * 0.12);
      c.fillRect(-w / 2 + q() * w, -h / 2, 1 + q() * 4, h);
    }
  }, 4);
}
/** A star cut from foil, folded along its arms. */
export function star(c: C, x: number, y: number, r: number, turn: number, name = '--b3-sand'): void {
  c.save();
  c.translate(x, y);
  c.rotate(turn);
  const at = (i: number): Point => [Math.sin((i * Math.PI) / 5) * (i % 2 ? r * 0.42 : r), -Math.cos((i * Math.PI) / 5) * (i % 2 ? r * 0.42 : r)];
  c.shadowColor = css('--b3-coffee', 0.55);
  c.shadowBlur = 9;
  c.shadowOffsetY = 5;
  c.fillStyle = css(name);
  c.beginPath();
  for (let i = 0; i < 10; i++) c.lineTo(...at(i));
  c.closePath();
  c.fill();
  c.shadowColor = 'transparent';
  for (let i = 0; i < 10; i++) {
    c.fillStyle = i % 2 ? css('--b3-black', 0.3) : css('--b3-paint', 0.55 - (i % 4) * 0.1);
    c.beginPath();
    c.moveTo(0, 0);
    c.lineTo(...at(i));
    c.lineTo(...at((i + 1) % 10));
    c.fill();
  }
  c.restore();
}
/** Thread through the page: a run of crossed stitches. */
export function sewn(c: C, x: number, y: number, n: number, step: number, turn: number, name: string, seed: number): void {
  const q = rng(seed);
  c.save();
  c.translate(x, y);
  c.rotate(turn);
  c.lineCap = 'round';
  for (let i = 0; i < n; i++) {
    for (const s of [1, -1]) {
      const [x0, y0, x1, y1] = [i * step + (q() - 0.5) * 5, -s * 15 + (q() - 0.5) * 5, (i + 0.8) * step + (q() - 0.5) * 5, s * 15 + (q() - 0.5) * 5];
      for (const [w, ink, d] of [[8, css('--b3-coffee', 0.4), 4], [6, css(name), 0], [1.8, css('--b3-paint', 0.42), -1.4]] as const) {
        c.strokeStyle = ink;
        c.lineWidth = w;
        c.beginPath();
        c.moveTo(x0, y0 + d);
        c.lineTo(x1, y1 + d);
        c.stroke();
      }
    }
  }
  c.restore();
}
/** A ballpoint tried out: loop after loop. */
export function loops(c: C, x: number, y: number, n: number, r: number, turn: number, name: string, seed: number): void {
  const q = rng(seed);
  c.save();
  c.translate(x, y);
  c.rotate(turn);
  c.strokeStyle = css(name, 0.82);
  c.lineWidth = 3.4;
  c.lineCap = c.lineJoin = 'round';
  c.beginPath();
  let [k, d] = [1, 0];
  for (let a = 0; a < n * Math.PI * 2; a += 0.22) {
    k += (0.8 + q() * 0.4 - k) * 0.12;
    d += (q() - 0.5) * 1.6;
    c.lineTo(a * r * 0.13 + Math.cos(a) * r * 0.62 * k, Math.sin(a) * r * k + d);
  }
  c.stroke();
  c.restore();
}
/** A line drawn by hand from one point to another, bowed; with a head on it, an arrow. */
export function pen(c: C, from: Point, to: Point, bow: number, name: string, head = 0, wide = 5): void {
  const [mx, my] = [(from[0] + to[0]) / 2 - (to[1] - from[1]) * bow, (from[1] + to[1]) / 2 + (to[0] - from[0]) * bow];
  c.strokeStyle = css(name, 0.88);
  c.lineWidth = wide;
  c.lineCap = c.lineJoin = 'round';
  c.beginPath();
  c.moveTo(...from);
  c.quadraticCurveTo(mx, my, ...to);
  if (head) {
    const a = Math.atan2(to[1] - my, to[0] - mx);
    c.moveTo(to[0] - Math.cos(a - 0.5) * head, to[1] - Math.sin(a - 0.5) * head);
    c.lineTo(...to);
    c.lineTo(to[0] - Math.cos(a + 0.62) * head * 0.9, to[1] - Math.sin(a + 0.62) * head * 0.9);
  }
  c.stroke();
}
/** Typed: every letter hit a little harder or softer than the last, and not quite on the line. Struck twice, it is bold. */
export function type(c: C, text: string, x: number, y: number, name: string, seed: number, bold = false): void {
  const q = rng(seed + text.length);
  let done = '';
  for (const word of text.split(/(?<= )/)) {
    const at = x + c.measureText(done).width;
    const dy = (q() - 0.5) * 2.4;
    // Struck through a cloth ribbon: the letter, and round it what the cloth let go.
    c.fillStyle = css(name, 0.86 + q() * 0.14);
    c.strokeStyle = css(name, 0.35 + q() * 0.4);
    c.lineWidth = bold ? 2.6 : 1.5;
    c.lineJoin = 'round';
    c.strokeText(word, at, y + dy);
    c.fillText(word, at, y + dy);
    if (bold) c.fillText(word, at + 2, y + dy + 0.6);
    done += word;
  }
}
/** A slip with something typed on it. */
export function slip(c: C, text: string, x: number, y: number, px: number, turn: number, seed: number, name = '--b3-paint', ink = '--tape-ink', wide = 0): void {
  c.font = typed(px);
  const w = wide || c.measureText(text).width + px * 1.3;
  // Its words stay clear of the page's torn strip and of its holes.
  if (text) x = Math.min(Math.max(x, 172 + w / 2), 1070 - w / 2);
  const h = px * 1.75;
  laid(c, x, y, turn, () => outline(c, w, h, rng(seed), [0, 5, 0, 5]), css(name), () => {
    c.font = typed(px);
    c.textAlign = 'left';
    type(c, text, -w / 2 + px * 0.65, px * 0.36, ink, seed);
  }, 4);
}
/** A card out of a library's drawer: ruled, a red line down its side, what it is typed at its head, a hole punched at its foot. */
export function card(c: C, says: string, x: number, y: number, w: number, h: number, turn: number, seed: number): void {
  laid(c, x, y, turn, () => outline(c, w, h, rng(seed), [0, 0, 0, 0]), css('--b3-key'), () => {
    const q = rng(seed + 3);
    for (let i = 0; i < 12; i++) cloud(c, (q() - 0.5) * w, (q() - 0.5) * h, 60 + q() * 190, i % 2 ? '--b3-milk' : '--b3-cork', 0.07 + q() * 0.13);
    c.fillStyle = css('--b3-blue', 0.42);
    for (let k = -h / 2 + 104; k < h / 2 - 16; k += 62) c.fillRect(-w / 2, k, w, 2.4);
    c.fillStyle = css('--b3-clay', 0.75);
    c.fillRect(-w / 2, -h / 2 + 96, w, 3);
    c.fillRect(-w / 2 + 92, -h / 2, 3, h);
    c.fillRect(-w / 2 + 100, -h / 2, 2, h);
    c.font = typed(40);
    c.textAlign = 'left';
    type(c, says, -w / 2 + 128, -h / 2 + 66, '--tape-ink', seed);
    c.fillStyle = css('--b3-coffee', 0.55);
    c.beginPath();
    c.arc(-w / 2 + 46, h / 2 - 48, 17, 0, 7);
    c.fill();
  }, 9);
}
/** A photograph, its white edge cut by hand. */
export function photo(c: C, img: CanvasImageSource, x: number, y: number, w: number, h: number, turn: number, seed: number): void {
  const rim = 13;
  laid(c, x, y, turn, () => outline(c, w + rim * 2, h + rim * 2, rng(seed), [0, 0, 16, 0]), css('--b3-paint'), () => {
    c.drawImage(img, -w / 2, -h / 2, w, h);
    const q = rng(seed + 4);
    c.lineCap = 'round';
    for (let i = 0; i < 26; i++) {
      c.strokeStyle = css('--b3-paint', 0.1 + q() * 0.3);
      c.lineWidth = 0.7 + q();
      const [a, b] = [(q() - 0.5) * w, (q() - 0.5) * h];
      c.beginPath();
      c.moveTo(a, b);
      c.lineTo(a + (q() - 0.5) * 30, b + q() * 130);
      c.stroke();
    }
  }, 13);
}
/** A big print torn across its foot and let run off the page: it fills what room it is given, whatever its own shape. */
export function torn(c: C, img: HTMLImageElement, x: number, y: number, w: number, h: number, turn: number, seed: number): void {
  const k = Math.max(w / img.naturalWidth, h / img.naturalHeight);
  const [iw, ih] = [img.naturalWidth * k, img.naturalHeight * k];
  const edge = [0, 0, 44, 0] as const;
  // Its white inside shows below the picture, where it tore.
  laid(c, x, y, turn, () => outline(c, w, h + 26, rng(seed), edge), css('--b3-paint'), () => undefined, 13);
  c.save();
  c.translate(x, y - 8);
  c.rotate(turn);
  outline(c, w, h, rng(seed + 1), edge);
  c.clip();
  c.drawImage(img, -iw / 2, -ih / 2, iw, ih);
  c.restore();
}
/** Coloured acetate: what is under it shows through, in its colour. */
export function acetate(c: C, x: number, y: number, w: number, h: number, turn: number, name = '--b3-led'): void {
  c.save();
  c.translate(x, y);
  c.rotate(turn);
  c.globalCompositeOperation = 'multiply';
  c.fillStyle = css(name, 0.8);
  c.fillRect(-w / 2, -h / 2, w, h);
  c.globalCompositeOperation = 'screen';
  c.fillStyle = css(name, 0.34);
  c.fillRect(-w / 2, -h / 2, w, h);
  c.globalCompositeOperation = 'source-over';
  const g = c.createLinearGradient(-w / 2, -h / 2, w / 2, h / 2);
  for (const [k, a] of [[0, 0.02], [0.3, 0.2], [0.36, 0.03], [0.7, 0.02], [0.76, 0.12], [0.84, 0]] as const) g.addColorStop(k, css('--b3-paint', a));
  c.fillStyle = g;
  c.fillRect(-w / 2, -h / 2, w, h);
  c.strokeStyle = css('--b3-paint', 0.5);
  c.lineWidth = 2;
  c.strokeRect(-w / 2, -h / 2, w, h);
  c.restore();
}
/** A paper clip of brass wire, pushed on from above: the near half of it is seen, the rest is behind the paper. */
export function clip(c: C, x: number, y: number, long: number, turn: number): void {
  c.save();
  c.translate(x, y);
  c.rotate(turn);
  const r = long * 0.13;
  const wire = (dx: number, dy: number, name: string, a: number, wide: number): void => {
    c.strokeStyle = css(name, a);
    c.lineWidth = wide;
    c.lineCap = 'round';
    c.beginPath();
    c.moveTo(-r + dx, dy);
    c.lineTo(-r + dx, long - r + dy);
    c.arc(dx, long - r + dy, r, Math.PI, 0, true);
    c.lineTo(r + dx, r * 0.2 + dy);
    c.arc(r * 0.2 + dx, r * 0.2 + dy, r * 0.8, 0, -Math.PI, true);
    c.lineTo(-r * 0.6 + dx, long * 0.62 + dy);
    c.stroke();
  };
  c.filter = 'blur(4px)';
  wire(6, 9, '--b3-coffee', 0.5, 9);
  c.filter = 'none';
  wire(0, 0, '--b3-bronze', 1, 9);
  wire(1.6, 1.6, '--b3-coffee', 0.45, 3);
  wire(-1.8, -1.8, '--b3-paint', 0.75, 2.4);
  c.restore();
}
/** Cut out along its own shape, a white edge left round it. */
export function cutout(c: C, img: CanvasImageSource, x: number, y: number, w: number, h: number, turn: number, rim = 9): void {
  const el = Object.assign(document.createElement('canvas'), { width: Math.ceil(w + rim * 2), height: Math.ceil(h + rim * 2) });
  const k = el.getContext('2d')!;
  for (let i = 0; i < 28; i++) k.drawImage(img, rim + Math.cos((i / 14) * Math.PI) * (rim - 1), rim + Math.sin((i / 14) * Math.PI) * (rim - 1), w, h);
  k.globalCompositeOperation = 'source-in';
  k.fillStyle = css('--b3-paint');
  k.fillRect(0, 0, el.width, el.height);
  k.globalCompositeOperation = 'source-over';
  k.drawImage(img, rim, rim, w, h);
  c.save();
  c.translate(x, y);
  c.rotate(turn);
  c.shadowColor = css('--b3-coffee', 0.62);
  c.shadowBlur = 16;
  c.shadowOffsetY = 7;
  c.drawImage(el, -el.width / 2, -el.height / 2);
  c.restore();
}

// ---- Which picture goes with which post: the project it speaks of, or one of NASA's.
const nasa = import.meta.glob<string>('../../assets/scraps/*.webp', { eager: true, query: '?url', import: 'default' });
const badge = import.meta.glob<string>('../../assets/ronsole/{earth-is-full,move-on-meter,stop-at-ten,thwip}.svg', { eager: true, query: '?url', import: 'default' });
export interface Shown { file: string; says: string; cut?: boolean }
const sky = (name: string, says: string): Shown => ({ file: nasa[`../../assets/scraps/${name}.webp`]!, says });
const SKY: readonly Shown[] = [
  sky('earthrise', 'Apollo 8, 1968. NASA'), sky('moon', 'Apollo 11, 1969. NASA'), sky('eva', 'Gemini 4, 1965. NASA'), sky('andromeda', 'Andromeda. NASA/JPL-Caltech'),
  sky('bootprint', 'Apollo 11, 1969. NASA'), sky('saturn', 'Saturn, Voyager 2. NASA/JPL/USGS'), sky('marble', 'Apollo 17, 1972. NASA'), sky('crab', 'Crab Nebula. NASA/ESA/JPL/ASU'),
];
/** The one under the journal's cover. */
export const COVER = SKY[3]!.file;
/** What is stuck beside the nth post. */
export const shown = (p: Post, n: number): readonly Shown[] => {
  const said = `${p.title} ${p.text.join(' ')}`;
  const all = [SKY[n % SKY.length]!];
  if (/ronsole/i.test(said)) all.push(...Object.values(badge).map((file) => ({ file, says: 'Ronsole', cut: true })));
  if (/abante/i.test(said)) all.push({ file: `${import.meta.env.BASE_URL.replace(/\/$/, '')}/film/abante-minds.webp`, says: 'Abante Minds' });
  return all;
};
