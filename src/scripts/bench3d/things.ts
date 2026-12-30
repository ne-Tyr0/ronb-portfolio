// What lies on the bench: each a section of the site. Built to THINGS' sizes (layout.js), standing or lying on y 0, its
// front up. What the owner has not sent yet says so on itself.
import { type BufferGeometry, CylinderGeometry, Group, LatheGeometry, type Material, Mesh, MeshStandardMaterial, type Object3D, Shape, SphereGeometry, Vector2, VideoTexture, SRGBColorSpace, TextureLoader, type Texture } from 'three';
import type { Look } from './make';
import scratches from '../../assets/bench/scratches.webp?url';
import { rimmed } from './clear';
import { CLOTH, PENCIL, THINGS } from './layout.js';
import { box, css, fuse, grain, kin, own, picture, plate, put, relief, rng, slab, stuff, tiled } from './make';
import { filled, mono, sans, sheet, type Words } from './print';
import { surface } from './room';
import earth from '../../assets/ronsole/earth-is-full.svg?url';
import letter from '../../assets/ronsole/favicon.svg?raw';
import ten from '../../assets/ronsole/stop-at-ten.svg?url';
import wordmark from '../../assets/ronsole/wordmark.svg?raw';
import { url } from '../../lib/url';

export type { Words };
export interface Thing3 {
  root: Object3D;
  /** Held up to the visitor (or let go): what it does then. */
  held?(on: boolean): void;
  /** Whether its screen is on while nobody is at it. */
  rest?(on: boolean): void;
  /** Pointed at where it stands, or no longer. */
  near?(on: boolean): void;
  /** Whether it is doing something by itself, so pictures go on. */
  busy?(): boolean;
  /** Touched while it is held up: the other side of what it shows. */
  tap?(): void;
  /** Its own moving part; true while it still moves. */
  tick?(dt: number): boolean;
}
const lathe = (pts: readonly (readonly [number, number])[], n = 48): BufferGeometry => new LatheGeometry(pts.map(([x, y]) => new Vector2(x, y)), n);
const pill = (r: number, h: number, bevel: number, n = 40): BufferGeometry => lathe([[0, 0], [r, 0], [r, h - bevel], [r - bevel * 0.3, h - bevel * 0.3], [r - bevel, h], [0, h]], n);

const STILL = (): boolean => document.documentElement.dataset.motion === 'still';
/** A film on a screen: a still until it is held up, then it plays. */
function film(name: string, wake: () => void): { map: Texture; play(on: boolean): void; news(): boolean } {
  const still = new TextureLoader().load(url(`film/${name}.webp`), wake);
  still.colorSpace = SRGBColorSpace;
  still.anisotropy = 8;
  const v = document.createElement('video');
  Object.assign(v, { muted: true, loop: true, playsInline: true, preload: 'none', src: url(`film/${name}.mp4`) });
  const move = new VideoTexture(v);
  move.colorSpace = SRGBColorSpace;
  // Fetched before it is asked for, once the bench has settled.
  if (!STILL()) window.setTimeout(() => void (v.preload = 'auto'), 9000);
  let on = false;
  let seen = -1;
  const f = {
    map: still as Texture,
    /** Whether its next picture is there: it has half as many of them as the screen. */
    news() {
      const was = seen;
      seen = move.version;
      return on && !v.paused && seen !== was;
    },
    play(go: boolean) {
      on = go;
      if (!go) return v.pause();
      // From the start each time.
      if (v.readyState) v.currentTime = 0;
      v.play().then(() => (f.map = move), () => {});
    },
  };
  return f;
}
/** A screen, dark until it is switched on: then it opens from its middle on its film; and a page that comes up over it from its foot, as far as that page is high. */
function screens(name: string, w: number, h: number, px: number, high: number, r: number | [number, number, number, number], wake: () => void, paint: (c: CanvasRenderingContext2D, w: number, h: number) => void): { o: Mesh; power(on: boolean, still?: boolean): void; read(on: boolean): void; tap(): void; tick(dt: number): boolean } {
  const f = film(name, wake);
  const page = picture(px, Math.round((px * h * high) / w), paint);
  const up = { value: 0 };
  /** How far the screen is open, from its middle up and down. */
  const gate = { value: 0 };
  /** A film comes as it is stored; a still is made ready by the chip. */
  const live = { value: 0 };
  const m = new MeshStandardMaterial({ color: 0x06060f, roughness: 0.12, metalness: 0, emissive: 0xffffff, emissiveMap: f.map, emissiveIntensity: 0.86, roughnessMap: null });
  const marks = surface(scratches, false, 1.4);
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { up, gate, live, page: { value: page }, marks: { value: marks } });
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float up, gate, live;\nuniform sampler2D page;\nuniform sampler2D marks;')
      // Fine scratches, seen only where the light catches them.
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = min(0.8, roughnessFactor + texture2D(marks, vEmissiveMapUv * vec2(1.3, 1.7)).g * 1.1);')
      .replace('#include <emissivemap_fragment>', `vec4 lit = texture2D(emissiveMap, vEmissiveMapUv);
if (live > 0.5) lit = sRGBTransferEOTF(lit);
float top = up * ${high.toFixed(4)};
if (vEmissiveMapUv.y < top) lit = texture2D(page, vec2(vEmissiveMapUv.x, 1.0 - (top - vEmissiveMapUv.y) / ${high.toFixed(4)}));
else lit.rgb *= 1.0 - 0.45 * up * smoothstep(top + 0.09, top, vEmissiveMapUv.y);
float slit = abs(vEmissiveMapUv.y - 0.5) * 2.0;
lit.rgb = mix(lit.rgb, vec3(0.9, 0.93, 1.0), (1.0 - gate) * 0.75) * step(slit, gate) * step(0.001, gate);
totalEmissiveRadiance *= lit.rgb;`);
  };
  m.customProgramCacheKey = () => `screen ${high}`;
  const o = put(plate(box(w, h, r), w, h, 24), m);
  o.castShadow = false;
  let [on, plays, want, t, wait] = [false, false, 0, 0, 0];
  return {
    o,
    /** On or off; or on and not moving, while nobody is at it. */
    power(v, still = false) {
      const go = v && !still && !STILL();
      if (go !== plays) f.play((plays = go));
      if (v === on) return;
      on = v;
      if (!v) want = wait = 0;
    },
    /** In front of the visitor: the film first, then what there is to read about it. */
    read(v) {
      wait = v ? 3 : 0;
      if (!v) want = 0;
    },
    tap() {
      wait = 0;
      want = want ? 0 : 1;
      wake();
    },
    tick(dt) {
      if (m.emissiveMap !== f.map) [m.emissiveMap, live.value] = [f.map, 1];
      if (wait > 0 && (wait -= dt) <= 0) want = 1;
      if (t !== want) t = want > t ? Math.min(1, t + dt / 0.75) : Math.max(0, t - dt / 0.6);
      up.value = 1 - (1 - t) ** 3;
      const was = gate.value;
      gate.value = STILL() ? Number(on) : Math.max(0, Math.min(1, was + (on ? dt : -dt) / 0.24));
      return f.news() || t !== want || gate.value !== was;
    },
  };
}

/** Where the cartridge's middle is, from the handheld's left. */
const CART = 0.86;

export function buildThings(m: Look, wake: () => void, words: Words): Record<'console' | 'card', Thing3> {
  const cast = tiled(relief(256, 256, (c) => grain(c, 256, 256, 23, 90), 0.5), 2);
  const moulded = kin({ normalMap: cast, normalScale: new Vector2(0.12, 0.12) });
  const plastic = (name: string, rough = 0.5): MeshStandardMaterial => {
    const m = stuff(name, rough);
    m.userData.kin = moulded;
    return m;
  };

  // ---- Ronsole: a machined handheld of our own (DESIGN.md "Bench: a new Ronsole, on while it is pointed at"). Two bright plates
  // hold a dark body between violet seams. Its cartridge stands out of its foot; switched on, that goes in, the dial turns, the
  // light comes on and the screen opens. Places are from its upper left, in the bench's units.
  const console3 = (): Thing3 => {
    const g = new Group();
    const [W, T, H] = THINGS.console.size as [number, number, number];
    const [u, v] = [(x: number): number => x - W / 2, (y: number): number => y - H / 2];
    const brushed = tiled(relief(256, 256, (c, w, h) => {
      grain(c, w, h, 23, 36);
      const r = rng(9);
      for (let i = 0; i < 420; i++) { c.fillStyle = `rgb(${r() > 0.5 ? '255 255 255' : '0 0 0'} / ${r() * 0.1})`; c.fillRect(r() * w - 60, r() * h, 60 + r() * 200, 1); }
    }, 0.6), 1.4);
    const metal = stuff('--b3-white', 0.4, 0.42);
    metal.color.multiplyScalar(0.8);
    metal.userData.kin = kin({ normalMap: brushed, normalScale: new Vector2(0.1, 0.1) });
    const body = plastic('--b3-dark', 0.46);
    const [dark, red, blue, violet] = [plastic('--toy-dark', 0.38), plastic('--toy-red', 0.34), plastic('--toy-blue', 0.36), plastic('--toy-violet', 0.36)];
    const add = (o: Mesh, turn = 0): Mesh => { o.rotation.y = turn; g.add(o); return o; };
    const r = 0.15;
    add(put(slab(box(W, H, r), 0.06, 0.02, 14), metal));
    add(put(slab(box(W - 0.02, H - 0.02, r), 0.022, 0, 14), violet, 0, 0.06));
    add(put(slab(box(W - 0.05, H - 0.05, r), T - 0.21, 0.01, 14), body, 0, 0.08));
    add(put(slab(box(W - 0.02, H - 0.02, r), 0.022, 0, 14), violet, 0, T - 0.13));
    const top = T - 0.002;
    add(put(slab(box(W, H, r), 0.108, 0.028, 14), metal, 0, T - 0.11));
    /** A hollow in the front: a bright edge, then dark. */
    const hollow = (shape: (more: number) => Shape, x: number, y: number, inside: Material = dark, turn = 0): void => {
      add(put(slab(shape(0.03), 0.01, 0.004, 14), m.steel, u(x), top, v(y)), turn).castShadow = false;
      add(put(slab(shape(0), 0.0125, 0, 14), inside, u(x), top, v(y)), turn).castShadow = false;
    };
    // The screen, four by three, one corner rounder than the rest.
    const [sw, sh, sy] = [1.8, 1.35, 0.15 + 0.675];
    hollow((e) => box(sw + 0.03 + e, sh + 0.03 + e, [0.1, 0.1, 0.28, 0.1]), W / 2, sy, m.black);
    const s3 = screens('ronsole', sw, sh, 960, 1, [0.085, 0.085, 0.265, 0.085], wake, (c, w, h) => {
      c.fillStyle = css('--toy-night');
      c.fillRect(0, 0, w, h);
      c.fillStyle = css('--toy-day');
      c.fillRect(0, 0, w, 58);
      c.fillStyle = css('--toy-night');
      c.font = mono(25, 700);
      c.fillText('RONSOLE', 40, 39);
      c.textAlign = 'right';
      c.fillText('TAP: PLAY THE FILM', w - 40, 39);
      filled(c, words.console, 34, 84, w - 68, h - 14, 2.6, (v) => css('--toy-day', v), 0);
    });
    s3.o.position.set(0, top + 0.015, v(sy));
    g.add(s3.o);
    // Under it: its light, and where its sound comes out.
    const glow = new MeshStandardMaterial({ color: 0x180606, emissive: red.color, emissiveIntensity: 0.06, roughness: 0.3 });
    const led = put(new SphereGeometry(0.026, 14, 10), glow, u(0.27), top + 0.004, v(1.645));
    led.castShadow = false;
    g.add(led);
    hollow((e) => box(0.46 + e, 0.075 + e, 0.0375 + e / 2), W / 2, 1.645, m.rubber);
    for (let i = 0; i < 15; i++) add(put(slab(box(0.008, 0.06, 0), 0.003, 0), body, (i - 7) * 0.028, top + 0.012, v(1.645))).castShadow = false;
    // The cross, in a round dish.
    const cross = new Shape();
    const [k, t] = [0.215, 0.074];
    ([[-t, -k], [t, -k], [t, -t], [k, -t], [k, t], [t, t], [t, k], [-t, k], [-t, t], [-k, t], [-k, -t], [-t, -t]] as const).forEach(([x, y], i) => (i ? cross.lineTo(x, y) : cross.moveTo(x, y)));
    hollow((e) => box(0.54 + e, 0.54 + e, 0.27 + e / 2), 0.45, 1.99, body);
    add(put(slab(cross, 0.1, 0.03), m.black, u(0.45), top - 0.01, v(1.99)));
    add(put(new SphereGeometry(0.05, 16, 8), body, u(0.45), top + 0.062, v(1.99))).castShadow = false;
    // Two keys on a slant, with ridges to feel for.
    ([[red, 0.9, 1.97], [blue, 1.06, 2.13]] as const).forEach(([ink, x, y]) => {
      hollow((e) => box(0.33 + e, 0.165 + e, 0.0825 + e / 2), x, y, m.rubber, 0.42);
      add(put(slab(box(0.31, 0.145, 0.0725), 0.085, 0.035, 14), ink, u(x), top - 0.005, v(y)), 0.42);
      for (const d of [-0.03, 0, 0.03]) add(put(slab(box(0.12, 0.009, 0.004), 0.004, 0), dark, u(x) + d * Math.sin(0.42), top + 0.0795, v(y) + d * Math.cos(0.42)), 0.42).castShadow = false;
    });
    // The dial: ribbed all round, Ronsole's own letter on its cap.
    const dial = own(new Group());
    dial.position.set(u(1.62), top, v(2.03));
    hollow((e) => box(0.64 + e, 0.64 + e, 0.32 + e / 2), 1.62, 2.03, m.rubber);
    dial.add(put(pill(0.275, 0.19, 0.03, 48), m.black), put(pill(0.247, 0.004, 0.001, 48), m.steel, 0, 0.19));
    for (let i = 0; i < 40; i++) {
      const a = (i / 40) * Math.PI * 2;
      const rib = put(slab(box(0.02, 0.024, 0.004), 0.15, 0.004), m.black, Math.cos(a) * 0.277, 0.006, Math.sin(a) * 0.277);
      rib.rotation.y = -a;
      dial.add(rib);
    }
    const cap = put(plate(box(0.47, 0.47, 0.235), 0.47, 0.47, 24), new MeshStandardMaterial({ roughness: 0.5, map: picture(320, 320, (c, w) => {
      c.fillStyle = css('--toy-violet');
      c.fillRect(0, 0, w, w);
      c.strokeStyle = css('--toy-paper', 0.9);
      c.lineWidth = 7;
      c.beginPath();
      c.moveTo(w / 2, 12);
      c.lineTo(w / 2, 48);
      c.stroke();
      // Its letter (favicon.svg): a pale edge, then its line.
      c.translate(w / 2, w / 2 + 16);
      c.scale(2.95, 2.95);
      c.translate(-24.3, -35.8);
      c.lineJoin = 'round';
      for (const [, d, line, wide] of letter.matchAll(/ d="([^"]+)"[^>]*stroke="([^"]+)" stroke-width="([^"]+)"/g)) {
        const p = new Path2D(d);
        c.fillStyle = css('--toy-paper');
        c.strokeStyle = line!;
        c.lineWidth = Number(wide);
        c.fill(p);
        c.stroke(p);
      }
    }) }), 0, 0.196);
    cap.castShadow = false;
    dial.add(cap);
    g.add(dial);
    // The maker's plate, let into the front.
    hollow((e) => box(0.66 + e, 0.13 + e, 0.065 + e / 2), 1.6, 2.5, metal);
    const print = (x: number, y: number, w: number, h: number, up: number, px: number, paint: (c: CanvasRenderingContext2D, w: number, h: number) => void, late = false): Texture => {
      const map = picture(px, Math.round((px * h) / w), paint, true, late);
      const o = put(plate(box(w, h, 0), w, h), new MeshStandardMaterial({ map, transparent: true, roughness: 0.55, polygonOffset: true, polygonOffsetFactor: -2 }), u(x), up, v(y));
      o.castShadow = false;
      g.add(o);
      return map;
    };
    print(1.6, 2.5, 0.6, 0.12, top + 0.0135, 480, (c, w, h) => {
      c.fillStyle = css('--toy-ink');
      c.font = sans(62, 700);
      c.letterSpacing = '7px';
      c.textAlign = 'center';
      c.fillText('RONSOLE', w / 2 + 3, h * 0.72);
    });
    // Its games, as stickers: their own art, cut out round its shape, without the cartridge's foot.
    const stuck = (src: string, x: number, y: number, size: number, turn: number): void => {
      const n = 320;
      const img = new Image();
      const map = print(x, y, size, size, top + 0.0015, n, () => {}, true);
      img.onload = () => {
        const el = map.image as HTMLCanvasElement;
        const c = el.getContext('2d')!;
        const [a, b] = [document.createElement('canvas'), document.createElement('canvas')];
        for (const q of [a, b]) q.width = q.height = n;
        const s = (n * 0.86) / Math.max(img.width, img.height);
        const [w, h] = [img.width * s, img.height * s];
        const p = a.getContext('2d')!;
        p.translate(n / 2, n / 2);
        p.rotate(turn);
        p.beginPath();
        p.rect(-n, -n, 2 * n, n + h * 0.37);
        p.clip();
        p.drawImage(img, -w / 2, -h / 2, w, h);
        const q = b.getContext('2d')!;
        q.drawImage(a, 0, 0);
        q.globalCompositeOperation = 'source-in';
        q.fillStyle = css('--toy-paper');
        q.fillRect(0, 0, n, n);
        for (let i = 0; i < 20; i++) c.drawImage(b, Math.cos(i * 0.314) * 9, Math.sin(i * 0.314) * 9);
        c.drawImage(a, 0, 0);
        map.needsUpdate = true;
        wake();
      };
      img.src = src;
    };
    stuck(earth, 0.36, 2.43, 0.42, -0.16);
    stuck(ten, 0.87, 2.46, 0.36, 0.12);
    // A screw at each corner.
    for (const x of [0.115, W - 0.115]) for (const y of [0.095, H - 0.115]) {
      add(put(pill(0.048, 0.006, 0.002, 24), m.steel, u(x), top, v(y))).castShadow = false;
      for (const a of [0.4, 0.4 + Math.PI / 2]) add(put(slab(box(0.058, 0.013, 0.003), 0.001, 0), m.rubber, u(x), top + 0.0062, v(y)), a + x).castShadow = false;
    }
    // Its sides: on the left a wheel for the sound, slots, and a switch; on the right two long keys.
    const [mid, edge] = [0.195, W / 2 - 0.028];
    const wheel = put(new CylinderGeometry(0.13, 0.13, 0.1, 28), m.steel, -edge + 0.045, mid - 0.0, v(1.42));
    add(wheel);
    for (let i = 0; i < 28; i++) { const a = (i / 28) * Math.PI * 2; add(put(slab(box(0.012, 0.016, 0), 0.1, 0), m.black, -edge + 0.045 + Math.cos(a) * 0.13, mid - 0.05, v(1.42) + Math.sin(a) * 0.13), -a).castShadow = false; }
    for (let i = 0; i < 9; i++) add(put(slab(box(0.012, 0.03, 0.01), 0.13, 0), m.rubber, -edge, mid - 0.065, v(1.72 + i * 0.062)));
    add(put(slab(box(0.05, 0.13, 0.02), 0.075, 0.02), red, -edge, mid - 0.037, v(2.42)));
    for (const [y, long] of [[1.35, 0.42], [1.82, 0.3]] as const) add(put(slab(box(0.05, long, 0.02), 0.085, 0.02), red, edge, mid - 0.042, v(y)));
    // Its foot: the slot, a plug's place, and one for headphones.
    const foot = H / 2 - 0.026;
    add(put(slab(box(1.02, 0.012, 0), 0.17, 0), m.rubber, u(CART), mid - 0.085, foot));
    add(put(slab(box(0.2, 0.012, 0), 0.06, 0), m.rubber, u(1.72), mid - 0.03, foot));
    add(put(new CylinderGeometry(0.045, 0.045, 0.012, 18).rotateX(Math.PI / 2), m.rubber, u(1.94), mid, foot));
    // The cartridge.
    const cart = own(new Group());
    cart.add(put(slab(box(0.96, 0.62, [0, 0, 0.1, 0.1]), 0.145, 0.025, 12), violet));
    const name = put(plate(box(0.7, 0.2, 0.02), 0.7, 0.2), new MeshStandardMaterial({ roughness: 0.5, transparent: true, polygonOffset: true, polygonOffsetFactor: -2, map: picture(560, 160, (c, w) => {
      const s = (w * 0.94) / 244.1;
      c.fillStyle = css('--toy-paper');
      c.translate(w * 0.03, 80 - 34 * s);
      c.scale(s, s);
      for (const [, d] of wordmark.matchAll(/\sd="([^"]+)"/g)) c.fill(new Path2D(d), 'evenodd');
    }) }), 0, 0.147, 0.18);
    name.castShadow = false;
    cart.add(name);
    cart.position.set(u(CART), mid - 0.0725, 0);
    g.add(cart);
    fuse(dial);
    fuse(cart);

    // Off, 0, to on, 1. The cartridge first, then the dial, the light and the screen; off, the screen first.
    let [near, held, rest, moves, at] = [false, false, false, false, 0];
    const soft = (x: number): number => { const t = Math.max(0, Math.min(1, x)); return t * t * (3 - 2 * t); };
    const pose = (): void => {
      cart.position.z = H / 2 - 0.31 + 0.27 - 0.17 * soft(at / 0.5);
      dial.rotation.y = 1.7 - 1.7 * soft((at - 0.3) / 0.7);
      glow.emissiveIntensity = at > 0.72 ? 1.1 : 0.06;
    };
    pose();
    const set = (): void => wake();
    return {
      root: g,
      near(on) { if (on !== near) { near = on; set(); } },
      held(on) {
        if (on === held) return;
        held = on;
        s3.read(on);
        set();
      },
      tap: s3.tap,
      rest(on) { if (on !== rest) { rest = on; set(); } },
      busy: () => near || held || moves || at !== Number(rest),
      tick(dt) {
        const on = near || held || rest;
        const was = at;
        at = STILL() ? Number(on) : Math.max(0, Math.min(1, at + (on ? dt / 0.62 : -dt / 0.5)));
        if (at !== was) pose();
        s3.power(on && at > 0.8, !near && !held);
        moves = s3.tick(dt) || at !== was;
        return moves;
      },
    };
  };

  // ---- The pass, in its clear case: who this is.
  const card3 = (): Thing3 => {
    const g = new Group();
    const [W, T, H] = THINGS.card.size as [number, number, number];
    const hole = box(W, H, 0.12);
    hole.holes.push(box(0.42, 0.09, 0.044, 0, H / 2 - 0.12));
    const clear = rimmed({ color: 0xffffff, opacity: 0.1, roughness: 0.1 }, 0.55);
    g.add(put(slab(hole, T, 0.03, 14), clear));
    const [w, h] = [W - 0.12, H - 0.34];
    const front = put(plate(box(w, h, 0.05), w, h), new MeshStandardMaterial({ roughness: 0.42, map: picture(1000, Math.round((1000 * h) / w), (c, cw, ch) => {
      c.fillStyle = css('--b3-paint');
      c.fillRect(0, 0, cw, ch);
      const ink = (v: number): string => css('--b3-black', v);
      c.fillStyle = css('--print-ground');
      c.fillRect(0, 0, cw, 104);
      c.fillStyle = css('--print-paper');
      c.font = mono(42, 700);
      c.fillText('BENCH PASS', 52, 68);
      c.textAlign = 'right';
      c.fillText('NO. 001', cw - 52, 68);
      c.textAlign = 'left';
      // Where the photo goes: somebody's outline, until there is one.
      c.save();
      c.beginPath();
      c.rect(52, 146, 330, 410);
      c.clip();
      c.fillStyle = css('--b3-satin');
      c.fillRect(0, 0, cw, ch);
      c.fillStyle = css('--b3-steel', 0.45);
      c.beginPath();
      c.arc(217, 306, 78, 0, 7);
      c.ellipse(217, 588, 168, 172, 0, 0, 7);
      c.fill();
      c.fillStyle = css('--b3-paint');
      c.font = mono(34, 700);
      c.textAlign = 'center';
      c.fillText('[YOUR', 217, 492);
      c.fillText('PHOTO]', 217, 532);
      c.restore();
      c.textAlign = 'left';
      c.fillStyle = ink(1);
      c.font = sans(108, 700);
      c.letterSpacing = '-4px';
      c.fillText('Ron', 420, 232);
      c.fillText('Araneta', 420, 332);
      c.letterSpacing = '0px';
      c.font = mono(38, 700);
      c.fillText('BUILDER', 424, 398);
      const r = rng(17);
      c.fillStyle = ink(1);
      for (let x = 424; x < cw - 60; ) { const b = 3 + Math.floor(r() * 4) * 3; c.fillRect(x, 468, b, 88); x += b + 4 + Math.floor(r() * 3) * 3; }
      sheet(c, words.card, 52, 596, cw - 104, 1.98, ink, 0);
    }) }), 0, T + 0.002, 0.09);
    front.castShadow = false;
    g.add(front);
    // The worn plastic over it: nothing but shine and scratches.
    const film_ = put(plate(box(W - 0.04, H - 0.04, 0.1), W, H), new MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: 0.1, roughness: 0.16, depthWrite: false, alphaMap: null, map: null }), 0, T + 0.006);
    const marks = surface(scratches, false, 1.1);
    const fm = film_.material as MeshStandardMaterial;
    fm.onBeforeCompile = (s) => {
      s.uniforms.marks = { value: marks };
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vAt;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvAt = uv;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D marks;\nvarying vec2 vAt;').replace('#include <map_fragment>', 'float mark = texture2D(marks, vAt * vec2(1.0, 1.4) + 0.2).g;\ndiffuseColor.a = 0.03 + mark * 0.55;').replace('#include <roughnessmap_fragment>', 'float roughnessFactor = 0.14 + mark * 0.6;');
    };
    fm.customProgramCacheKey = () => 'worn film';
    film_.castShadow = film_.receiveShadow = false;
    film_.renderOrder = 12;
    g.add(film_);
    return { root: g };
  };

  const all = { console: console3(), card: card3() };
  for (const t of Object.values(all)) fuse(t.root);
  return all;
}

/** A pencil, 17.5 cm of it left (desk.ts has the rest of what lies about). */
export function extras(m: Look, wide: boolean): Group {
  const g = new Group();
  const pencil = new Group();
  const body = put(new CylinderGeometry(0.07, 0.07, 2.9, 6).rotateZ(Math.PI / 2), m.paint);
  pencil.add(body, put(new CylinderGeometry(0.0, 0.068, 0.32, 6).rotateZ(-Math.PI / 2), stuff('--b3-leaf', 0.8), 1.61), put(new CylinderGeometry(0.0, 0.02, 0.08, 6).rotateZ(-Math.PI / 2), m.black, 1.74), put(new CylinderGeometry(0.074, 0.074, 0.2, 16).rotateZ(Math.PI / 2), m.steel, -1.5), put(new CylinderGeometry(0.068, 0.068, 0.16, 16).rotateZ(Math.PI / 2), m.rubber, -1.66));
  const [x, z, turn] = (wide ? PENCIL.wide : PENCIL.tall) as [number, number, number];
  pencil.position.set(x, CLOTH + 0.07, z);
  pencil.rotation.y = turn;
  g.add(pencil);

  return g;
}
