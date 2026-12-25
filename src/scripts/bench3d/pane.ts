// The old screen the site is seen on (components/Screen.astro), drawn by the bench itself: laid over it by the browser, the
// whole page has to be put together once more for every picture. The same still picture: grain, lines, and glass lit at the
// top left and darker round the rim. All of it is "so much of what is there, plus so much white", so it comes out the same
// on clear things as on solid ones.
import { type Color, DataTexture, LinearFilter, Mesh, PlaneGeometry, RGFormat, ShaderMaterial, Vector4 } from 'three';

const read = (name: string): number => parseFloat(getComputedStyle(document.documentElement).getPropertyValue(name)) || 0;
const clamp = (v: number): number => Math.min(1, Math.max(0, v));
const smooth = (a: number, b: number, v: number): number => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
/** The glass, worked out once for each size of the page: how much of what is there it lets by, and how much white it adds. */
const [W, H, WHITE] = [160, 90, 0.1];
const glass = new DataTexture(new Uint8Array(W * H * 2), W, H, RGFormat);
glass.minFilter = glass.magFilter = LinearFilter;
export const pane = {
  glass: { value: glass },
  /** One over the dots across and down, dots to a page pixel, and whether it is on (1) or left to whoever finishes the picture (0). */
  pane: { value: new Vector4(1, 1, 1, 1) },
  /** How far from one line to the next, how wide it is, how dark; and how strong the grain is. */
  comb: { value: new Vector4(3, 1, 0, 0) },
};
let was = '';
export function fit(w: number, h: number, k: number): void {
  pane.pane.value.set(1 / Math.floor(w * k), 1 / Math.floor(h * k), k, 1);
  if (was === (was = `${w} ${h}`)) return;
  pane.comb.value.set(read('--line-gap') || 3, read('--line-w') || 1, read('--screen-lines'), read('--screen-grain') * 0.5);
  const [glare, rim] = [read('--screen-glare'), read('--screen-rim')];
  const d = glass.image.data as Uint8Array;
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const [x, y] = [(i + 0.5) / W, 1 - (j + 0.5) / H];
    const t = Math.hypot((x - 0.3) / 0.8, (y - 0.15) / 0.6);
    const white = glare * (t < 0.45 ? 1 - t * 1.2222 : Math.max(0, 0.45 - (t - 0.45) * 0.8182));
    const [r, u] = [Math.min(x, 1 - x) * w, Math.min(y, 1 - y) * h];
    const dark = (a: number, b: number): number => { const [p, q] = [1 - smooth(a, b, r), 1 - smooth(a, b, u)]; return p + q - p * q; };
    const by = (1 - rim * dark(-50, 70)) * (1 - rim * 0.5 * dark(-120, 200));
    d[(j * W + i) * 2] = 255 * (1 - white) * by;
    d[(j * W + i) * 2 + 1] = (255 * white * by) / WHITE;
  }
  glass.needsUpdate = true;
}
export const PANE = /* glsl */ `
uniform sampler2D glass;
uniform vec4 pane, comb;
vec3 glassy(vec3 c) {
  if (pane.w < 0.5) return c;
  vec2 g = textureLod(glass, gl_FragCoord.xy * pane.xy, 0.0).rg;
  float grain = fract(52.9829189 * fract(dot(floor(gl_FragCoord.xy), vec2(0.06711056, 0.00583715))));
  c += (1.0 - c) * comb.w * grain;
  c *= 1.0 - comb.z * step(mod((1.0 / pane.y - gl_FragCoord.y) / pane.z, comb.x), comb.y);
  return c * g.x + g.y * ${WHITE.toFixed(2)};
}`;
/** What is behind everything, seen through the same glass. */
export function backdrop(air: Color): Mesh {
  const o = new Mesh(new PlaneGeometry(2, 2), new ShaderMaterial({
    depthWrite: false,
    uniforms: { ...pane, air: { value: air } },
    vertexShader: 'void main() { gl_Position = vec4(position.xy, 1.0, 1.0); }',
    fragmentShader: `uniform vec3 air;\n${PANE}\nvoid main() { gl_FragColor = linearToOutputTexel(vec4(air, 1.0)); gl_FragColor.rgb = glassy(gl_FragColor.rgb); }`,
  }));
  o.name = 'behind';
  o.frustumCulled = false;
  o.renderOrder = 11;
  o.raycast = () => {};
  o.userData.own = true;
  return o;
}
