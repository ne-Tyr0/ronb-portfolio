// The owner's two packs of beads, each in a small glass jar with a cork and its year on a paper label. Where the beads are is
// the engine's work (engine/src/beads.rs): touched, a jar rocks on its foot and they rattle in it. Sizes: layout.js (JAR, LOOSE).
import { BufferAttribute, Color, CylinderGeometry, Group, InstancedMesh, LatheGeometry, Matrix4, Mesh, MeshStandardMaterial, type Object3D, Quaternion, Vector2, Vector3 } from 'three';
import type { Engine } from './engine';
import { CLOTH, JAR, JARS, LAYOUTS } from './layout.js';
import { css, fuse, grain, own, picture, put, relief, rng, tiled, tone } from './make';
import { mono } from './print';
import { rimmed } from './clear';
import { contacts, type Which } from './room';
import { shade } from './shade';

export interface Jars {
  root: Group;
  /** What the pointer finds, and what it is called. */
  touch: { on: Object3D; kind: string }[];
  has(kind: string | null): boolean;
  /** Where it stands. */
  at(kind: string): { x: number; z: number };
  lay(which: Which): void;
  rattle(kind: string): void;
  tick(dt: number): boolean;
}
const lathe = (pts: readonly (readonly [number, number])[], n = 56): LatheGeometry => new LatheGeometry(pts.map(([x, y]) => new Vector2(x, y)), n);

/** One bead: a ball with a hole through it, its rim rounded over, and the fine line its mould left round the middle. */
function bead(): LatheGeometry {
  const [r, hole, n] = [JAR.bead / 2, JAR.bead * 0.15, 7];
  const from = Math.asin((hole * 1.35) / r);
  const pts: [number, number][] = [[hole * 0.96, -r * 0.35], [hole, -r * Math.cos(from) + 0.008]];
  for (let i = 0; i <= n; i++) {
    const a = from + ((Math.PI / 2 - from - 0.06) * i) / n;
    pts.push([Math.sin(a) * r, -Math.cos(a) * r]);
  }
  pts.push([r * 1.022, 0]);
  for (const [x, y] of [...pts].slice(0, -1).reverse()) pts.push([x, -y]);
  const g = lathe(pts, 14);
  // Dark down the hole.
  const p = g.getAttribute('position');
  const c = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) c.fill(Math.hypot(p.getX(i), p.getZ(i)) < hole * 1.2 ? 0.16 : 1, i * 3, i * 3 + 3);
  g.setAttribute('color', new BufferAttribute(c, 3));
  return g;
}

export function buildJars(e: Engine): Jars {
  const root = own(new Group());
  const [r, wall] = [JAR.r, 0.038];
  const [neck, shoulder] = [r * 0.76, JAR.top];
  const ball = bead();
  const gloss = new MeshStandardMaterial({ roughness: 0.2, vertexColors: true });
  const glass = rimmed({ color: 0xffffff, opacity: 0.045, roughness: 0.03 }, 0.62);
  // Its outside, over the lip, and down its inside again: so it has a wall that is seen.
  const shell = lathe([
    [0, 0.012], [JAR.foot - 0.05, 0.012], [JAR.foot - 0.02, 0], [JAR.foot + 0.012, 0.012], [r + wall, 0.05], [r + wall, shoulder - 0.02], [r + wall - 0.025, shoulder + 0.05], [neck + wall + 0.02, shoulder + 0.115], [neck + wall, shoulder + 0.14],
    [neck + wall, shoulder + 0.19], [neck + wall + 0.022, shoulder + 0.2], [neck + wall + 0.022, shoulder + 0.235], [neck + wall - 0.01, shoulder + 0.25], [neck, shoulder + 0.24],
  ]);
  const inside = lathe([[neck, shoulder + 0.24], [neck, shoulder + 0.13], [r - 0.04, shoulder + 0.04], [r, shoulder - 0.03], [r, JAR.floor + 0.05], [r - 0.05, JAR.floor], [0, JAR.floor - 0.006]]);
  const speck = tiled(relief(256, 256, (c, w, h) => {
    grain(c, w, h, 5, 40);
    const q = rng(9);
    for (let i = 0; i < 90; i++) {
      c.fillStyle = `rgb(0 0 0 / ${0.3 + q() * 0.5})`;
      c.beginPath();
      c.ellipse(q() * w, q() * h, 1 + q() * 6, 1 + q() * 2.5, q() * 3, 0, 7);
      c.fill();
    }
  }, 1.6), 1);
  const cork = new MeshStandardMaterial({ roughness: 0.86, normalMap: speck, normalScale: new Vector2(0.7, 0.7), map: picture(256, 256, (c, w, h) => {
    c.fillStyle = css('--b3-cork');
    c.fillRect(0, 0, w, h);
    const q = rng(9);
    for (let i = 0; i < 260; i++) {
      c.fillStyle = q() > 0.4 ? css('--b3-coffee', 0.1 + q() * 0.4) : css('--b3-milk', 0.12);
      c.beginPath();
      c.ellipse(q() * w, q() * h, 1 + q() * 5, 1 + q() * 2.5, q() * 3, 0, 7);
      c.fill();
    }
  }) });
  const [m, q, p, one] = [new Matrix4(), new Quaternion(), new Vector3(), new Vector3(1, 1, 1)];
  const all = JARS.map(({ kind, year, beads }, i) => {
    const ink = beads.flatMap(([name, n]) => Array.from({ length: n }, () => tone(name)));
    // Shaken together.
    const mix = rng(year);
    for (let k = ink.length - 1; k > 0; k--) {
      const j = Math.floor(mix() * (k + 1));
      [ink[k], ink[j]] = [ink[j]!, ink[k]!];
    }
    const n = ink.length;
    e.jars.fill(i, n, r, JAR.floor, JAR.top, JAR.foot);
    const stand = own(new Group());
    const jar = own(new Group());
    const pile = own(new InstancedMesh(ball, gloss, n));
    ink.forEach((c, k) => pile.setColorAt(k, new Color(c).multiplyScalar(0.94)));
    pile.receiveShadow = true;
    pile.frustumCulled = false;
    // A band of paper round the front, gone soft at its corners.
    const [high, turn] = [0.27, 1.95];
    const paper = put(new CylinderGeometry(r + wall + 0.004, r + wall + 0.004, high, 40, 1, true, -turn / 2, turn), new MeshStandardMaterial({ roughness: 0.82, map: picture(760, Math.round((760 * high) / (turn * (r + wall))), (c, w, h) => {
      c.fillStyle = css('--b3-paint');
      c.fillRect(0, 0, w, h);
      const s = rng(year * 3);
      for (let k = 0; k < 500; k++) {
        c.fillStyle = css('--b3-coffee', s() * 0.07);
        c.fillRect(s() * w, s() * h, 2 + s() * 14, 1);
      }
      c.strokeStyle = css('--print-ground');
      c.lineWidth = 5;
      c.strokeRect(17, 17, w - 34, h - 34);
      c.fillStyle = css('--b3-black');
      c.font = mono(h * 0.72, 700);
      c.textAlign = 'center';
      c.fillText(String(year), w / 2, h * 0.745);
    }) }), 0, 0.33, 0);
    const stop = put(lathe([[0, -0.17], [neck - 0.03, -0.17], [neck - 0.012, -0.15], [neck + 0.012, 0.06], [neck + 0.004, 0.085], [neck - 0.02, 0.095], [0, 0.095]], 36), cork, 0, shoulder + 0.2, 0);
    jar.add(paper, stop);
    for (const [g, order] of [[inside, 11], [shell, 12]] as const) {
      const o = own(put(g, glass));
      o.castShadow = false;
      o.renderOrder = order;
      jar.add(o);
    }
    fuse(jar);
    jar.traverse((o) => void (o.castShadow = false));
    // Glass throws next to no shade; the beads and the cork do.
    jar.add(shade(new CylinderGeometry(r, r, 0.6, 18).translate(0, 0.33, 0)), shade(new CylinderGeometry(neck, neck, 0.26, 14).translate(0, shoulder + 0.18, 0)));
    stand.add(jar, pile);
    root.add(stand);
    const set = (): void => {
      const o = e.jars.out(i, n);
      jar.position.set(o[0]!, o[1]!, o[2]!);
      jar.quaternion.set(o[3]!, o[4]!, o[5]!, o[6]!);
      for (let k = 0; k < n; k++) {
        const a = 7 + k * 7;
        pile.setMatrixAt(k, m.compose(p.set(o[a]!, o[a + 1]!, o[a + 2]!), q.set(o[a + 3]!, o[a + 4]!, o[a + 5]!, o[a + 6]!), one));
      }
      pile.instanceMatrix.needsUpdate = true;
    };
    set();
    return { kind: kind as string, i, stand, set, x: 0, z: 0 };
  });
  let dark: Mesh | null = null;
  const by = (kind: string | null) => all.find((j) => j.kind === kind);
  return {
    root,
    touch: all.map((j) => ({ on: j.stand, kind: j.kind })),
    has: (kind) => !!by(kind),
    at: (kind) => by(kind)!,
    lay(which) {
      const places = LAYOUTS[which].loose.filter((l) => l.kind === 'jar');
      for (const l of places) {
        const j = all[l.jar!]!;
        [j.x, j.z] = [l.x, l.z];
        j.stand.position.set(l.x, CLOTH, l.z);
        j.stand.rotation.y = (l.turn * Math.PI) / 180;
      }
      if (dark) {
        root.remove(dark);
        dark.geometry.dispose();
      }
      dark = contacts(places.map((l) => ({ x: l.x, y: CLOTH + 0.012, z: l.z, turn: 0, w: r * 1.75, h: r * 1.75 })), 0.6).o;
      root.add(dark);
    },
    rattle: (kind) => {
      const j = by(kind);
      if (j) e.jars.shake(j.i);
    },
    tick(dt) {
      let moved = false;
      for (const j of all) if (e.jars.step(j.i, dt)) {
        j.set();
        moved = true;
      }
      return moved;
    },
  };
}
