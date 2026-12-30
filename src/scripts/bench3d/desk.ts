// What only lies about on the mat, besides the jars (jars.ts): an iced matcha, or one whisked in a bowl. Built within the size
// in layout.js (LOOSE), which is the real glass' own.
import { CatmullRomCurve3, CircleGeometry, Group, LatheGeometry, Mesh, MeshStandardMaterial, SphereGeometry, TorusGeometry, TubeGeometry, Vector2, Vector3 } from 'three';
import type { Choices } from './choices';
import { CLOTH, LAYOUTS, LOOSE } from './layout.js';
import { box, css, picture, put, rng, slab, stuff } from './make';
import { contacts, type Which } from './room';

type C = CanvasRenderingContext2D;
const clear = (o: Mesh, order = 13): Mesh => {
  o.castShadow = false;
  o.renderOrder = order;
  return o;
};

const lathe = (pts: readonly (readonly [number, number])[], n = 56): LatheGeometry => new LatheGeometry(pts.map(([x, y]) => new Vector2(x, y)), n);
/** The top of the drink, from above: foam turning on green, and this many small bubbles. */
const top3 = (bubbles: number, edge: number): MeshStandardMaterial['map'] => picture(640, 640, (c, w) => {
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
  for (let i = 0; i < bubbles; i++) {
    const [a, q] = [r() * 7, 312 - r() ** 2 * edge];
    c.fillStyle = css('--b3-matcha-foam', 0.7);
    c.beginPath();
    c.arc(w / 2 + Math.cos(a) * q, w / 2 + Math.sin(a) * q, 1 + r() * 3, 0, 7);
    c.fill();
  }
});

// ---- Iced matcha in a clear glass, on a wooden coaster or on the mat itself.
function matcha(coaster: boolean): Group {
  const g = new Group();
  const [wide, tall] = LOOSE.matcha as [number, number, number];
  if (coaster) {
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
  }

  // The drink: milk below, and the green poured over it still finding its way down.
  const [foot, top, floor, up] = [0.72, 0.84, coaster ? 0.1 : 0.012, tall - 0.1];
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
  const y = floor + 0.05 + level;
  g.add(put(new CircleGeometry(at(level), 56).rotateX(-Math.PI / 2), new MeshStandardMaterial({ map: top3(210, 150), color: 0xc8c8c8, roughness: 0.22 }), 0, y, 0));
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

// ---- Or matcha as it is whisked: a dark glazed bowl, the bamboo whisk still standing in it.
function bowl(): Group {
  const g = new Group();
  const glaze = stuff('--b3-black', 0.3);
  glaze.color.offsetHSL(0, 0, 0.02);
  g.add(put(lathe([[0, 0.05], [0.36, 0.05], [0.38, 0], [0.46, 0], [0.48, 0.1], [0.74, 0.28], [0.92, 0.62], [0.99, 1.16], [0.985, 1.2], [0.95, 1.2], [0.925, 1.15], [0.86, 0.66], [0.68, 0.34], [0, 0.2]], 72), glaze));
  // Unglazed at the foot.
  g.add(put(lathe([[0.462, 0.004], [0.486, 0.1], [0.62, 0.19]], 72), stuff('--b3-wood', 0.95)));
  const [level, wide] = [0.74, 0.872];
  g.add(put(new CircleGeometry(wide, 56).rotateX(-Math.PI / 2), new MeshStandardMaterial({ map: top3(900, 300), color: 0xc8c8c8, roughness: 0.5 }), 0, level, 0));
  // The whisk, built standing on its tips, then leant on the rim.
  const whisk = new Group();
  const cane = stuff('--b3-cane', 0.62);
  const [split, long, thick] = [1, 2.05, 0.2];
  whisk.add(put(lathe([[0, split], [thick, split], [thick, long - 0.3], [thick + 0.012, long - 0.28], [thick, long - 0.26], [thick, long - 0.015], [thick - 0.02, long], [thick - 0.06, long], [thick - 0.07, long - 0.1], [0, long - 0.1]], 28), cane));
  const tine = (a: number, out: number, foot: number): void => {
    const at = (r: number, y: number): Vector3 => new Vector3(Math.cos(a) * r, y, Math.sin(a) * r);
    whisk.add(put(new TubeGeometry(new CatmullRomCurve3([at(foot, split + 0.02), at((foot + out) * 0.56, split * 0.72), at(out, split * 0.32), at(out * 0.9, 0.07), at(out * 0.72, 0)]), 9, 0.011, 3), cane));
  };
  for (let i = 0; i < 44; i++) tine((i / 44) * Math.PI * 2, 0.31, thick - 0.012);
  for (let i = 0; i < 18; i++) tine((i / 18) * Math.PI * 2 + 0.1, 0.12, 0.1);
  for (const y of [0.9, 0.93, 0.96]) whisk.add(put(new TorusGeometry(thick + 0.004, 0.016, 6, 30).rotateX(Math.PI / 2), stuff('--b3-black', 0.9), 0, y, 0));
  const lean = 0.84;
  whisk.rotation.z = -lean;
  whisk.position.set(-0.35, 0.37, 0);
  const way = new Group();
  way.rotation.y = 0.5;
  way.add(whisk);
  g.add(way);
  return g;
}

/** All of it, where it lies for this shape of screen, with the dark under it. */
export function desk(which: Which, drink: Choices['drink']): Group {
  const g = new Group();
  const all = LAYOUTS[which].loose.filter((p) => p.kind !== 'jar' && drink !== 'off');
  for (const p of all) {
    const o = drink === 'bowl' ? bowl() : matcha(drink === 'glass');
    o.position.set(p.x, CLOTH, p.z);
    o.rotation.y = (p.turn * Math.PI) / 180;
    g.add(o);
  }
  // With nothing on it, no dark either.
  if (!all.length) return g;
  g.add(contacts(all.map((p) => {
    const [w, , d] = LOOSE[p.kind] as [number, number, number];
    return { x: p.x, y: CLOTH + 0.012, z: p.z, turn: (p.turn * Math.PI) / 180, w: w * 0.72, h: d * 0.72 };
  }), 0.55).o);
  return g;
}
