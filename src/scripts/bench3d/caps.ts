// A key's cap: how it is moulded, and what is printed on it, a name or a mark.
import { BufferAttribute, BufferGeometry, type CanvasTexture, MeshStandardMaterial } from 'three';
import { logo, marked } from './logos';
import { css, picture } from './make';
import { sans } from './print';

/** Its foot and its top across, how high, how round its corners; how deep the finger's round hollow goes (or how far it swells,
 * under 0); how much higher its far edge stands than its near one. */
export interface Cap { foot: number; top: number; h: number; round: number; hollow: number; lean?: number }
/** The ways one looks from its middle to a point of its edge: closer together at the corners. */
const ROUND = [0, 1, 2, 3].flatMap((q) => [0, 14, 25, 32, 37, 41, 45, 49, 53, 58, 65, 76].map((a) => ((q * 90 + a) * Math.PI) / 180));

/** How far out a rounded square goes, this way. */
function out(a: number, half: number, round: number): number {
  const [c, s] = [Math.abs(Math.cos(a)), Math.abs(Math.sin(a))];
  const straight = half / Math.max(c, s);
  const k = half - round;
  if (Math.min(c, s) * straight <= k) return straight;
  const along = (c + s) * k;
  return along + Math.sqrt(Math.max(0, along * along - 2 * k * k + round * round));
}
/** Narrower towards the top, its edge rounded over, a round hollow in it with an edge one can feel. Its picture lies on it from above. */
export function moulded({ foot, top, h, round, hollow, lean = 0 }: Cap): BufferGeometry {
  const [lip, dish] = [0.02, top * 0.465];
  const rings: ((a: number) => [far: number, y: number])[] = [];
  for (let i = 0; i <= 5; i++) {
    const t = i / 5;
    rings.push((a) => [out(a, (foot + (top + lip - foot) * t ** 0.86) / 2, round), (h - lip) * t]);
  }
  for (let i = 1; i <= 4; i++) {
    const a4 = (i / 4) * (Math.PI / 2);
    rings.push((a) => [out(a, (top + lip) / 2 - lip * (1 - Math.cos(a4)), round), h - lip + lip * Math.sin(a4)]);
  }
  for (const s of [1, 0.985, 0.9, 0.75, 0.55, 0.3, 0.001]) rings.push(() => [dish * s, h - (s === 1 ? 0 : hollow * (1.03 - s * s))]);
  const [at, uv, face]: [number[], number[], number[]] = [[], [], []];
  for (const ring of rings) for (const a of ROUND) {
    const [far, y] = ring(a);
    const [x, z] = [far * Math.cos(a), far * Math.sin(a)];
    at.push(x, y - (lean * z * y) / (h * top), z);
    uv.push(x / foot + 0.5, 0.5 - z / foot);
  }
  const by = ROUND.length;
  for (let r = 0; r + 1 < rings.length; r++) for (let i = 0; i < by; i++) {
    const [a, b] = [r * by + i, r * by + ((i + 1) % by)];
    face.push(a, a + by, b, b, a + by, b + by);
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(at), 3));
  g.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2));
  g.setIndex(face);
  g.computeVertexNormals();
  return g;
}

/** A name, one word or two under one another, as large as they fit. */
function named(c: CanvasRenderingContext2D, name: string, w: number, wide: number): void {
  const words = name.split(' ').filter((s) => s !== 'and');
  let n = w * (words.length > 1 ? 0.2 : 0.24);
  c.letterSpacing = '-1px';
  for (const s of words) {
    c.font = sans(n, 700);
    n = Math.min(n, (n * wide) / c.measureText(s).width);
  }
  c.font = sans(n, 700);
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  words.forEach((s, i) => c.fillText(s, w / 2, w / 2 + n * 0.04 + (i - (words.length - 1) / 2) * n * 1.02));
}
/** The cap from above, dark, with the tool's name on it in the cap's ink, or its mark in its own colours. */
const printed = (name: string, cap: Cap, names: boolean): CanvasTexture => picture(320, 320, (c, w) => {
  c.fillStyle = css('--b3-satin');
  c.fillRect(0, 0, w, w);
  const wide = (w * cap.top) / cap.foot;
  c.fillStyle = css('--print-paper');
  if (names || !marked(name)) named(c, name, w, wide * 0.86);
  else logo(c, name, w / 2, w / 2, wide * 0.6);
});
/** Its cap's own: a drum in the round hollow, the mark on one side of it and the name on the other, turned from one to the
 * other. `turn`: 0 the mark, 1 the name. What has no mark has its name on both, and does not turn. */
export function drum(name: string, cap: Cap): { m: MeshStandardMaterial; turn: { value: number }; two: boolean } {
  const two = marked(name);
  const [turn, back] = [{ value: 0 }, { value: printed(name, cap, true) }];
  const m = new MeshStandardMaterial({ roughness: 0.6, map: two ? printed(name, cap, false) : back.value });
  if (!two) return { m, turn, two };
  // How far the hollow reaches, as the picture is measured.
  const half = ((cap.top * 0.465) / cap.foot).toFixed(4);
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { turn, back });
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float turn;\nuniform sampler2D back;')
      .replace('#include <map_fragment>', `
        vec2 off = (vMapUv - 0.5) / ${half};
        vec2 lie = vMapUv;
        float side = turn, shade = 1.0;
        if (dot(off, off) < 1.0 && turn > 0.0 && turn < 1.0) {
          float up = asin(clamp(off.y, -1.0, 1.0));
          float a = up - turn * PI;
          side = step(cos(a), 0.0);
          lie.y = 0.5 + sin(a) * (1.0 - 2.0 * side) * ${half};
          shade = mix(1.0, cos(up), sin(turn * PI) * 0.75);
        }
        // Asked for on both sides at the same place, so the seam has no wrong pixels.
        vec2 dx = dFdx(vMapUv), dy = dFdy(vMapUv);
        vec4 ink = side < 0.5 ? textureGrad(map, lie, dx, dy) : textureGrad(back, lie, dx, dy);
        diffuseColor.rgb *= ink.rgb * shade;`);
  };
  m.customProgramCacheKey = () => `drum ${half}`;
  return { m, turn, two };
}
