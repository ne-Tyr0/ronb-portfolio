// One scene for both modes. Night: a black hole with a thin hot disk; its light, traced around the hole, bends
// the name and a starfield. Day: the same figure as a sun print, an orbit drafted to scale and exposed by a lamp.
// One value, mix (0 night, 1 day), morphs one into the other: the lens relaxes, the disk opens from its tilt into
// the orbit while its light gathers into the orbit's line, the shadow shrinks into the occupied focus, then the
// drafting develops outward. The canvas is transparent: the ground is CSS, so the colours cross over in step.
import { getMode, onModeChange, reducedMotion, stillMotion } from '../mode';
import { rgb, token } from '../color';
import { easing, time } from '../tokens';
import { whileVisible } from './visible';

const E = 0.55; // eccentricity of the drafted orbit
const TILT = 0.2; // radians, counter-clockwise on screen
const NU = 2.05; // true anomaly of the marked position, radians (117 degrees)

// The black hole (DESIGN.md "Black hole study", the Disk look), in units of its Schwarzschild radius Rs. The
// shadow's radius is 40/237.6 of the name's em, which is 2.598 Rs, so Rs is 0.0648 em. At rest the hole floats
// 3.5 Rs above the letter tops: the disk lies across the sky and the letters behind it bend instead of vanishing.
const RS_EM = 0.0648;
const LIFT = 3.5;
// The hole's centre never comes nearer the hero's foot than this (Rs): wherever it is steered, even from the
// sections below, its disk and glow stay inside the hero, so the seam with the page never cuts them.
const FLOOR = 9;
const ENTER = 16; // Rs: reveal B's hole waits this far off the left edge, its disk and glow out of sight
const RB = 12.5; // light is traced inside this radius (Rs); outside it, the weak-field bend (GLSL RB too)
const SPIN = 3.6; // the gas's turn in radians per second at 1 Rs; Kepler makes it slower outward, as r^-1.5

// Every shader is GLSL ES 3.00 (WebGL2).
const VS = '#version 300 es\nin vec2 a; void main(){ gl_Position = vec4(a, 0.0, 1.0); }';
// The disk's physics and colour, as bake.ts traces them; the three scene programs share them.
const COMMON = `
precision highp float;
uniform vec3 uTextN; uniform vec3 uAccent;
const float RIN = 3.0; const float ROUT = 10.0; // the disk's inner and outer edge, Rs
const float D = 18.0;   // the name's plane, Rs behind the hole; the stars' is three times further
const float RB = 12.5;  // the traced circle, Rs
const float INCL = 1.4312; // the disk's tilt, 82 degrees: nearly edge on
const float EXPO = 1.7; // exposure of the disk's light
float hash(vec2 p){ p = fract(p * vec2(443.897, 441.423)); p += dot(p, p.yx + 19.19); return fract((p.x + p.y) * p.x); }
float h3(vec3 p){ return hash(p.xy + p.z * 37.17); }
float noise3(vec3 p){
  vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(h3(i), h3(i + vec3(1, 0, 0)), f.x), mix(h3(i + vec3(0, 1, 0)), h3(i + vec3(1, 1, 0)), f.x), f.y),
             mix(mix(h3(i + vec3(0, 0, 1)), h3(i + vec3(1, 0, 1)), f.x), mix(h3(i + vec3(0, 1, 1)), h3(i + vec3(1, 1, 1)), f.x), f.y), f.z);
}
// Where a straight ray at impact b meets a plane z behind the hole (Rs): the weak-field bend to second order,
// so the hand-over from the traced circle has no seam.
float born(float b, float z){ float S = sqrt(b * b + z * z); return b - (z + S - b * b / (2.0 * S)) / b - 2.945 * z * z / (S * b * b); }
// The thin disk at radius r: soft edges, and flux after Shakura and Sunyaev times g^4 for its shift g.
float edge(float r){ return smoothstep(RIN, RIN * 1.12, r) * (1.0 - smoothstep(ROUT * 0.55, ROUT, r)); }
float flux(float r, float g){ float x = RIN / r; return x * x * x * (1.0 - sqrt(x)) / 0.0566 * g * g * g * g; }
// The gas's shift: Doppler (c, the cosine between its motion and the ray), then gravity.
float shift(float r, float c){ float v = min(sqrt(0.5 / (r - 1.0)), 0.75); return sqrt(1.0 - v * v) / (1.0 + v * c) * sqrt(1.0 - 1.0 / r); }
// The gas itself: noise at two scales, turned at the Kepler rate. cs: the cosine and sine of its angle.
float gas(float r, vec2 cs, float t){
  r = max(r, RIN);
  float a = t * pow(r, -1.5), c = cos(a), s = sin(a);
  vec2 k = vec2(cs.x * c + cs.y * s, cs.y * c - cs.x * s);
  return 0.3 + noise3(vec3(r * 3.0, k * 1.6)) * 0.55 + noise3(vec3(r * 9.0, k * 0.9)) * 0.45;
}
// Ember to amber to cream to white: the night accent and the name's colour, hotter where the disk is.
vec3 ramp(float t){
  vec3 c = mix(uAccent * vec3(0.62, 0.32, 0.14), uAccent, smoothstep(0.0, 0.45, t));
  c = mix(c, uTextN, smoothstep(0.45, 0.85, t));
  return mix(c, vec3(1.0), smoothstep(0.85, 1.3, t));
}`;

// On integrated GPUs the cost is texture reads, not maths: at 2x one read of the name across the whole
// screen cost about 7 ms of a 9.6 ms frame, while the starfield's arithmetic is nearly free (npm run bench).
// So texels are read only inside the boxes where the name and the drafting can be (outside them the
// texture is empty, so nothing changes), and the traced map only inside the circle where it differs from the
// weak field. The name and the drafting share one texture, and the shader is compiled three ways: the rests
// skip what they do not draw, and only the morph does the full blend.
// MODE 0 is Night at rest, 1 Day at rest, 2 the morph.
const FS = `
precision highp float;
uniform sampler2D uSky; uniform sampler2D uMask;
uniform vec4 uNameBox; uniform vec4 uArtBox; // GL pixels: min x, min y, max x, max y
uniform vec2 uRes; uniform float uDpr; uniform float uMix;
uniform vec2 uLens; uniform float uRs; // the hole, GL px; Rs in CSS px
uniform vec4 uEll; uniform float uRot; uniform vec2 uFocus;
uniform vec2 uLamp; uniform float uLampR;
uniform vec3 uTextD; uniform vec3 uInk; uniform vec3 uGlow;
uniform vec3 uStar; uniform vec3 uStarWarm; uniform vec3 uStarCool;
out vec4 frag;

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
// source space, so near the hole they bend into arcs.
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
// The orbit's ink line, which bleeds into the paper like the drafting. x: signed distance from it, px. On the way
// from Night, morph takes it from the disk's warm light to the ink, and k is its strength.
vec4 line(vec4 o, float x, float morph, float k){
  float w = mix(max(0.6 * uDpr, 0.85), 0.75 * uDpr, morph);
  float bleed = exp(-x * x / (8.0 * uDpr * uDpr)) * 0.12 * morph;
  return over(o, mix(mix(uAccent, uTextN, 0.55), uInk, morph), (exp(-x * x / (w * w)) * mix(0.95, 0.8, morph) + bleed) * k);
}
// Light added to what is there (the disk is a glowing gas): premultiplied, so its coverage is its brightest channel.
vec4 add(vec4 o, vec3 l){ vec3 c = o.rgb + l; return vec4(c, max(o.a, max(max(c.r, c.g), c.b))); }
// The shadow: black inside dr, its edge soft over 'inner' px inward and 'outer' px outward.
float shadow(float len, float dr, float inner, float outer){ return 1.0 - smoothstep(dr - inner, dr + outer, len); }

#if MODE != 1
uniform sampler2D uMap0; uniform sampler2D uMap1; uniform sampler2D uMap2; uniform sampler2D uHalo;
uniform float uBake; uniform float uN; uniform float uTime; // the map's texels per Rs and per side; the gas's turn
// The traced map around the hole. A: where the light came from on the name's plane (xy) and the stars' (zw),
// from the hole, in GL px. B: the first disk crossing (radius, cosine and sine of its angle) and how much light
// from behind gets through. C: that crossing's light and shift, then later crossings' light, and light times
// shift. Outside the traced circle, the weak-field bend the map was baked with, so there is no seam.
// k is the lens's share of its mass: as it lets go, Rs shrinks, and the shadow, the rings and the second images
// of the name shrink into the centre, as they would around a lighter hole. The disk is read at full size.
vec4 A; vec4 B; vec4 C; vec3 halo;
void trace(vec2 p, float k, bool disk){
  vec2 d = (p - uLens) / (uDpr * uRs); // Rs
  vec2 m = d * uBake / uN + 0.5;
  B = vec4(0.0, 0.0, 0.0, 1.0); C = vec4(0.0); halo = vec3(0.0);
  if (disk) {
    // The disk's light and shadowing reach 10.45 Rs to the sides and 5.75 Rs up and down (traced offline), its
    // glow 48 texels further (mip level 5): the map is read only inside those boxes, where it is not empty.
    vec2 e = abs(d) - vec2(10.6, 5.9); float past = max(e.x, e.y);
    if (past < 0.0) { B = texture(uMap1, m); C = texture(uMap2, m); }
    if (past < 52.0 / uBake) halo = texture(uHalo, m).rgb;
  }
  A = vec4(p - uLens, p - uLens);
  if (k < 0.002) return; // let go: the light comes straight
  d /= k; float b = length(d);
  if (b < RB) A = texture(uMap0, d * uBake / uN + 0.5);
  else { vec2 u = d / b; A = vec4(u * born(b, D), u * born(b, 3.0 * D)); }
  A *= uRs * uDpr * k;
}
// The disk's light from the map, at strength k: its gas turns, its shift colours it.
vec3 disk(float k){
  float e = C.x > 0.0 ? C.x * gas(B.x, B.yz, uTime) : 0.0, l = e + C.z;
  if (l <= 0.0) return vec3(0.0);
  float R = 1.0 - exp(-l * EXPO);
  return ramp(sqrt(R) * clamp((e * C.y + C.w) / l * 0.5, 0.0, 1.0) * 2.0) * R * k;
}
#endif

void main(){
  vec2 p = gl_FragCoord.xy;
  vec2 uv = p / uRes;
  vec4 o = vec4(0.0);
#if MODE == 0
  // Night at rest: the traced black hole. The sky and the name as the bent light finds them, dimmed where the
  // disk stands in front, black where nothing comes through; then the disk's light and its glow.
  trace(p, 1.0, true);
  vec2 src = uLens + A.xy;
  vec4 s = stars(uLens + A.zw);
  o = over(o, s.rgb, s.a * 0.8 * B.w);
  float t = 0.0;
  if (inBox(src, uNameBox)) t = texture(uSky, src / uRes).r;
  o = over(o, uTextN, t * B.w);
  o = over(o, vec3(0.0), 1.0 - B.w);
  o = add(o, disk(1.0) + halo);
#elif MODE == 1
  // Day at rest: the lens has let go, so the name and the drafting come from one read at p.
  bool art = inBox(p, uArtBox);
  vec4 sky = vec4(0.0);
  if (art || inBox(p, uNameBox)) sky = texture(uSky, uv);
  if (art) {
    float reach = uEll.z * 3.2;
    float reveal = 1.0 - smoothstep(reach - uEll.z * 0.6, reach, length(p - uEll.xy));
    float exposure = 0.14 + 0.86 * texture(uMask, uv).r;
    o = over(o, uInk, sky.g * reveal * exposure);
  }
  float ca = cos(uRot); float sa = sin(uRot);
  vec2 q = p - uEll.xy; q = vec2(ca * q.x + sa * q.y, -sa * q.x + ca * q.y);
  o = line(o, ellipse(q, uEll.zw), 1.0, 1.0);
  o = over(o, uTextD, sky.r);
  vec2 dl = (p - uLamp) / uLampR;
  o = over(o, uGlow, exp(-dot(dl, dl)) * 0.16);
  float dr = 3.5 * uDpr;
  o = over(o, uInk, 1.0 - smoothstep(dr - 1.2 * uDpr, dr + 1.2 * uDpr, length(p - uFocus)));
#else
  float lensK = 1.0 - smoothstep(0.0, 0.5, uMix);  // the lens relaxes first
  float xf = 1.0 - smoothstep(0.0, 0.18, uMix);     // the traced disk gives way to a plain one, quickly
  float morph = smoothstep(0.12, 0.82, uMix);       // the plain disk opens into the orbit
  float dev = smoothstep(0.6, 1.0, uMix);           // the drafting develops last

  trace(p, lensK, xf > 0.0);
  float through = mix(1.0, B.w, xf);
  vec2 src = uLens + A.xy;
  vec4 s = stars(uLens + A.zw);
  o = over(o, s.rgb, s.a * 0.8 * through * (1.0 - smoothstep(0.0, 0.45, uMix)));

  // Drafting: a faint ghost plus lamp exposure, revealed outward from the orbit as it develops.
  if (dev > 0.0 && inBox(p, uArtBox)) {
    float reach = dev * uEll.z * 3.2;
    float reveal = 1.0 - smoothstep(reach - uEll.z * 0.6, reach, length(p - uEll.xy));
    float exposure = 0.14 + 0.86 * texture(uMask, uv).r;
    o = over(o, uInk, texture(uSky, uv).g * reveal * exposure * dev);
  }

  // The name, bent by the lens.
  float t = 0.0;
  if (inBox(src, uNameBox)) t = texture(uSky, src / uRes).r;
  o = over(o, mix(uTextN, uTextD, morph), t * through);
  o = over(o, vec3(0.0), (1.0 - B.w) * xf);

  // The shadow collapses early into a point (so it never reads as a grey eye mid-morph), rides to the
  // occupied focus, and turns from black to ink.
  float rs = uRs * uDpr, shrink = smoothstep(0.0, 0.35, morph);
  vec2 dc = mix(uLens, uFocus, morph); float dr = mix(2.598 * rs, 3.5 * uDpr, shrink);
  float inside = shadow(length(p - dc), dr, mix(0.26 * rs, 1.2 * uDpr, shrink), mix(0.6, 1.2, shrink) * uDpr);
  o = over(o, uInk * smoothstep(0.2, 0.5, morph), inside);
  o = add(o, disk(xf) + halo * xf);

  // The plain disk: the same gas without the lens, opened from its tilt, grown and turned until its ring at
  // 5 Rs is the orbit, while its light gathers onto that ring and hands over to the orbit's line.
  vec2 c = mix(uLens, uEll.xy, morph);
  vec2 ab = mix(vec2(5.0, 5.0 * cos(INCL)) * rs, uEll.zw, morph);
  float ang = uRot * morph; float ca = cos(ang); float sa = sin(ang);
  vec2 q = p - c; q = vec2(ca * q.x + sa * q.y, -sa * q.x + ca * q.y);
  float ci = ab.y / ab.x;
  vec2 v = vec2(q.x, q.y / ci) * (5.0 / ab.x); float r = length(v); // on the disk, Rs
  float band = (1.0 - xf) * (1.0 - smoothstep(0.3, 0.6, morph));
  if (band > 0.0 && r > RIN && r < ROUT) {
    vec2 cs = v / r; float g = shift(r, cs.x * sqrt(1.0 - ci * ci));
    float w = mix(8.0 * rs, 3.0 * uDpr, smoothstep(0.0, 0.45, morph)) * 5.0 / ab.x; // the gathering: px, then Rs on the disk
    // The far half (above the centre) passes behind the shadow.
    float e = flux(r, g) * edge(r) * gas(r, cs, uTime) * (cs.y > 0.0 ? 1.0 - inside : 1.0) * exp(-(r - 5.0) * (r - 5.0) / (w * w));
    float R = 1.0 - exp(-e * EXPO);
    o = add(o, ramp(sqrt(R) * g) * R * band);
  }
  o = line(o, ellipse(q, ab), morph, smoothstep(0.2, 0.55, morph));

  // The lamp: a soft brightening where the light falls.
  vec2 dl = (p - uLamp) / uLampR;
  o = over(o, uGlow, exp(-dot(dl, dl)) * 0.16 * dev);
#endif
  // Dither: under half a level of interleaved gradient noise, so the glows fade without 8-bit bands.
  float n = (fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))) - 0.5) / 255.0 * step(0.004, o.a);
  o.a = clamp(o.a + n, 0.0, 1.0);
  frag = vec4(clamp(o.rgb + n, 0.0, o.a), o.a);
}`;

// Day's exposure, at one eighth resolution, accumulated on the GPU with blending: a flat dark wash fades
// it, a soft spot under the lamp builds it. The same arithmetic the 2D canvas did, without redrawing and
// uploading a canvas every frame.
const EXPOSE_FS = `
precision highp float;
uniform vec2 uSpot; uniform float uR; uniform float uFlat; uniform float uPeak; uniform float uLevel;
out vec4 frag;
void main(){
  float a = uFlat + uPeak * max(0.0, 1.0 - length(gl_FragCoord.xy - uSpot) / uR);
  frag = vec4(vec3(uLevel), a);
}`;

// Timing (easing, time) comes from tokens.css, so the scene and the CSS colour transition share one source.

// Software renderers name themselves. The caveat flag below misses the cases where the browser picked
// software on purpose (headless browsers, some Linux and VM setups), so the name is checked as well.
// Read on the device only, never sent anywhere.
function inSoftware(gl: WebGL2RenderingContext): boolean {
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
  const opts = { antialias: false, premultipliedAlpha: true, failIfMajorPerformanceCaveat: true };
  const maybeGl = canvas.getContext('webgl2', opts) as WebGL2RenderingContext | null;
  if (!fx || !maybeName || !maybeGl || inSoftware(maybeGl)) return () => {};
  // Consts of the narrowed types, so the hoisted functions below keep the narrowing.
  const gl: WebGL2RenderingContext = maybeGl;
  const nameEl: HTMLElement = maybeName;
  fx.append(canvas);

  // Programs compile and link on the GPU's side while the page goes on: nothing here asks how a compile went
  // until the program is first used. With KHR_parallel_shader_compile the page can also ask whether a link
  // is done without waiting for it (ready), so a program is set up only once it is; without the extension,
  // ready is true at once and the first use waits, as it always did.
  const par = gl.getExtension('KHR_parallel_shader_compile');
  const shader = (type: number, src: string) => {
    const s = gl.createShader(type);
    if (!s) throw new Error('shader');
    gl.shaderSource(s, src);
    gl.compileShader(s);
    return s;
  };
  type Program = { p: WebGLProgram; u: (name: string) => WebGLUniformLocation | null; ready: () => boolean; set: boolean };
  const program = (fs: string): Program => {
    const p = gl.createProgram();
    const f = shader(gl.FRAGMENT_SHADER, `#version 300 es\n${fs}`);
    gl.attachShader(p, shader(gl.VERTEX_SHADER, VS));
    gl.attachShader(p, f);
    gl.bindAttribLocation(p, 0, 'a');
    gl.linkProgram(p);
    const locs = new Map<string, WebGLUniformLocation | null>();
    let checked = false;
    return {
      p,
      u: (name) => {
        if (!checked && !(checked = gl.getProgramParameter(p, gl.LINK_STATUS) === true))
          throw new Error(gl.getShaderInfoLog(f) || gl.getProgramInfoLog(p) || 'link');
        if (!locs.has(name)) locs.set(name, gl.getUniformLocation(p, name));
        return locs.get(name) ?? null;
      },
      ready: () => !par || gl.getProgramParameter(p, par.COMPLETION_STATUS_KHR) === true,
      set: false,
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
  // Hero reveal drafts (DESIGN.md "Hero reveal drafts"): how the hole first appears by Night. Each holds its
  // first pose until the scene has taken the name over, so the hand-over goes from a flat name to a flat name
  // (today the name is handed over already bent, and the letters by the hole show twice for a moment).
  //   a, Mass: the hole forms where it rests, its mass (Rs: its shadow, disk and bend) growing from nothing.
  //   b, Passage: it comes in from off the left edge on the lens's own spring, bending each letter it passes.
  //   c, Alignment: it forms in front of the name, pulling it into an Einstein ring, then rises to its place.
  // Not in still mode (Save-Data, reduced motion) and not by Day; a switch ends it, the pointer takes the hole.
  const pick = document.documentElement.dataset.reveal;
  let reveal: { kind: 'a' | 'b' | 'c'; at: number } | null =
    !still && getMode() === 'night' && (pick === 'a' || pick === 'b' || pick === 'c') ? { kind: pick, at: Infinity } : null;
  const grow = easing('--ease-out');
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
  // rs is the hole's Rs in CSS pixels; re, the name's Einstein radius in canvas pixels, is for the readout.
  let W = 0, H = 0, dpr = 1, rs = 1, re = 0, glyphTop = 0, mw = 0, mh = 0;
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
    gl.uniform1f(p.u('uRs'), rs);
    gl.uniform1f(p.u('uBake'), baked.rs);
    gl.uniform1f(p.u('uN'), baked.n);
    ['uMap0', 'uMap1', 'uMap2', 'uHalo'].forEach((name, i) => gl.uniform1i(p.u(name), 2 + i));
    gl.uniform4fv(p.u('uEll'), geometry.ell);
    gl.uniform2fv(p.u('uFocus'), geometry.focus);
    gl.uniform1f(p.u('uLampR'), geometry.lampR);
    gl.uniform4fv(p.u('uNameBox'), geometry.nameBox);
    gl.uniform4fv(p.u('uArtBox'), geometry.artBox);
  };
  const link = (mode: 0 | 1 | 2): Program => (programs[mode] ??= program(`#define MODE ${mode}\n${COMMON}${FS}`));
  const scene = (mode: 0 | 1 | 2): Program => {
    const p = link(mode);
    if (!p.set) {
      prepare(p); // waits here if the link is not done
      p.set = true;
    }
    return p;
  };
  const update = () => programs.forEach((p) => p?.set && prepare(p));
  // The current rest links while the black hole is traced.
  link(getMode() === 'day' ? 1 : 0);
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
  const maps = [texture(2), texture(3), texture(4), texture(5)]; // the traced map, then the disk's glow: bake()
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
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    sky.width = sky.height = layer.width = layer.height = 0; // the texture holds it now
  }

  // The black hole's light, traced in a worker (bake.ts) once per size and again only when Rs changes by a
  // fifth: each frame the scene reads it from four textures around the hole instead of tracing 240 steps a
  // pixel. The map is in units of Rs, so it holds at any density; it is drawn at about one texel per CSS pixel.
  // The same trace as a shader cost about a second of compiling at load on an integrated GPU, all of it on
  // the page's main thread; in the worker the page never waits for it.
  const baked = { rs: 0, n: 0 };
  let worker: Worker | null = null, asked = 0, onBaked = () => {};
  type Traced = { k: number; n: number; a: Uint16Array; b: Uint16Array; c: Uint16Array; g: Uint16Array };
  function bake() {
    const k = Math.min(Math.max(rs, 8), 24), near = asked || baked.rs;
    if (near && Math.abs(k / near - 1) < 0.2) return;
    asked = k;
    try {
      worker ??= new Worker(new URL('./bake.ts', import.meta.url), { type: 'module' });
    } catch {
      stop(); // no worker here: keep the static hero
      return;
    }
    worker.onerror = () => {
      // Before the first map: keep the static hero. Later: keep the map there is, and try again on the next resize.
      if (!baked.n) return stop();
      worker?.terminate();
      worker = null;
      asked = 0;
    };
    worker.onmessage = ({ data: m }: MessageEvent<Traced>) => {
      if (m.k !== asked) return; // a newer size is on its way
      asked = 0;
      worker?.terminate(); // nothing more to trace until the size changes; a new one starts then
      worker = null;
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); // the rows already run bottom up
      [m.a, m.b, m.c, m.g].forEach((px, i) => {
        gl.activeTexture(gl.TEXTURE2 + i);
        gl.bindTexture(gl.TEXTURE_2D, maps[i] ?? null);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, m.n, m.n, 0, gl.RGBA, gl.HALF_FLOAT, px);
      });
      Object.assign(baked, { rs: m.k, n: m.n });
      update();
      onBaked();
    };
    worker.postMessage({ k, n: Math.ceil((RB * k + 48) / 32) * 64, accent: rgb('--night-accent'), text: rgb('--night-text') });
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
  const epoch = prev; // the gas's turn counts from here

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
    // The hole scales with the name, so it reads the same beside it at every width.
    rs = parseFloat(getComputedStyle(nameEl).fontSize) * RS_EM;
    re = 6 * rs * dpr; // the weak-field Einstein radius on the name's plane, √(2 · 18) Rs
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
    bake();
    update();
  }

  // Idle paths: the hole drifts above the letter tops (GL y runs bottom up); the lamp wanders over the orbit.
  const idleLens = (t: number): [number, number] => [
    W * (0.5 + 0.3 * Math.sin(t * 0.00011 - 0.35)),
    H - glyphTop + LIFT * rs * dpr + H * 0.02 * Math.sin(t * 0.00023),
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
    const aim = steering && target ? target : idleLens(t);
    const floor = FLOOR * rs * dpr; // GL y runs bottom up: the hero's foot is 0
    const lensGoal: [number, number] = [aim[0], Math.max(aim[1], floor)];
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
    // The spring's overshoot stops at the floor too.
    if (lens[1] < floor) (lens[1] = floor), (lensV[1] = Math.max(lensV[1], 0));
    // The reveal: the hole's share of its mass, and where it is held until it is let go.
    let mass = 1;
    if (reveal) {
      const e = now - reveal.at; // ms since the name was handed over; before that, the first pose
      if (reveal.kind === 'a') {
        mass = grow(Math.min(1, Math.max(0, e / time('--reveal-grow'))));
        if (mass >= 1) reveal = null;
      } else if (reveal.kind === 'b') {
        // Held off the left edge without mass: even there its pull would bend the whole name a little, and the
        // hand-over would show the name twice. Let go, it comes in on the spring, exactly as it follows the
        // pointer, gaining its mass as it reaches the edge, so the name leans toward it as it arrives.
        if (e < 0) (lens = [-ENTER * rs * dpr, lensGoal[1]]), (lensV[0] = lensV[1] = 0);
        mass = grow(Math.min(1, Math.max(0, e / time('--dur-slow'))));
        if (mass >= 1) reveal = null;
      } else if (e < time('--reveal-ring') + time('--reveal-hold') && lastPointer < reveal.at) {
        const b = geometry.nameBox;
        lens = [((b[0] ?? 0) + (b[2] ?? 0)) / 2, Math.max(((b[1] ?? 0) + (b[3] ?? 0)) / 2, floor)];
        lensV[0] = lensV[1] = 0;
        mass = grow(Math.min(1, Math.max(0, e / time('--reveal-ring'))));
      } else reveal = null; // let go, or taken by the pointer: the spring lifts it to its place
    }
    const kp = 1 - Math.exp(-dt * 7);
    lamp[0] += (lampGoal[0] - lamp[0]) * kp;
    lamp[1] += (lampGoal[1] - lamp[1]) * kp;
    if (mix > 0) expose(lamp[0], lamp[1], !still);
    const p = scene(mix <= 0 ? 0 : mix >= 1 ? 1 : 2);
    gl.useProgram(p.p);
    gl.uniform1f(p.u('uMix'), mix);
    gl.uniform1f(p.u('uRs'), rs * Math.max(mass, 1e-3));
    gl.uniform2f(p.u('uLens'), lens[0], lens[1]);
    gl.uniform2f(p.u('uLamp'), lamp[0], lamp[1]);
    gl.uniform1f(p.u('uTime'), still ? 0 : ((now - epoch) / 1000) * SPIN);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    // Where the hole is, for Night's tracking brackets (src/scripts/night/console.ts; CSS px from the hero's top left).
    // The bracket waits for the reveal to give the hole half its mass: until then there is nothing to track.
    if (mix < 0.5 && mass > 0.5) hero.dispatchEvent(new CustomEvent('lens', { detail: { x: lens[0] / dpr, y: (H - lens[1]) / dpr, r: 2.598 * rs * mass } }));
    if (readout && mix < 0.5 && now - lastText > 100) {
      lastText = now;
      readout.textContent = `θE ${((re * mass) / Math.max(W, H)).toFixed(3)} · x ${(lens[0] / W).toFixed(2)} y ${(1 - lens[1] / H).toFixed(2)}`;
    }
    if (anim || (!still && visible)) raf = requestAnimationFrame(frame);
  }
  const kick = () => {
    if (!raf && baked.n) raf = requestAnimationFrame(frame);
  };

  const onMode = (mode: 'night' | 'day') => {
    reveal = null; // a switch finishes the reveal: the morph starts from the hole at rest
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
    // Steer only from the open sky: never from the navigation or other controls.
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
  // The scene starts once the first map is in; until then the static hero shows. It fades in over the DOM
  // name, then the name is handed over to it.
  let handover = 0, polling = 0;
  // Each program is set up once its link is done, checked every few frames, never waited on.
  const settle = (then?: () => void) => {
    let waiting = false;
    for (const [m, p] of programs.entries()) {
      if (!p || p.set) continue;
      if (p.ready()) scene(m as 0 | 1 | 2);
      else waiting = true;
    }
    if (waiting) polling = window.setTimeout(() => settle(then), 50);
    else then?.();
  };
  onBaked = () => {
    onBaked = kick;
    settle(() => {
      adapt.since = performance.now() + 1500; // past the fade-in and the first frames
      kick();
      // The other two programs link while the page is idle, so the first switch never waits on a compiler.
      const warm = () => {
        ([0, 1, 2] as const).forEach(link);
        settle();
      };
      if ('requestIdleCallback' in window) requestIdleCallback(warm, { timeout: 3000 });
      else setTimeout(warm, 1000);
      requestAnimationFrame(() => canvas.classList.add('on'));
      handover = window.setTimeout(() => {
        hero.classList.add('gl-on');
        if (reveal) reveal.at = performance.now(); // the name is the scene's now: the reveal can move
      }, time('--dur-slow') + 50);
    });
  };

  function stop() {
    cancelAnimationFrame(raf);
    clearTimeout(handover);
    clearTimeout(polling);
    offMode();
    removeEventListener('pointermove', onMove);
    removeEventListener('resize', onResize);
    removeEventListener('scroll', onScroll);
    unwatch();
    hero.classList.remove('gl-on');
    worker?.terminate();
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    canvas.remove();
  }
  resize();
  return stop;
}
