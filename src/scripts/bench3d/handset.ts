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
/** A small sign for each: its own drawing, not the company's. */
const signs: Record<string, (c: C) => void> = {
  GitHub(c) {
    c.beginPath();
    c.moveTo(-10, -13); c.lineTo(-23, 0); c.lineTo(-10, 13);
    c.moveTo(10, -13); c.lineTo(23, 0); c.lineTo(10, 13);
    c.stroke();
  },
  LinkedIn(c) {
    c.beginPath();
    c.arc(-9, -9, 7, 0, 7);
    c.moveTo(-22, 17);
    c.quadraticCurveTo(-21, 3, -9, 3);
    c.quadraticCurveTo(3, 3, 4, 17);
    c.moveTo(16, -8); c.lineTo(16, 12);
    c.moveTo(6, 2); c.lineTo(26, 2);
    c.stroke();
  },
  Instagram(c) {
    c.beginPath();
    c.roundRect(-20, -20, 40, 40, 11);
    c.moveTo(9, 0);
    c.arc(0, 0, 9, 0, 7);
    c.stroke();
    c.beginPath();
    c.arc(12, -12, 2.6, 0, 7);
    c.fill();
  },
  'Say hello'(c) {
    c.beginPath();
    c.roundRect(-23, -16, 46, 32, 5);
    c.moveTo(-21, -13); c.lineTo(0, 4); c.lineTo(21, -13);
    c.stroke();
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
      c.fillStyle = css('--print-ground');
      c.beginPath();
      c.roundRect(62, r.y + 43, 104, 104, 26);
      c.fill();
      c.save();
      c.translate(114, r.y + 95);
      c.scale(1.3, 1.3);
      c.strokeStyle = c.fillStyle = css('--print-paper');
      c.lineWidth = 4;
      c.lineCap = c.lineJoin = 'round';
      signs[r.name]?.(c);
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
