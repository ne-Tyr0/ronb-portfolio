// The phone, and the list it lies on. Picked up, the phone lights on its lock screen: the time, and a note for each way to
// reach the owner. The list is what they work with.
import { DoubleSide, Group, type Mesh, MeshStandardMaterial } from 'three';
import { THINGS } from './layout.js';
import { box, css, fuse, own, picture, plate, put, slab, stuff } from './make';
import { mono, type Channel, sans } from './print';

type C = CanvasRenderingContext2D;
export interface Handset {
  root: Group;
  screen: Mesh;
  /** Lit, or dark: 0 to 1. */
  lit(k: number): void;
  /** Its clock is right again. */
  wake(): void;
  /** The pointer is on it here (0 to 1, from the left and from the foot), or gone; whether there is something to press. */
  over(at: { x: number; y: number } | null): boolean;
  press(x: number, y: number): string | null;
}
const [PX, PY] = [780, 1716];
/** Each one's own mark, as its app has it: the tile behind it, and the mark, from the tile's middle (104 across). */
const mark = (d: string, size: number, k: number) => (c: C): void => {
  c.scale(k, k);
  c.translate(-size / 2, -size / 2);
  c.fill(new Path2D(d));
};
const signs: Record<string, { tile: (c: C) => string | CanvasGradient; sign: (c: C) => void }> = {
  GitHub: {
    tile: () => css('--social-github'),
    sign: mark('M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27s1.36.09 2 .27c1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.01 8.01 0 0 0 16 8c0-4.42-3.58-8-8-8z', 16, 4.5),
  },
  LinkedIn: {
    tile: () => css('--social-linkedin'),
    sign: mark('M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433c-1.144 0-2.063-.926-2.063-2.065 0-1.138.92-2.063 2.063-2.063 1.14 0 2.064.925 2.064 2.063 0 1.139-.925 2.065-2.064 2.065zm1.782 13.019H3.555V9h3.564v11.452z', 24, 3.6),
  },
  Instagram: {
    tile(c) {
      // From its lower left: yellow, orange, pink, purple, and blue in the far corner.
      const g = c.createRadialGradient(-26, 56, 0, -26, 56, 138);
      [0, 0.24, 0.55, 0.8, 1].forEach((at, i) => g.addColorStop(at, css(`--social-insta-${i + 1}`)));
      return g;
    },
    sign(c) {
      c.lineWidth = 7;
      c.beginPath();
      c.roundRect(-32, -32, 64, 64, 19);
      c.moveTo(15.5, 0);
      c.arc(0, 0, 15.5, 0, 7);
      c.stroke();
      c.beginPath();
      c.arc(18.5, -18.5, 4.4, 0, 7);
      c.fill();
    },
  },
  'Say hello': {
    tile: () => css('--print-ground'),
    sign(c) {
      c.lineWidth = 5.4;
      c.beginPath();
      c.roundRect(-31, -22, 62, 44, 7);
      c.moveTo(-28, -17); c.lineTo(0, 5); c.lineTo(28, -17);
      c.stroke();
    },
  },
};
export function buildHandset(channels: readonly Channel[], wake: () => void): Handset {
  const root = new Group();
  const [W, T, H] = THINGS.phone.size as [number, number, number];
  const frame = stuff('--b3-steel', 0.3, 1);
  frame.color.multiplyScalar(0.42);
  root.add(put(slab(box(W, H, 0.27), T, 0.045, 24), frame), put(slab(box(W - 0.05, H - 0.05, 0.25), 0.03, 0.012, 24), stuff('--b3-black', 0.12), 0, T - 0.014));
  for (const [z, l] of [[-0.62, 0.34], [-0.2, 0.34]] as const) root.add(put(slab(box(0.03, l, 0.012), 0.07, 0.01), frame, -W / 2 - 0.004, 0.06, z));
  root.add(put(slab(box(0.03, 0.48, 0.012), 0.07, 0.01), frame, W / 2 + 0.004, 0.06, -0.42));

  const rows = channels.map((c, i) => ({ ...c, y: 690 + i * 212 }));
  let on = -1;
  let time = '';
  const paint = (c: C): void => {
    const now = new Date();
    // The mat's own blue print, darker to the foot.
    const g = c.createLinearGradient(0, 0, 0, PY);
    g.addColorStop(0, css('--print-raised'));
    g.addColorStop(1, css('--b3-mat'));
    c.fillStyle = g;
    c.fillRect(0, 0, PX, PY);
    c.strokeStyle = css('--print-paper', 0.09);
    c.lineWidth = 2;
    c.beginPath();
    for (let x = 0; x <= PX; x += 78) { c.moveTo(x, 0); c.lineTo(x, PY); }
    for (let y = 0; y <= PY; y += 78) { c.moveTo(0, y); c.lineTo(PX, y); }
    c.stroke();
    c.textAlign = 'center';
    c.fillStyle = css('--print-paper');
    c.font = sans(42, 600);
    c.fillText(now.toLocaleDateString('en', { weekday: 'long', month: 'long', day: 'numeric' }), PX / 2, 238);
    c.font = sans(208, 700);
    c.letterSpacing = '-8px';
    c.fillText((time = clock()), PX / 2, 432);
    c.letterSpacing = '0px';
    c.font = mono(28, 700);
    c.fillStyle = css('--print-paper', 0.85);
    c.fillText('RON ARANETA', PX / 2, 528);
    c.font = sans(33, 500);
    c.fillText('Touch one to reach me', PX / 2, 578);
    c.textAlign = 'left';
    rows.forEach((r, i) => {
      c.fillStyle = css('--print-paper', i === on ? 1 : r.href ? 0.93 : 0.62);
      c.beginPath();
      c.roundRect(34, r.y, PX - 68, 190, 42);
      c.fill();
      const { tile, sign } = signs[r.name] ?? signs['Say hello']!;
      c.save();
      c.translate(114, r.y + 95);
      c.fillStyle = tile(c);
      c.beginPath();
      c.roundRect(-52, -52, 104, 104, 25);
      c.fill();
      c.strokeStyle = c.fillStyle = '#fff';
      c.lineCap = c.lineJoin = 'round';
      sign(c);
      c.restore();
      c.fillStyle = css('--b3-black');
      c.font = sans(43, 700);
      c.fillText(r.name, 196, r.y + 66);
      c.font = sans(33, 600);
      c.fillText(r.who, 196, r.y + 109);
      c.font = sans(33, 500);
      c.fillText(r.line, 196, r.y + 153);
      if (r.href) {
        c.strokeStyle = css('--b3-black');
        c.lineWidth = 5;
        c.beginPath();
        c.moveTo(PX - 104, r.y + 76); c.lineTo(PX - 84, r.y + 95); c.lineTo(PX - 104, r.y + 114);
        c.stroke();
      }
    });
    c.fillStyle = css('--print-paper', 0.8);
    c.beginPath();
    c.roundRect(PX / 2 - 130, PY - 34, 260, 9, 5);
    c.fill();
    // The camera's window.
    c.fillStyle = css('--b3-glass');
    c.beginPath();
    c.roundRect(PX / 2 - 118, 34, 236, 66, 33);
    c.fill();
  };
  const clock = (): string => new Date().toLocaleTimeString('en', { hour: 'numeric', minute: '2-digit', hour12: false });
  const [w, h] = [W - 0.13, H - 0.13];
  const map = picture(PX, PY, paint, true, true);
  const again = (): void => {
    paint((map.image as HTMLCanvasElement).getContext('2d')!);
    map.needsUpdate = true;
    wake();
  };
  const face = new MeshStandardMaterial({ color: 0x050506, roughness: 0.16, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: 0 });
  const screen = own(put(plate(box(w, h, 0.21), w, h, 24), face, 0, T + 0.0175));
  screen.castShadow = false;
  root.add(screen);
  fuse(root);
  const row = (x: number, y: number): number => rows.findIndex((r) => r.href && x > 0.04 && x < 0.96 && (1 - y) * PY > r.y && (1 - y) * PY < r.y + 190);
  return {
    root,
    screen,
    lit: (k) => void (face.emissiveIntensity = 0.84 * k),
    wake: () => void (clock() !== time && again()),
    over(at) {
      const i = at ? row(at.x, at.y) : -1;
      if (i !== on) {
        on = i;
        again();
      }
      return i >= 0;
    },
    press: (x, y) => rows[row(x, y)]?.href ?? null,
  };
}

/** What the owner works with, on a slip of grid paper. */
export function buildTools(all: readonly (readonly [string, readonly string[]])[]): Group {
  const root = new Group();
  const [W, T, H] = THINGS.tools.size as [number, number, number];
  const edge = box(W, H, 0.02);
  const tone = 0.86;
  const face = new MeshStandardMaterial({ roughness: 0.92, side: DoubleSide, map: picture(900, 1800, (c, w, h) => {
    c.fillStyle = css('--print-paper');
    c.fillRect(0, 0, w, h);
    c.strokeStyle = css('--print-ground', 0.13);
    c.lineWidth = 2;
    c.beginPath();
    for (let x = 0; x <= w; x += 45) { c.moveTo(x, 0); c.lineTo(x, h); }
    for (let y = 0; y <= h; y += 45) { c.moveTo(0, y); c.lineTo(w, y); }
    c.stroke();
    c.fillStyle = css('--print-ground');
    c.font = sans(142, 700);
    c.letterSpacing = '-5px';
    c.fillText('Tools', 66, 184);
    c.letterSpacing = '0px';
    c.fillRect(66, 222, w - 132, 7);
    let y = 306;
    for (const [name, list] of all) {
      c.fillStyle = css('--print-ground', 0.8);
      c.font = mono(38, 700);
      c.fillText(name, 66, y);
      c.fillStyle = css('--print-ground');
      c.font = sans(74, 600);
      for (const one of list) c.fillText(one, 66, (y += 90));
      y += 112;
    }
  }) });
  face.color.setScalar(tone);
  const o = put(plate(edge, W, H), face, 0, T);
  root.add(o);
  return root;
}
