// Looks C and D: the arm as a solid, raymarched on the GPU from signed distance functions (one WebGL1 context, two
// programs). The camera is oblique and orthographic, so the plane the arm moves in maps 1:1 onto the page and the solid
// arm lines up with the pointer exactly as the drawn looks do. D lights it as a render (key, fill and sky light,
// specular, ambient occlusion, soft shadows, and its shadow on the sheet behind). C renders the same light as
// luminance into one texel per halftone cell, then draws every cell as a dot sized by it, like a halftone on a display.
import { rgb } from '../color';
import { px, token } from '../tokens';
import { TOOLS, type Frame, type Geometry } from './rig';
import { hose } from './shapes';

const VERT = `
attribute vec2 aPos;
void main() { gl_Position = vec4(aPos, 0.0, 1.0); }`;

// Everything in the scene is in u. Light and view directions are normalised by hand (y points down, z out of the page).
const SCENE = `
precision highp float;
uniform vec2 uView;
uniform vec2 uOrigin;
uniform float uU;
uniform vec4 uBox;
uniform vec3 uSheet;
uniform float uMode;
uniform vec2 uJ0;
uniform vec2 uJ1;
uniform vec2 uJ2;
uniform vec2 uJ3;
uniform vec4 uA;
uniform vec3 uTool;
uniform vec4 uCard;
uniform vec2 uH0;
uniform vec2 uH1;
uniform vec2 uH2;
uniform float uWall;
uniform float uShadow;
uniform vec3 uPaint;
uniform vec3 uHousing;
uniform vec3 uSteel;
uniform vec3 uRubber;

const vec3 RD = vec3(-0.09868, 0.12829, -0.98682);
const vec3 LK = vec3(-0.3522, -0.5535, 0.7547);
const vec3 LF = vec3(0.8278, -0.1774, 0.5322);

float dot2(vec3 v) { return dot(v, v); }
void U(inout vec2 r, float d, float m) { if (d < r.x) r = vec2(d, m); }

float sdBox(vec3 p, vec3 b) {
  vec3 q = abs(p) - b;
  return length(max(q, 0.0)) + min(max(q.x, max(q.y, q.z)), 0.0);
}
float sdRBox(vec3 p, vec3 b, float r) { return sdBox(p, b - r) - r; }
float sdCylZ(vec3 p, float r, float h, float e) {
  vec2 d = vec2(length(p.xy) - r + e, abs(p.z) - h + e);
  return min(max(d.x, d.y), 0.0) + length(max(d, 0.0)) - e;
}
float sdCylX(vec3 p, float r, float h, float e) { return sdCylZ(p.zyx, r, h, e); }
float sdCapsule(vec3 p, vec3 a, vec3 b, float r) {
  vec3 pa = p - a;
  vec3 ba = b - a;
  float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0);
  return length(pa - ba * h) - r;
}
float sdRoundCone(vec3 p, vec3 a, vec3 b, float r1, float r2) {
  vec3 ba = b - a;
  float l2 = dot(ba, ba);
  float rr = r1 - r2;
  float a2 = l2 - rr * rr;
  float il2 = 1.0 / l2;
  vec3 pa = p - a;
  float y = dot(pa, ba);
  float z = y - l2;
  float x2 = dot2(pa * l2 - ba * y);
  float y2 = y * y * l2;
  float z2 = z * z * l2;
  float k = sign(rr) * rr * rr * x2;
  if (sign(z) * a2 * z2 > k) return sqrt(x2 + z2) * il2 - r2;
  if (sign(y) * a2 * y2 < k) return sqrt(x2 + y2) * il2 - r1;
  return (sqrt(x2 * a2 * il2) + y * rr) * il2 - r1;
}
float sdUneven2(vec2 p, float r1, float r2, float h) {
  p.x = abs(p.x);
  float b = (r1 - r2) / h;
  float a = sqrt(1.0 - b * b);
  float k = dot(p, vec2(-b, a));
  if (k < 0.0) return length(p) - r1;
  if (k > a * h) return length(p - vec2(0.0, h)) - r2;
  return dot(p, vec2(a, b)) - r1;
}
// A link: the hull of two circles, extruded to half-depth hz, its edges rounded by e.
float sdLink(vec3 p, vec2 a, vec2 b, float r1, float r2, float hz, float e) {
  vec2 ab = b - a;
  float len = length(ab);
  vec2 n = ab / len;
  vec2 q = p.xy - a;
  float d2 = sdUneven2(vec2(dot(q, vec2(-n.y, n.x)), dot(q, n)), r1 - e, r2 - e, len);
  vec2 w = vec2(d2, abs(p.z) - hz + e);
  return min(max(w.x, w.y), 0.0) + length(max(w, 0.0)) - e;
}
vec2 sdBezier(vec3 pos, vec3 A, vec3 B, vec3 C) {
  vec3 a = B - A;
  vec3 b = A - 2.0 * B + C;
  vec3 c = a * 2.0;
  vec3 d = A - pos;
  float kk = 1.0 / dot(b, b);
  float kx = kk * dot(a, b);
  float ky = kk * (2.0 * dot(a, a) + dot(d, b)) / 3.0;
  float kz = kk * dot(d, a);
  vec2 res;
  float p = ky - kx * kx;
  float p3 = p * p * p;
  float q = kx * (2.0 * kx * kx - 3.0 * ky) + kz;
  float h = q * q + 4.0 * p3;
  if (h >= 0.0) {
    h = sqrt(h);
    vec2 x = (vec2(h, -h) - q) / 2.0;
    vec2 uv = sign(x) * pow(abs(x), vec2(1.0 / 3.0));
    float t = clamp(uv.x + uv.y - kx, 0.0, 1.0);
    res = vec2(dot2(d + (c + b * t) * t), t);
  } else {
    float z = sqrt(-p);
    float v = acos(clamp(q / (p * z * 2.0), -1.0, 1.0)) / 3.0;
    float m = cos(v);
    float n = sin(v) * 1.732050808;
    vec3 t = clamp(vec3(m + m, -n - m, n - m) * z - kx, 0.0, 1.0);
    float dis = dot2(d + (c + b * t.x) * t.x);
    res = vec2(dis, t.x);
    dis = dot2(d + (c + b * t.y) * t.y);
    if (dis < res.x) res = vec2(dis, t.y);
  }
  res.x = sqrt(res.x);
  return res;
}

// The tool, in its own frame: x out along the tool, y across, z depth. x arrives divided by e (the tool change
// squeezes it), so every distance is scaled back by e.
void tool(inout vec2 r, vec3 p, float e) {
  float g = uTool.y;
  U(r, sdCylX(p - vec3(0.06, 0.0, 0.0), 0.19, 0.06, 0.015) * e, 3.0);
  if (uTool.x < 0.5) {
    U(r, sdRBox(p - vec3(0.25, 0.0, 0.0), vec3(0.15, 0.27, 0.18), 0.03) * e, 2.0);
    float h = 0.03 + 0.17 * (1.0 - g);
    vec3 f = vec3(p.x, abs(p.y), p.z);
    U(r, sdRBox(f - vec3(0.68, h + 0.04, 0.0), vec3(0.32, 0.04, 0.1), 0.012) * e, 3.0);
    U(r, sdRBox(f - vec3(0.82, h - 0.008, 0.0), vec3(0.16, 0.012, 0.085), 0.006) * e, 4.0);
  } else if (uTool.x < 1.5) {
    U(r, sdRBox(p - vec3(0.25, 0.0, 0.0), vec3(0.15, 0.19, 0.15), 0.04) * e, 2.0);
    float al = 0.15 + 0.5 * (1.0 - g);
    vec3 f = vec3(p.x, abs(p.y), p.z);
    vec3 P = vec3(0.36, 0.12, 0.0);
    vec3 K = P + 0.4 * vec3(cos(al), sin(al), 0.0);
    vec3 T = K + 0.38 * vec3(cos(al - 0.62), sin(al - 0.62), 0.0);
    U(r, min(sdRoundCone(f, P, K, 0.075, 0.06), sdRoundCone(f, K, T, 0.06, 0.035)) * e, 3.0);
    U(r, sdCylZ(f - P, 0.045, 0.1, 0.01) * e, 2.0);
  } else {
    U(r, sdCylX(p - vec3(0.22, 0.0, 0.0), 0.25, 0.12, 0.04) * e, 2.0);
    float sec = 2.0943951;
    float an = mod(atan(p.z, p.y) - 0.5235988 + sec * 0.5, sec) - sec * 0.5;
    float rr = length(p.yz);
    vec3 f = vec3(p.x, rr * cos(an), rr * sin(an));
    float t1 = 0.5 - 0.6 * g;
    float t2 = t1 - (0.2 + 0.5 * g);
    vec3 B = vec3(0.32, 0.16, 0.0);
    vec3 K = B + 0.34 * vec3(cos(t1), sin(t1), 0.0);
    vec3 T = K + 0.28 * vec3(cos(t2), sin(t2), 0.0);
    U(r, min(sdRoundCone(f, B, K, 0.06, 0.05), sdRoundCone(f, K, T, 0.05, 0.035)) * e, 3.0);
    U(r, (length(f - K) - 0.058) * e, 2.0);
  }
}

// The scene: distance and material (1 paint, 2 housing, 3 steel, 4 rubber, 5 the card).
vec2 map(vec3 p) {
  vec2 r = vec2(1e5, 0.0);
  vec3 q = p - vec3(uWall + 0.08, uJ0.y - 0.075, 0.0);
  U(r, sdRBox(q, vec3(0.08, 0.875, 0.48), 0.02), 2.0);
  float bx = uWall + 0.16;
  q = p - vec3((bx + uJ0.x) * 0.5, uJ0.y, 0.0);
  float blk = sdRBox(q, vec3((uJ0.x - bx) * 0.5, 0.48, 0.3), 0.03);
  blk = max(blk, -max(abs(mod(p.x - bx, 0.09) - 0.045) - 0.012, 0.26 - abs(q.z)));
  U(r, blk, 2.0);
  q = p - vec3(uJ0, 0.0);
  U(r, sdCylZ(q, 0.5, 0.34, 0.05), 2.0);
  U(r, sdCylZ(q, 0.2, 0.42, 0.03), 3.0);
  U(r, sdLink(p, uJ0, uJ1, 0.36, 0.32, 0.24, 0.05), 1.0);
  q = p - vec3(uJ1, 0.0);
  U(r, sdCylZ(q, 0.46, 0.32, 0.05), 2.0);
  U(r, sdCylZ(q, 0.18, 0.4, 0.03), 3.0);
  U(r, sdLink(p, uJ1, uJ2, 0.27, 0.21, 0.2, 0.05), 1.0);
  q = p - vec3(uJ2, 0.0);
  U(r, sdCylZ(q, 0.38, 0.27, 0.04), 2.0);
  U(r, sdCylZ(q, 0.15, 0.34, 0.03), 3.0);
  U(r, sdCapsule(p, vec3(uJ2, 0.0), vec3(uJ3, 0.0), 0.16), 1.0);
  vec2 fd = normalize(uJ3 - uJ2);
  vec2 fq = p.xy - uJ2;
  vec3 fl = vec3(dot(fq, fd), dot(fq, vec2(-fd.y, fd.x)), p.z);
  float band = sdCylX(fl - vec3(0.64, 0.0, 0.0), 0.19, 0.14, 0.015);
  band = max(band, -max(abs(mod(fl.x - 0.5, 0.07) - 0.035) - 0.01, 0.175 - length(fl.yz)));
  U(r, band, 4.0);
  q = p - vec3(uJ3, 0.0);
  U(r, sdCylZ(q, 0.22, 0.22, 0.04), 2.0);
  U(r, sdCylZ(q, 0.09, 0.27, 0.02), 3.0);
  vec2 td = vec2(cos(uA.w), sin(uA.w));
  vec2 tq = p.xy - uJ3;
  vec3 tl = vec3(dot(tq, td), dot(tq, vec2(-td.y, td.x)), p.z);
  float e = 0.15 + 0.85 * uTool.z;
  if (length(vec3(tl.x - 0.55 * e, tl.yz)) - 0.85 < r.x) tool(r, vec3(tl.x / e, tl.yz), e);
  vec2 hc = (uH0 + 2.0 * uH1 + uH2) * 0.25;
  if (length(p.xy - hc) - max(length(uH0 - hc), length(uH2 - hc)) - 0.2 < r.x) {
    U(r, sdBezier(p, vec3(uH0, -0.36), vec3(uH1, -0.36), vec3(uH2, -0.36)).x - 0.055, 4.0);
  }
  if (uCard.w > 0.5) {
    vec2 cd = vec2(cos(uCard.z), sin(uCard.z));
    vec2 cq = p.xy - uCard.xy;
    vec3 cl = vec3(dot(cq, cd), dot(cq, vec2(-cd.y, cd.x)), p.z);
    float dc = sdRBox(cl, vec3(0.17, 0.23, 0.025), 0.008);
    dc = max(dc, dot(cl.xy - vec2(0.17, -0.23), vec2(0.7071, -0.7071)) + 0.0636);
    U(r, dc, 5.0);
  }
  return r;
}

vec3 normal(vec3 p) {
  const vec2 k = vec2(1.0, -1.0);
  const float h = 0.0015;
  return normalize(k.xyy * map(p + k.xyy * h).x + k.yyx * map(p + k.yyx * h).x + k.yxy * map(p + k.yxy * h).x + k.xxx * map(p + k.xxx * h).x);
}
float softShadow(vec3 ro, vec3 rd, float tmax) {
  float res = 1.0;
  float t = 0.02;
  for (int i = 0; i < 32; i++) {
    float h = map(ro + rd * t).x;
    res = min(res, 8.0 * h / t);
    t += clamp(h, 0.015, 0.2);
    if (res < 0.004 || t > tmax) break;
  }
  return clamp(res, 0.0, 1.0);
}
float occlusion(vec3 p, vec3 n) {
  float o = 0.0;
  float s = 1.0;
  for (int i = 0; i < 5; i++) {
    float h = 0.01 + 0.05 * float(i);
    o += (h - map(p + n * h).x) * s;
    s *= 0.7;
  }
  return clamp(1.0 - 2.2 * o, 0.0, 1.0);
}
vec3 aces(vec3 x) { return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0); }

vec3 shade(vec3 pos) {
  float m = map(pos).y;
  vec3 n = normal(pos);
  vec3 base = uPaint;
  float spk = 0.35;
  float shn = 48.0;
  if (m > 4.5) {
    vec2 cd = vec2(cos(uCard.z), sin(uCard.z));
    vec2 cq = pos.xy - uCard.xy;
    vec2 cl = vec2(dot(cq, cd), dot(cq, vec2(-cd.y, cd.x)));
    bool label = n.z > 0.5 && cl.x > -0.115 && cl.x < 0.125 && cl.y > -0.1 && cl.y < 0.185;
    base = label ? uSteel : uHousing;
    spk = 0.3;
    shn = 40.0;
  } else if (m > 3.5) {
    base = uRubber; spk = 0.06; shn = 8.0;
  } else if (m > 2.5) {
    base = uSteel; spk = 0.9; shn = 96.0;
  } else if (m > 1.5) {
    base = uHousing; spk = 0.25; shn = 24.0;
  }
  vec3 v = -RD;
  float occ = occlusion(pos, n);
  float dif = max(dot(n, LK), 0.0) * softShadow(pos + n * 0.004, LK, 2.5);
  float fil = max(dot(n, LF), 0.0);
  float sky = 0.5 - 0.5 * n.y;
  float fre = pow(1.0 - max(dot(n, v), 0.0), 4.0);
  float spe = pow(max(dot(n, normalize(LK + v)), 0.0), shn) * dif;
  vec3 c = base * (1.6 * dif + 0.3 * fil * occ + 0.25 * sky * occ) + spk * spe + 0.15 * fre * occ;
  return pow(aces(c), vec3(0.4545));
}

void main() {
  vec2 P = (vec2(gl_FragCoord.x, uView.y - gl_FragCoord.y) * uView.x + uOrigin) / uU;
  // Nothing outside the arm's bounds; nothing through the wall it is bolted to or below the bench.
  if (P.x < uBox.x || P.y < uBox.y || P.x > uBox.z || P.y > uBox.w || P.x < uSheet.x || P.y > uSheet.z) { gl_FragColor = vec4(0.0); return; }
  float s0 = 1.0 / -RD.z;
  vec3 ro = vec3(P, 0.0) - RD * s0;
  float tEnd = 1.55 * s0;
  float pix = uView.x / uU;
  float t = 0.0;
  float dmin = 1e5;
  float tmin = 0.0;
  bool hit = false;
  for (int i = 0; i < 100; i++) {
    float h = map(ro + RD * t).x;
    if (h < dmin) { dmin = h; tmin = t; }
    if (h < 0.0006) { hit = true; break; }
    t += h;
    if (t > tEnd) break;
  }
  // Coverage: a hit, or how near a miss came, for soft edges.
  float cov = hit ? 1.0 : clamp(1.0 - dmin / pix, 0.0, 1.0);
  if (uMode > 0.5) {
    if (cov <= 0.0) { gl_FragColor = vec4(0.0); return; }
    vec3 c = shade(ro + RD * (hit ? t : tmin));
    gl_FragColor = vec4(dot(c, vec3(0.2126, 0.7152, 0.0722)), cov, 0.0, 1.0);
    return;
  }
  vec4 col = vec4(0.0);
  if (cov > 0.0) col = vec4(shade(ro + RD * (hit ? t : tmin)) * cov, cov);
  // The shadow falls on the sheet only: not on the wall, the header or the bench.
  bool sheet = P.x > uSheet.x && P.y > uSheet.y && P.y < uSheet.z;
  if (cov < 1.0 && sheet) col.a += (1.0 - softShadow(ro + RD * tEnd, LK, 1.6)) * uShadow * (1.0 - cov);
  gl_FragColor = col;
}`;

// The halftone: each cell's luminance from the small render becomes a round dot; the target gets a display's ring.
// The cells line up with the wall and the bench (uOrigin), so no dot hangs over either.
const DOTS = `
precision highp float;
uniform sampler2D uTex;
uniform vec2 uCells;
uniform float uCell;
uniform vec2 uView;
uniform vec2 uOrigin;
uniform vec3 uDot;
uniform vec3 uGlow;
uniform vec3 uRing;
uniform float uLine;
void main() {
  vec2 p = vec2(gl_FragCoord.x, uView.y - gl_FragCoord.y) * uView.x;
  vec2 cell = floor((p - uOrigin) / uCell);
  vec4 s = texture2D(uTex, vec2(cell.x + 0.5, uCells.y - cell.y - 0.5) / uCells);
  float r = uCell * 0.5 * (s.g > 0.5 ? 0.22 + 0.86 * sqrt(s.r) : 1.08 * sqrt(s.r * s.g));
  float d = length(p - uOrigin - (cell + 0.5) * uCell);
  float a = s.g > 0.0 ? clamp((r - d) / uView.x + 0.5, 0.0, 1.0) : 0.0;
  vec3 col = uDot * a;
  float alpha = a;
  if (uRing.z > 0.0) {
    vec2 q = p - uRing.xy;
    float rd = abs(length(q) - uRing.z);
    float line = clamp((uLine * 0.5 - rd) / uView.x + 0.5, 0.0, 1.0);
    float glow = 0.35 * exp(-rd * rd / (18.0 * uLine * uLine));
    float bx = min(max(abs(abs(q.x) - uRing.z), abs(q.y)), max(abs(q.x), abs(abs(q.y) - uRing.z)));
    float hand = clamp((uLine * 2.0 - bx) / uView.x + 0.5, 0.0, 1.0);
    float k = max(max(line, hand), glow);
    col = col * (1.0 - k) + uGlow * k;
    alpha = alpha * (1.0 - k) + k;
  }
  gl_FragColor = vec4(col, alpha);
}`;

interface Program {
  p: WebGLProgram;
  set(name: string, ...v: number[]): void;
}

function build(gl: WebGLRenderingContext, fs: string): Program | null {
  const shader = (type: number, src: string): WebGLShader | null => {
    const s = gl.createShader(type);
    if (!s) return null;
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (gl.getShaderParameter(s, gl.COMPILE_STATUS)) return s;
    console.error(gl.getShaderInfoLog(s));
    return null;
  };
  const v = shader(gl.VERTEX_SHADER, VERT);
  const f = shader(gl.FRAGMENT_SHADER, fs);
  const p = gl.createProgram();
  if (!v || !f || !p) return null;
  gl.attachShader(p, v);
  gl.attachShader(p, f);
  gl.bindAttribLocation(p, 0, 'aPos');
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
    console.error(gl.getProgramInfoLog(p));
    return null;
  }
  const at = new Map<string, WebGLUniformLocation | null>();
  return {
    p,
    set(name, ...v) {
      if (!at.has(name)) at.set(name, gl.getUniformLocation(p, name));
      const l = at.get(name);
      if (!l) return;
      if (v.length === 1) gl.uniform1f(l, v[0]);
      else if (v.length === 2) gl.uniform2f(l, v[0], v[1]);
      else if (v.length === 3) gl.uniform3f(l, v[0], v[1], v[2]);
      else gl.uniform4f(l, v[0], v[1], v[2], v[3]);
    },
  };
}

export interface GlLook {
  el: HTMLCanvasElement;
  size(g: Geometry): void;
  draw(f: Frame, mode: 'halftone' | 'render'): void;
}

/** Null where WebGL is missing; the page falls back to the CAD look. keep: preserve the buffer, for recordings. */
export function createGl(layer: HTMLElement, keep: boolean): GlLook | null {
  const canvas = document.createElement('canvas');
  canvas.className = 'ws-look ws-gl';
  canvas.dataset.for = 'c d';
  const gl = canvas.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false, preserveDrawingBuffer: keep });
  if (!gl) return null;
  const scene = build(gl, SCENE);
  const dots = build(gl, DOTS);
  if (!scene || !dots) return null;
  layer.append(canvas);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

  const linear = (name: string): [number, number, number] => {
    const [r, g, b] = rgb(name);
    return [r ** 2.2, g ** 2.2, b ** 2.2];
  };
  const paint = linear('--ws-paint');
  const housing = linear('--ws-housing');
  const steel = linear('--ws-steel');
  const rubber = linear('--ws-rubber');
  const dot = rgb('--ws-line');
  const glow = rgb('--ws-glow');
  const shadow = parseFloat(token('--ws-shadow')) || 0;
  let cell = px('--ws-halftone');
  let line = px('--ws-stroke');
  let geo: Geometry | null = null;
  let tex: WebGLTexture | null = null;
  let fbo: WebGLFramebuffer | null = null;
  let cols = 0;
  let rows = 0;
  let ox = 0;
  let oy = 0;

  // The canvas runs at the screen's density for the dots, a little under it for the render, which costs per pixel.
  const fit = (mode: 'halftone' | 'render'): void => {
    if (!geo) return;
    const k = Math.min(devicePixelRatio || 1, mode === 'render' ? 1.25 : 2);
    const w = Math.max(1, Math.round(geo.w * k));
    const h = Math.max(1, Math.round(geo.h * k));
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    const mod = (v: number): number => (((v % cell) + cell) % cell) - cell;
    ox = mod(geo.wall);
    oy = mod(geo.bench);
    const c = Math.ceil((geo.w - ox) / cell);
    const r = Math.ceil((geo.h - oy) / cell);
    if (mode === 'halftone' && (c !== cols || r !== rows || !tex)) {
      cols = c;
      rows = r;
      if (tex) gl.deleteTexture(tex);
      if (fbo) gl.deleteFramebuffer(fbo);
      tex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, cols, rows, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      for (const [p, v] of [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, p, v);
      fbo = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    }
  };

  // The arm's bounds in px, with room for the tool, the depth and the shadow.
  const bounds = (f: Frame): [number, number, number, number] => {
    const { u, wall } = f.g;
    const h = hose(f);
    const xs = [wall, ...f.j.map((j) => j.x), f.tcp.x, h[1].x, f.card.x];
    const ys = [...f.j.map((j) => j.y), f.tcp.y, h[1].y, f.card.y];
    return [Math.min(...xs) - 0.7 * u, Math.min(...ys) - 1.1 * u, Math.max(...xs) + 1.3 * u, Math.max(...ys) + 1.3 * u];
  };
  const scissor = (b: [number, number, number, number], per: number, w: number, h: number, x = 0, y = 0): void => {
    const x0 = Math.max(0, Math.floor((b[0] - x) / per));
    const y0 = Math.max(0, Math.floor((b[1] - y) / per));
    const x1 = Math.min(w, Math.ceil((b[2] - x) / per));
    const y1 = Math.min(h, Math.ceil((b[3] - y) / per));
    gl.enable(gl.SCISSOR_TEST);
    gl.scissor(x0, h - y1, Math.max(0, x1 - x0), Math.max(0, y1 - y0));
  };
  const clear = (): void => {
    gl.disable(gl.SCISSOR_TEST);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
  };

  return {
    el: canvas,
    size(g) {
      geo = g;
      cell = px('--ws-halftone');
      line = px('--ws-stroke');
    },
    draw(f, mode) {
      if (!geo) return;
      fit(mode);
      const { u } = f.g;
      const b = bounds(f);
      const h = hose(f);
      gl.useProgram(scene.p);
      scene.set('uU', u);
      scene.set('uBox', b[0] / u, b[1] / u, b[2] / u, b[3] / u);
      f.j.forEach((j, i) => scene.set(`uJ${i}`, j.x / u, j.y / u));
      scene.set('uA', f.a[0], f.a[1], f.a[2], f.a[3]);
      scene.set('uTool', TOOLS.indexOf(f.tool), f.grip, f.ext);
      scene.set('uCard', f.card.x / u, f.card.y / u, f.card.a, 1);
      h.forEach((p, i) => scene.set(`uH${i}`, p.x / u, p.y / u));
      scene.set('uWall', f.g.wall / u);
      scene.set('uSheet', f.g.wall / u, f.g.top / u, f.g.bench / u);
      scene.set('uShadow', shadow);
      scene.set('uPaint', ...paint);
      scene.set('uHousing', ...housing);
      scene.set('uSteel', ...steel);
      scene.set('uRubber', ...rubber);
      if (mode === 'render') {
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        gl.viewport(0, 0, canvas.width, canvas.height);
        clear();
        const per = f.g.w / canvas.width;
        scissor(b, per, canvas.width, canvas.height);
        scene.set('uView', per, canvas.height);
        scene.set('uOrigin', 0, 0);
        scene.set('uMode', 0);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        return;
      }
      // The halftone: the scene's light into one texel per cell, then a dot per cell at full resolution.
      gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
      gl.viewport(0, 0, cols, rows);
      clear();
      scissor(b, cell, cols, rows, ox, oy);
      scene.set('uView', cell, rows);
      scene.set('uOrigin', ox, oy);
      scene.set('uMode', 1);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, canvas.width, canvas.height);
      clear();
      gl.useProgram(dots.p);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.uniform1i(gl.getUniformLocation(dots.p, 'uTex'), 0);
      dots.set('uCells', cols, rows);
      dots.set('uCell', cell);
      dots.set('uOrigin', ox, oy);
      dots.set('uView', f.g.w / canvas.width, canvas.height);
      dots.set('uDot', ...dot);
      dots.set('uGlow', ...glow);
      dots.set('uRing', f.aim?.x ?? 0, f.aim?.y ?? 0, f.aim ? 0.3 * u : 0);
      dots.set('uLine', line);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
  };
}
