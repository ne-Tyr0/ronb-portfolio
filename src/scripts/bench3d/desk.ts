// What only lies about on the mat: an iced matcha, and a zip bag of electronics bits. Built to the sizes in layout.js (LOOSE),
// which are the real things' own.
import { BufferAttribute, BufferGeometry, CircleGeometry, CylinderGeometry, DoubleSide, Group, LatheGeometry, type Material, Mesh, MeshStandardMaterial, SphereGeometry, TorusGeometry, Vector2 } from 'three';
import type { Look } from './arm';
import { CLOTH, LAYOUTS, LOOSE } from './layout.js';
import { rimmed } from './clear';
import { box, css, picture, put, relief, rng, slab, stuff } from './make';
import { mono } from './print';
import { contacts, type Which } from './room';

type C = CanvasRenderingContext2D;
const clear = (o: Mesh, order = 13): Mesh => {
  o.castShadow = false;
  o.renderOrder = order;
  return o;
};

// ---- Iced matcha in a clear glass, on a wooden coaster.
function matcha(): Group {
  const g = new Group();
  const [wide, tall] = LOOSE.matcha as [number, number, number];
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

  // The drink: milk below, and the green poured over it still finding its way down.
  const [foot, top, floor, up] = [0.72, 0.84, 0.1, tall - 0.1];
  const level = up * 0.8;
  const at = (y: number): number => foot + ((top - foot) * y) / up - 0.014;
  const plumes = (c: C, w: number, h: number, seed: number, many: number, ink: string, from: number, deep: number): void => {
    const r = rng(seed);
    c.filter = `blur(${Math.round(w / 90)}px)`;
    for (let i = 0; i < many; i++) {
      let [x, y] = [r() * w, h * from];
      const long = h * (from + deep * (0.4 + r() * 0.6));
      c.strokeStyle = css(ink, 0.2 + r() * 0.42);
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
    a.addColorStop(0, css('--b3-matcha'));
    a.addColorStop(0.16, css('--b3-matcha-deep'));
    a.addColorStop(0.44, css('--b3-matcha'));
    a.addColorStop(0.62, css('--b3-matcha-foam'));
    a.addColorStop(0.78, css('--b3-milk'));
    a.addColorStop(1, css('--b3-milk'));
    c.fillStyle = a;
    c.fillRect(0, 0, w, h);
    plumes(c, w, h, 8, 34, '--b3-matcha', 0.36, 0.5);
    plumes(c, w, h, 3, 12, '--b3-matcha-deep', 0.2, 0.42);
    plumes(c, w, h, 14, 14, '--b3-milk', 0.12, 0.4);
  });
  const pour = lathe([[at(0), 0], [at(level), level]]);
  g.add(put(pour, new MeshStandardMaterial({ map: side, roughness: 0.3 }), 0, floor + 0.05, 0));
  g.children[g.children.length - 1]!.rotation.y = Math.PI * 0.8; // its seam to the back
  const face = picture(640, 640, (c, w) => {
    c.fillStyle = css('--b3-matcha');
    c.fillRect(0, 0, w, w);
    const r = rng(21);
    c.lineCap = 'round';
    for (let i = 0; i < 46; i++) {
      const [q, a, long] = [30 + r() * 270, r() * 7, 0.5 + r() * 1.7];
      c.filter = `blur(${2 + Math.round(r() * 7)}px)`;
      c.strokeStyle = r() > 0.55 ? css('--b3-matcha-foam', 0.25 + r() * 0.45) : css('--b3-matcha-deep', 0.2 + r() * 0.4);
      c.lineWidth = 6 + r() * 26;
      c.beginPath();
      c.ellipse(w / 2 + (r() - 0.5) * 70, w / 2 + (r() - 0.5) * 70, q, q * (0.6 + r() * 0.35), r() * 3, a, a + long);
      c.stroke();
    }
    c.filter = 'none';
    // Small bubbles, most of them at the glass.
    for (let i = 0; i < 210; i++) {
      const [a, q] = [r() * 7, 312 - r() ** 2 * 150];
      c.fillStyle = css('--b3-matcha-foam', 0.7);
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
  const lathe = (pts: readonly (readonly [number, number])[], n = 14): LatheGeometry => new LatheGeometry(pts.map(([x, y]) => new Vector2(x, y)), n);
  /** A round part lying along x, from its axis' profile. */
  const lying = (pts: readonly (readonly [number, number])[], n = 14) => lathe(pts, n).rotateZ(-Math.PI / 2);
  const [green, blue, gold] = [stuff('--b3-board', 0.5), stuff('--print-ground', 0.5), stuff('--b3-bronze', 0.3, 1)];
  /** Parts on a place of their own, turned as one; roll: tipped on what lies under it. */
  const on = (x: number, y: number, z: number, turn: number, make: (on: Group) => void, roll = 0): void => {
    const b = new Group();
    b.position.set(x, y, z);
    b.rotation.set(roll, turn, roll * 0.4, 'YXZ');
    make(b);
    g.add(b);
  };
  const bit = (b: Group, w_: number, d_: number, h: number, mat: Material, x: number, y: number, z: number, round = 0.006): void => void b.add(put(slab(box(w_, d_, round), h, Math.min(0.008, h / 3), 2), mat, x, y, z));
  /** A chip on its legs, bent out and down to the board. */
  const chip = (b: Group, x: number, y: number, z: number, side: number, n: number): void => {
    bit(b, side, side, 0.045, m.black, x, y + 0.012, z);
    b.add(put(new CylinderGeometry(0.012, 0.012, 0.003, 10), m.steel, x - side * 0.32, y + 0.058, z - side * 0.32));
    for (let i = 0; i < n; i++) for (const s of [-1, 1]) {
      const at = ((i + 0.5) / n - 0.5) * side * 0.9;
      bit(b, side * 0.05, 0.03, 0.012, m.steel, x + at, y + 0.004, z + s * (side / 2 + 0.012), 0);
      bit(b, 0.03, side * 0.05, 0.012, m.steel, x + s * (side / 2 + 0.012), y + 0.004, z + at, 0);
    }
  };
  // A small computer board, 5.1 by 2.1 cm: its chip, its plug, the small parts round them, two rows of pins through it.
  on(-0.3, 0.05, 0.98, 0.35, (b) => {
    bit(b, 1.02, 0.42, 0.034, green, 0, 0, 0, 0.03);
    chip(b, 0.06, 0.034, 0, 0.15, 5);
    bit(b, 0.16, 0.14, 0.058, m.steel, -0.46, 0.034, 0, 0.02);
    bit(b, 0.09, 0.07, 0.03, m.paint, -0.2, 0.034, 0.02, 0.012);
    for (const [x, z, k] of [[-0.3, -0.1, 0], [-0.3, -0.06, 0], [-0.09, 0.09, 1], [0.2, -0.08, 1], [0.24, 0.06, 0], [0.3, -0.02, 0], [0.38, 0.04, 1]] as const) bit(b, 0.034, 0.02, 0.018, k ? stuff('--b3-sand', 0.6) : m.black, x, 0.034, z, 0.003);
    for (const s of [-1, 1]) {
      bit(b, 1.0, 0.045, 0.05, m.black, 0, -0.05, s * 0.178);
      for (let i = 0; i < 20; i++) b.add(put(new CylinderGeometry(0.011, 0.011, 0.075, 6), gold, (i - 9.5) * 0.0508, 0.012, s * 0.178));
    }
  }, 0.05);
  on(0.5, 0.02, 0.42, -0.5, (b) => {
    bit(b, 0.5, 0.36, 0.03, blue, 0, 0, 0, 0.02);
    chip(b, 0.03, 0.03, -0.02, 0.16, 4);
    for (const s of [-1, 1]) b.add(put(new TorusGeometry(0.03, 0.01, 6, 16).rotateX(Math.PI / 2), gold, s * 0.2, 0.031, 0.12));
    for (let i = 0; i < 5; i++) b.add(put(new CylinderGeometry(0.011, 0.011, 0.2, 6).rotateX(Math.PI / 2), gold, (i - 2) * 0.0508, 0.046, 0.21));
    bit(b, 0.27, 0.05, 0.05, m.black, 0, 0.03, 0.15);
  });
  // A chip of eight legs.
  on(0.36, 0.03, 0.97, -0.5, (b) => {
    bit(b, 0.36, 0.24, 0.075, m.black, 0, 0.05, 0, 0.012);
    b.add(put(new CylinderGeometry(0.026, 0.026, 0.004, 12), stuff('--b3-dark', 0.8), -0.15, 0.124, 0));
    for (const s of [-1, 1]) for (let i = 0; i < 4; i++) {
      bit(b, 0.03, 0.05, 0.012, m.steel, (i - 1.5) * 0.095, 0.082, s * 0.135, 0);
      bit(b, 0.026, 0.012, 0.09, m.steel, (i - 1.5) * 0.095, 0, s * 0.156, 0);
    }
  }, 0.1);
  // 5 mm lights: a round nose, a rim at the foot with its flat, two legs.
  ([['--toy-red', 0.72, 1.15, -1.1], ['--b3-tag', 0.56, 1.32, 0.08], ['--b3-stick-green', -0.62, 0.42, 2.4], ['--b3-paint', -0.36, 0.3, 0.3]] as const).forEach(([ink, x, z, turn]) => on(x, 0.02, z, turn, (b) => {
    b.add(put(lying([[0, 0.12], [0.03, 0.112], [0.046, 0.09], [0.053, 0.06], [0.053, -0.07], [0.066, -0.07], [0.066, -0.095], [0, -0.095]], 18), stuff(ink, 0.14), 0, 0.066));
    for (const s of [-1, 1]) b.add(put(new CylinderGeometry(0.007, 0.007, s > 0 ? 0.46 : 0.36, 5).rotateZ(Math.PI / 2 + s * 0.05), m.steel, s > 0 ? -0.31 : -0.26, 0.06, s * 0.027));
  }));
  // One that holds a charge, in the red coil: a sleeve with its pale stripe, a pressed top.
  on(-0.54, 0.02, -0.15, 0.6, (b) => {
    b.add(put(lying([[0, 0.15], [0.064, 0.15], [0.064, 0.142], [0.08, 0.14], [0.083, 0.12], [0.074, 0.105], [0.083, 0.09], [0.083, -0.14], [0, -0.14]], 20), blue, 0, 0.084), put(new CylinderGeometry(0.062, 0.062, 0.006, 18).rotateZ(Math.PI / 2), m.steel, 0.152, 0.084));
    b.add(put(new CylinderGeometry(0.0845, 0.0845, 0.22, 6, 1, true, 0.2, 0.7).rotateZ(Math.PI / 2), stuff('--b3-satin', 0.4), -0.02, 0.084));
    for (const s of [-1, 1]) b.add(put(new CylinderGeometry(0.008, 0.008, 0.26, 5).rotateZ(Math.PI / 2), m.steel, -0.26, 0.084, s * 0.03));
  });
  // Resistors, 6 mm long, thicker at both ends, with their bands; their wires clipped.
  for (const [x, z, turn] of [[-0.5, -0.46, 0.06], [0, -0.36, 0.25], [0.5, -0.49, -0.1], [-0.02, -0.19, -0.2]] as const) on(x, 0.02, z, turn, (b) => {
    b.add(put(lying([[0, 0.082], [0.022, 0.08], [0.034, 0.064], [0.034, 0.044], [0.027, 0.03], [0.027, -0.03], [0.034, -0.044], [0.034, -0.064], [0.022, -0.08], [0, -0.082]], 12), stuff('--b3-sand', 0.5), 0, 0.036), put(new CylinderGeometry(0.0065, 0.0065, 0.54, 5).rotateZ(Math.PI / 2), m.steel, 0, 0.036));
    ([['--b3-coffee', -0.054, 0.0348], ['--toy-red', -0.012, 0.0278], ['--b3-bronze', 0.014, 0.0278], ['--b3-coffee', 0.054, 0.0348]] as const).forEach(([ink, at, q]) => b.add(put(new CylinderGeometry(q, q, 0.012, 12).rotateZ(Math.PI / 2), stuff(ink, 0.5), at, 0.036)));
  });
  // M3 screws, with their thread and the six-sided hole in the head.
  const thread: [number, number][] = [[0, 0.14]];
  for (let i = 0; i <= 22; i++) thread.push([i % 2 ? 0.024 : 0.033, 0.135 - i * 0.0112]);
  for (const [x, z, turn] of [[-0.8, 0.72, 1.2], [0.02, 1.36, 0.1], [-0.35, 1.4, 0.25], [0.88, 0.62, 1.5], [-0.22, 0.02, 1.57]] as const) on(x, 0.02, z, turn, (b) => {
    b.add(put(lying(thread, 10), m.steel, 0, 0.058), put(lying([[0, -0.115], [0.052, -0.115], [0.058, -0.122], [0.058, -0.162], [0.05, -0.17], [0.026, -0.17], [0.026, -0.14], [0, -0.14]], 18), m.steel, 0, 0.058), put(new CylinderGeometry(0.026, 0.026, 0.004, 6).rotateZ(Math.PI / 2), m.black, -0.142, 0.058));
  });
  // A 2 cm cell: its can, the seal round it, its other pole.
  on(0.1, 0.03, 0.12, 0, (b) => void b.add(put(lathe([[0, 0], [0.19, 0], [0.2, 0.01], [0.2, 0.05], [0.192, 0.056], [0.182, 0.05], [0.176, 0.05], [0.172, 0.064], [0.164, 0.068], [0, 0.068]], 36), m.steel), put(new TorusGeometry(0.18, 0.007, 6, 36).rotateX(Math.PI / 2), m.black, 0, 0.052)), 0.08);
  for (const [x, z, a] of [[0.0, 0.5, 0.2], [0.72, 0.86, 1]] as const) on(x, 0.02, z, a, (b) => {
    bit(b, 0.13, 0.13, 0.055, m.black, 0, 0.01, 0, 0.012);
    bit(b, 0.124, 0.124, 0.01, m.steel, 0, 0.062, 0, 0.012);
    b.add(put(new CylinderGeometry(0.034, 0.037, 0.05, 16), m.black, 0, 0.092));
    for (const s of [-1, 1]) for (const k of [-1, 1]) bit(b, 0.018, 0.05, 0.012, m.steel, s * 0.045, 0.006, k * 0.085, 0);
  });
  // Two coils of wire, each held by a turn round its side.
  for (const [ink, x, z] of [['--toy-red', -0.6, -0.12], ['--b3-cord', 0.56, -0.2]] as const) {
    const skin = stuff(ink, 0.42);
    for (let i = 0; i < 7; i++) {
      const o = put(new TorusGeometry(0.215 + (i % 3) * 0.03 + r() * 0.012, 0.0175, 7, 40).rotateX(Math.PI / 2), skin, x + (r() - 0.5) * 0.03, 0.044 + Math.floor(i / 3) * 0.032 + r() * 0.008, z + (r() - 0.5) * 0.03);
      o.rotation.set((r() - 0.5) * 0.1, 0, (r() - 0.5) * 0.1);
      g.add(o);
    }
    for (let i = 0; i < 3; i++) g.add(put(new TorusGeometry(0.066, 0.0165, 6, 18), skin, x + 0.245, 0.074, z + (i - 1) * 0.036));
  }

  // ---- The bag round them: soft, full of a little air, pulled into folds where it is welded and where it closes.
  const zip = -d / 2 + 0.34;
  const ramp = (k: number): number => { const t = Math.max(0, Math.min(1, k)); return t * t * (3 - 2 * t); };
  const film = (nx: number, nz: number, from: number, to: number, y: (x: number, z: number) => number): BufferGeometry => {
    const [pos, uv, ix]: [number[], number[], number[]] = [[], [], []];
    for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) {
      const [x, z] = [(i / nx - 0.5) * w, from + ((to - from) * j) / nz];
      pos.push(x, y(x, z), z);
      uv.push(i / nx, 0.5 - z / d);
    }
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
      const a = j * (nx + 1) + i;
      ix.push(a, a + nx + 1, a + 1, a + 1, a + nx + 1, a + nx + 2);
    }
    const o = new BufferGeometry();
    o.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
    o.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2));
    o.setIndex(ix);
    o.computeVertexNormals();
    return o;
  };
  /** A fold: sharp along its top, running in from an edge and dying away. */
  const crease = (x: number, z: number, [a, b, turn, long, deep]: readonly [number, number, number, number, number]): number => {
    const [u, v] = [(x - a) * Math.cos(turn) + (z - b) * Math.sin(turn), -(x - a) * Math.sin(turn) + (z - b) * Math.cos(turn)];
    return u < 0 || u > long ? 0 : deep * Math.max(0, 1 - Math.abs(v) / (0.05 + u * 0.12)) * Math.sin((Math.PI * u) / long);
  };
  const folds = [[-1, -0.7, 0.35, 0.9, 0.05], [-1, 0.1, -0.3, 0.8, 0.04], [-1, 1.2, -0.75, 0.9, 0.05], [1, -0.5, 2.75, 1.0, 0.05], [1, 0.5, 3.4, 0.8, 0.045], [1, 1.35, 3.9, 0.9, 0.05], [-0.5, 1.5, -1.45, 0.8, 0.045], [0.35, 1.5, -1.75, 0.9, 0.05], [-0.4, zip, 1.35, 0.7, 0.045], [0.5, zip, 1.9, 0.8, 0.05]] as const;
  const swell = (x: number, z: number): number => {
    const full = ramp(Math.min(w / 2 - Math.abs(x), d / 2 - z) / 0.34) * ramp((z - zip) / 0.95);
    const slack = 0.012 * Math.sin(x * 7 + z * 3.1) * Math.sin(z * 5.3 - x * 2.2);
    return 0.02 + full * (high - 0.075 + slack) + folds.reduce((s, f) => s + crease(x, z, f), 0) * Math.min(1, full * 1.6 + 0.12);
  };
  const crinkle = relief(512, 768, (c, W, H) => {
    c.fillStyle = '#808080';
    c.fillRect(0, 0, W, H);
    const s = rng(41);
    for (let i = 0; i < 150; i++) {
      const [x, y, a, long] = [s() * W, s() * H, s() * 6.3, 20 + s() * 120];
      const [u, v] = [x + Math.cos(a) * long, y + Math.sin(a) * long];
      const k = c.createLinearGradient(x, y, u, v);
      const ink = s() > 0.5 ? '255 255 255' : '0 0 0';
      k.addColorStop(0, `rgb(${ink} / 0)`);
      k.addColorStop(0.5, `rgb(${ink} / ${0.15 + s() * 0.3})`);
      k.addColorStop(1, `rgb(${ink} / 0)`);
      c.filter = `blur(${1 + Math.round(s() * 3)}px)`;
      c.strokeStyle = k;
      c.lineWidth = 2 + s() * 9;
      c.beginPath();
      c.moveTo(x, y);
      c.quadraticCurveTo((x + u) / 2 + (s() - 0.5) * 40, (y + v) / 2 + (s() - 0.5) * 40, u, v);
      c.stroke();
    }
    c.filter = 'none';
  }, 5);
  const print = picture(720, Math.round((720 * d) / w), (c, W, H) => {
    const k = W / w;
    c.fillStyle = 'rgb(255 255 255 / 0.07)';
    c.fillRect(0, 0, W, H);
    // The white patch to write on.
    const [a, b, x, y] = [1.3 * k, 0.44 * k, 0.35 * k, 0.58 * k];
    c.fillStyle = css('--b3-paint', 0.94);
    c.beginPath();
    c.roundRect(x, y, a, b, 0.03 * k);
    c.fill();
    c.fillStyle = css('--b3-black');
    c.font = mono(0.15 * k, 700);
    c.textAlign = 'center';
    c.fillText('BITS', W / 2, y + 0.2 * k);
    c.fillStyle = css('--b3-black', 0.4);
    c.fillRect(x + 0.1 * k, y + 0.34 * k, a - 0.2 * k, 2);
  });
  const skin = rimmed({ map: print, normalMap: crinkle, normalScale: new Vector2(0.5, 0.5), roughness: 0.13, side: DoubleSide }, 0.7, 1.7);
  const top = clear(put(film(44, 60, zip - 0.02, d / 2, swell), skin), 13);
  top.receiveShadow = false;
  g.add(top);
  // Over the zip its two lips stand a little apart, for a finger to find.
  g.add(clear(put(film(30, 6, -d / 2, zip, () => 0.016), skin), 12));
  g.add(clear(put(film(30, 8, -d / 2 + 0.03, zip, (x, z) => { const k = (zip - z) / 0.31; return 0.03 + k * k * (0.13 + 0.05 * Math.sin(x * 3.2 + 0.6)) * (1 - Math.abs(x) ** 6 * 0.8); }), skin), 14));
  // Welded down both sides and along the foot: pressed flat, in ribs.
  const weld = rimmed({ color: 0xffffff, opacity: 0.2, roughness: 0.25 }, 0.6);
  for (const s of [-1, 1]) g.add(clear(put(slab(box(0.045, d - 0.02, 0.01), 0.026, 0.008), weld, s * (w / 2 - 0.022), 0.006, 0)));
  g.add(clear(put(slab(box(w, 0.05, 0.01), 0.026, 0.008), weld, 0, 0.006, d / 2 - 0.025)));
  // Its track: two round ribs on a band, one pressed into the other, crushed flat at both ends.
  const lock = stuff('--b3-cord', 0.36);
  const rib = (): BufferGeometry => new CylinderGeometry(0.021, 0.021, w - 0.16, 10).rotateZ(Math.PI / 2);
  g.add(put(slab(box(w - 0.03, 0.17, 0.02), 0.014, 0.004), lock, 0, 0.016, zip + 0.01));
  for (const z of [-0.032, 0.05]) g.add(put(rib(), lock, 0, 0.044, zip + z));
  for (const s of [-1, 1]) g.add(put(slab(box(0.09, 0.15, 0.03), 0.022, 0.01), lock, s * (w / 2 - 0.07), 0.026, zip + 0.01));
  return g;
}

/** All of it, where it lies for this shape of screen, with the dark under it. */
export function desk(m: Look, which: Which): Group {
  const g = new Group();
  const all = LAYOUTS[which].loose.filter((p) => p.kind !== 'jar');
  for (const p of all) {
    const o = p.kind === 'matcha' ? matcha() : bag(m);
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
