// Night remaster draft A, Spacetime: the page's grid runs from the hero to the footer as one fabric. In the
// hero the black hole bends it (scene.ts draws it there); below, the pointer is a small mass that bends the lines
// around it, the way the hole bends the name. Hold still on the page and the mass grows until it collapses into
// a hole of its own, with a shadow and a ring of light; let go and it evaporates in a faint flash.
// One fixed canvas behind the content; it draws only while something moves (pointer, scroll, the mass settling).
// Day hides it; still mode draws the plain grid, with no mass.
import { getMode, onModeChange, stillMotion } from '../mode';
import { rgb } from '../color';
import { time, token } from '../tokens';
import { lattice, type Lattice } from './lattice';

const VS = '#version 300 es\nin vec2 a; void main(){ gl_Position = vec4(a, 0.0, 1.0); }';
const FS = `#version 300 es
precision highp float;
uniform vec2 uRes; uniform float uP; uniform float uScroll;
uniform vec4 uLat; uniform float uN;
uniform vec3 uM; uniform float uHole; uniform float uFlash;
uniform vec3 uLine; uniform vec3 uLit; uniform float uLineA;
out vec4 o;
void main(){
  vec2 p = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y) / uP;
  vec2 d = p - uM.xy; float r2 = dot(d, d), e2 = uM.z * uM.z;
  // A point lens with a soft core, which hardens as the mass collapses.
  vec2 q = p - d * e2 / (r2 + e2 * mix(0.35, 0.02, uHole) + 1.0);
  vec2 w = max(fwidth(q), vec2(0.8 / uP));
  float x = q.x - uLat.x, ext = uN * uLat.y - (uLat.y - uLat.z), L = 0.0;
  if (x > -w.x && x < ext + w.x) {
    float f = mod(x, uLat.y), dx = min(min(f, abs(f - uLat.z)), uLat.y - f);
    float g = mod(q.y + uScroll, uLat.w), dy = min(g, uLat.w - g);
    L = max(1.0 - smoothstep(0.0, w.x, dx), 1.0 - smoothstep(0.0, w.y, dy));
  }
  float near = e2 / (r2 + e2 * 4.0);
  vec3 c = mix(uLine, uLit, clamp(near * 2.5, 0.0, 1.0));
  float a = L * uLineA * (1.0 + 5.0 * near);
  vec4 col = vec4(c * a, a);
  // The collapsed mass: a shadow, its edge lit by a thin ring.
  float r = sqrt(r2), sh = 0.43 * uM.z * uHole;
  if (uHole > 0.0) {
    float ring = exp(-pow((r - sh) / (1.2 + 0.05 * sh), 2.0)) * uHole;
    col.rgb = col.rgb * (1.0 - ring) + uLit * ring; col.a = max(col.a, ring);
    float inside = 1.0 - smoothstep(sh - 1.0, sh + 0.5, r);
    col = mix(col, vec4(0.0, 0.0, 0.0, 1.0), inside * uHole);
  }
  // Evaporation: a faint ring that runs outward and fades.
  if (uFlash > 0.0) {
    float fr = uM.z * (0.43 + 2.6 * (1.0 - uFlash));
    float k = exp(-pow((r - fr) / 3.0, 2.0)) * uFlash * 0.5;
    col.rgb += uLit * k; col.a = max(col.a, k);
  }
  o = col;
}`;

const INTERACTIVE = 'a, button, input, textarea, select, label, summary, [contenteditable], [data-pick], [data-side]';

export function start(): void {
  const canvas = document.createElement('canvas');
  canvas.className = 'a-lattice';
  canvas.setAttribute('aria-hidden', 'true');
  const gl = canvas.getContext('webgl2', { premultipliedAlpha: true, antialias: false });
  if (!gl) return;
  document.body.prepend(canvas);
  const hint = document.createElement('p');
  hint.className = 'a-hint label';
  hint.setAttribute('aria-hidden', 'true');
  hint.textContent = 'Hold to collapse a mass';
  document.body.append(hint);

  const sh = (type: number, src: string) => {
    const s = gl.createShader(type)!;
    gl.shaderSource(s, src);
    gl.compileShader(s);
    return s;
  };
  const prog = gl.createProgram();
  gl.attachShader(prog, sh(gl.VERTEX_SHADER, VS));
  gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FS));
  gl.bindAttribLocation(prog, 0, 'a');
  gl.linkProgram(prog);
  gl.useProgram(prog);
  const u = (n: string) => gl.getUniformLocation(prog, n);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

  const rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
  const still = stillMotion();
  const BASE = parseFloat(token('--a-mass')) * rem; // the pointer's mass: its Einstein radius, px
  const MAX = parseFloat(token('--a-mass-max')) * rem; // fully collapsed
  const GROW = time('--a-collapse') || 1400; // ms of holding to collapse
  const period = (time('--spring-lens') || 1400) / 1000;
  const bounce = parseFloat(token('--spring-lens-bounce')) || 0.25;
  const w0 = (2 * Math.PI) / period, zeta = 1 - bounce;

  let W = 0, H = 0, P = 1, lat: Lattice | null = null;
  const measure = () => {
    P = Math.min(devicePixelRatio || 1, 2);
    W = innerWidth;
    H = innerHeight;
    canvas.width = Math.round(W * P);
    canvas.height = Math.round(H * P);
    gl.viewport(0, 0, canvas.width, canvas.height);
    lat = lattice();
    gl.uniform2f(u('uRes'), canvas.width, canvas.height);
    gl.uniform1f(u('uP'), P);
    if (lat) gl.uniform4f(u('uLat'), lat.x0, lat.pitch, lat.col, lat.row);
    gl.uniform1f(u('uN'), lat?.n ?? 0);
    gl.uniform3fv(u('uLine'), rgb('--night-text'));
    gl.uniform3fv(u('uLit'), rgb('--night-accent'));
    gl.uniform1f(u('uLineA'), parseFloat(token('--a-line')) || 0.07);
  };

  // The mass: where it is (a spring after the pointer), how heavy (its Einstein radius), how collapsed.
  const m = { x: -1e4, y: -1e4, vx: 0, vy: 0 };
  let goal: { x: number; y: number } | null = null;
  let mass = 0, massGoal = 0, hole = 0, flash = 0;
  let held = 0, holdAt: { x: number; y: number } | null = null, shown = false, collapsed = false;
  let raf = 0, prev = 0;

  // The lattice shows only between the hero and the footer: the hero and the footer have their own light.
  const hero = document.querySelector<HTMLElement>('[data-hero]');
  const foot = document.querySelector<HTMLElement>('[data-footer]');
  const open = (y: number) => {
    const hb = hero?.getBoundingClientRect().bottom ?? 0;
    const ft = foot?.getBoundingClientRect().top ?? Infinity;
    return y > hb && y < ft;
  };

  const draw = (now: number) => {
    raf = 0;
    const dt = Math.min(now - (prev || now), 50) / 1000;
    prev = now;
    let moving = false;
    if (goal) {
      if (m.x < -1e3) Object.assign(m, { x: goal.x, y: goal.y, vx: 0, vy: 0 });
      // Semi-implicit Euler in steps, so the spring stays stable on a slow frame.
      for (let i = 0; i < 4; i++) {
        const h = dt / 4;
        m.vx += (w0 * w0 * (goal.x - m.x) - 2 * zeta * w0 * m.vx) * h;
        m.vy += (w0 * w0 * (goal.y - m.y) - 2 * zeta * w0 * m.vy) * h;
        m.x += m.vx * h;
        m.y += m.vy * h;
      }
      moving = Math.hypot(goal.x - m.x, goal.y - m.y) > 0.3 || Math.hypot(m.vx, m.vy) > 1;
    }
    if (holdAt) {
      held = Math.min(1, held + (dt * 1000) / GROW);
      massGoal = BASE + (MAX - BASE) * held * held * (3 - 2 * held);
      if (held >= 1 && !collapsed) {
        collapsed = true;
        hint.textContent = 'Let go';
      }
    }
    const k = 1 - Math.exp(-dt * 9);
    mass += (massGoal - mass) * k;
    const holeGoal = holdAt ? Math.max(0, (held - 0.55) / 0.45) : 0;
    hole += (holeGoal - hole) * (holdAt ? k : 1 - Math.exp(-dt * 14));
    flash = Math.max(0, flash - dt / ((time('--a-evaporate') || 700) / 1000));
    if (Math.abs(massGoal - mass) > 0.2 || Math.abs(holeGoal - hole) > 0.004 || flash > 0 || holdAt) moving = true;

    gl.uniform1f(u('uScroll'), scrollY);
    gl.uniform3f(u('uM'), m.x, m.y, still ? 0 : mass);
    gl.uniform1f(u('uHole'), hole);
    gl.uniform1f(u('uFlash'), flash);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    if (lat) gl.drawArrays(gl.TRIANGLES, 0, 3);
    const clear = 0.43 * mass * hole; // the hint keeps clear of the shadow
    hint.style.transform = `translate(${m.x + clear}px, ${m.y + clear}px)`;
    if (moving && !still) kick();
  };
  const kick = () => {
    if (!raf && getMode() === 'night') raf = requestAnimationFrame(draw);
  };

  addEventListener(
    'pointermove',
    (e) => {
      if (still) return;
      const inside = open(e.clientY) && !(e.target instanceof Element && e.target.closest('[data-side], [data-pick]'));
      goal = { x: e.clientX, y: e.clientY };
      massGoal = inside ? (holdAt ? massGoal : BASE) : 0;
      if (holdAt && Math.hypot(e.clientX - holdAt.x, e.clientY - holdAt.y) > 6 && held < 0.15) release(false);
      if (inside && !shown && e.pointerType === 'mouse') {
        shown = true;
        hint.dataset.on = '';
      }
      if (!inside) delete hint.dataset.on;
      kick();
    },
    { passive: true },
  );
  const release = (evaporate: boolean) => {
    if (!holdAt) return;
    holdAt = null;
    if (evaporate && collapsed) flash = 1;
    held = 0;
    collapsed = false;
    hint.textContent = 'Hold to collapse a mass';
    massGoal = goal && open(goal.y) ? BASE : 0;
    kick();
  };
  addEventListener('pointerdown', (e) => {
    if (still || e.button !== 0 || !open(e.clientY)) return;
    if (e.target instanceof Element && e.target.closest(INTERACTIVE)) return;
    goal = { x: e.clientX, y: e.clientY };
    holdAt = { x: e.clientX, y: e.clientY };
    held = 0;
    if (e.pointerType !== 'mouse') massGoal = BASE;
    kick();
  });
  addEventListener('pointerup', () => release(true));
  addEventListener('pointercancel', () => release(false));
  document.documentElement.addEventListener('pointerleave', () => {
    massGoal = 0;
    delete hint.dataset.on;
    release(false);
  });
  addEventListener('scroll', kick, { passive: true });
  addEventListener('resize', () => {
    measure();
    kick();
  });
  onModeChange(() => kick());
  document.fonts.ready.then(() => {
    measure();
    kick();
  });
  measure();
  kick();
}
