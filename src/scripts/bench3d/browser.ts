// What is on the laptop's screen: a browser with one project a tab. The frame round it is one picture, the page another, long
// one that is only moved to scroll; a film runs in its place on the page. It is drawn at the size it will be read at: on a
// phone the page is a narrow one with larger words, as any page is.
import { type CanvasTexture, Mesh, MeshBasicMaterial, MeshStandardMaterial, SRGBColorSpace, type Texture, TextureLoader, Vector4, VideoTexture } from 'three';
import ronMark from '../../assets/ta-mark.svg?raw';
import wordmark from '../../assets/ronsole/wordmark.svg?raw';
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
const FILMS: Record<string, number> = { 'abante-minds': 480 / 1018, ronsole: 640 / 480 };
interface Skin { ground: string; ink: string; soft: string; line: string; press: string; on: string }
const skins: Record<string, Skin> = {
  'abante-minds': { ground: '--am-ground', ink: '--am-ink', soft: '--am-soft', line: '--am-side', press: '--am-blue', on: '--am-paper' },
  orbit: { ground: '--print-ground', ink: '--print-paper', soft: '--print-muted', line: '--print-muted', press: '--print-paper', on: '--print-ground' },
  'ronsole-site': { ground: '--toy-day', ink: '--toy-night', soft: '--toy-slate', line: '--toy-slate', press: '--toy-violet', on: '--toy-paper' },
};
const paths = (raw: string): string[] => [...raw.matchAll(/\sd="([^"]+)"/g)].map((m) => m[1]!);
/** Each project's own mark, in a square of this side. */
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
    c.fillStyle = css('--toy-violet');
    c.beginPath();
    c.roundRect(side * 0.18, 0, side * 0.64, side, side * 0.08);
    c.fill();
    c.fillStyle = css('--toy-day');
    c.fillRect(side * 0.29, side * 0.14, side * 0.42, side * 0.34);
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
  let dots = 1600;
  const H = (): number => (W * SCREEN.h) / SCREEN.w;
  const wide = (): boolean => W > 800;
  const bars = (): [number, number, number] => (wide() ? [44, 42, 40] : [58, 0, 0]);
  const view = (): number => H() - bars().reduce((a, b) => a + b);

  const clock = (): string => new Date().toLocaleTimeString('en', { hour: 'numeric', minute: '2-digit', hour12: false });
  let time = '';
  let now = 0;
  let spots: Spot[] = [];
  let tabs: Spot[] = [];
  let long = 1;
  const frame = (): CanvasTexture => picture(dots, Math.round((dots * SCREEN.h) / SCREEN.w), (c, w) => {
    c.scale(w / W, w / W);
    const [a, b, foot] = bars();
    c.fillStyle = css('--b3-glass');
    c.fillRect(0, 0, W, H());
    const left = wide() ? 14 : 6;
    const each = Math.min(230, (W - left * 2) / sites.length);
    tabs = sites.map((s, i) => {
      const x = left + i * each;
      if (i === now) {
        c.fillStyle = css('--b3-dark');
        c.beginPath();
        c.roundRect(x, 7, each - 4, a + 6, [9, 9, 0, 0]);
        c.fill();
      }
      const side = 18;
      mark(c, s.id, x + 13, a / 2 - side / 2 + 4, side, css('--b3-paint'));
      c.fillStyle = css('--b3-paint', i === now ? 1 : 0.7);
      c.font = sans(wide() ? 15 : 17, i === now ? 600 : 500);
      c.fillText(s.name, x + 40, a / 2 + 9);
      return { x, y: 0, w: each, h: a + 4, tab: i };
    });
    if (b) {
      const s = sites[now]!;
      c.fillStyle = css('--b3-dark');
      c.fillRect(0, a, W, b);
      c.fillStyle = css('--b3-glass');
      c.beginPath();
      c.roundRect(110, a + 6, W - 220, b - 12, 15);
      c.fill();
      c.strokeStyle = css('--b3-paint', 0.6);
      c.lineWidth = 2;
      for (const [x, k] of [[30, 1], [62, -1]] as const) {
        c.beginPath();
        c.moveTo(x + 4 * k, a + b / 2 - 6);
        c.lineTo(x - 3 * k, a + b / 2);
        c.lineTo(x + 4 * k, a + b / 2 + 6);
        c.stroke();
      }
      c.fillStyle = css('--b3-paint', 0.86);
      c.font = sans(15, 500);
      c.fillText(s.links[0]?.href.replace(/^https:\/\/|\/$/g, '') ?? s.name, 130, a + b / 2 + 5);
    }
    if (foot) {
      const y = H() - foot;
      c.fillStyle = css('--b3-glass');
      c.fillRect(0, y, W, foot);
      c.save();
      c.translate(18, y + 10);
      c.scale(20 / 512, 20 / 512);
      c.fillStyle = css('--b3-paint');
      for (const d of paths(ronMark)) c.fill(new Path2D(d), 'evenodd');
      c.restore();
      c.fillStyle = css('--b3-paint');
      c.font = mono(14);
      c.textAlign = 'right';
      c.fillText(time, W - 18, y + 25);
      c.textAlign = 'left';
    }
  });

  /** The page itself, down from its top; how long it came out. The film's place is left dark, and noted. */
  let film: Spot | null = null;
  const write_ = (c: C, s: Site): number => {
    const k = skins[s.id]!;
    const big = wide();
    const [m, V] = [big ? 72 : 30, view()];
    const ink = (n: keyof Skin, a = 1): string => css(k[n], a);
    spots = [];
    film = null;
    c.textAlign = 'left';
    c.textBaseline = 'alphabetic';
    // Its name.
    if (s.id === 'ronsole-site') {
      c.save();
      c.translate(m, 26);
      const q = (big ? 34 : 38) / 67.9;
      c.scale(q, q);
      c.fillStyle = ink('press');
      for (const d of paths(wordmark)) c.fill(new Path2D(d), 'evenodd');
      c.restore();
    } else {
      mark(c, s.id, m, 26, 34, ink('ink'));
      c.fillStyle = ink('ink');
      c.font = sans(big ? 24 : 26, 700);
      c.fillText(s.name, m + 48, 52);
    }
    // What it is, beside what it looks like.
    const col = big ? 540 : W - m * 2;
    let y = big ? 178 : 100;
    c.fillStyle = ink('soft');
    c.font = mono(big ? 16 : 17, 700);
    y = write(c, s.status, m, y, col, 24) + (big ? 58 : 42);
    c.fillStyle = ink('ink');
    c.font = sans(big ? 50 : 35, 700);
    c.letterSpacing = big ? '-1.6px' : '-1px';
    y = write(c, s.line, m, y, col, big ? 56 : 39);
    c.letterSpacing = '0px';
    y += big ? 40 : 22;
    let x = m;
    s.links.forEach((l, i) => {
      c.font = sans(19, 600);
      const w = c.measureText(l.name).width + 48;
      if (x + w > m + col) { x = m; y += 66; }
      if (i) {
        c.strokeStyle = ink('ink');
        c.lineWidth = 2;
        c.beginPath();
        c.roundRect(x + 1, y + 1, w - 2, 50, 25);
        c.stroke();
      } else {
        c.fillStyle = ink('press');
        c.beginPath();
        c.roundRect(x, y, w, 52, 26);
        c.fill();
      }
      c.fillStyle = i ? ink('ink') : ink('on');
      c.fillText(l.name, x + 24, y + 33);
      spots.push({ x, y, w, h: 52, href: l.href });
      x += w + 14;
    });
    if (s.links.length) y += 52;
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
      art(700, s.film === 'ronsole' ? 128 : 44, W - 700 - m, V - 88);
      y = Math.max(y + 90, V + 14);
    } else y += 44 + art(m, y + 44, col, 460) + 50;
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
      s.parts.all.forEach(([a, b], i) => {
        const [px, py] = [m + (i % n) * (pw + gap), y + Math.floor(i / n) * 124];
        c.fillStyle = ink('ink', 0.07);
        c.beginPath();
        c.roundRect(px, py, pw, 112, 10);
        c.fill();
        c.fillStyle = ink('ink');
        c.font = sans(20, 700);
        c.fillText(a, px + 18, py + 36);
        c.fillStyle = ink('soft');
        c.font = sans(16, 500);
        write(c, b, px + 18, py + 64, pw - 34, 21);
      });
      y += Math.ceil(s.parts.all.length / n) * 124 + 60;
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
    return picture(Math.round(W * k), Math.round(long * k), (c, w, h) => {
      c.fillStyle = css(skins[s.id]!.ground);
      c.fillRect(0, 0, w, h);
      c.scale(w / W, h / long);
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
  const u = { page: { value: null as Texture | null }, reel: { value: null as Texture | null }, live: { value: 0 }, glow: { value: 0 }, view: { value: new Vector4() }, reelAt: { value: new Vector4() }, roll: { value: new Vector4(0, 1, 0, 0) } };
  const m = new MeshStandardMaterial({ color: 0x050506, roughness: 0.62, emissive: 0xffffff, emissiveIntensity: 0.84 });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform sampler2D page, reel;\nuniform float live, glow;\nuniform vec4 view, reelAt, roll;')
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
if (q.y > 0.0 && q.y < 1.0) lit = sheet;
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
    c.fillStyle = css('--b3-glass');
    c.strokeStyle = css('--b3-paint');
    c.lineWidth = 4;
    c.lineJoin = 'round';
    c.fill();
    c.stroke();
  }, (c: C): void => {
    c.beginPath();
    c.arc(32, 32, 17, 0, 7);
    c.fillStyle = css('--b3-paint', 0.9);
    c.strokeStyle = css('--b3-glass');
    c.lineWidth = 5;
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
    const [a, b, foot] = bars();
    u.view.value.set(0, (a + b) / H(), 1, 1 - (a + b + foot) / H());
    const s = sites[now]!;
    if (film && s.film) u.reelAt.value.set(film.x / W, film.y / long, film.w / W, film.h / long);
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
    const [a, b, foot] = bars();
    const hit = (all: Spot[], u0: number, v0: number): Spot | null => all.find((s) => u0 >= s.x && u0 <= s.x + s.w && v0 >= s.y && v0 <= s.y + s.h) ?? null;
    if (py < a + 4) return hit(tabs, px, py);
    return py < a + b || py > H() - foot ? null : hit(spots, px, roll * long + py - a - b);
  };
  // Something to draw with before it is first opened, so its surface is ready.
  m.emissiveMap = picture(4, 4, () => {});
  u.page.value = u.reel.value = m.emissiveMap;
  let seen = -1;
  return {
    screen,
    fit(across) {
      const w = across > 760 ? 1240 : 540;
      if (drawn && w === W) {
        // Its clock is right again.
        if (time !== clock()) top();
        return;
      }
      [W, dots] = [w, w > 800 ? 1600 : 1080];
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
        hand.position.set((at.x - 0.5) * SCREEN.w + (s ? 0 : 0.082), 0.004, (0.5 - at.y) * SCREEN.h + (s ? 0 : 0.088));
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
