// What only lies about on the mat: an iced coffee, and a zip bag of electronics bits. Built to the sizes in layout.js (LOOSE),
// which are the real things' own.
import { BufferAttribute, BufferGeometry, CircleGeometry, CylinderGeometry, DoubleSide, Group, LatheGeometry, Mesh, MeshStandardMaterial, SphereGeometry, TorusGeometry, Vector2 } from 'three';
import type { Look } from './arm';
import { CLOTH, LAYOUTS, LOOSE } from './layout.js';
import { box, css, picture, put, rng, slab, stuff } from './make';
import { mono } from './print';
import { contacts, type Which } from './room';

type C = CanvasRenderingContext2D;
const clear = (o: Mesh, order = 13): Mesh => {
  o.castShadow = false;
  o.renderOrder = order;
  return o;
};

// ---- Iced coffee in a clear glass, on a wooden coaster.
function coffee(): Group {
  const g = new Group();
  const [wide, tall] = LOOSE.coffee as [number, number, number];
  const lathe = (pts: readonly (readonly [number, number])[], n = 56): LatheGeometry => new LatheGeometry(pts.map(([x, y]) => new Vector2(x, y)), n);
  const wood = picture(512, 512, (c, w) => {
    c.fillStyle = css('--b3-wood');
    c.fillRect(0, 0, w, w);
    const r = rng(5);
    for (let i = 0; i < 70; i++) {
      const y = r() * w;
      c.strokeStyle = r() > 0.4 ? `rgb(0 0 0 / ${0.05 + r() * 0.14})` : `rgb(255 255 255 / ${r() * 0.07})`;
      c.lineWidth = 0.8 + r() * 3;
      c.beginPath();
      c.moveTo(0, y);
      c.bezierCurveTo(w * 0.3, y + (r() - 0.5) * 40, w * 0.7, y + (r() - 0.5) * 40, w, y + (r() - 0.5) * 20);
      c.stroke();
    }
  });
  const rest = wide / 2;
  const grain = new MeshStandardMaterial({ map: wood, roughness: 0.62 });
  g.add(put(lathe([[0, 0], [rest - 0.04, 0], [rest, 0.03], [rest, 0.1], [rest - 0.03, 0.125], [rest - 0.12, 0.125], [rest - 0.15, 0.1], [0, 0.1]]), stuff('--b3-wood', 0.6)));
  g.add(put(new CircleGeometry(rest - 0.14, 48).rotateX(-Math.PI / 2), grain, 0, 0.102, 0));

  // The drink: dark below, milk still finding its way down.
  const [foot, top, floor, up] = [0.72, 0.84, 0.1, tall - 0.1];
  const level = up * 0.8;
  const at = (y: number): number => foot + ((top - foot) * y) / up - 0.014;
  const milk = (c: C, w: number, h: number, seed: number, plumes: number): void => {
    const r = rng(seed);
    c.filter = `blur(${Math.round(w / 90)}px)`;
    for (let i = 0; i < plumes; i++) {
      let [x, y] = [r() * w, -h * 0.05];
      const long = h * (0.35 + r() * 0.6);
      c.strokeStyle = css('--b3-milk', 0.22 + r() * 0.4);
      c.lineWidth = w * (0.012 + r() * 0.05);
      c.lineCap = 'round';
      c.beginPath();
      c.moveTo(x, y);
      while (y < long) {
        const [u, v] = [x + (r() - 0.5) * w * 0.16, y + h * 0.13];
        c.quadraticCurveTo(x + (r() - 0.5) * w * 0.12, (y + v) / 2, u, v);
        [x, y] = [u, v];
      }
      c.stroke();
    }
    c.filter = 'none';
  };
  const side = picture(1024, 512, (c, w, h) => {
    const a = c.createLinearGradient(0, 0, 0, h);
    a.addColorStop(0, css('--b3-latte'));
    a.addColorStop(0.45, css('--b3-coffee'));
    a.addColorStop(1, css('--b3-coffee'));
    c.fillStyle = a;
    c.fillRect(0, 0, w, h);
    milk(c, w, h, 8, 26);
  });
  const pour = lathe([[at(0), 0], [at(level), level]]);
  g.add(put(pour, new MeshStandardMaterial({ map: side, roughness: 0.3 }), 0, floor + 0.05, 0));
  g.children[g.children.length - 1]!.rotation.y = Math.PI * 0.8; // its seam to the back
  const face = picture(640, 640, (c, w) => {
    c.fillStyle = css('--b3-latte');
    c.fillRect(0, 0, w, w);
    const r = rng(21);
    c.lineCap = 'round';
    for (let i = 0; i < 46; i++) {
      const [q, a, long] = [30 + r() * 270, r() * 7, 0.5 + r() * 1.7];
      c.filter = `blur(${2 + Math.round(r() * 7)}px)`;
      c.strokeStyle = r() > 0.55 ? css('--b3-milk', 0.2 + r() * 0.4) : css('--b3-coffee', 0.3 + r() * 0.45);
      c.lineWidth = 6 + r() * 26;
      c.beginPath();
      c.ellipse(w / 2 + (r() - 0.5) * 70, w / 2 + (r() - 0.5) * 70, q, q * (0.6 + r() * 0.35), r() * 3, a, a + long);
      c.stroke();
    }
    c.filter = 'none';
    // Small bubbles, most of them at the glass.
    for (let i = 0; i < 210; i++) {
      const [a, q] = [r() * 7, 312 - r() ** 2 * 150];
      c.fillStyle = css('--b3-milk', 0.5);
      c.beginPath();
      c.arc(w / 2 + Math.cos(a) * q, w / 2 + Math.sin(a) * q, 1 + r() * 3, 0, 7);
      c.fill();
    }
  });
  const y = floor + 0.05 + level;
  g.add(put(new CircleGeometry(at(level), 56).rotateX(-Math.PI / 2), new MeshStandardMaterial({ map: face, color: 0xc8c8c8, roughness: 0.22 }), 0, y, 0));
  // Ice of about 2 cm, floating as ice does: most of it under.
  const ice = new MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: 0.42, roughness: 0.07, depthWrite: false });
  const one = slab(box(0.4, 0.4, 0.07), 0.4, 0.06, 5).translate(0, -0.2, 0);
  for (const [x, z, a, b, high] of [[-0.3, -0.27, 0.4, 0.12, -0.06], [0.28, -0.32, 1.1, -0.18, -0.09], [0.4, 0.2, 0.2, 0.2, -0.05], [-0.1, 0.36, 0.8, -0.1, -0.08], [-0.46, 0.17, 1.3, 0.24, -0.11]] as const) {
    const o = clear(put(one, ice, x, y + high, z), 11);
    o.rotation.set(b, a, b * 0.7);
    g.add(o);
  }
  const glass = (opacity: number): MeshStandardMaterial => new MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity, roughness: 0.04, metalness: 0, depthWrite: false });
  g.add(clear(put(lathe([[0, 0], [foot - 0.05, 0], [foot, 0.04], [top, up], [top - 0.02, up + 0.012], [top - 0.05, up]]), glass(0.17), 0, floor, 0)));
  g.add(clear(put(new TorusGeometry(top - 0.024, 0.024, 8, 64).rotateX(Math.PI / 2), glass(0.5), 0, floor + up, 0), 14));
  // Cold glass in a warm room.
  const r = rng(33);
  const wet = glass(0.34);
  for (let i = 0; i < 46; i++) {
    const [a, h, s] = [r() * 7, 0.2 + r() * level * 0.9, 0.35 + r() * 0.65];
    const q = foot + ((top - foot) * h) / up;
    const o = clear(put(new SphereGeometry(0.021 * s, 6, 5), wet, Math.cos(a) * q, floor + h, Math.sin(a) * q), 14);
    o.scale.y = 1.35;
    g.add(o);
  }
  return g;
}

// ---- A small zip bag of electronics bits.
function bag(m: Look): Group {
  const g = new Group();
  const [w, high, d] = LOOSE.bag as [number, number, number];
  const r = rng(12);
  const lay = (o: Mesh, x: number, y: number, z: number, turn = 0): Mesh => { o.position.set(x, y, z); o.rotation.y = turn; g.add(o); return o; };
  const [green, blue, gold] = [stuff('--b3-board', 0.55), stuff('--print-ground', 0.55), stuff('--b3-bronze', 0.3, 1)];
  /** Parts on a board of their own, turned as one. */
  const board = (x: number, z: number, turn: number, make: (on: Group) => void): void => {
    const b = new Group();
    b.position.set(x, 0.02, z);
    b.rotation.y = turn;
    make(b);
    g.add(b);
  };
  // A small computer board, 5.1 by 2.1 cm, with its two rows of pins.
  board(-0.3, 0.98, 0.35, (b) => {
    b.add(put(slab(box(1.02, 0.42, 0.03), 0.022, 0.003), green), put(slab(box(0.14, 0.14, 0.005), 0.02, 0.004), m.black, 0.06, 0.022), put(slab(box(0.15, 0.13, 0.02), 0.052, 0.01), m.steel, -0.46, 0.022), put(slab(box(0.09, 0.06, 0.01), 0.03, 0.005), m.paint, -0.2, 0.022));
    for (const s of [-1, 1]) for (let i = 0; i < 20; i++) b.add(put(slab(box(0.028, 0.032, 0.008), 0.004, 0), gold, (i - 9.5) * 0.0508, 0.022, s * 0.178));
  });
  board(0.5, 0.42, -0.5, (b) => {
    b.add(put(slab(box(0.5, 0.36, 0.02), 0.022, 0.003), blue), put(slab(box(0.17, 0.17, 0.005), 0.03, 0.004), m.black, 0.03, 0.022));
    for (let i = 0; i < 5; i++) b.add(put(slab(box(0.026, 0.05, 0.005), 0.005, 0), gold, (i - 2) * 0.0508, 0.022, 0.14));
  });
  // 5 mm lights on their two legs.
  [['--toy-red', 0.72, 1.15, -1.1], ['--b3-tag', 0.42, 1.22, -1.2], ['--b3-stick-green', -0.62, 0.42, 2.4], ['--b3-paint', -0.36, 0.3, 0.3]].forEach(([ink, x, z, turn]) => board(x as number, z as number, turn as number, (b) => {
    const lens = stuff(ink as string, 0.2);
    b.add(put(new CylinderGeometry(0.05, 0.05, 0.12, 12).rotateZ(Math.PI / 2), lens, 0, 0.05), put(new SphereGeometry(0.05, 12, 8), lens, 0.06, 0.05), put(new CylinderGeometry(0.058, 0.058, 0.02, 12).rotateZ(Math.PI / 2), lens, -0.06, 0.05));
    for (const s of [-1, 1]) b.add(put(new CylinderGeometry(0.005, 0.005, s > 0 ? 0.5 : 0.42, 5).rotateZ(Math.PI / 2), m.steel, s > 0 ? -0.32 : -0.28, 0.05, s * 0.025));
  }));
  // Resistors, 6 mm long, with their bands, their wires clipped.
  for (const [x, z, turn] of [[-0.5, -0.46, 0.06], [0, -0.36, 0.25], [0.5, -0.49, -0.1], [-0.02, -0.19, -0.2]] as const) board(x, z, turn, (b) => {
    b.add(put(new CylinderGeometry(0.024, 0.024, 0.13, 8).rotateZ(Math.PI / 2), stuff('--b3-sand', 0.6), 0, 0.03), put(new CylinderGeometry(0.0055, 0.0055, 0.54, 5).rotateZ(Math.PI / 2), m.steel, 0, 0.03));
    ['--b3-coffee', '--toy-red', '--b3-bronze'].forEach((ink, k) => b.add(put(new CylinderGeometry(0.0255, 0.0255, 0.014, 8).rotateZ(Math.PI / 2), stuff(ink, 0.6), (k - 1) * 0.034, 0.03)));
  });
  // M3 screws.
  for (const [x, z, turn] of [[-0.78, 0.72, 1.2], [0.02, 1.3, 0.1], [-0.35, 1.39, 0.25], [0.85, 0.2, 1.5], [-0.22, 0.02, 1.57]] as const) board(x, z, turn, (b) => {
    b.add(put(new CylinderGeometry(0.03, 0.03, 0.24, 8).rotateZ(Math.PI / 2), m.steel, 0, 0.05), put(new CylinderGeometry(0.055, 0.055, 0.05, 12).rotateZ(Math.PI / 2), m.steel, -0.14, 0.055));
  });
  // A 2 cm cell, two push buttons, two coils of wire.
  lay(put(new CylinderGeometry(0.2, 0.2, 0.064, 32), m.steel), 0.1, 0.055, 0.12);
  for (const [x, z, a] of [[0.02, 0.47, 0.2], [0.74, 0.84, 1]] as const) {
    lay(put(slab(box(0.12, 0.12, 0.01), 0.07, 0.008), m.black), x, 0.02, z, a);
    lay(put(new CylinderGeometry(0.035, 0.035, 0.03, 12), m.steel), x, 0.1, z);
  }
  for (const [ink, x, z] of [['--toy-red', -0.6, -0.12], ['--b3-cord', 0.56, -0.2]] as const) for (let i = 0; i < 4; i++) {
    const o = lay(put(new TorusGeometry(0.24 + r() * 0.03, 0.014, 6, 36).rotateX(Math.PI / 2), stuff(ink, 0.5)), x + (r() - 0.5) * 0.05, 0.04 + i * 0.02, z + (r() - 0.5) * 0.05);
    o.rotation.set((r() - 0.5) * 0.08, 0, (r() - 0.5) * 0.08);
  }

  // The bag round them: soft, a little full, flat where it closes.
  const zip = -d / 2 + 0.3;
  const [nx, nz] = [26, 38];
  const [pos, uv, ix]: [number[], number[], number[]] = [[], [], []];
  const ramp = (t: number): number => { const k = Math.max(0, Math.min(1, t)); return k * k * (3 - 2 * k); };
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) {
    const [u, v] = [i / nx, j / nz];
    const [x, z] = [(u - 0.5) * w, (v - 0.5) * d];
    const full = ramp(Math.min(w / 2 - Math.abs(x), d / 2 - z) / 0.22) * ramp((z - zip) / 0.5);
    const fold = Math.sin(x * 7 + z * 3.1) * Math.sin(z * 5.3 - x * 2.2) + 0.6 * Math.sin(x * 13 - z * 9) + 0.5 * Math.sin(z * 17 + x * 4);
    pos.push(x, 0.018 + full * (high - 0.045 + fold * 0.012), z);
    uv.push(u, 1 - v);
  }
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const a = j * (nx + 1) + i;
    ix.push(a, a + nx + 1, a + 1, a + 1, a + nx + 1, a + nx + 2);
  }
  const film = new BufferGeometry();
  film.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  film.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2));
  film.setIndex(ix);
  film.computeVertexNormals();
  const print = picture(720, Math.round((720 * d) / w), (c, W, H) => {
    const k = W / w;
    c.fillStyle = 'rgb(255 255 255 / 0.13)';
    c.fillRect(0, 0, W, H);
    // Welded down both sides and along the foot.
    c.strokeStyle = 'rgb(255 255 255 / 0.4)';
    c.lineWidth = 0.03 * k;
    c.strokeRect(0.03 * k, 0.03 * k, W - 0.06 * k, H - 0.06 * k);
    // The white patch to write on.
    const [a, b, x, y] = [1.3 * k, 0.5 * k, 0.35 * k, 0.5 * k];
    c.fillStyle = css('--b3-paint', 0.93);
    c.fillRect(x, y, a, b);
    c.fillStyle = css('--b3-black');
    c.font = mono(0.15 * k, 700);
    c.textAlign = 'center';
    c.fillText('BITS', W / 2, y + 0.22 * k);
    c.fillStyle = css('--b3-black', 0.4);
    c.fillRect(x + 0.1 * k, y + 0.38 * k, a - 0.2 * k, 2);
  });
  g.add(clear(put(film, new MeshStandardMaterial({ map: print, transparent: true, roughness: 0.09, side: DoubleSide, depthWrite: false })), 13));
  const lock = stuff('--b3-cord', 0.4);
  for (const z of [0, 0.055]) g.add(put(slab(box(w - 0.02, 0.026, 0.01), 0.034, 0.008), lock, 0, 0.012, zip + z));
  return g;
}

/** All of it, where it lies for this shape of screen, with the dark under it. */
export function desk(m: Look, which: Which): Group {
  const g = new Group();
  const all = LAYOUTS[which].loose;
  for (const p of all) {
    const o = p.kind === 'coffee' ? coffee() : bag(m);
    o.position.set(p.x, CLOTH, p.z);
    o.rotation.y = (p.turn * Math.PI) / 180;
    g.add(o);
  }
  g.add(contacts(all.map((p) => {
    const [w, , d] = LOOSE[p.kind] as [number, number, number];
    return { x: p.x, y: CLOTH + 0.012, z: p.z, turn: (p.turn * Math.PI) / 180, w: w * 0.72, h: d * 0.72 };
  }), 0.55).o);
  return g;
}
