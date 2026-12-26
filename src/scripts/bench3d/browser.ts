// What is on the laptop's screen: Windows, and on it a browser with one project a tab. The desktop and the window's frame are
// one picture, the page another, long one that is only moved to scroll; a film runs in its place on the page. It is drawn at
// the size it will be read at: on a phone the window fills the screen and its page is a narrow one with larger words.
import { type CanvasTexture, Mesh, MeshBasicMaterial, MeshStandardMaterial, SRGBColorSpace, type Texture, TextureLoader, Vector4, VideoTexture } from 'three';
import ronMark from '../../assets/ta-mark.svg?raw';
import ronsoleIcon from '../../assets/ronsole/favicon.svg?raw';
import { logo as abante } from '../../lib/abante';
import { url } from '../../lib/url';
import { box, css, own, picture, plate, put } from './make';
import { SCREEN } from './moves.js';
import { mono, sans, type Site, write } from './print';

type C = CanvasRenderingContext2D;
/** Glass that is read through: the window hardly shows in it. */
export const HUSH = `#include <lights_fragment_end>
reflectedLight.directSpecular *= 0.12;
reflectedLight.indirectSpecular *= 0.12;`;
/** What pressing the window's cross gives back. */
export const SHUT = '#shut';
interface Spot { x: number; y: number; w: number; h: number; href?: string; tab?: number }
export interface Browser {
  screen: Mesh;
  /** Drawn for a screen this many dots across, to be read. */
  fit(across: number): void;
  show(i: number): void;
  tab(): number;
  /** Moves the page, by this share of what is seen of it. */
  scroll(by: number): void;
  /** The pointer is here (0 to 1, from the left and from the foot), or gone; whether there is something to press. */
  over(at: { x: number; y: number } | null): boolean;
  /** Pressed here: a tab turns; an address is given back to be opened. */
  press(x: number, y: number): string | null;
  /** Lit, or dark: 0 to 1. */
  lit(k: number): void;
  on(go: boolean): void;
  tick(dt: number): boolean;
}
const FILMS: Record<string, number> = { 'abante-minds': 480 / 1018, 'ronsole-site': 1280 / 626 };
/** The system's own letters where it has them. */
const ui = (px: number, w = 400): string => `${w} ${px}px 'Segoe UI Variable Text', 'Segoe UI', system-ui, sans-serif`;
interface Skin { ground: string; ink: string; soft: string; line: string; press: string; on: string }
const skins: Record<string, Skin> = {
  'abante-minds': { ground: '--am-ground', ink: '--am-ink', soft: '--am-soft', line: '--am-side', press: '--am-blue', on: '--am-paper' },
  orbit: { ground: '--print-ground', ink: '--print-paper', soft: '--print-muted', line: '--print-muted', press: '--print-paper', on: '--print-ground' },
  'ronsole-site': { ground: '--ron-ground', ink: '--ron-ink', soft: '--ron-soft', line: '--ron-soft', press: '--ron-ink', on: '--ron-ground' },
};
const icon = [...ronsoleIcon.matchAll(/ d="([^"]+)"[^>]*stroke="([^"]+)" stroke-width="([^"]+)"/g)].map((m) => [m[1]!, m[2]!, Number(m[3])] as const);
const paths = (raw: string): string[] => [...raw.matchAll(/\sd="([^"]+)"/g)].map((m) => m[1]!);
/** Each project's own icon, as its own page has it, in a square of this side. ORBIT runs in a terminal and has none: its orbit. */
function mark(c: C, id: string, x: number, y: number, side: number, ink: string): void {
  c.save();
  c.translate(x, y);
  if (id === 'abante-minds') {
    c.scale(side / 440, side / 440);
    c.translate(-36, -36);
    for (const [n, d] of abante) { c.fillStyle = css(n === 'arrow' ? '--am-orange' : '--am-blue'); c.fill(new Path2D(d)); }
  } else if (id === 'orbit') {
    c.strokeStyle = c.fillStyle = ink;
    c.lineWidth = side * 0.07;
    c.beginPath();
    c.arc(side / 2, side / 2, side * 0.17, 0, 7);
    c.fill();
    c.beginPath();
    c.ellipse(side / 2, side / 2, side * 0.46, side * 0.24, -0.5, 0, 7);
    c.stroke();
  } else {
    // Its viewBox: -12.4 -0.9 73.4 73.4. A pale edge, then the letter with its line.
    c.scale(side / 73.4, side / 73.4);
    c.translate(12.4, 0.9);
    c.lineJoin = 'round';
    for (const [d, line, wide] of icon) {
      const p = new Path2D(d);
      c.fillStyle = '#fff';
      c.strokeStyle = line;
      c.lineWidth = wide;
      c.fill(p);
      c.stroke(p);
    }
  }
  c.restore();
}
/** ORBIT, drawn: too slow, too fast, and just right. */
function orbits(c: C, x: number, y: number, side: number): void {
  c.save();
  c.translate(x + side / 2, y + side / 2);
  const r = side * 0.13;
  c.strokeStyle = css('--print-paper', 0.13);
  c.lineWidth = 1;
  for (let i = -4; i <= 4; i++) {
    c.beginPath();
    c.moveTo((i * side) / 8.2, -side / 2);
    c.lineTo((i * side) / 8.2, side / 2);
    c.moveTo(-side / 2, (i * side) / 8.2);
    c.lineTo(side / 2, (i * side) / 8.2);
    c.stroke();
  }
  c.strokeStyle = css('--print-paper', 0.6);
  c.lineWidth = 2;
  c.setLineDash([7, 8]);
  // Falls back; gets away.
  c.beginPath();
  c.ellipse(0, -side * 0.12, side * 0.085, side * 0.2, 0, -Math.PI / 2, Math.PI * 0.33);
  c.stroke();
  c.beginPath();
  c.moveTo(0, -side * 0.32);
  c.quadraticCurveTo(side * 0.36, -side * 0.34, side * 0.5, side * 0.02);
  c.stroke();
  c.setLineDash([]);
  c.strokeStyle = css('--print-paper');
  c.lineWidth = 3;
  c.beginPath();
  c.arc(0, 0, side * 0.32, 0, 7);
  c.stroke();
  c.fillStyle = css('--print-paper');
  c.beginPath();
  c.arc(0, 0, r, 0, 7);
  c.fill();
  // The craft, on its way round.
  c.rotate(-0.55);
  c.translate(side * 0.32, 0);
  c.fillStyle = css('--print-ground');
  c.strokeStyle = css('--print-paper');
  c.beginPath();
  c.moveTo(0, -17);
  c.lineTo(11, 13);
  c.lineTo(0, 7);
  c.lineTo(-11, 13);
  c.closePath();
  c.fill();
  c.stroke();
  c.restore();
}

export function buildBrowser(sites: readonly Site[], wake: () => void): Browser {
  // ---- The size it is drawn for.
  let W = 1240;
  let dots = 2048;
  const H = (): number => (W * SCREEN.h) / SCREEN.w;
  const wide = (): boolean => W > 800;
  /** The taskbar; the window's place over it; in the window, its tabs and its address. */
  const foot = (): number => (wide() ? 46 : 34);
  const win = (): { x: number; y: number; w: number; h: number } => (wide() ? { x: 112, y: 26, w: W - 148, h: H() - 46 - 48 } : { x: 0, y: 0, w: W, h: H() - 34 });
  const bars = (): [number, number] => (wide() ? [42, 42] : [46, 0]);
  /** The page's own width, and how much of it is seen at once. */
  const PW = (): number => win().w;
  const view = (): number => win().h - bars()[0] - bars()[1];

  const clock = (): string => new Date().toLocaleTimeString('en', { hour: 'numeric', minute: '2-digit' });
  let time = '';
  let now = 0;
  let spots: Spot[] = [];
  let tabs: Spot[] = [];
  let long = 1;
  /** A wallpaper of the bench's own: broad folds of the mat's blue, turned about one point. */
  const wallpaper = (c: C): void => {
    const h = H();
    const g = c.createLinearGradient(0, 0, W * 0.4, h);
    g.addColorStop(0, css('--b3-mat'));
    g.addColorStop(1, css('--b3-glass'));
    c.fillStyle = g;
    c.fillRect(0, 0, W, h);
    c.save();
    c.translate(W * 0.5, h * 1.02);
    for (let i = 0; i < 15; i++) {
      c.save();
      c.rotate(-1.62 + i * 0.232);
      const l = h * (1.18 + 0.16 * Math.sin(i * 2.1));
      const fold = c.createLinearGradient(-l * 0.16, 0, l * 0.2, 0);
      fold.addColorStop(0, css('--b3-mat'));
      fold.addColorStop(0.42, css('--print-raised'));
      fold.addColorStop(0.62, css('--b3-cord'));
      fold.addColorStop(0.7, css('--b3-fill'));
      fold.addColorStop(0.74, css('--print-ground'));
      fold.addColorStop(1, css('--b3-mat'));
      c.fillStyle = fold;
      c.shadowColor = 'rgb(0 0 0 / 0.55)';
      c.shadowBlur = 34;
      c.beginPath();
      c.moveTo(0, 0);
      c.bezierCurveTo(-l * 0.3, -l * 0.34, -l * 0.2, -l * 0.86, l * 0.03, -l);
      c.bezierCurveTo(l * 0.24, -l * 0.84, l * 0.2, -l * 0.3, 0, 0);
      c.fill();
      c.restore();
    }
    c.restore();
  };
  /** The system's small drawings, each round its own middle, 24 across. */
  const sign = (c: C, what: string, x: number, y: number, k = 1): void => {
    c.save();
    c.translate(x, y);
    c.scale(k, k);
    c.lineWidth = 1.6;
    c.lineCap = c.lineJoin = 'round';
    c.beginPath();
    const at = (...p: number[]): void => { for (let i = 0; i < p.length; i += 2) i ? c.lineTo(p[i]!, p[i + 1]!) : c.moveTo(p[i]!, p[i + 1]!); };
    if (what === 'start') {
      const g = c.createLinearGradient(-11, -11, 11, 11);
      g.addColorStop(0, css('--win-sky'));
      g.addColorStop(1, css('--win-blue'));
      c.fillStyle = g;
      for (const a of [0, 1]) for (const b of [0, 1]) c.fillRect(-11 + a * 11.6, -11 + b * 11.6, 10.4, 10.4);
    } else if (what === 'files') {
      c.fillStyle = css('--win-amber');
      c.roundRect(-12, -9, 24, 18, 2.5);
      c.fill();
      c.beginPath();
      c.fillStyle = css('--win-yellow');
      c.roundRect(-12, -5, 24, 14, 2.5);
      c.fill();
      c.beginPath();
      c.fillStyle = css('--win-blue');
      c.roundRect(-6, 3, 12, 6, [2, 2, 0, 0]);
      c.fill();
    } else if (what === 'web') {
      const g = c.createLinearGradient(-10, -10, 10, 10);
      g.addColorStop(0, css('--win-sky'));
      g.addColorStop(1, css('--win-blue'));
      c.fillStyle = g;
      c.arc(0, 0, 11.5, 0, 7);
      c.fill();
      c.strokeStyle = '#fff';
      c.lineWidth = 1.4;
      c.beginPath();
      c.arc(0, 0, 8, 0, 7);
      c.moveTo(-8, 0); c.lineTo(8, 0);
      c.ellipse(0, 0, 3.6, 8, 0, 0, 7);
      c.stroke();
    } else if (what === 'shell') {
      c.fillStyle = css('--b3-black');
      c.strokeStyle = css('--b3-grey');
      c.roundRect(-12, -10, 24, 20, 3);
      c.fill();
      c.stroke();
      c.beginPath();
      c.strokeStyle = '#fff';
      at(-7, -4, -3, 0, -7, 4);
      c.moveTo(0, 5); c.lineTo(6, 5);
      c.stroke();
    } else if (what === 'bin') {
      c.fillStyle = css('--b3-fill', 0.9);
      at(-9, -9, 9, -9, 6.5, 12, -6.5, 12);
      c.closePath();
      c.fill();
      c.beginPath();
      c.strokeStyle = css('--win-blue');
      c.lineWidth = 2;
      c.arc(0, 2, 4, 0.4, 5.4);
      c.stroke();
    } else {
      if (what === 'back') { at(5, 0, -5, 0); at(-1, -4.5, -5.5, 0, -1, 4.5); }
      if (what === 'on') { at(-5, 0, 5, 0); at(1, -4.5, 5.5, 0, 1, 4.5); }
      if (what === 'again') { c.arc(0, 0, 5.4, -0.6, 4.7); at(5.6, -6.4, 5.2, -2.4, 1.4, -2.9); }
      if (what === 'lock') { c.roundRect(-4, -1, 8, 6.4, 1.4); c.moveTo(-2.4, -1); c.lineTo(-2.4, -3); c.arc(0, -3, 2.4, Math.PI, 0); c.lineTo(2.4, -1); }
      if (what === 'star') for (let i = 0; i <= 10; i++) { const [a, q] = [i * 0.6283 - 1.5708, i % 2 ? 2.7 : 6.2]; i ? c.lineTo(Math.cos(a) * q, Math.sin(a) * q) : c.moveTo(Math.cos(a) * q, Math.sin(a) * q); }
      if (what === 'more') for (const i of [-1, 0, 1]) { c.moveTo(0.5, i * 4.6); c.arc(0, i * 4.6, 0.7, 0, 7); }
      if (what === 'plus') { at(-5, 0, 5, 0); at(0, -5, 0, 5); }
      if (what === 'small') at(-5, 0, 5, 0);
      if (what === 'large') c.roundRect(-4.6, -4.6, 9.2, 9.2, 1.6);
      if (what === 'shut') { at(-4.6, -4.6, 4.6, 4.6); at(4.6, -4.6, -4.6, 4.6); }
      if (what === 'find') { c.arc(-1.4, -1.4, 5, 0, 7); at(2.4, 2.4, 6.4, 6.4); }
      if (what === 'up') at(-4.4, 2.2, 0, -2.2, 4.4, 2.2);
      if (what === 'wifi') { for (const q of [4, 8, 12]) { c.moveTo(Math.cos(-2.3) * q, 6 + Math.sin(-2.3) * q); c.arc(0, 6, q, -2.3, -0.84); } c.moveTo(0.6, 6); c.arc(0, 6, 0.6, 0, 7); }
      if (what === 'sound') { at(-8, -2.4, -5, -2.4, -1.4, -6, -1.4, 6, -5, 2.4, -8, 2.4); c.closePath(); c.moveTo(3.4, -3); c.arc(0, 0, 4.5, -0.7, 0.7); c.moveTo(6.6, -5.4); c.arc(0, 0, 8.4, -0.7, 0.7); }
      if (what === 'power') { c.roundRect(-9, -4.4, 16, 8.8, 2.2); at(9.4, -1.6, 9.4, 1.6); }
      if (what === 'bell') { at(-6, 4, -4.6, 1.6, -4.6, -1.6); c.arc(0, -1.6, 4.6, Math.PI, 0); at(4.6, -1.6, 4.6, 1.6, 6, 4, -6, 4); at(-1.8, 6.6, 1.8, 6.6); }
      c.stroke();
      if (what === 'power') c.fillRect(-7, -2.4, 10, 4.8);
    }
    c.restore();
  };
  const frame = (): CanvasTexture => picture(dots, Math.round((dots * SCREEN.h) / SCREEN.w), (c, across) => {
    c.scale(across / W, across / W);
    const h = H();
    const { x, y, w, h: tall } = win();
    const [a, b] = bars();
    const white = css('--b3-paint');
    wallpaper(c);
    tabs = [];
    // ---- The desktop: the same three, to open from here too.
    if (wide()) [['bin', 'Recycle Bin'], ...sites.map((s) => [s.id, s.name])].forEach(([id, name], i) => {
      const [mx, my] = [x / 2, 52 + i * 104];
      if (id === 'bin') sign(c, 'bin', mx, my, 1.75);
      else {
        c.fillStyle = css('--b3-dark');
        c.beginPath();
        c.roundRect(mx - 24, my - 24, 48, 48, 10);
        c.fill();
        mark(c, id!, mx - 17, my - 17, 34, white);
        tabs.push({ x: 8, y: my - 34, w: x - 16, h: 92, tab: i - 1 });
      }
      c.textAlign = 'center';
      c.fillStyle = '#fff';
      c.shadowColor = 'rgb(0 0 0 / 0.9)';
      c.shadowBlur = 5;
      c.font = ui(14);
      c.fillText(name!, mx, my + 46);
      c.shadowColor = 'transparent';
      c.shadowBlur = 0;
      c.textAlign = 'left';
    });
    // ---- The window.
    if (wide()) {
      c.save();
      c.shadowColor = 'rgb(0 0 0 / 0.6)';
      c.shadowBlur = 60;
      c.shadowOffsetY = 26;
      c.fillStyle = css('--win-bar');
      c.beginPath();
      c.roundRect(x, y, w, tall, 9);
      c.fill();
      c.restore();
      c.strokeStyle = css('--b3-grey', 0.55);
      c.lineWidth = 1;
      c.stroke();
    } else {
      c.fillStyle = css('--win-bar');
      c.fillRect(x, y, w, tall);
    }
    const [left, keep] = [x + (wide() ? 10 : 6), wide() ? 190 : 52];
    const each = Math.min(224, (w - keep) / sites.length);
    sites.forEach((s, i) => {
      const tx = left + i * each;
      const on = i === now;
      if (on) {
        // The tab runs into the bar under it.
        const [u, v, r] = [y + 7, y + a, 8];
        c.fillStyle = css('--win-tab');
        c.beginPath();
        c.moveTo(tx - r, v);
        c.quadraticCurveTo(tx, v, tx, v - r);
        c.lineTo(tx, u + r);
        c.quadraticCurveTo(tx, u, tx + r, u);
        c.lineTo(tx + each - 4 - r, u);
        c.quadraticCurveTo(tx + each - 4, u, tx + each - 4, u + r);
        c.lineTo(tx + each - 4, v - r);
        c.quadraticCurveTo(tx + each - 4, v, tx + each - 4 + r, v);
        c.fill();
      } else if (i !== now - 1) {
        c.fillStyle = css('--b3-grey', 0.6);
        c.fillRect(tx + each - 3, y + 17, 1.4, a - 24);
      }
      mark(c, s.id, tx + 11, y + a / 2 - 6, 19, white);
      c.fillStyle = css('--b3-paint', on ? 1 : 0.76);
      c.font = ui(wide() ? 15 : 17, on ? 600 : 400);
      c.fillText(s.name, tx + 38, y + a / 2 + 9);
      if (wide()) {
        c.strokeStyle = css('--b3-paint', on ? 0.9 : 0.6);
        sign(c, 'shut', tx + each - 21, y + a / 2 + 4, 0.82);
      }
      tabs.push({ x: tx, y, w: each, h: a + 2, tab: i });
    });
    c.strokeStyle = white;
    if (wide()) {
      sign(c, 'plus', left + sites.length * each + 16, y + a / 2 + 4);
      sign(c, 'small', x + w - 118, y + 21);
      sign(c, 'large', x + w - 71, y + 21);
    }
    sign(c, 'shut', x + w - (wide() ? 24 : 26), y + 21, wide() ? 1.05 : 1.5);
    tabs.push({ x: x + w - 48, y, w: 48, h: a, href: SHUT });
    if (b) {
      const s = sites[now]!;
      const m = y + a + b / 2;
      c.fillStyle = css('--win-tab');
      c.fillRect(x, y + a, w, b);
      c.fillStyle = css('--win-bar');
      c.beginPath();
      c.roundRect(x + 116, y + a + 5, w - 232, b - 10, 16);
      c.fill();
      c.strokeStyle = css('--b3-paint', 0.85);
      sign(c, 'back', x + 24, m, 1.1);
      sign(c, 'again', x + 92, m, 1.1);
      c.strokeStyle = css('--b3-paint', 0.4);
      sign(c, 'on', x + 58, m, 1.1);
      c.strokeStyle = css('--b3-paint', 0.75);
      sign(c, 'lock', x + 135, m);
      sign(c, 'star', x + w - 138, m, 1.1);
      sign(c, 'more', x + w - 22, m);
      const [host, ...rest] = (s.links[0]?.href.replace(/^https:\/\//, '') ?? s.name).split('/');
      c.font = ui(15.5);
      c.fillStyle = white;
      c.fillText(host!, x + 154, m + 5);
      if (rest.length) {
        const at = x + 154 + c.measureText(host!).width;
        c.fillStyle = css('--b3-paint', 0.7);
        c.fillText(`/${rest.join('/')}`, at, m + 5);
      }
      // Whose browser it is.
      c.fillStyle = css('--print-ground');
      c.beginPath();
      c.arc(x + w - 62, m, 14, 0, 7);
      c.fill();
      c.save();
      c.translate(x + w - 70, m - 8.6);
      c.scale(17 / 512, 17 / 512);
      c.fillStyle = white;
      for (const d of paths(ronMark)) c.fill(new Path2D(d), 'evenodd');
      c.restore();
    }
    // ---- The taskbar.
    const ty = h - foot();
    c.fillStyle = css('--win-bar', 0.93);
    c.fillRect(0, ty, W, foot());
    c.fillStyle = css('--b3-grey', 0.5);
    c.fillRect(0, ty, W, 1);
    const [my, k] = [ty + foot() / 2 + 0.5, wide() ? 1 : 0.76];
    const mid = W / 2;
    const row = wide() ? [['start', -178], ['files', 76], ['web', 124], ['shell', 172]] as const : [['start', -60], ['files', -20], ['web', 20], ['shell', 60]] as const;
    for (const [what, dx] of row) {
      if (what === 'web') {
        // The one that is open.
        c.fillStyle = css('--b3-paint', 0.11);
        c.beginPath();
        c.roundRect(mid + dx - 20 * k, my - 20 * k, 40 * k, 40 * k, 5);
        c.fill();
        c.fillStyle = css('--win-sky');
        c.beginPath();
        c.roundRect(mid + dx - 8 * k, ty + foot() - 5, 16 * k, 3, 1.5);
        c.fill();
      }
      sign(c, what, mid + dx, my, k);
    }
    if (wide()) {
      c.fillStyle = css('--b3-paint', 0.1);
      c.beginPath();
      c.roundRect(mid - 150, my - 16, 192, 32, 16);
      c.fill();
      c.strokeStyle = css('--b3-paint', 0.9);
      sign(c, 'find', mid - 132, my, 0.95);
      c.fillStyle = css('--b3-paint', 0.85);
      c.font = ui(14.5);
      c.fillText('Search', mid - 114, my + 5);
      c.strokeStyle = white;
      ([['up', 252], ['wifi', 214], ['sound', 184], ['power', 152], ['bell', 24]] as const).forEach(([what, r]) => sign(c, what, W - r, what === 'wifi' ? my - 1 : my, what === 'wifi' ? 0.82 : 0.9));
    }
    c.fillStyle = white;
    c.textAlign = 'right';
    c.font = ui(wide() ? 13.5 : 14);
    const right = W - (wide() ? 46 : 12);
    c.fillText(time, right, wide() ? my - 3 : my + 5);
    if (wide()) c.fillText(new Date().toLocaleDateString('en'), right, my + 15);
    c.textAlign = 'left';
  });

  /** The page itself, down from its top; how long it came out. The film's place is left dark, and noted. */
  let film: Spot | null = null;
  const write_ = (c: C, s: Site): number => {
    const k = skins[s.id]!;
    const big = wide();
    const [m, V, W] = [big ? 60 : 30, view(), PW()];
    const ink = (n: keyof Skin, a = 1): string => css(k[n], a);
    spots = [];
    film = null;
    c.textAlign = 'left';
    c.textBaseline = 'alphabetic';
    const col = big ? 480 : W - m * 2;
    let y = 0;
    const links = (x: number, y: number, right = 0): void => s.links.forEach((l, i) => {
      c.font = sans(19, 600);
      const w = c.measureText(l.name).width + 48;
      const at = right ? right - w : x;
      if (i) {
        c.strokeStyle = ink('ink');
        c.lineWidth = 2;
        c.beginPath();
        c.roundRect(at + 1, y + 1, w - 2, 46, 24);
        c.stroke();
      } else {
        c.fillStyle = ink('press');
        c.beginPath();
        c.roundRect(at, y, w, 48, 24);
        c.fill();
      }
      c.fillStyle = i ? ink('ink') : ink('on');
      c.fillText(l.name, at + 24, y + 31);
      spots.push({ x: at, y, w, h: 48, href: l.href });
      if (right) right -= w + 12;
      else x += w + 12;
    });
    if (s.film === 'ronsole-site') {
      // The site itself, as wide as the window; under it, that this is a film of it, and the way there.
      const h = W / FILMS[s.film]!;
      film = { x: 0, y: 0, w: W, h };
      const strip = big ? V - h : 74;
      c.fillStyle = css('--ron-raised');
      c.fillRect(0, h, W, strip);
      c.fillStyle = ink('line', 0.4);
      c.fillRect(0, h, W, 1.5);
      const mid = h + strip / 2;
      if (big) {
        c.fillStyle = css('--toy-red');
        c.beginPath();
        c.arc(m - 26, mid, 6, 0, 7);
        c.fill();
        c.fillStyle = ink('ink');
        c.font = sans(19, 600);
        c.fillText('A recording of the live site', m - 8, mid + 6.5);
        links(0, mid - 24, W - 24);
      } else links(m, mid - 24);
      y = h + strip + (big ? 96 : 60);
      c.fillStyle = ink('ink');
      c.font = sans(big ? 46 : 33, 700);
      c.letterSpacing = '-1.2px';
      y = write(c, s.line, m, y, big ? 820 : col, big ? 54 : 38) + (big ? 62 : 44);
      c.letterSpacing = '0px';
      c.fillStyle = ink('soft');
      c.font = mono(big ? 16 : 17, 700);
      y = write(c, s.status, m, y, col, 24) + (big ? 56 : 44);
    } else {
      // Its name.
      mark(c, s.id, m, 26, 34, ink('ink'));
      c.fillStyle = ink('ink');
      c.font = sans(big ? 24 : 26, 700);
      c.fillText(s.name, m + 48, 52);
      // What it is, beside what it looks like.
      y = big ? 170 : 100;
      c.fillStyle = ink('soft');
      c.font = mono(big ? 16 : 17, 700);
      y = write(c, s.status, m, y, col, 24) + (big ? 56 : 42);
      c.fillStyle = ink('ink');
      c.font = sans(big ? 46 : 35, 700);
      c.letterSpacing = big ? '-1.5px' : '-1px';
      y = write(c, s.line, m, y, col, big ? 52 : 39);
      c.letterSpacing = '0px';
      y += big ? 40 : 22;
      if (s.links.length) {
        links(m, y);
        y += 48;
      }
      const art = (ax: number, ay: number, aw: number, ah: number): number => {
        if (!s.film) {
          const side = Math.min(aw, ah);
          orbits(c, ax + (aw - side) / 2, ay, side);
          return side;
        }
        const r = FILMS[s.film]!;
        const h = Math.min(ah, aw / r);
        const w = h * r;
        const at = ax + (aw - w) / 2;
        c.fillStyle = css('--b3-black');
        c.beginPath();
        c.roundRect(at - 10, ay, w + 20, h + 20, r < 1 ? 34 : 16);
        c.fill();
        film = { x: at, y: ay + 10, w, h };
        return h + 20;
      };
      if (big) {
        art(600, 40, W - 600 - m, V - 84);
        y = Math.max(y + 90, V + 14);
      } else y += 44 + art(m, y + 44, col, 460) + 50;
    }
    // The facts.
    const facts = s.facts;
    const step = (W - m * 2) / facts.length;
    let low = y;
    facts.forEach(([a, b], i) => {
      const fx = big ? m + i * step : m;
      if (!big) y = low;
      c.fillStyle = ink('line', 0.6);
      c.fillRect(fx, y, big ? step - 24 : col, 2);
      c.fillStyle = ink('soft');
      c.font = mono(15, 700);
      c.fillText(a, fx, y + 34);
      c.fillStyle = ink('ink');
      c.font = sans(big ? 20 : 21, 600);
      const end = write(c, b, fx, y + 64, big ? step - 40 : col, 27);
      low = Math.max(big ? low : 0, end + 34);
    });
    y = low + (big ? 80 : 40);
    // What is behind it.
    c.fillStyle = ink('ink');
    c.font = sans(big ? 31 : 23, 500);
    y = write(c, s.about, m, y, big ? 900 : col, big ? 45 : 34) + (big ? 90 : 60);
    if (s.parts) {
      c.fillStyle = ink('soft');
      c.font = mono(15, 700);
      c.fillText(s.parts.name, m, y);
      y += 26;
      const [n, gap] = [big ? s.parts.all.length : 1, 16];
      const pw = (W - m * 2 - gap * (n - 1)) / n;
      const deep = 124 + (n > 4 ? 26 : 0);
      s.parts.all.forEach(([a, b], i) => {
        const [px, py] = [m + (i % n) * (pw + gap), y + Math.floor(i / n) * deep];
        c.fillStyle = ink('ink', 0.07);
        c.beginPath();
        c.roundRect(px, py, pw, deep - 12, 10);
        c.fill();
        c.fillStyle = ink('ink');
        c.font = sans(20, 700);
        c.fillText(a, px + 18, py + 36);
        c.fillStyle = ink('soft');
        c.font = sans(16, 500);
        write(c, b, px + 18, py + 64, pw - 34, 21);
      });
      y += Math.ceil(s.parts.all.length / n) * deep + 60;
    }
    // On to the next.
    const next = (now + 1) % sites.length;
    c.fillStyle = ink('line', 0.6);
    c.fillRect(m, y, W - m * 2, 2);
    c.fillStyle = ink('soft');
    c.font = mono(15, 700);
    c.fillText('NEXT', m, y + 46);
    c.fillStyle = ink('ink');
    c.font = sans(big ? 40 : 32, 700);
    c.fillText(sites[next]!.name, m, y + 92);
    spots.push({ x: m, y: y + 14, w: W - m * 2, h: 100, tab: next });
    return Math.max(V, y + 140);
  };
  const scratch = document.createElement('canvas').getContext('2d')!;
  const paper = (): CanvasTexture => {
    const s = sites[now]!;
    long = write_(scratch, s);
    // No longer than any graphics chip takes.
    const k = Math.min(dots / W, 4000 / long);
    return picture(Math.round(PW() * k), Math.round(long * k), (c, w, h) => {
      c.fillStyle = css(skins[s.id]!.ground);
      c.fillRect(0, 0, w, h);
      c.scale(w / PW(), h / long);
      write_(c, s);
    });
  };

  // ---- The films.
  const videos = new Map<string, { still: Texture; v: HTMLVideoElement; move: VideoTexture }>();
  const load = (name: string): { still: Texture; v: HTMLVideoElement; move: VideoTexture } => {
    let f = videos.get(name);
    if (f) return f;
    const still = new TextureLoader().load(url(`film/${name}.webp`), wake);
    still.colorSpace = SRGBColorSpace;
    const v = document.createElement('video');
    Object.assign(v, { muted: true, loop: true, playsInline: true, preload: 'none', src: url(`film/${name}.mp4`) });
    const move = new VideoTexture(v);
    move.colorSpace = SRGBColorSpace;
    videos.set(name, (f = { still, v, move }));
    return f;
  };

  // ---- One surface for all of it.
  const u = { page: { value: null as Texture | null }, reel: { value: null as Texture | null }, live: { value: 0 }, glow: { value: 0 }, view: { value: new Vector4() }, size: { value: new Vector4() }, reelAt: { value: new Vector4() }, roll: { value: new Vector4(0, 1, 0, 0) } };
  const m = new MeshStandardMaterial({ color: 0x050506, roughness: 0.62, emissive: 0xffffff, emissiveIntensity: 0.84 });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform sampler2D page, reel;\nuniform float live, glow;\nuniform vec4 view, size, reelAt, roll;')
      .replace('#include <lights_fragment_end>', HUSH)
      .replace('#include <emissivemap_fragment>', `vec4 lit = texture2D(emissiveMap, vEmissiveMapUv);
vec2 q = (vec2(vEmissiveMapUv.x, 1.0 - vEmissiveMapUv.y) - view.xy) / view.zw;
vec2 at = vec2(q.x, roll.x + q.y * roll.y);
vec4 sheet = texture2D(page, vec2(at.x, 1.0 - at.y));
vec2 f = (at - reelAt.xy) / max(reelAt.zw, vec2(1e-4));
vec4 pic = texture2D(reel, vec2(f.x, 1.0 - f.y));
if (live > 0.5) pic = sRGBTransferEOTF(pic);
if (reelAt.z > 0.0 && f.x > 0.0 && f.x < 1.0 && f.y > 0.0 && f.y < 1.0) sheet = pic;
if (q.x > 0.991 && roll.y < 0.999) sheet.rgb = mix(sheet.rgb, vec3(0.32), at.y - roll.x > 0.0 && q.y > roll.x && q.y < roll.x + roll.y ? 0.85 : 0.25);
// The page ends where the window does, round at its two lower corners.
vec2 edge = vec2(min(q.x, 1.0 - q.x) * size.x, (1.0 - q.y) * size.y);
bool round_ = size.z > 0.0 && edge.x < size.z && edge.y < size.z && distance(edge, vec2(size.z)) > size.z;
if (q.x > 0.0 && q.x < 1.0 && q.y > 0.0 && q.y < 1.0 && !round_) lit = sheet;
totalEmissiveRadiance *= lit.rgb * glow;`);
  };
  m.customProgramCacheKey = () => 'browser';
  const screen = put(plate(box(SCREEN.w, SCREEN.h, 0.03), SCREEN.w, SCREEN.h), m);
  screen.castShadow = false;
  // Its own pointer: an arrow, and a ring over what can be pressed.
  const [arrow, ring] = [(c: C): void => {
    c.beginPath();
    [[6, 4], [6, 50], [18, 39], [26, 58], [35, 54], [27, 36], [43, 35]].forEach(([x, y], i) => (i ? c.lineTo(x!, y!) : c.moveTo(x!, y!)));
    c.closePath();
    c.fillStyle = '#fff';
    c.strokeStyle = css('--b3-glass');
    c.lineWidth = 3;
    c.lineJoin = 'round';
    c.fill();
    c.stroke();
  }, (c: C): void => {
    // The hand: a finger up, three beside it, a thumb.
    c.beginPath();
    c.moveTo(20, 34);
    c.lineTo(20, 9);
    c.arc(24, 9, 4, Math.PI, 0);
    c.lineTo(28, 25);
    c.arc(32, 26, 4, Math.PI, 0);
    c.arc(40, 28, 4, Math.PI, 0);
    c.arc(47, 31, 3.6, Math.PI, 0);
    c.lineTo(50.6, 44);
    c.quadraticCurveTo(50, 52, 45, 60);
    c.lineTo(25, 60);
    c.quadraticCurveTo(18, 50, 9, 41);
    c.quadraticCurveTo(7, 34, 14, 35);
    c.closePath();
    c.fillStyle = '#fff';
    c.strokeStyle = css('--b3-glass');
    c.lineWidth = 3;
    c.lineJoin = 'round';
    c.fill();
    c.stroke();
  }].map((draw) => new MeshBasicMaterial({ transparent: true, depthWrite: false, toneMapped: false, map: picture(64, 64, draw), polygonOffset: true, polygonOffsetFactor: -4 })) as [MeshBasicMaterial, MeshBasicMaterial];
  const hand = own(new Mesh(plate(box(0.2, 0.2, 0), 0.2, 0.2), arrow));
  hand.visible = false;
  hand.renderOrder = 15;
  hand.raycast = () => {};
  screen.add(hand);

  let [roll, to, playing, fresh, drawn] = [0, 0, false, true, false];
  const most = (): number => Math.max(0, 1 - view() / long);
  const set = (): void => {
    u.roll.value.set(roll, Math.min(1, view() / long), 0, 0);
  };
  const top = (): void => {
    time = clock();
    m.emissiveMap?.dispose();
    m.emissiveMap = frame();
    fresh = true;
  };
  /** The film runs while the laptop is open and it is on the page. */
  const roll3 = (): void => {
    const s = sites[now]!;
    const f = videos.get(s.film ?? '');
    if (playing && f) f.v.play().then(() => { if (sites[now] === s && playing) [u.reel.value, u.live.value, fresh] = [f.move, 1, true]; }, () => {});
  };
  const draw = (): void => {
    drawn = true;
    top();
    u.page.value?.dispose();
    u.page.value = paper();
    const [a, b] = bars();
    const o = win();
    u.view.value.set(o.x / W, (o.y + a + b) / H(), o.w / W, view() / H());
    u.size.value.set(o.w, view(), wide() ? 9 : 0, 0);
    const s = sites[now]!;
    if (film && s.film) u.reelAt.value.set(film.x / PW(), film.y / long, film.w / PW(), film.h / long);
    else u.reelAt.value.set(0, 0, 0, 0);
    for (const [name, f] of videos) if (name !== s.film) f.v.pause();
    const f = load(s.film ?? sites.find((q) => q.film)!.film!);
    [u.reel.value, u.live.value] = [f.still, 0];
    roll3();
    set();
    fresh = true;
  };
  const spot = (x: number, y: number): Spot | null => {
    const [px, py] = [x * W, (1 - y) * H()];
    const [a, b] = bars();
    const o = win();
    const hit = (all: Spot[], u0: number, v0: number): Spot | null => all.find((s) => u0 >= s.x && u0 <= s.x + s.w && v0 >= s.y && v0 <= s.y + s.h) ?? null;
    const top = o.y + a + b;
    if (px < o.x || px > o.x + o.w || py < top || py > o.y + o.h) return hit(tabs, px, py);
    return hit(spots, px - o.x, roll * long + py - top);
  };
  // Something to draw with before it is first opened, so its surface is ready.
  m.emissiveMap = picture(4, 4, () => {});
  u.page.value = u.reel.value = m.emissiveMap;
  let seen = -1;
  let since = 0;
  return {
    screen,
    fit(across) {
      const w = across > 760 ? 1240 : 540;
      if (drawn && w === W) {
        // Its clock is right again.
        if (time !== clock()) top();
        return;
      }
      [W, dots] = [w, w > 800 ? 2048 : 1080];
      [roll, to] = [0, 0];
      draw();
    },
    show(i) {
      if (i === now && drawn) return;
      now = (i + sites.length) % sites.length;
      [roll, to] = [0, 0];
      draw();
      wake();
    },
    tab: () => now,
    scroll(by) {
      to = Math.max(0, Math.min(most(), to + (by * view()) / long));
      wake();
    },
    over(at) {
      const s = at && spot(at.x, at.y);
      hand.visible = !!at;
      if (at) {
        hand.material = s ? ring : arrow;
        hand.position.set((at.x - 0.5) * SCREEN.w + (s ? 0.025 : 0.082), 0.004, (0.5 - at.y) * SCREEN.h + (s ? 0.085 : 0.088));
      }
      return !!s;
    },
    press(x, y) {
      const s = spot(x, y);
      if (s?.tab !== undefined) this.show(s.tab);
      return s?.href ?? null;
    },
    lit(k) {
      u.glow.value = k;
    },
    on(go) {
      if (go === playing) return;
      playing = go;
      if (go) {
        if (!drawn) draw();
        else roll3();
      } else for (const f of videos.values()) f.v.pause();
      if (!go) hand.visible = false;
    },
    tick(dt) {
      // Its clock goes on while it is open.
      if (playing && drawn && (since += dt) > 3) {
        since = 0;
        if (time !== clock()) top();
      }
      let news = fresh;
      fresh = false;
      if (Math.abs(to - roll) > 1e-5) {
        roll += (to - roll) * (1 - Math.exp(-dt * 13));
        if (Math.abs(to - roll) < 1e-4) roll = to;
        set();
        news = true;
      }
      const f = videos.get(sites[now]!.film ?? '');
      if (f && playing && u.live.value) {
        const was = seen;
        seen = f.move.version;
        news ||= seen !== was;
      }
      return news;
    },
  };
}
