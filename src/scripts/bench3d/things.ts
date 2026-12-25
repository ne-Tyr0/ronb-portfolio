// What lies on the bench: each a section of the site. Built to THINGS' sizes (layout.js), standing or lying on y 0, its
// front up. What the owner has not sent yet says so on itself.
import { type BufferGeometry, CylinderGeometry, Group, LatheGeometry, Mesh, MeshStandardMaterial, type Object3D, Shape, SphereGeometry, Vector2, VideoTexture, SRGBColorSpace, TextureLoader, type Texture } from 'three';
import type { Look } from './arm';
import scratches from '../../assets/bench/scratches.webp?url';
import { CLOTH, THINGS } from './layout.js';
import { box, css, fuse, grain, kin, picture, plate, put, relief, rng, slab, stuff, tiled } from './make';
import { filled, mono, sans, sheet, type Words } from './print';
import { surface } from './room';
import wordmark from '../../assets/ronsole/wordmark.svg?raw';
import { url } from '../../lib/url';

export type { Words };
export interface Thing3 {
  root: Object3D;
  /** Held up to the visitor (or let go): what it does then. */
  held?(on: boolean): void;
  /** Touched while it is held up: the other side of what it shows. */
  tap?(): void;
  /** Its own moving part; true while it still moves. */
  tick?(dt: number): boolean;
}
const lathe = (pts: readonly (readonly [number, number])[], n = 48): BufferGeometry => new LatheGeometry(pts.map(([x, y]) => new Vector2(x, y)), n);
const pill = (r: number, h: number, bevel: number, n = 40): BufferGeometry => lathe([[0, 0], [r, 0], [r, h - bevel], [r - bevel * 0.3, h - bevel * 0.3], [r - bevel, h], [0, h]], n);

/** A film on a screen: a still until it is held up, then it plays. */
function film(name: string, wake: () => void): { map: Texture; play(on: boolean): void; news(): boolean } {
  const still = new TextureLoader().load(url(`film/${name}.webp`), wake);
  still.colorSpace = SRGBColorSpace;
  still.anisotropy = 8;
  const v = document.createElement('video');
  Object.assign(v, { muted: true, loop: true, playsInline: true, preload: 'none', src: url(`film/${name}.mp4`) });
  const move = new VideoTexture(v);
  move.colorSpace = SRGBColorSpace;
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
      v.play().then(() => (f.map = move), () => {});
    },
  };
  return f;
}
/** A screen: its film, and a page that comes up over it from its foot, as far as that page is high. */
function screens(name: string, w: number, h: number, px: number, high: number, r: number, wake: () => void, paint: (c: CanvasRenderingContext2D, w: number, h: number) => void): { o: Mesh; held(on: boolean): void; tap(): void; tick(dt: number): boolean } {
  const f = film(name, wake);
  const page = picture(px, Math.round((px * h * high) / w), paint);
  const up = { value: 0 };
  const m = new MeshStandardMaterial({ color: 0x050506, roughness: 0.16, metalness: 0, emissive: 0xffffff, emissiveMap: f.map, emissiveIntensity: 0.86, roughnessMap: null });
  const marks = surface(scratches, false, 1.4);
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { up, page: { value: page }, marks: { value: marks } });
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float up;\nuniform sampler2D page;\nuniform sampler2D marks;')
      // Fine scratches, seen only where the light catches them.
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = min(0.8, roughnessFactor + texture2D(marks, vEmissiveMapUv * vec2(1.3, 1.7)).g * 1.1);')
      .replace('#include <emissivemap_fragment>', `vec4 lit = texture2D(emissiveMap, vEmissiveMapUv);
#ifdef DECODE_VIDEO_TEXTURE_EMISSIVE
lit = sRGBTransferEOTF(lit);
#endif
float top = up * ${high.toFixed(4)};
if (vEmissiveMapUv.y < top) lit = texture2D(page, vec2(vEmissiveMapUv.x, 1.0 - (top - vEmissiveMapUv.y) / ${high.toFixed(4)}));
else lit.rgb *= 1.0 - 0.45 * up * smoothstep(top + 0.09, top, vEmissiveMapUv.y);
totalEmissiveRadiance *= lit.rgb;`);
  };
  m.customProgramCacheKey = () => `screen ${high}`;
  const o = put(plate(box(w, h, r), w, h, 24), m);
  o.castShadow = false;
  let [on, want, t, wait] = [false, 0, 0, 0];
  return {
    o,
    held(v) {
      if (v === on) return;
      on = v;
      f.play(v);
      wait = v ? 2.1 : 0;
      if (!v) want = 0;
    },
    tap() {
      wait = 0;
      want = want ? 0 : 1;
      wake();
    },
    tick(dt) {
      if (m.emissiveMap !== f.map) m.emissiveMap = f.map;
      // The film first, then what there is to read about it.
      if (wait > 0 && (wait -= dt) <= 0) want = 1;
      if (t !== want) t = want > t ? Math.min(1, t + dt / 0.75) : Math.max(0, t - dt / 0.6);
      up.value = 1 - (1 - t) ** 3;
      return f.news() || t !== want;
    },
  };
}

export function buildThings(m: Look, wake: () => void, words: Words): Record<'console' | 'card', Thing3> {
  const cast = tiled(relief(256, 256, (c) => grain(c, 256, 256, 23, 90), 0.5), 2);
  const moulded = kin({ normalMap: cast, normalScale: new Vector2(0.12, 0.12) });
  const plastic = (name: string, rough = 0.5): MeshStandardMaterial => {
    const m = stuff(name, rough);
    m.userData.kin = moulded;
    return m;
  };

  // ---- Ronsole: the handheld, as the Lab's drawing has it (300 by 476 there).
  const console3 = (): Thing3 => {
    const g = new Group();
    const [W, , H] = THINGS.console.size as [number, number, number];
    const u = (x: number): number => (x / 300 - 0.5) * W;
    const v = (y: number): number => (y / 476 - 0.5) * H;
    const k = W / 300;
    const shell = plastic('--toy-shell');
    const [slate, dark, red, blue, violet] = [plastic('--toy-slate', 0.42), plastic('--toy-dark', 0.38), plastic('--toy-red', 0.32), plastic('--toy-blue', 0.4), plastic('--toy-violet', 0.45)];
    const corners: [number, number, number, number] = [14 * k, 14 * k, 76 * k, 14 * k];
    const y0 = 0.4;
    g.add(put(slab(box(W, H, corners), 0.19, 0.045, 18), shell), put(slab(box(W - 0.02, H - 0.02, corners), 0.03, 0), dark, 0, 0.19), put(slab(box(W, H, corners), y0 - 0.21, 0.06, 18), shell, 0, 0.21));
    // The cartridge, standing out of its back.
    const cw = 204 * k;
    g.add(put(slab(box(cw, 0.62, [0.05, 0.05, 0, 0]), 0.2, 0.03), violet, 0, 0.11, -H / 2 - 0.12));
    const label = picture(512, 132, (c, w, h) => {
      c.fillStyle = css('--toy-paper');
      c.fillRect(0, 0, w, h);
      const img = new Image();
      img.onload = () => {
        const s = (h * 0.74) / img.height;
        c.drawImage(img, (w - img.width * s) / 2, h * 0.13, img.width * s, h * 0.74);
        label.needsUpdate = true;
        wake();
      };
      img.src = `data:image/svg+xml,${encodeURIComponent(wordmark.replace(/currentColor/gi, css('--toy-violet')).replace('<svg', `<svg fill="${css('--toy-violet')}"`))}`;
    }, true, true);
    // Its picture in one stroke: shoulder line, screw heads, the ring round the cross and the buttons, the maker's name.
    const marks = picture(1024, Math.round((1024 * 476) / 300), (c, w) => {
      const s = w / 300;
      c.scale(s, s);
      c.strokeStyle = css('--toy-dark', 0.34);
      c.lineWidth = 1.4;
      const line = (a: number, b: number, x: number, y: number): void => { c.beginPath(); c.moveTo(a, b); c.lineTo(x, y); c.stroke(); };
      line(5, 27, 295, 27);
      line(26, 4, 26, 26);
      line(274, 4, 274, 26);
      c.fillStyle = css('--toy-dark', 0.13);
      c.beginPath();
      c.arc(74, 350, 48, 0, 7);
      c.fill();
      c.save();
      c.translate(226, 341);
      c.rotate(-0.42);
      c.beginPath();
      c.roundRect(-63, -30, 126, 60, 30);
      c.fill();
      c.restore();
      c.fillStyle = css('--toy-dark');
      c.font = sans(16, 700);
      c.letterSpacing = '2.4px';
      c.fillText('RONSOLE', 25, 285);
    });
    const face = (map: Texture, more = {}): MeshStandardMaterial => new MeshStandardMaterial({ map, roughness: 0.55, transparent: true, ...more });
    const top = put(plate(box(W - 0.12, H - 0.12, 0.05), W, H), face(marks, { polygonOffset: true, polygonOffsetFactor: -2 }), 0, y0 + 0.001);
    top.castShadow = false;
    const lab = put(plate(box(cw * 0.72, 0.24, 0.02), cw * 0.72, 0.24), face(label, { transparent: false }), 0, 0.311, -H / 2 - 0.3);
    lab.castShadow = false;
    g.add(top, lab);
    g.add(put(slab(box(256 * k, 216 * k, [12 * k, 12 * k, 44 * k, 12 * k]), 0.035, 0.015), slate, u(150), y0 - 0.005, v(150)));
    g.add(put(slab(box(226 * k, 172 * k, 6 * k), 0.02, 0.006), dark, u(150), y0 + 0.022, v(143)));
    const s3 = screens('ronsole', 216 * k, 162 * k, 960, 1, 4 * k, wake, (c, w, h) => {
      c.fillStyle = css('--toy-night');
      c.fillRect(0, 0, w, h);
      c.fillStyle = css('--toy-day');
      c.fillRect(0, 0, w, 58);
      c.fillStyle = css('--toy-night');
      c.font = mono(25, 700);
      c.fillText('RONSOLE', 40, 39);
      c.textAlign = 'right';
      c.fillText('A: PLAY THE FILM', w - 40, 39);
      filled(c, words.console, 34, 84, w - 68, h - 14, 2.6, (v) => css('--toy-day', v), 0);
    });
    s3.o.position.set(u(150), y0 + 0.045, v(143));
    g.add(s3.o);
    const led = put(new SphereGeometry(0.03, 14, 10), new MeshStandardMaterial({ color: 0x220808, emissive: red.color, emissiveIntensity: 0.25, roughness: 0.3 }), u(35), y0 + 0.03, v(112));
    g.add(led);
    const cross = new Shape();
    const [r, t] = [38 * k, 13 * k];
    ([[-t, -r], [t, -r], [t, -t], [r, -t], [r, t], [t, t], [t, r], [-t, r], [-t, t], [-r, t], [-r, -t], [-t, -t]] as const).forEach(([x, y], i) => (i ? cross.lineTo(x, y) : cross.moveTo(x, y)));
    g.add(put(slab(cross, 0.1, 0.025), dark, u(74), y0 - 0.01, v(350)));
    for (const [x, y] of [[200, 353], [252, 330]] as const) g.add(put(pill(21 * k, 0.12, 0.03), red, u(x), y0 - 0.01, v(y)));
    for (const [x, y] of [[104, 432], [152, 432]] as const) {
      const b = put(slab(box(36 * k, 11 * k, 5.4 * k), 0.06, 0.015), blue, u(x), y0 - 0.01, v(y));
      b.rotation.y = 0.42;
      g.add(b);
    }
    for (let i = 0; i < 6; i++) {
      const s = put(slab(box(5.4 * k, 50 * k, 2.6 * k), 0.012, 0), dark, u(198 + i * 13), y0 - 0.004, v(421 + (5 - i) * 3));
      s.rotation.y = -0.42;
      s.castShadow = false;
      g.add(s);
    }
    return {
      root: g,
      held(on) {
        s3.held(on);
        (led.material as MeshStandardMaterial).emissiveIntensity = on ? 2.4 : 0.25;
      },
      tap: s3.tap,
      tick: s3.tick,
    };
  };

  // ---- The pass, in its clear case: who this is.
  const card3 = (): Thing3 => {
    const g = new Group();
    const [W, T, H] = THINGS.card.size as [number, number, number];
    const hole = box(W, H, 0.12);
    hole.holes.push(box(0.42, 0.09, 0.044, 0, H / 2 - 0.12));
    const clear = new MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: 0.13, roughness: 0.1, metalness: 0 });
    clear.roughnessMap = null;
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
    g.add(put(slab(box(0.2, 0.3, 0.05), 0.045, 0.015), m.steel, 0, T - 0.02, -H / 2 + 0.02));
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
  pencil.position.set(...((wide ? [-2.42, CLOTH + 0.07, 6.1] : [-4.5, CLOTH + 0.07, 12.4]) as [number, number, number]));
  pencil.rotation.y = wide ? 1.68 : 1.5;
  g.add(pencil);

  return g;
}
