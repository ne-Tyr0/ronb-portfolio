// The live grid, after pheratech.com's footer: there the footer's grid lights up where the pointer passes,
// in a trail of dithered red dots that fades behind it. Here the grid is the page's own (both edges of every
// column, and a row every --space-8 up from the bottom), and the trail is the hero's light: amber in the dark
// by Night; by Day, on the prussian print, the paper showing through, an exposure like the hero's lamp.
//
// The trail lives in a small texture (a texel every SCALE px) that each frame fades a little and stamps the
// pointer's path into, as soft capsules (two textures in turn, WebGL2). The screen pass draws the grid one
// device pixel wide, takes the trail's colour along its lines, and fills the cells with an ordered dither of
// dots whose density follows the trail. It draws only while something is lit: a pointer resting for REST
// lets its spot fade, and once the trail is gone the loop stops and the last frame (the plain grid) stays.
// Runs while on screen; in still mode, without WebGL2, or with WebGL only in software, it never starts and
// the CSS guides stay.
import { stillMotion, onModeChange } from '../mode';
import { token, time } from '../tokens';
import { rgb } from '../color';

const SCALE = 4; // css px per trail texel
const MAX = 8; // strokes per frame
const HOVER = 0.014; // what a pointer adds each frame where it is: a soft lit spot under it, a lamp
const REST = 1500; // ms: a pointer still for this long stops lighting its spot

const VS = `#version 300 es
in vec2 a;
out vec2 v;
void main() { v = a * 0.5 + 0.5; gl_Position = vec4(a, 0.0, 1.0); }`;

// Fade what is there, then add each stroke as a soft capsule (a Gaussian across its width).
const TRAIL = `precision highp float;
uniform sampler2D uT;
uniform vec2 uR;
uniform float uK;
uniform int uN;
uniform vec4 uS[8];
uniform vec2 uW[8];
in vec2 v;
out vec4 o;
void main() {
  float t = max(texture(uT, v).r * uK - 0.004, 0.0);
  vec2 p = v * uR;
  for (int i = 0; i < 8; i++) {
    if (i >= uN) break;
    vec2 pa = p - uS[i].xy;
    vec2 ba = uS[i].zw - uS[i].xy;
    float h = clamp(dot(pa, ba) / max(dot(ba, ba), 0.0001), 0.0, 1.0);
    float d = length(pa - ba * h) / uW[i].x;
    t += uW[i].y * exp(-d * d);
  }
  o = vec4(min(t, 1.0), 0.0, 0.0, 1.0);
}`;

// The grid one device pixel wide, the trail's colour along it, and ordered-dither dots in the cells.
const SCREEN = `precision highp float;
uniform sampler2D uT;
uniform float uP;
uniform float uX0;
uniform float uPitch;
uniform float uTrack;
uniform float uNC;
uniform float uStep;
uniform float uDot;
uniform vec3 uLine;
uniform vec3 uLit;
uniform float uLineA;
in vec2 v;
out vec4 o;
float bayer(vec2 c) {
  int x = int(mod(c.x, 4.0));
  int y = int(mod(c.y, 4.0));
  int b[16] = int[16](0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5);
  return (float(b[y * 4 + x]) + 0.5) / 16.0;
}
void main() {
  vec2 f = floor(gl_FragCoord.xy);
  float t = texture(uT, v).r;
  // The columns are equal tracks a pitch apart: only the edges of this pixel's track and its neighbours can
  // land on it, so three tracks are checked, not every edge.
  float k = floor(((f.x + 0.5) / uP - uX0) / uPitch);
  float col = 0.0;
  for (int j = -1; j <= 1; j++) {
    float kk = k + float(j);
    if (kk < 0.0 || kk > uNC - 1.0) continue;
    float a = uX0 + kk * uPitch;
    col = max(col, 1.0 - step(0.5, abs(f.x - floor(a * uP))));
    col = max(col, 1.0 - step(0.5, abs(f.x - floor((a + uTrack) * uP))));
  }
  float row = 1.0 - step(0.5, mod(f.y, floor(uStep * uP + 0.5)));
  float line = max(col, row);
  vec2 cell = floor(f / uDot);
  float dot = step(mod(f.x, uDot), 0.5) * step(mod(f.y, uDot), 0.5);
  float on = dot * step(bayer(cell), t * 1.15 - 0.12);
  float lit = smoothstep(0.04, 0.5, t);
  float a = max(line * mix(uLineA, 1.0, lit), on);
  vec3 c = on > 0.5 ? uLit : mix(uLine, uLit, lit);
  o = vec4(c * a, a);
}`;

// Software renderers name themselves; the scene is not worth running there. Read on the device only.
function inSoftware(gl: WebGL2RenderingContext): boolean {
  let name = String(gl.getParameter(gl.RENDERER));
  if (/^webkit webgl$/i.test(name)) {
    const info = gl.getExtension('WEBGL_debug_renderer_info');
    if (info) name = String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL));
  }
  return /swiftshader|llvmpipe|softpipe|lavapipe|software|basic render/i.test(name);
}

/** root: the panel (pointer events, size); canvas: inside it, behind everything; grid: the row whose columns
 *  are drawn. Returns null when it does not run. */
export function field(root: HTMLElement, canvas: HTMLCanvasElement, grid: HTMLElement): boolean {
  if (stillMotion()) return false;
  const opts = { antialias: false, premultipliedAlpha: true, alpha: true, failIfMajorPerformanceCaveat: true };
  const maybe = canvas.getContext('webgl2', opts) as WebGL2RenderingContext | null;
  if (!maybe || inSoftware(maybe)) return false;
  const gl: WebGL2RenderingContext = maybe;

  const shader = (type: number, src: string) => {
    const s = gl.createShader(type)!;
    gl.shaderSource(s, src);
    gl.compileShader(s);
    return s;
  };
  const program = (fs: string) => {
    const p = gl.createProgram()!;
    gl.attachShader(p, shader(gl.VERTEX_SHADER, VS));
    gl.attachShader(p, shader(gl.FRAGMENT_SHADER, `#version 300 es\n${fs}`));
    gl.bindAttribLocation(p, 0, 'a');
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) return null;
    const u = new Map<string, WebGLUniformLocation | null>();
    return { p, u: (n: string) => (u.has(n) ? u.get(n)! : (u.set(n, gl.getUniformLocation(p, n)), u.get(n)!)) };
  };
  const trail = program(TRAIL);
  const screen = program(SCREEN);
  if (!trail || !screen) return false;

  const quad = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, quad);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

  // Two trail textures, each with its framebuffer: read one, write the other, swap.
  const tex: WebGLTexture[] = [];
  const fbo: WebGLFramebuffer[] = [];
  for (let i = 0; i < 2; i++) {
    tex.push(gl.createTexture()!);
    fbo.push(gl.createFramebuffer()!);
  }
  let cur = 0;
  let W = 0;
  let H = 0;
  let P = 1;
  let TW = 1;
  let TH = 1;
  let x0 = 0;
  let pitch = 1;
  let track = 0;
  let nCols = 0;
  let step = 64;
  let radius = 28;
  let tau = 0.45;
  const lineA = parseFloat(token('--field-line')) || 0.1;
  const dither = parseFloat(token('--dither')) || 2;
  let colours = { line: [1, 1, 1], lit: [1, 1, 1] };

  const paint = () => {
    colours = { line: rgb('--c-hero-text'), lit: rgb('--c-hero-accent') };
  };

  const measure = () => {
    const r = root.getBoundingClientRect();
    if (!r.width || !r.height) return false;
    W = r.width;
    H = r.height;
    P = Math.min(devicePixelRatio || 1, 2);
    canvas.width = Math.round(W * P);
    canvas.height = Math.round(H * P);
    TW = Math.max(1, Math.ceil(W / SCALE));
    TH = Math.max(1, Math.ceil(H / SCALE));
    for (let i = 0; i < 2; i++) {
      gl.bindTexture(gl.TEXTURE_2D, tex[i]!);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, TW, TH, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.bindFramebuffer(gl.FRAMEBUFFER, fbo[i]!);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex[i]!, 0);
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    // The page's columns as laid out (equal tracks), from the panel's left.
    const gs = getComputedStyle(grid);
    const gr = grid.getBoundingClientRect();
    const tracks = gs.gridTemplateColumns.split(' ').map(parseFloat).filter((n) => !Number.isNaN(n));
    track = tracks[0] ?? 0;
    nCols = tracks.length;
    pitch = track + (parseFloat(gs.columnGap) || 0) || 1;
    x0 = gr.left - r.left + (parseFloat(gs.paddingLeft) || 0);
    const rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
    step = parseFloat(token('--space-8')) * rem;
    radius = parseFloat(token('--trail-r')) * rem;
    tau = time('--trail-fade') / 1000 || 0.45;
    return true;
  };

  // Strokes waiting for the next frame, in css px.
  const queue: { x0: number; y0: number; x1: number; y1: number; s: number; r: number }[] = [];
  let pointer: { x: number; y: number } | null = null;
  let moved = 0;
  let lastLit = -1e9;
  let frame = 0;
  let last = 0;
  let visible = false;
  let lost = false;
  const S = new Float32Array(MAX * 4);
  const Wt = new Float32Array(MAX * 2);

  const draw = (dt: number) => {
    // Trail: fade, stamp.
    if (pointer && performance.now() - moved < REST)
      queue.push({ x0: pointer.x, y0: pointer.y, x1: pointer.x, y1: pointer.y, s: HOVER, r: radius });
    const n = Math.min(queue.length, MAX);
    for (let i = 0; i < n; i++) {
      const q = queue[i]!;
      S.set([q.x0 / SCALE, (H - q.y0) / SCALE, q.x1 / SCALE, (H - q.y1) / SCALE], i * 4);
      Wt.set([q.r / SCALE, q.s], i * 2);
    }
    queue.splice(0, n);
    if (n) lastLit = performance.now();
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo[1 - cur]!);
    gl.viewport(0, 0, TW, TH);
    gl.disable(gl.BLEND);
    gl.useProgram(trail.p);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, tex[cur]!);
    gl.uniform1i(trail.u('uT'), 0);
    gl.uniform2f(trail.u('uR'), TW, TH);
    gl.uniform1f(trail.u('uK'), Math.exp(-dt / tau));
    gl.uniform1i(trail.u('uN'), n);
    gl.uniform4fv(trail.u('uS'), S);
    gl.uniform2fv(trail.u('uW'), Wt);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    cur = 1 - cur;
    // Screen.
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.useProgram(screen.p);
    gl.bindTexture(gl.TEXTURE_2D, tex[cur]!);
    gl.uniform1i(screen.u('uT'), 0);
    gl.uniform1f(screen.u('uP'), P);
    gl.uniform1f(screen.u('uX0'), x0);
    gl.uniform1f(screen.u('uPitch'), pitch);
    gl.uniform1f(screen.u('uTrack'), track);
    gl.uniform1f(screen.u('uNC'), nCols);
    gl.uniform1f(screen.u('uStep'), step);
    gl.uniform1f(screen.u('uDot'), dither);
    gl.uniform3fv(screen.u('uLine'), colours.line);
    gl.uniform3fv(screen.u('uLit'), colours.lit);
    gl.uniform1f(screen.u('uLineA'), lineA);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  };

  const loop = (t: number) => {
    frame = 0;
    if (!visible || lost) return;
    const dt = Math.min((t - last) / 1000, 1 / 20);
    last = t;
    draw(dt);
    // Keep going while something is lit: fading by a share and a step each frame, the brightest trail is gone
    // within about three and a half time constants of the last stroke.
    if (queue.length || (pointer && t - moved < REST) || t - lastLit < tau * 3500) frame = requestAnimationFrame(loop);
  };
  const wake = () => {
    if (frame || !visible || lost) return;
    last = performance.now();
    frame = requestAnimationFrame(loop);
  };
  const once = () => {
    if (!lost && W) draw(0);
  };

  // The pointer: a mouse or pen paints as it moves; a finger paints where it lands and while it drags,
  // until the page takes the gesture for a scroll.
  let prev: { x: number; y: number } | null = null;
  const local = (e: PointerEvent) => {
    const r = root.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };
  const stroke = (p: { x: number; y: number }, strength: number) => {
    const from = prev ?? p;
    const len = Math.hypot(p.x - from.x, p.y - from.y);
    queue.push({ x0: from.x, y0: from.y, x1: p.x, y1: p.y, s: Math.min(0.7, strength + len * 0.008), r: radius });
    if (queue.length > MAX * 4) queue.splice(0, queue.length - MAX * 4);
    prev = p;
    wake();
  };
  root.addEventListener('pointermove', (e) => {
    const p = local(e);
    if (e.pointerType !== 'touch') pointer = p;
    moved = performance.now();
    stroke(p, 0.18);
  });
  root.addEventListener('pointerdown', (e) => {
    prev = null;
    stroke(local(e), e.pointerType === 'touch' ? 0.6 : 0.2);
  });
  root.addEventListener('pointerleave', () => {
    pointer = null;
    prev = null;
  });

  root.toggleAttribute('data-running', true);
  paint();
  onModeChange(() => {
    paint();
    once();
  });
  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    lost = true;
    root.toggleAttribute('data-running', false);
  });
  new ResizeObserver(() => {
    if (measure()) once();
  }).observe(root);
  new IntersectionObserver(([e]) => {
    visible = !!e?.isIntersecting;
    if (visible) {
      if (!W && measure()) once();
      wake();
    }
  }).observe(root);

  return true;
}
