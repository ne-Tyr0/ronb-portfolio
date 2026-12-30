// The phone, and the list it lies on. The phone is the owner's own: an iPhone 13 mini in Midnight, under a cracked screen
// protector. Picked up, it lights on its lock screen: the time, tall and of glass, behind the tree of the wallpaper
// (scripts/wallpaper.mjs), and a note for each way to reach the owner. The list is what they work with.
import { DoubleSide, Group, type Mesh, MeshStandardMaterial } from 'three';
import { THINGS } from './layout.js';
import wallBack from '../../assets/bench/wall-back.webp?url';
import wallFront from '../../assets/bench/wall-front.webp?url';
import { box, css, fuse, own, picture, plate, put, rng, slab, stuff } from './make';
import { mono, type Channel, sans } from './print';

type C = CanvasRenderingContext2D;
export interface Handset {
  root: Group;
  screen: Mesh;
  /** Lit, or dark: 0 to 1. */
  lit(k: number): void;
  /** Whether it is on while it lies there, less bright. */
  rest(on: boolean): void;
  /** Its clock is right again. */
  wake(): void;
  /** The pointer is on it here (0 to 1, from the left and from the foot), or gone; whether there is something to press. */
  over(at: { x: number; y: number } | null): boolean;
  press(x: number, y: number): string | null;
}
/** The screen is drawn as the phone counts it, and kept a little smaller. */
const [PX, PY, FINE] = [1080, 2340, 900 / 1080];
/** Its glass: 5.4 inches across the corners. */
export const GLASS = { w: 1.152, h: 2.497 };
/** The notes: how high the first stands, how high each is, and from one to the next. */
const NOTE = { top: 1338, high: 190, step: 204 };
/** Where they are, for a screen too low to show the whole phone: their middle under its own, and half their height. */
export const NOTES = { down: ((NOTE.top + NOTE.step * 2 - PY / 2) / PY) * GLASS.h, half: ((NOTE.step * 2 + 30) / PY) * GLASS.h };
/** The clock's tall figures, as strokes in a box 100 wide and 300 high. */
const FIGURES = [
  'M50 0C80 0 100 22 100 54V246C100 278 80 300 50 300C20 300 0 278 0 246V54C0 22 20 0 50 0Z',
  'M20 48L74 4V300',
  'M2 84V54C2 22 20 0 50 0C80 0 98 22 98 54C98 110 60 180 4 300H100',
  'M2 74V54C2 22 20 0 50 0C80 0 98 22 98 54V92C98 124 80 142 44 142C80 142 100 162 100 196V246C100 278 80 300 50 300C20 300 0 278 0 246V226',
  'M72 0L0 212H100M76 132V300',
  'M94 0H12L6 136C16 122 32 114 52 114C82 114 100 136 100 168V246C100 278 80 300 50 300C20 300 0 278 0 246V230',
  'M96 72V54C96 22 80 0 50 0C20 0 0 22 0 54V246C0 278 20 300 50 300C80 300 100 278 100 246V182C100 150 82 130 50 130C20 130 0 150 0 182',
  'M0 0H100C70 90 44 190 34 300',
  'M50 0C80 0 96 20 96 48V92C96 122 80 140 50 140C20 140 4 122 4 92V48C4 20 20 0 50 0ZM50 140C82 140 100 160 100 194V246C100 280 80 300 50 300C20 300 0 280 0 246V194C0 160 18 140 50 140Z',
  'M4 228V246C4 278 20 300 50 300C80 300 100 278 100 246V54C100 22 80 0 50 0C20 0 0 22 0 54V118C0 150 18 170 50 170C80 170 100 150 100 118',
];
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
  // ---- Its case: a flat band of Midnight aluminium between two sheets of glass, a hair of plastic where the aerials need it.
  const frame = stuff('--b3-midnight', 0.42, 0.55);
  const black = stuff('--b3-black', 0.1);
  root.add(put(slab(box(W, H, 0.2), T - 0.008, 0.012, 24), frame), put(slab(box(W - 0.022, H - 0.022, 0.19), 0.02, 0.008, 24), black, 0, T - 0.02));
  const mid = T / 2 - 0.004;
  const key = (side: number, z: number, long: number, out = 0.012): void => void root.add(put(slab(box(0.03, long, 0.012), 0.055, 0.008), frame, side * (W / 2 - 0.015 + out), mid - 0.0275, z));
  key(-1, -0.845, 0.11, 0.006);
  key(-1, -0.6, 0.2);
  key(-1, -0.34, 0.2);
  key(1, -0.53, 0.36);
  const seam = stuff('--b3-midnight', 0.8, 0);
  seam.color.multiplyScalar(0.45);
  for (const s of [-1, 1]) for (const e of [-1, 1]) root.add(put(slab(box(0.004, 0.022, 0), T - 0.03, 0), seam, s * (W / 2 - 0.001), 0.011, e * (H / 2 - 0.235)));
  // Its foot: the plug's place, and the holes for its sound.
  const foot = H / 2 - 0.004;
  root.add(put(slab(box(0.165, 0.012, 0), 0.04, 0), black, 0, mid - 0.02, foot));
  for (const s of [-1, 1]) for (let i = 0; i < 5; i++) root.add(put(slab(box(0.026, 0.012, 0), 0.026, 0), black, s * (0.19 + i * 0.048), mid - 0.013, foot));

  // ---- Its screen.
  const rows = channels.map((c, i) => ({ ...c, y: NOTE.top + i * NOTE.step }));
  let on = -1;
  let time = '';
  const layers = [wallBack, wallFront].map((src) => Object.assign(new Image(), { src }));
  const [sky, tree] = layers as [HTMLImageElement, HTMLImageElement];
  const there = (i: HTMLImageElement): boolean => i.complete && i.naturalWidth > 0;
  /** The wallpaper out of focus, as the notes' glass shows it. */
  let haze: HTMLCanvasElement | null = null;
  const behind = (c: C): void => {
    if (there(sky)) c.drawImage(sky, 0, 0, PX, PY);
    else {
      c.fillStyle = css('--b3-midnight');
      c.fillRect(0, 0, PX, PY);
    }
  };
  const before = (c: C): void => void (there(tree) && c.drawImage(tree, 0, 720, 540, 1620));
  const figures = (c: C, text: string): void => {
    // Each figure is a tube of glass: a clear body that takes the light of the sky, a bright rim, a darker one on the far side.
    const [wide, tall, gap, thick] = [146, 520, 88, 50];
    const all = [...text];
    const long = all.reduce((w, ch) => w + (ch === ':' ? 34 : wide), 0) + gap * (all.length - 1);
    let x = (PX - long) / 2;
    const body = new Path2D();
    const dots = new Path2D();
    for (const ch of all) {
      if (ch === ':') for (const y of [150, 372]) { dots.moveTo(x + 17 + 25, y); dots.arc(x + 17, y, 25, 0, 7); }
      else body.addPath(new Path2D(FIGURES[Number(ch)]), new DOMMatrix([wide / 100, 0, 0, tall / 300, x, 0]));
      x += (ch === ':' ? 34 : wide) + gap;
    }
    c.save();
    c.translate(0, 330);
    c.lineCap = 'butt';
    c.lineJoin = 'round';
    const pass = (ink: string | CanvasGradient, w: number, dx = 0, dy = 0): void => {
      c.save();
      c.translate(dx, dy);
      c.strokeStyle = c.fillStyle = ink;
      c.lineWidth = w;
      c.stroke(body);
      c.fill(dots);
      c.restore();
    };
    pass(css('--b3-black', 0.16), thick + 4, 3, 5);
    pass(css('--b3-paint', 0.95), thick + 2, -1.2, -1.6);
    const g = c.createLinearGradient(0, 0, PX, tall);
    g.addColorStop(0, css('--wall-sun'));
    g.addColorStop(0.42, css('--wall-haze'));
    g.addColorStop(1, css('--wall-sky'));
    pass(g, thick);
    const shine = c.createLinearGradient(0, 0, 0, tall);
    shine.addColorStop(0, css('--b3-paint', 0.4));
    shine.addColorStop(0.35, css('--b3-paint', 0));
    shine.addColorStop(1, css('--b3-paint', 0.16));
    pass(shine, thick * 0.55);
    c.restore();
  };
  const paint = (c: C): void => {
    c.save();
    c.scale(FINE, FINE);
    behind(c);
    const white = css('--b3-paint');
    c.textAlign = 'center';
    c.fillStyle = white;
    // Its lock, shut; the day.
    c.beginPath();
    c.roundRect(PX / 2 - 22, 154, 44, 36, 8);
    c.fill();
    c.strokeStyle = white;
    c.lineWidth = 7;
    c.beginPath();
    c.moveTo(PX / 2 - 13, 156);
    c.lineTo(PX / 2 - 13, 143);
    c.arc(PX / 2, 143, 13, Math.PI, 0);
    c.lineTo(PX / 2 + 13, 156);
    c.stroke();
    c.font = sans(70, 700);
    c.fillText(new Date().toLocaleDateString('en', { weekday: 'long', month: 'long', day: 'numeric' }), PX / 2, 270);
    time = clock();
    figures(c, time);
    before(c);
    // To either side of the notch: the hour, then its signal, its wireless and how full it is.
    c.font = sans(45, 700);
    c.fillText(time, 158, 88);
    for (let i = 0; i < 4; i++) { c.beginPath(); c.roundRect(838 + i * 15, 88 - 12 - i * 7, 10, 12 + i * 7, 3); c.fill(); }
    c.lineWidth = 7;
    for (const r of [13, 25]) { c.beginPath(); c.arc(930, 87, r, -Math.PI * 0.75, -Math.PI * 0.25); c.stroke(); }
    c.beginPath(); c.arc(930, 84, 5, 0, 7); c.fill();
    c.lineWidth = 3;
    c.beginPath(); c.roundRect(966, 58, 60, 29, 9); c.stroke();
    c.beginPath(); c.roundRect(971, 63, 37, 19, 5); c.fill();
    c.beginPath(); c.roundRect(1029, 67, 4, 11, 2); c.fill();

    // ---- The notes, of the same glass.
    if (!haze && there(sky) && there(tree)) {
      haze = document.createElement('canvas');
      [haze.width, haze.height] = [54, 117];
      const h = haze.getContext('2d')!;
      h.scale(54 / PX, 117 / PY);
      h.imageSmoothingQuality = 'high';
      behind(h);
      before(h);
    }
    rows.forEach((r, i) => {
      c.save();
      c.beginPath();
      c.roundRect(36, r.y, PX - 72, NOTE.high, 52);
      c.clip();
      c.imageSmoothingQuality = 'high';
      if (haze) c.drawImage(haze, 0, 0, PX, PY);
      c.fillStyle = css('--wall-note', i === on ? 0.98 : r.href ? 0.88 : 0.62);
      c.fillRect(0, r.y, PX, NOTE.high);
      c.lineWidth = 4;
      c.strokeStyle = css('--b3-paint', 0.6);
      c.beginPath();
      c.roundRect(36, r.y, PX - 72, NOTE.high, 52);
      c.stroke();
      c.restore();
      const { tile, sign } = signs[r.name] ?? signs['Say hello']!;
      c.save();
      c.translate(130, r.y + NOTE.high / 2);
      c.scale(1.16, 1.16);
      c.fillStyle = tile(c);
      c.beginPath();
      c.roundRect(-52, -52, 104, 104, 25);
      c.fill();
      c.strokeStyle = c.fillStyle = '#fff';
      c.lineCap = c.lineJoin = 'round';
      sign(c);
      c.restore();
      c.textAlign = 'left';
      c.fillStyle = css('--b3-black');
      c.font = sans(62, 700);
      c.fillText(r.name, 222, r.y + 82);
      const far = c.measureText(r.name).width;
      c.font = sans(50, 500);
      c.fillStyle = css('--b3-black', 0.88);
      c.fillText(r.who, 222 + far + 22, r.y + 82);
      c.fillText(r.line, 222, r.y + 146);
      if (r.href) {
        c.strokeStyle = css('--b3-black');
        c.lineWidth = 6;
        c.lineCap = 'round';
        c.beginPath();
        c.moveTo(PX - 104, r.y + 72); c.lineTo(PX - 81, r.y + 95); c.lineTo(PX - 104, r.y + 118);
        c.stroke();
      }
    });
    // A torch and a camera, and the bar it is swept up by.
    for (const s of [-1, 1]) {
      c.save();
      c.translate(PX / 2 + s * 396, 2226);
      c.fillStyle = css('--b3-black', 0.42);
      c.beginPath(); c.arc(0, 0, 66, 0, 7); c.fill();
      c.strokeStyle = css('--b3-paint', 0.4);
      c.lineWidth = 2.5;
      c.stroke();
      c.fillStyle = white;
      c.beginPath();
      if (s < 0) { c.roundRect(-15, -34, 30, 9, 3); c.moveTo(-15, -21); c.lineTo(15, -21); c.lineTo(9, -6); c.lineTo(9, 34); c.lineTo(-9, 34); c.lineTo(-9, -6); c.closePath(); }
      else { c.roundRect(-32, -20, 64, 45, 10); c.roundRect(-13, -29, 26, 14, 5); }
      c.fill();
      c.fillStyle = css('--b3-black', 0.85);
      c.beginPath(); c.arc(0, s < 0 ? 4 : 2, s < 0 ? 4 : 14, 0, 7); c.fill();
      if (s > 0) { c.fillStyle = white; c.beginPath(); c.arc(0, 2, 7, 0, 7); c.fill(); }
      c.restore();
    }
    c.fillStyle = css('--b3-paint', 0.95);
    c.beginPath();
    c.roundRect(PX / 2 - 193, PY - 38, 386, 14, 7);
    c.fill();
    // The notch, with the speaker and the camera in it.
    c.fillStyle = css('--b3-rubber');
    c.beginPath();
    c.moveTo(PX / 2 - 246, -2);
    c.quadraticCurveTo(PX / 2 - 226, 0, PX / 2 - 226, 20);
    c.lineTo(PX / 2 - 226, 44);
    c.quadraticCurveTo(PX / 2 - 226, 96, PX / 2 - 174, 96);
    c.lineTo(PX / 2 + 174, 96);
    c.quadraticCurveTo(PX / 2 + 226, 96, PX / 2 + 226, 44);
    c.lineTo(PX / 2 + 226, 20);
    c.quadraticCurveTo(PX / 2 + 226, 0, PX / 2 + 246, -2);
    c.fill();
    c.fillStyle = css('--b3-dark');
    c.beginPath(); c.roundRect(PX / 2 - 70, 14, 140, 11, 5); c.fill();
    c.fillStyle = css('--b3-midnight');
    c.beginPath(); c.arc(PX / 2 - 118, 50, 15, 0, 7); c.fill();
    c.restore();
  };
  const clock = (): string => new Date().toLocaleTimeString('en', { hour: 'numeric', minute: '2-digit', hour12: false });
  const { w, h } = GLASS;
  const map = picture(PX * FINE, PY * FINE, paint, true, true);
  const again = (): void => {
    paint((map.image as HTMLCanvasElement).getContext('2d')!);
    map.needsUpdate = true;
    wake();
  };
  for (const l of layers) l.addEventListener('load', again);
  const face = new MeshStandardMaterial({ color: 0x050506, roughness: 0.16, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: 0 });
  const screen = own(put(plate(box(w, h, 0.135), w, h, 24), face, 0, T + 0.003));
  screen.castShadow = false;
  root.add(screen);

  // ---- The screen protector: a sheet of its own, short of the glass's edge, that took the blow so the glass did not. It was struck
  // by the top right corner: long cracks run from there, shorter ones cross them, and a chip is gone.
  const [gw, gh] = [W - 0.075, H - 0.075];
  const cracks = (c: C, w: number, h: number): void => {
    const r = rng(5);
    const u = w / 1000;
    c.lineJoin = c.lineCap = 'round';
    // Its edge, a line of light all round.
    c.strokeStyle = css('--b3-paint', 0.34);
    c.lineWidth = 3 * u;
    c.beginPath();
    c.roundRect(2 * u, 2 * u, w - 4 * u, h - 4 * u, 138 * u);
    c.stroke();
    const [ox, oy] = [w * 0.905, h * 0.155];
    const stroke = (pts: [number, number][], wide: number, k: number): void => {
      // A break shows as a bright line with a dark one beside it.
      for (const [ink, dx, w2] of [[css('--b3-black', k * 0.7), 2.4 * u, wide * 1.3], [css('--b3-paint', k), 0, wide]] as const) {
        c.strokeStyle = ink;
        for (let i = 1; i < pts.length; i++) {
          const thin = 1 - (i / pts.length) * 0.65;
          c.lineWidth = w2 * u * thin;
          c.beginPath();
          c.moveTo(pts[i - 1]![0] + dx, pts[i - 1]![1] + dx);
          c.lineTo(pts[i]![0] + dx, pts[i]![1] + dx);
          c.stroke();
        }
      }
    };
    const run = (x: number, y: number, a: number, long: number): [number, number][] => {
      const pts: [number, number][] = [[x, y]];
      let done = 0;
      while (done < long) {
        const step = (26 + r() * 74) * u;
        a += (r() - 0.5) * 0.34;
        x += Math.cos(a) * step;
        y += Math.sin(a) * step;
        done += step;
        pts.push([x, y]);
      }
      return pts;
    };
    const rays = ([[2.02, 1.5], [2.5, 1.02], [2.86, 0.62], [3.42, 0.5], [4.1, 0.3], [1.62, 0.78], [1.2, 0.22], [5.4, 0.14], [0.2, 0.12]] as const).map(([a, long]) => run(ox, oy, a, long * w));
    rays.forEach((p, i) => {
      stroke(p, i < 2 ? 3 : 2.2, i < 2 ? 0.66 : 0.5);
      if (i < 4) { const at = p[Math.floor(p.length * (0.35 + r() * 0.3))]!; stroke(run(at[0], at[1], 1.9 + r() * 1.3, w * (0.16 + r() * 0.24)), 1.7, 0.42); }
    });
    // Rings between the rays, close to the blow.
    for (const far of [42, 78, 132]) for (let i = 0; i < 24; i++) {
      if (r() < 0.45 + far / 400) continue;
      const [a, b] = [(i / 24) * 6.283, ((i + 1) / 24) * 6.283];
      const [m, n] = [far * u * (0.8 + r() * 0.4), far * u * (0.8 + r() * 0.4)];
      stroke([[ox + Math.cos(a) * m, oy + Math.sin(a) * m], [ox + Math.cos(b) * n, oy + Math.sin(b) * n]], 1.7, 0.5);
    }
    // White where it is crushed.
    for (let i = 0; i < 46; i++) {
      const [a, d] = [r() * 6.283, r() ** 2 * 46 * u];
      c.fillStyle = css('--b3-paint', 0.25 + r() * 0.5);
      c.beginPath();
      const [x, y, z] = [ox + Math.cos(a) * d, oy + Math.sin(a) * d, (2 + r() * 7) * u];
      c.moveTo(x, y); c.lineTo(x + z, y + z * 0.4); c.lineTo(x + z * 0.3, y + z);
      c.fill();
    }
    // One more, on its own, from the lower left corner.
    stroke(run(w * 0.012, h * 0.865, 0.72, w * 0.42), 2.2, 0.46);
  };
  const film = new MeshStandardMaterial({ map: picture(900, Math.round((900 * gh) / gw), cracks), transparent: true, depthWrite: false, roughness: 0.3, polygonOffset: true, polygonOffsetFactor: -2 });
  const guard = own(put(plate(box(gw, gh, 0.165), gw, gh, 24), film, 0, T + 0.0095));
  guard.castShadow = false;
  guard.renderOrder = 2;
  guard.raycast = () => {};
  root.add(guard);
  fuse(root);
  let [up, asleep] = [0, 0];
  const row = (x: number, y: number): number => rows.findIndex((r) => r.href && x > 0.04 && x < 0.96 && (1 - y) * PY > r.y && (1 - y) * PY < r.y + NOTE.high);
  return {
    root,
    screen,
    lit: (k) => void (face.emissiveIntensity = Math.max(0.84 * (up = k), asleep)),
    rest: (on) => void (face.emissiveIntensity = Math.max(0.84 * up, (asleep = on ? 0.5 : 0))),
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
