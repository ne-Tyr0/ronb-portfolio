// Drawn, then real (the owner's pick): the bench opens as the site's ink sketch, drawn on from the arm's side, then the lamp
// comes on and its light goes out over the bench: where it comes the hatching turns to shade, then the shade to the real
// surface, and the line that was drawn round it sinks in. Nothing on the bench stirs meanwhile, so the picture is made in
// three passes (the real one, which way each surface faces, and the two put together) of which the first two are drawn once:
// what is left to do for each picture is next to nothing, and it goes evenly on any computer. After it the scene is drawn
// straight to the page, dot for dot the same.
import { DepthTexture, type Camera, type Material, Mesh, MeshNormalMaterial, NearestFilter, OrthographicCamera, type PerspectiveCamera, type Texture, PlaneGeometry, type Scene, SRGBColorSpace, ShaderMaterial, UnsignedIntType, Vector2, Vector3, type WebGLRenderer, WebGLRenderTarget } from 'three';
import { rgb } from '../color';
import { pane, PANE } from './pane';

const frag = /* glsl */ `${PANE}
uniform sampler2D real, faces, deep;
uniform vec2 size;
uniform sampler2D given;
uniform vec3 fits;
uniform float near, far, drawn, lit, px, bare;
uniform vec3 ink, ground, lamp, eye;
uniform mat4 back;
varying vec2 at;
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
float far_(vec2 uv) { float z = texture2D(deep, uv).x * 2.0 - 1.0; return 2.0 * near * far / (far + near - z * (far - near)); }
// A line where one surface ends or turns away from the next.
float edge(vec2 uv, float w) {
  vec2 o = vec2(w) / size;
  // One over how far: on anything flat it goes evenly over the picture, so a floor has no lines on it however far it goes.
  float c = 1.0 / far_(uv), a = 1.0 / far_(uv + vec2(o.x, 0)), b = 1.0 / far_(uv - vec2(o.x, 0)), d = 1.0 / far_(uv + vec2(0, o.y)), e = 1.0 / far_(uv - vec2(0, o.y));
  float gap = (abs(a + b - 2.0 * c) + abs(d + e - 2.0 * c)) / (c * c);
  vec3 n = texture2D(faces, uv).xyz;
  float turn = distance(n, texture2D(faces, uv + o).xyz) + distance(n, texture2D(faces, uv - o).xyz);
  return clamp(smoothstep(0.05, 0.16, gap) + smoothstep(0.22, 0.6, turn), 0.0, 1.0);
}
void main() {
  vec4 pic = texture2D(real, at);
  vec2 p = at * size / px;
  // The pen strays a little, and goes over each line twice.
  vec2 w1 = (vec2(noise(p * 0.035), noise(p * 0.035 + 40.0)) - 0.5) * 3.4 * px / size;
  vec2 w2 = (vec2(noise(p * 0.05 + 90.0), noise(p * 0.05 + 7.0)) - 0.5) * 5.0 * px / size;
  float line = max(edge(at + w1, 0.8 * px), edge(at + w2, 0.6 * px) * 0.6) * (0.78 + 0.22 * noise(p * 0.6));
  float tone = dot(pic.rgb, vec3(0.3, 0.6, 0.1));
  // Shade: hatching where the light falls off, closer where it is darker; the open ground stays clean.
  float skew = p.x + p.y + noise(p * 0.02) * 5.0;
  float thin = smoothstep(0.62, 0.95, abs(fract(skew / 7.0) - 0.5) * 2.0);
  float cross_ = smoothstep(0.66, 0.96, abs(fract((p.x - p.y) / 8.0) - 0.5) * 2.0);
  float mid = smoothstep(0.279, 0.404, tone) * (1.0 - smoothstep(0.640, 0.779, tone));
  float dim = smoothstep(0.343, 0.433, tone) * (1.0 - smoothstep(0.489, 0.593, tone));
  float shade = max(thin * mid * 0.5, cross_ * dim * 0.4);
  // Where it is on the bench.
  vec4 clip = back * vec4(at * 2.0 - 1.0, texture2D(deep, at).x * 2.0 - 1.0, 1.0);
  vec3 pos = clip.xyz / clip.w;
  // Out where the felt goes off, nothing is drawn.
  float open_ = smoothstep(7.5, 11.0, length(pos.xz)) * (1.0 - smoothstep(0.05, 0.3, pos.y));
  line *= 1.0 - open_;
  shade *= 1.0 - open_;
  float ragged = (noise(p * 0.03) - 0.5) * 0.16 + (noise(p * 0.12) - 0.5) * 0.05;
  float reach = at.x * 0.72 + (1.0 - at.y) * 0.28 + ragged;
  float pen = smoothstep(reach - 0.015, reach + 0.05, drawn);
  float ink_ = clamp(line + shade * smoothstep(reach + 0.1, reach + 0.34, drawn), 0.0, 1.0) * pen;
  // Traced (scripts/ink-stills.mjs): how much ink, and nothing else.
  if (bare > 0.5) { gl_FragColor = vec4(vec3(ink_), 1.0); return; }
  // The page has shown the drawing as a picture since it opened: the light goes out from that same picture.
  if (fits.z > 0.5) {
    vec2 q = (at - 0.5) * fits.xy + 0.5;
    ink_ = texture2D(given, q).a * step(abs(q.x - 0.5), 0.5) * step(abs(q.y - 0.5), 0.5);
  }
  vec3 sketch = mix(ground, ink, ink_);
  vec3 col = pic.rgb;
  // How far the light is past here, from its first touch (0) to all there (1): a broad edge, broader the further it is out.
  float d = length(pos - lamp) + (noise(p * 0.012) - 0.5) * 0.7;
  float on = max(clamp((lit - d) / (2.3 + d * 0.16), 0.0, 1.0), smoothstep(100.0, 145.0, lit));
  float body = smoothstep(0.0, 0.5, on), hue = smoothstep(0.28, 0.95, on);
  // First its shade, as a pencil would lay it, over the hatching; then its own colours.
  vec3 grey = mix(ground, ink, clamp(tone * 1.06, 0.0, 1.0));
  vec3 made = mix(mix(sketch, grey, body), col, hue);
  made = mix(made, ink, line * pen * (1.0 - hue) * body * 0.85);
  // The light is warm where it has only just come.
  float warm = smoothstep(0.02, 0.3, on) * (1.0 - smoothstep(0.35, 1.0, on));
  gl_FragColor = vec4(made + warm * vec3(1.0, 0.78, 0.5) * (0.035 + col * 0.22), 1.0);
  gl_FragColor.rgb = glassy(gl_FragColor.rgb);
}`;

export interface Ink {
  size(w: number, h: number): void;
  /** Its shaders made ready, so nothing stops once it starts. */
  ready(scene: Scene, camera: PerspectiveCamera): Promise<unknown>;
  /** fresh: something has moved since the last one, so the bench itself is drawn again. */
  draw(scene: Scene, camera: PerspectiveCamera, drawn: number, lit: number, fresh: boolean): void;
  /** The drawing as the page shows it already, and how much of it the page has in it, across and high (1: all of it); null: drawn here. */
  given(t: Texture | null, x?: number, y?: number): void;
  /** Only how much ink there is, for tracing. */
  bare(on: boolean): void;
  /** Not needed for now: its pictures go, what it has worked out stays. */
  rest(): void;
}
export function sketch(r: WebGLRenderer, lamp: Vector3): Ink {
  const real = new WebGLRenderTarget(4, 4, { samples: 4, colorSpace: SRGBColorSpace, internalFormat: 'RGBA8' });
  // Made just as the page itself is (three.js does that for a headset's), so what is made ready for one is ready for both.
  (real as unknown as { isXRRenderTarget: boolean }).isXRRenderTarget = true;
  const faces = new WebGLRenderTarget(4, 4, { minFilter: NearestFilter, magFilter: NearestFilter, depthTexture: new DepthTexture(4, 4, UnsignedIntType) });
  const normal = new MeshNormalMaterial();
  const mat = new ShaderMaterial({
    vertexShader: 'varying vec2 at; void main() { at = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: frag,
    depthTest: false,
    depthWrite: false,
    uniforms: {
      ...pane, real: { value: real.texture }, faces: { value: faces.texture }, deep: { value: faces.depthTexture }, size: { value: new Vector2() },
      given: { value: null as Texture | null }, fits: { value: new Vector3() }, bare: { value: 0 },
      near: { value: 1 }, far: { value: 100 }, drawn: { value: 0 }, lit: { value: 0 }, px: { value: 1 },
      ink: { value: new Vector3(...rgb('--mono-text')) }, ground: { value: new Vector3(...rgb('--mono-ground')) }, lamp: { value: lamp }, eye: { value: new Vector3() }, back: { value: null },
    },
  });
  const page = new Mesh(new PlaneGeometry(2, 2), mat);
  page.frustumCulled = false;
  const flat: Camera = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const u = mat.uniforms;
  let made = false;
  return {
    size(w, h) {
      made = false;
      const k = r.getPixelRatio();
      // As many dots as the page has, to the dot.
      const [x, y] = [Math.floor(w * k), Math.floor(h * k)];
      real.setSize(x, y);
      faces.setSize(x, y);
      u.size!.value.set(x, y);
      u.px!.value = k;
    },
    async ready(scene, camera) {
      // Every surface as the pass that only asks which way it faces draws it.
      const was = new Map<Mesh, Mesh['material']>();
      scene.traverseVisible((o) => {
        const m = o as Mesh;
        if (!m.isMesh || !(m.material as Material).visible) return;
        was.set(m, m.material);
        m.material = normal;
      });
      r.setRenderTarget(faces);
      const all = r.compileAsync(scene, camera);
      r.setRenderTarget(null);
      for (const [m, w] of was) m.material = w;
      await Promise.all([all, r.compileAsync(page as unknown as Scene, flat)]);
    },
    draw(scene, camera, drawn, lit, fresh) {
      if (fresh || !made) {
        made = true;
        const env = scene.environment;
        const under = scene.background;
        r.setRenderTarget(real);
        pane.pane.value.w = 0;
        r.render(scene, camera);
        pane.pane.value.w = 1;
        const behind = scene.getObjectByName('behind');
        if (behind) behind.visible = false;
        scene.overrideMaterial = normal;
        scene.background = null;
        r.setRenderTarget(faces);
        r.render(scene, camera);
        scene.overrideMaterial = null;
        if (behind) behind.visible = true;
        scene.environment = env;
        scene.background = under;
        r.setRenderTarget(null);
        u.near!.value = camera.near;
        u.far!.value = camera.far;
        u.back!.value = camera.matrixWorld.clone().multiply(camera.projectionMatrixInverse);
      }
      u.drawn!.value = drawn;
      u.lit!.value = lit;
      r.render(page as unknown as Scene, flat);
    },
    given(t, x = 1, y = 1) {
      if (!t) u.given!.value?.dispose();
      u.given!.value = t;
      u.fits!.value.set(x, y, t ? 1 : 0);
    },
    bare(on) {
      u.bare!.value = on ? 1 : 0;
    },
    rest() {
      made = false;
      real.setSize(4, 4);
      faces.setSize(4, 4);
    },
  };
}
