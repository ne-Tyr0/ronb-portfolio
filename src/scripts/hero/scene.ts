// One scene for both modes. Night: a point-mass gravitational lens bends the name and a starfield.
// Day: the same figure as a sun print, an orbit drafted to scale and exposed by a lamp.
// One value, mix (0 night, 1 day), morphs one into the other: the lens relaxes, the photon ring stretches into
// the orbit and rises into place, the shadow disk shrinks into the occupied focus, then the drafting develops
// outward. The canvas is transparent: the ground is CSS, so the colours cross over in step with the figure.
import { getMode, onModeChange, reducedMotion, stillMotion } from '../mode';
import { rgb, token } from '../color';
import { whileVisible } from './visible';

const E = 0.55; // eccentricity of the drafted orbit
const TILT = 0.2; // radians, counter-clockwise on screen
const NU = 2.05; // true anomaly of the marked position, radians (117 degrees)

const VS = 'attribute vec2 a; void main(){ gl_Position = vec4(a, 0.0, 1.0); }';
// On integrated GPUs the cost is texture reads, not maths: at 2x one read of the name across the whole
// screen cost about 7 ms of a 9.6 ms frame, while the starfield's arithmetic is nearly free (npm run bench).
// So texels are read only inside the boxes where the name and the drafting can be (outside them the
// texture is empty, so nothing changes), the two share one texture, and the shader is compiled three ways:
// the rests skip what they do not draw, and only the morph does the full blend.
// MODE 0 is Night at rest, 1 Day at rest, 2 the morph.
const FS = `
precision highp float;
uniform sampler2D uSky; uniform sampler2D uMask;
uniform vec4 uNameBox; uniform vec4 uArtBox; // GL pixels: min x, min y, max x, max y
uniform vec2 uRes; uniform float uDpr; uniform float uMix;
uniform vec2 uLens; uniform float uRe; uniform float uRs;
uniform vec4 uEll; uniform float uRot; uniform vec2 uFocus;
uniform vec2 uLamp; uniform float uLampR;
uniform vec3 uTextN; uniform vec3 uTextD; uniform vec3 uAccent; uniform vec3 uInk; uniform vec3 uGlow;
uniform vec3 uStar; uniform vec3 uStarWarm; uniform vec3 uStarCool;

float hash(vec2 p){ p = fract(p * vec2(443.897, 441.423)); p += dot(p, p.yx + 19.19); return fract((p.x + p.y) * p.x); }
// One layer of the sky: at most one star per cell of 'cell' CSS px, kept with chance 'keep'. Brightness falls
// steeply from hi to lo (many faint, few bright); colour spreads faintly warm and cool. The core never gets
// narrower than 0.7 device px, so a star does not flicker as the lens slides it across pixels.
vec4 layer(vec2 q, float cell, float keep, float seed, float size, float lo, float hi, float halo){
  vec2 g = q / (cell * uDpr); vec2 c = floor(g); float h = hash(c + seed);
  if (h > keep) return vec4(0.0);
  float s = max(size * uDpr, 0.7);
  float m = clamp(2.2 * s / (cell * uDpr), 0.15, 0.4); // keep the star clear of its cell's edges
  vec2 at = c + m + (1.0 - 2.0 * m) * vec2(hash(c + seed + 3.1), hash(c + seed + 7.7));
  float d = length(g - at) * cell * uDpr; // device px
  float b = lo + (hi - lo) * pow(1.0 - h / keep, 5.0);
  float k = b * (size * uDpr / s) * exp(-d * d / (s * s)) + halo * b * exp(-d * d / (4.0 * uDpr * uDpr));
  float t = hash(c + seed + 11.3) * 2.0 - 1.0;
  return vec4(mix(uStar, t > 0.0 ? uStarWarm : uStarCool, t * t), k);
}
// About 6,000 stars at 1440 x 900: a dust of faint ones, a field, and a few bright with a soft halo. Read in
// source space, so near the ring the lens stretches them into arcs.
vec4 stars(vec2 q){
  vec4 a = layer(q, 4.0, 0.07, 0.0, 0.4, 0.08, 0.26, 0.0);
  vec4 b = layer(q, 9.0, 0.1, 17.0, 0.55, 0.2, 0.55, 0.0);
  vec4 c = layer(q, 27.0, 0.08, 41.0, 0.75, 0.5, 0.95, 0.12);
  float k = a.a + b.a + c.a;
  return vec4((a.rgb * a.a + b.rgb * b.a + c.rgb * c.a) / max(k, 1e-4), min(k, 1.0));
}
// Approximate distance to an ellipse with semi-axes ab (after Inigo Quilez).
float ellipse(vec2 q, vec2 ab){ float k0 = length(q / ab); float k1 = length(q / (ab * ab)); return k0 * (k0 - 1.0) / max(k1, 1e-5); }
bool inBox(vec2 q, vec4 b){ return all(greaterThan(q, b.xy)) && all(lessThan(q, b.zw)); }
// Premultiplied "over": layer colour c with coverage k on top of o.
vec4 over(vec4 o, vec3 c, float k){ k = clamp(k, 0.0, 1.0); return vec4(c * k + o.rgb * (1.0 - k), k + o.a * (1.0 - k)); }
// The photon ring as light, not a stroke: a hot core thinner than a line, a halo that falls off fast toward
// the shadow and slowly outward, a wide faint glow, and one side brighter (Doppler beaming, lower left).
// x: signed distance from the ring, px; r: distance from the lens; side: cosine of the angle to the bright
// side. morph takes the core to the orbit's ink line, which bleeds into the paper like the drafting;
// fade takes away the halo, glow and beaming. Day's orbit is this at morph 1, fade 0.
const vec2 BEAM = vec2(-0.8, -0.6);
vec4 ring(vec4 o, float x, float r, float side, float morph, float fade){
  float lit = 1.0 + 0.35 * side * fade;
  float halo = x < 0.0 ? exp(-x * x / (6.0 * uDpr * uDpr)) : exp(-x / (uRs * 0.16));
  if (fade > 0.0) o = over(o, uAccent, (halo * 0.32 + exp(-max(r - uRs, 0.0) / (uRs * 0.55)) * 0.1) * lit * fade);
  float w = mix(max(0.6 * uDpr, 0.85), 0.75 * uDpr, morph);
  float bleed = exp(-x * x / (8.0 * uDpr * uDpr)) * 0.12 * morph;
  return over(o, mix(mix(uAccent, uTextN, 0.55), uInk, morph), exp(-x * x / (w * w)) * mix(0.95 * lit, 0.8, morph) + bleed);
}
// The shadow: black inside dr, its edge soft over 'inner' px inward and 'outer' px outward.
float shadow(float len, float dr, float inner, float outer){ return 1.0 - smoothstep(dr - inner, dr + outer, len); }

void main(){
  vec2 p = gl_FragCoord.xy;
  vec2 uv = p / uRes;
  vec4 o = vec4(0.0);
#if MODE == 0
  // Night at rest: the full lens, no drafting.
  vec2 d = p - uLens; float r2 = max(dot(d, d), 1.0); float r = sqrt(r2);
  float k = uRe * uRe / r2;                       // (re / r)^2
  vec2 src = p - d * k;                           // thin-lens equation
  float mu = min(abs(1.0 / (1.0 - k * k)), 6.0);  // magnification: point-like stars brighten, text keeps its surface brightness
  vec4 s = stars(src);
  o = over(o, s.rgb, s.a * mu * 0.8);
  o = ring(o, r - uRs * 1.06, r, dot(d, BEAM) / r, 0.0, 1.0);
  float t = 0.0;
  if (inBox(src, uNameBox)) t = texture2D(uSky, src / uRes).r;
  o = over(o, uTextN, t);
  o = over(o, vec3(0.0), shadow(r, uRs, uRs * 0.1, 0.6 * uDpr));
#elif MODE == 1
  // Day at rest: the lens has let go, so the name and the drafting come from one read at p.
  bool art = inBox(p, uArtBox);
  vec4 sky = vec4(0.0);
  if (art || inBox(p, uNameBox)) sky = texture2D(uSky, uv);
  if (art) {
    float reach = uEll.z * 3.2;
    float reveal = 1.0 - smoothstep(reach - uEll.z * 0.6, reach, length(p - uEll.xy));
    float exposure = 0.14 + 0.86 * texture2D(uMask, uv).r;
    o = over(o, uInk, sky.g * reveal * exposure);
  }
  float ca = cos(uRot); float sa = sin(uRot);
  vec2 q = p - uEll.xy; q = vec2(ca * q.x + sa * q.y, -sa * q.x + ca * q.y);
  o = ring(o, ellipse(q, uEll.zw), 0.0, 0.0, 1.0, 0.0);
  o = over(o, uTextD, sky.r);
  vec2 dl = (p - uLamp) / uLampR;
  o = over(o, uGlow, exp(-dot(dl, dl)) * 0.16);
  float dr = 3.5 * uDpr;
  o = over(o, uInk, 1.0 - smoothstep(dr - 1.2 * uDpr, dr + 1.2 * uDpr, length(p - uFocus)));
#else
  float lensK = 1.0 - smoothstep(0.0, 0.5, uMix);  // the lens relaxes first
  float morph = smoothstep(0.12, 0.82, uMix);       // the ring becomes the orbit
  float dev = smoothstep(0.6, 1.0, uMix);           // the drafting develops last

  vec2 d = p - uLens; float r2 = max(dot(d, d), 1.0); float r = sqrt(r2);
  float re = max(uRe * lensK, 0.001);
  float k = re * re / r2;
  vec2 src = p - d * k;
  float mu = min(abs(1.0 / (1.0 - k * k)), 6.0);
  vec4 s = stars(src);
  o = over(o, s.rgb, s.a * mu * 0.8 * (1.0 - smoothstep(0.0, 0.45, uMix)));

  // Drafting: a faint ghost plus lamp exposure, revealed outward from the orbit as it develops.
  if (dev > 0.0 && inBox(p, uArtBox)) {
    float reach = dev * uEll.z * 3.2;
    float reveal = 1.0 - smoothstep(reach - uEll.z * 0.6, reach, length(p - uEll.xy));
    float exposure = 0.14 + 0.86 * texture2D(uMask, uv).r;
    o = over(o, uInk, texture2D(uSky, uv).g * reveal * exposure * dev);
  }

  // Photon ring to orbit: centre, size and tilt all travel together.
  vec2 c = mix(uLens, uEll.xy, morph);
  vec2 ab = mix(vec2(uRs * 1.06), uEll.zw, morph);
  float ang = uRot * morph; float ca = cos(ang); float sa = sin(ang);
  vec2 q = p - c; q = vec2(ca * q.x + sa * q.y, -sa * q.x + ca * q.y);
  o = ring(o, ellipse(q, ab), r, dot(p - c, BEAM) / max(length(p - c), 1.0), morph, lensK);

  // The name, bent by the lens.
  float t = 0.0;
  if (inBox(src, uNameBox)) t = texture2D(uSky, src / uRes).r;
  o = over(o, mix(uTextN, uTextD, morph), t);

  // The lamp: a soft brightening where the light falls.
  vec2 dl = (p - uLamp) / uLampR;
  o = over(o, uGlow, exp(-dot(dl, dl)) * 0.16 * dev);

  // The shadow disk collapses early into a point (so it never reads as a grey eye mid-morph), rides to the
  // occupied focus, and turns from black to ink.
  float shrink = smoothstep(0.0, 0.35, morph);
  vec2 dc = mix(uLens, uFocus, morph); float dr = mix(uRs, 3.5 * uDpr, shrink);
  float inside = shadow(length(p - dc), dr, mix(uRs * 0.1, 1.2 * uDpr, shrink), mix(0.6, 1.2, shrink) * uDpr);
  o = over(o, uInk * smoothstep(0.2, 0.5, morph), inside);
#endif
  // Dither: under half a level of interleaved gradient noise, so the glows fade without 8-bit bands.
  float n = (fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))) - 0.5) / 255.0 * step(0.004, o.a);
  o.a = clamp(o.a + n, 0.0, 1.0);
  gl_FragColor = vec4(clamp(o.rgb + n, 0.0, o.a), o.a);
}`;

// Day's exposure, at one eighth resolution, accumulated on the GPU with blending: a flat dark wash fades
// it, a soft spot under the lamp builds it. The same arithmetic the 2D canvas did, without redrawing and
// uploading a canvas every frame.
const EXPOSE_FS = `
precision highp float;
uniform vec2 uSpot; uniform float uR; uniform float uFlat; uniform float uPeak; uniform float uLevel;
void main(){
  float a = uFlat + uPeak * max(0.0, 1.0 - length(gl_FragCoord.xy - uSpot) / uR);
  gl_FragColor = vec4(vec3(uLevel), a);
}`;

/** CSS cubic-bezier as a function of progress, solved by bisection (x is monotonic for valid curves). */
function cubicBezier(x1: number, y1: number, x2: number, y2: number): (x: number) => number {
  const bx = (t: number) => 3 * x1 * t * (1 - t) ** 2 + 3 * x2 * t * t * (1 - t) + t ** 3;
  const by = (t: number) => 3 * y1 * t * (1 - t) ** 2 + 3 * y2 * t * t * (1 - t) + t ** 3;
  return (x) => {
    if (x <= 0) return 0;
    if (x >= 1) return 1;
    let lo = 0, hi = 1, t = x;
    for (let i = 0; i < 24; i++) {
      t = (lo + hi) / 2;
      if (bx(t) < x) lo = t;
      else hi = t;
    }
    return by(t);
  };
}
/** Timing comes from tokens.css, so the scene and the CSS colour transition share one source. */
const easing = (name: string) => {
  const n = token(name).match(/cubic-bezier\(([^)]+)\)/)?.[1]?.split(',').map(Number) ?? [];
  const [a = 0, b = 0, c = 1, d = 1] = n;
  return cubicBezier(a, b, c, d);
};
const time = (name: string) => {
  const v = token(name), n = parseFloat(v) || 0;
  return v.endsWith('ms') ? n : n * 1000;
};

// Software renderers name themselves. The caveat flag below misses the cases where the browser picked
// software on purpose (headless browsers, some Linux and VM setups), so the name is checked as well.
// Read on the device only, never sent anywhere.
function inSoftware(gl: WebGLRenderingContext): boolean {
  let name = String(gl.getParameter(gl.RENDERER));
  if (/^webkit webgl$/i.test(name)) {
    // Chromium and Safari report a generic name; the extension gives the real one.
    const info = gl.getExtension('WEBGL_debug_renderer_info');
    if (info) name = String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL));
  }
  return /swiftshader|llvmpipe|softpipe|lavapipe|software|basic render/i.test(name);
}

/** The drafting's labels are canvas text, which never waits for a font: load the mono face, with the
 *  Greek and subscript glyphs it uses, before the first paint, or the labels can come out in a fallback. */
export const fontsReady = (): Promise<unknown> =>
  document.fonts.load(`12px ${token('--font-mono')}`, 'PERIAPSIS APOAPSIS F₁ F₂ ν r = a(1 − e²) / (1 + e cos ν)').catch(() => null);

export function start(hero: HTMLElement): () => void {
  const fx = hero.querySelector<HTMLElement>('[data-hero-fx]');
  const maybeName = hero.querySelector<HTMLElement>('[data-hero-name]');
  const readout = hero.querySelector<HTMLElement>('[data-readout]');
  const plate = hero.querySelector<HTMLElement>('.plate');
  const canvas = document.createElement('canvas');
  // No scene when WebGL would run in software (no usable GPU: blocklisted drivers, virtual machines,
  // remote desktops). There it drew at 11 fps and the switch lagged, so those devices keep the static hero.
  // WebGL2 where there is one, for mipmaps on a texture of any size; the shaders are the same in both.
  const opts = { antialias: false, premultipliedAlpha: true, failIfMajorPerformanceCaveat: true };
  const gl2 = canvas.getContext('webgl2', opts);
  const maybeGl = (gl2 ?? canvas.getContext('webgl', opts)) as WebGLRenderingContext | null;
  if (!fx || !maybeName || !maybeGl || inSoftware(maybeGl)) return () => {};
  // Consts of the narrowed types, so the hoisted functions below keep the narrowing.
  const gl: WebGLRenderingContext = maybeGl;
  const nameEl: HTMLElement = maybeName;
  fx.append(canvas);

  const shader = (type: number, src: string) => {
    const s = gl.createShader(type);
    if (!s) throw new Error('shader');
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) ?? 'compile');
    return s;
  };
  type Program = { p: WebGLProgram; u: (name: string) => WebGLUniformLocation | null };
  const program = (fs: string): Program => {
    const p = gl.createProgram();
    gl.attachShader(p, shader(gl.VERTEX_SHADER, VS));
    gl.attachShader(p, shader(gl.FRAGMENT_SHADER, fs));
    gl.bindAttribLocation(p, 0, 'a');
    gl.linkProgram(p);
    const locs = new Map<string, WebGLUniformLocation | null>();
    return {
      p,
      u: (name) => {
        if (!locs.has(name)) locs.set(name, gl.getUniformLocation(p, name));
        return locs.get(name) ?? null;
      },
    };
  };
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

  const MASK = 8; // the exposure is all soft light, so it lives at one eighth resolution
  const mono = token('--font-mono');
  const ease = easing('--ease-in-out');
  // The lens's spring from its period and bounce (tokens): stiffness omega², damping 2 zeta omega, zeta = 1 - bounce.
  const omega = (2 * Math.PI * 1000) / (time('--spring-lens') || 1400);
  const spring = { k: omega * omega, c: 2 * (1 - (parseFloat(token('--spring-lens-bounce')) || 0)) * omega };
  const still = stillMotion(), reduce = reducedMotion();
  const colours: [string, [number, number, number]][] = [
    ['uTextN', rgb('--night-text')],
    ['uTextD', rgb('--day-on-print')],
    ['uAccent', rgb('--night-accent')],
    ['uInk', rgb('--day-on-print')],
    ['uGlow', rgb('--day-print-muted')],
    ['uStar', rgb('--night-star')],
    ['uStarWarm', rgb('--night-star-warm')],
    ['uStarCool', rgb('--night-star-cool')],
  ];

  // Geometry. W, H, glyphTop and the lens are canvas pixels (dpr per CSS pixel); the orbit is CSS pixels
  // from the top. mw and mh are the exposure mask's size, which follows the screen's density, not dpr.
  let W = 0, H = 0, dpr = 1, re = 0, lift = 0, glyphTop = 0, mw = 0, mh = 0;
  const orbit = { cx: 0, cy: 0, a: 0, b: 0 };
  // Uniforms that change only on resize, kept so a program compiled later can be brought up to date.
  const geometry = { ell: [0, 0, 0, 0], focus: [0, 0], lampR: 1, nameBox: [0, 0, 0, 0], artBox: [0, 0, 0, 0] };
  // A box in canvas pixels (y down) to GL pixels (y up), padded for antialiasing and clamped to the canvas.
  const glBox = (x0: number, y0: number, x1: number, y1: number, pad: number) => [
    Math.max(0, x0 - pad), Math.max(0, H - y1 - pad), Math.min(W, x1 + pad), Math.min(H, H - y0 + pad),
  ];

  // One scene program per state, compiled on first need: the current rest now, the others when idle.
  const programs: (Program | null)[] = [null, null, null];
  const prepare = (p: Program) => {
    gl.useProgram(p.p);
    for (const [name, c] of colours) gl.uniform3fv(p.u(name), c);
    gl.uniform1i(p.u('uSky'), 0);
    gl.uniform1i(p.u('uMask'), 1);
    gl.uniform1f(p.u('uRot'), TILT);
    gl.uniform2f(p.u('uRes'), W, H);
    gl.uniform1f(p.u('uDpr'), dpr);
    gl.uniform1f(p.u('uRe'), re);
    gl.uniform1f(p.u('uRs'), re * 0.42);
    gl.uniform4fv(p.u('uEll'), geometry.ell);
    gl.uniform2fv(p.u('uFocus'), geometry.focus);
    gl.uniform1f(p.u('uLampR'), geometry.lampR);
    gl.uniform4fv(p.u('uNameBox'), geometry.nameBox);
    gl.uniform4fv(p.u('uArtBox'), geometry.artBox);
  };
  const scene = (mode: 0 | 1 | 2): Program => {
    let p = programs[mode];
    if (!p) {
      p = programs[mode] = program(`#define MODE ${mode}\n${FS}`);
      prepare(p);
    }
    return p;
  };
  const exposer = program(EXPOSE_FS);

  const texture = (unit: number) => {
    const t = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return t;
  };
  const skyTex = texture(0); // red: the name; green: the drafting
  const maskTex = texture(1);
  const maskFb = gl.createFramebuffer();
  const sky = document.createElement('canvas');
  const layer = document.createElement('canvas'); // one white-on-black layer at a time, while painting

  function paintName(ctx: CanvasRenderingContext2D) {
    ctx.fillStyle = '#fff';
    const box = hero.getBoundingClientRect();
    glyphTop = H;
    const ink = [W, H, 0, 0];
    for (const el of Array.from(nameEl.children) as HTMLElement[]) {
      const cs = getComputedStyle(el);
      ctx.font = `${cs.fontStyle} ${cs.fontWeight} ${parseFloat(cs.fontSize) * dpr}px ${cs.fontFamily}`;
      if ('letterSpacing' in ctx) ctx.letterSpacing = `${(parseFloat(cs.letterSpacing) || 0) * dpr}px`;
      const m = ctx.measureText(el.textContent ?? '');
      const range = document.createRange();
      range.selectNodeContents(el);
      const r = range.getBoundingClientRect(); // the glyphs' own box, not a block element's full width
      const contentH = m.fontBoundingBoxAscent + m.fontBoundingBoxDescent;
      const baseline = (r.top - box.top) * dpr + (r.height * dpr - contentH) / 2 + m.fontBoundingBoxAscent;
      const x = (r.left - box.left) * dpr;
      ctx.fillText(el.textContent ?? '', x, baseline);
      glyphTop = Math.min(glyphTop, baseline - m.actualBoundingBoxAscent);
      ink[0] = Math.min(ink[0], x - m.actualBoundingBoxLeft);
      ink[1] = Math.min(ink[1], baseline - m.actualBoundingBoxAscent);
      ink[2] = Math.max(ink[2], x + m.actualBoundingBoxRight);
      ink[3] = Math.max(ink[3], baseline + m.actualBoundingBoxDescent);
    }
    geometry.nameBox = glBox(ink[0] ?? 0, ink[1] ?? 0, ink[2] ?? W, ink[3] ?? H, 4 * dpr);
  }

  // The orbit sits in the sky between the plate label and the name, centred, and never touches either.
  function placeOrbit() {
    const box = hero.getBoundingClientRect();
    const w = W / dpr, top = glyphTop / dpr, mobile = w < 768;
    const ceiling = (plate ? plate.getBoundingClientRect().bottom - box.top : 0) + 24;
    const a = Math.max(60, Math.min(w * (mobile ? 0.36 : 0.2), (top - 16 - ceiling) / 1.72));
    Object.assign(orbit, { a, b: a * Math.sqrt(1 - E * E), cx: w * 0.5, cy: top - 0.86 * a - 16 });
    const gx = orbit.cx * dpr, gy = H - orbit.cy * dpr, c = a * E * dpr;
    geometry.ell = [gx, gy, a * dpr, orbit.b * dpr];
    geometry.focus = [gx + c * Math.cos(TILT), gy + c * Math.sin(TILT)];
    geometry.lampR = Math.min(w, H / dpr) * 0.2 * dpr;
    // Everything the drafting draws lies within a + 110 CSS px of the orbit's centre: the auxiliary circle,
    // the apsides line with its labels, and the notes.
    const reach = (a + 110) * dpr;
    geometry.artBox = glBox(orbit.cx * dpr - reach, orbit.cy * dpr - reach, orbit.cx * dpr + reach, orbit.cy * dpr + reach, 0);
  }

  // The drafting around the orbit, white on black (the shader inks it). The orbit line itself is the shader's.
  function paintArt(g: CanvasRenderingContext2D) {
    const { cx, cy, a, b } = orbit, c = a * E, mobile = W / dpr < 768;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.translate(cx, cy);
    g.rotate(-TILT);
    g.strokeStyle = g.fillStyle = '#fff';
    // Ink bleed: every line and label spreads a little into the paper, as the name's photogram glow does.
    // Painted once with the drafting, so it costs nothing per frame. Shadow blur ignores the transform.
    g.shadowColor = 'rgba(255, 255, 255, 0.6)';
    g.shadowBlur = 4 * dpr;
    g.font = `${mobile ? 10 : 12}px ${mono}`;
    g.lineWidth = 1;
    g.setLineDash([2, 4]);
    g.beginPath(); g.arc(0, 0, a, 0, Math.PI * 2); g.stroke(); // auxiliary circle
    g.beginPath(); g.moveTo(-a - 30, 0); g.lineTo(a + 30, 0); g.stroke(); // line of apsides
    g.beginPath(); g.moveTo(0, -b - 20); g.lineTo(0, b + 20); g.stroke(); // minor axis
    g.setLineDash([]);
    g.lineWidth = 1.25;
    g.beginPath(); g.arc(c, 0, mobile ? 9 : 14, 0, Math.PI * 2); g.stroke(); // around the occupied focus
    g.beginPath(); g.arc(-c, 0, 2, 0, Math.PI * 2); g.fill(); // empty focus
    const r = (a * (1 - E * E)) / (1 + E * Math.cos(NU)); // r = a(1 - e^2) / (1 + e cos nu)
    const sx = c + r * Math.cos(NU), sy = -r * Math.sin(NU);
    g.beginPath(); g.moveTo(c, 0); g.lineTo(sx, sy); g.stroke();
    g.fillRect(sx - 4, sy - 4, 8, 8);
    const arc = mobile ? 30 : 46;
    g.beginPath(); g.arc(c, 0, arc, 0, -NU, true); g.stroke();
    const tick = (x: number, label: string, outside: boolean) => {
      g.beginPath(); g.moveTo(x, -6); g.lineTo(x, 6); g.stroke();
      const lw = g.measureText(label).width;
      g.fillText(label, outside ? (x > 0 ? x + 8 : x - 8 - lw) : x > 0 ? x - 8 - lw : x + 8, -10);
    };
    // Phones: the full words would collide with the focus, so the standard short forms sit outside.
    tick(a, mobile ? 'PERI' : 'PERIAPSIS', true);
    tick(-a, mobile ? 'APO' : 'APOAPSIS', true);
    g.fillText('ν', c + (arc - 16) * Math.cos(NU / 2) + 4, -(arc - 16) * Math.sin(NU / 2) - 4);
    g.fillText('r', c + r * 0.5 * Math.cos(NU) + 8, -r * 0.5 * Math.sin(NU));
    g.fillText('a', a * 0.5, 16);
    g.fillText('b', 6, -b * 0.55);
    g.fillText('F₁', c + 18, 18);
    g.fillText('F₂', -c - 10, 18);
    // Notes inside the lower left of the orbit, clear of the name below.
    g.fillText('e = 0.55', -a * 0.82, b * 0.42);
    g.fillText('r = a(1 − e²) / (1 + e cos ν)', -a * 0.82, b * 0.42 + (mobile ? 14 : 18));
  }

  // The name and the drafting, painted once per resize into one texture: the name in red, the drafting in
  // green. Each is drawn white on black (canvas text antialiasing depends on the fill colour, so white keeps
  // the edges exactly as designed), then moved into its channel with exact bitmap arithmetic.
  function paintSky() {
    const g = sky.getContext('2d');
    if (!g) return;
    const fresh = () => {
      layer.width = W; // also resets the context state
      layer.height = H;
      const l = layer.getContext('2d');
      if (l) {
        l.fillStyle = '#000';
        l.fillRect(0, 0, W, H);
      }
      return l;
    };
    const channel = (l: CanvasRenderingContext2D, colour: string, op: GlobalCompositeOperation) => {
      l.setTransform(1, 0, 0, 1, 0, 0);
      l.shadowBlur = 0;
      l.globalCompositeOperation = 'multiply';
      l.fillStyle = colour;
      l.fillRect(0, 0, W, H);
      g.globalCompositeOperation = op;
      g.drawImage(layer, 0, 0);
    };
    sky.width = W;
    sky.height = H;
    const name = fresh();
    if (!name) return;
    paintName(name);
    channel(name, '#f00', 'copy');
    placeOrbit();
    const art = fresh();
    if (art) {
      paintArt(art);
      channel(art, '#0f0', 'lighter');
    }
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, skyTex);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, sky);
    // Inside the Einstein ring the lens shrinks the name's second image several times over, so one read per
    // pixel skipped letters and the edges crawled as the lens moved. Mipmaps average them instead; where the
    // name is not shrunk (Day, and Night's outer image) they read the full texture exactly as before.
    if (gl2) {
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    }
    sky.width = sky.height = layer.width = layer.height = 0; // the texture holds it now
  }

  // Exposure: arrives half developed, fades back to the ghost, and builds wherever the lamp rests.
  const fill = (level: number) => {
    gl.bindFramebuffer(gl.FRAMEBUFFER, maskFb);
    gl.clearColor(level, level, level, 1);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  };
  const developed = () => fill(128 / 255);
  let frames = 0;
  function expose(x: number, y: number, decay: boolean) {
    gl.bindFramebuffer(gl.FRAMEBUFFER, maskFb);
    gl.viewport(0, 0, mw, mh);
    gl.useProgram(exposer.p);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    const pass = (level: number, flat: number, peak: number) => {
      gl.uniform1f(exposer.u('uLevel'), level);
      gl.uniform1f(exposer.u('uFlat'), flat);
      gl.uniform1f(exposer.u('uPeak'), peak);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };
    // 8-bit buffers stall on tiny decrements, so a stronger fade every third frame stands in for a slow one.
    if (decay && ++frames % 3 === 0) pass(0, 0.03, 0);
    const s = adapt.base / dpr / MASK; // canvas pixels to mask pixels
    gl.uniform2f(exposer.u('uSpot'), x * s, y * s);
    gl.uniform1f(exposer.u('uR'), Math.min(W, H) * 0.2 * s);
    pass(1, 0, 0.22);
    gl.disable(gl.BLEND);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, W, H);
  }

  // Adaptive density. The scene renders at the screen's own density, capped at 2x. Where the GPU cannot
  // hold 60 fps at rest, it steps down a ladder toward 1x: two bad windows in a row (over a tenth of the
  // frames late) take one step, and a step that does not cut the late frames by a fifth is undone and the
  // ladder locked (a browser's 30 fps power saving looks like a slow GPU, and lower density cannot fix it).
  // It never steps back up. Where it settled is kept for the session, so the next page starts there.
  const KEY = 'hero-density';
  const adapt = { base: 0, levels: [1], level: 0, locked: true, since: 0, n: 0, late: 0, strikes: 0, last: -1 };
  const recall = (base: number): [number, boolean] => {
    try {
      const [b, d, l] = (sessionStorage.getItem(KEY) ?? '').split(':').map(Number);
      if (b === base && d) return [d, l === 1];
    } catch {}
    return [base, false];
  };
  const keep = () => {
    try {
      sessionStorage.setItem(KEY, `${adapt.base}:${dpr}:${adapt.locked ? 1 : 0}`);
    } catch {}
  };
  // Called each frame with the time since the last one. Only frames at rest count: no morph, no scrolling.
  function judge(gap: number, now: number) {
    const a = adapt;
    if (a.locked) return;
    if (anim || still || !visible || gap > 250 || now < a.since) {
      a.n = a.late = 0;
      return;
    }
    a.n++;
    if (gap > 20) a.late++;
    if (a.n < 60) return;
    const late = a.late / a.n;
    a.n = a.late = 0;
    if (late <= 0.1) {
      a.strikes = 0;
      a.last = -1;
      return;
    }
    if (a.last >= 0 && late > a.last * 0.8) {
      a.level--;
      a.locked = true;
    } else if (a.last < 0 && ++a.strikes < 2) return;
    else if (a.level < a.levels.length - 1) {
      a.level++;
      a.last = late;
      a.strikes = 0;
    } else a.locked = true;
    a.since = now + 500; // the repaint itself is a long frame
    resize();
    keep();
  }

  let lens: [number, number] | null = null, lamp: [number, number] | null = null;
  const lensV: [number, number] = [0, 0]; // the lens's velocity, canvas px per second
  let target: [number, number] | null = null, lastPointer = -1e9;
  let anim: { from: number; to: number; start: number; dur: number } | null = null;
  let prev = performance.now(), lastText = 0, raf = 0, visible = true;

  let mix = getMode() === 'day' ? 1 : 0;
  function resize() {
    const base = Math.min(devicePixelRatio || 1, 2);
    if (base !== adapt.base) {
      // A new screen or zoom level: a fresh ladder, from wherever this session settled for that density.
      const levels = [base, ...[1.5, 1.25, 1].filter((v) => v < base)];
      const [d, locked] = recall(base);
      const level = Math.max(0, levels.indexOf(d));
      Object.assign(adapt, { base, levels, level, locked: locked || levels.length < 2, strikes: 0, last: -1 });
    }
    dpr = adapt.levels[adapt.level] ?? base;
    const b = hero.getBoundingClientRect();
    const oldW = W, oldH = H;
    W = Math.round(b.width * dpr);
    H = Math.round(b.height * dpr);
    canvas.width = W;
    canvas.height = H;
    gl.viewport(0, 0, W, H);
    // Keep the lens, the lamp and the pointer's target where they are on screen.
    if (oldW && oldH) for (const v of [lens, lensV, lamp, target]) if (v) (v[0] *= W / oldW), (v[1] *= H / oldH);
    const mobile = b.width < 768;
    // Einstein radius scales with the name (0.43 em), so the bend reads the same at every width. Phones:
    // two short lines, so the lens is sized to the screen and rides higher, in the empty sky.
    re = (mobile ? Math.min(b.width, b.height) * 0.15 : parseFloat(getComputedStyle(nameEl).fontSize) * 0.43) * dpr;
    lift = mobile ? 0.6 : 0;
    paintSky();
    // The mask is sized from the screen's density, so a density step keeps what the lamp has developed.
    const nw = Math.ceil(Math.round(b.width * base) / MASK), nh = Math.ceil(Math.round(b.height * base) / MASK);
    if (nw !== mw || nh !== mh || !mw) {
      mw = nw;
      mh = nh;
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, maskTex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, mw, mh, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      gl.bindFramebuffer(gl.FRAMEBUFFER, maskFb);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, maskTex, 0);
      fill(mix > 0.5 ? 128 / 255 : 0);
    }
    for (const p of programs) if (p) prepare(p);
  }

  // Idle paths: the lens skims the letter tops (GL y runs bottom up); the lamp wanders over the orbit.
  const idleLens = (t: number): [number, number] => [
    W * (0.5 + 0.3 * Math.sin(t * 0.00011 - 0.35)),
    H - glyphTop + lift * re + H * 0.03 * Math.sin(t * 0.00023),
  ];
  const idleLamp = (t: number): [number, number] => [
    (orbit.cx + orbit.a * 0.85 * Math.sin(t * 0.00035)) * dpr,
    H - (orbit.cy + orbit.b * 0.7 * Math.sin(t * 0.00051 + 0.8)) * dpr,
  ];

  function frame(now: number) {
    raf = 0;
    const gap = now - prev;
    const dt = Math.min(gap, 50) / 1000;
    prev = now;
    judge(gap, now);
    if (anim) {
      const k = anim.dur > 0 ? Math.min(1, (now - anim.start) / anim.dur) : 1;
      mix = anim.from + (anim.to - anim.from) * ease(k);
      if (k >= 1) anim = null;
    }
    const t = still ? 0 : now, steering = now - lastPointer < 4000 && target;
    const lensGoal = steering && target ? target : idleLens(t);
    const lampGoal = steering && target ? target : idleLamp(t);
    if (!lens || still) (lens = [...lensGoal]), (lensV[0] = lensV[1] = 0);
    if (!lamp || still) lamp = [...lampGoal];
    // The lens has mass: a spring pulls it toward its goal and it keeps its velocity, so it glides after the
    // pointer and settles with a slight overshoot, instead of trailing at a fixed lag. The lamp is light,
    // so it simply eases.
    for (const i of [0, 1] as const) {
      lensV[i] += ((lensGoal[i] - lens[i]) * spring.k - lensV[i] * spring.c) * dt;
      lens[i] += lensV[i] * dt;
    }
    const kp = 1 - Math.exp(-dt * 7);
    lamp[0] += (lampGoal[0] - lamp[0]) * kp;
    lamp[1] += (lampGoal[1] - lamp[1]) * kp;
    if (mix > 0) expose(lamp[0], lamp[1], !still);
    const p = scene(mix <= 0 ? 0 : mix >= 1 ? 1 : 2);
    gl.useProgram(p.p);
    gl.uniform1f(p.u('uMix'), mix);
    gl.uniform2f(p.u('uLens'), lens[0], lens[1]);
    gl.uniform2f(p.u('uLamp'), lamp[0], lamp[1]);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    if (readout && mix < 0.5 && now - lastText > 100) {
      lastText = now;
      readout.textContent = `θE ${(re / Math.max(W, H)).toFixed(3)} · x ${(lens[0] / W).toFixed(2)} y ${(1 - lens[1] / H).toFixed(2)}`;
    }
    if (anim || (!still && visible)) raf = requestAnimationFrame(frame);
  }
  const kick = () => {
    if (!raf) raf = requestAnimationFrame(frame);
  };

  const onMode = (mode: 'night' | 'day') => {
    const to = mode === 'day' ? 1 : 0;
    if (to === 1 && mix < 0.05) developed();
    if (reduce) {
      // Nothing travels: dip the canvas out, swap to the other still, bring it back.
      const half = time('--dur-mode') / 2;
      canvas.animate([{ opacity: 1 }, { opacity: 0 }], { duration: half, easing: 'ease', fill: 'forwards' }).finished.then(() => {
        anim = null;
        mix = to;
        kick();
        canvas.animate([{ opacity: 0 }, { opacity: 1 }], { duration: half, easing: 'ease', fill: 'forwards' });
      });
      return;
    }
    // Retargets from wherever the morph is, so a quick double switch reverses smoothly.
    anim = { from: mix, to, start: performance.now(), dur: time('--dur-morph') * Math.abs(to - mix) };
    lastPointer = -1e9; // the pointer is on the switch: let the figure settle on its own path, not chase it
    kick();
  };
  const onMove = (e: PointerEvent) => {
    // Steer only from the open sky: never from the masthead or other controls.
    if (e.target instanceof Element && e.target.closest('header, a, button, label, input')) return;
    const b = hero.getBoundingClientRect();
    target = [(e.clientX - b.left) * dpr, H - (e.clientY - b.top) * dpr];
    lastPointer = performance.now();
    if (still) kick();
  };
  const onResize = () => {
    adapt.since = performance.now() + 500;
    resize();
    kick();
  };
  // Scrolling has costs of its own, so frames while the page moves are not held against the scene.
  const onScroll = () => {
    adapt.since = performance.now() + 300;
  };
  const offMode = onModeChange(onMode);
  addEventListener('pointermove', onMove);
  addEventListener('resize', onResize);
  addEventListener('scroll', onScroll, { passive: true });
  const unwatch = whileVisible(hero, (v) => {
    visible = v;
    if (v) kick();
  });
  resize();
  adapt.since = performance.now() + 1500; // past the fade-in and the first compiles
  kick();
  // The other two programs compile while the page is idle, so the first switch never waits on a compiler.
  const warm = () => [0, 1, 2].forEach((m) => scene(m as 0 | 1 | 2));
  if ('requestIdleCallback' in window) requestIdleCallback(warm, { timeout: 3000 });
  else setTimeout(warm, 1000);
  // Fade the scene in over the DOM name, then hand the name over to it.
  requestAnimationFrame(() => canvas.classList.add('on'));
  const handover = setTimeout(() => hero.classList.add('gl-on'), time('--dur-slow') + 50);

  return () => {
    cancelAnimationFrame(raf);
    clearTimeout(handover);
    offMode();
    removeEventListener('pointermove', onMove);
    removeEventListener('resize', onResize);
    removeEventListener('scroll', onScroll);
    unwatch();
    hero.classList.remove('gl-on');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    canvas.remove();
  };
}
