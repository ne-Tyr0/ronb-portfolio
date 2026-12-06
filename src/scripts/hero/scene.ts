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
const FS = `
precision highp float;
uniform sampler2D uName; uniform sampler2D uArt; uniform sampler2D uMask;
uniform vec2 uRes; uniform float uDpr; uniform float uMix;
uniform vec2 uLens; uniform float uRe; uniform float uRs;
uniform vec4 uEll; uniform float uRot; uniform vec2 uFocus;
uniform vec2 uLamp; uniform float uLampR;
uniform vec3 uTextN; uniform vec3 uTextD; uniform vec3 uAccent; uniform vec3 uInk; uniform vec3 uGlow;

float hash(vec2 p){ p = fract(p * vec2(443.897, 441.423)); p += dot(p, p.yx + 19.19); return fract((p.x + p.y) * p.x); }
float stars(vec2 q){
  float cell = 7.0 * uDpr; vec2 c = floor(q / cell); float h = hash(c);
  if (h < 0.982) return 0.0;
  vec2 o = (vec2(hash(c + 3.1), hash(c + 7.7)) * 0.6 + 0.2) * cell;
  float d = length(q - (c * cell + o)) / uDpr;
  return exp(-d * d * 1.6) * (0.25 + 0.75 * pow((h - 0.982) / 0.018, 3.0));
}
// Approximate distance to an ellipse with semi-axes ab (after Inigo Quilez).
float ellipse(vec2 q, vec2 ab){ float k0 = length(q / ab); float k1 = length(q / (ab * ab)); return k0 * (k0 - 1.0) / max(k1, 1e-5); }
// Premultiplied "over": layer colour c with coverage k on top of o.
vec4 over(vec4 o, vec3 c, float k){ k = clamp(k, 0.0, 1.0); return vec4(c * k + o.rgb * (1.0 - k), k + o.a * (1.0 - k)); }

void main(){
  vec2 p = gl_FragCoord.xy;
  float lensK = 1.0 - smoothstep(0.0, 0.5, uMix);  // the lens relaxes first
  float morph = smoothstep(0.12, 0.82, uMix);       // the ring becomes the orbit
  float dev = smoothstep(0.6, 1.0, uMix);           // the drafting develops last

  // Thin-lens equation. Text keeps its surface brightness; point-like stars brighten by magnification.
  vec2 d = p - uLens; float r2 = max(dot(d, d), 1.0); float r = sqrt(r2);
  float re = max(uRe * lensK, 0.001);
  vec2 src = p - d * (re * re / r2);
  float mu = min(abs(1.0 / (1.0 - pow(max(r / re, 0.001), -4.0))), 6.0);

  vec4 o = vec4(0.0);
  o = over(o, vec3(0.92, 0.94, 1.0), stars(src) * mu * 0.55 * (1.0 - smoothstep(0.0, 0.45, uMix)));

  // Drafting: a faint ghost plus lamp exposure, revealed outward from the orbit as it develops.
  vec2 uv = p / uRes;
  float reach = dev * uEll.z * 3.2;
  float reveal = 1.0 - smoothstep(reach - uEll.z * 0.6, reach, length(p - uEll.xy));
  float exposure = 0.14 + 0.86 * texture2D(uMask, uv).r;
  o = over(o, uInk, texture2D(uArt, uv).r * reveal * exposure * dev);

  // Photon ring to orbit: centre, size and tilt all travel together.
  vec2 c = mix(uLens, uEll.xy, morph);
  vec2 ab = mix(vec2(uRs * 1.06), uEll.zw, morph);
  float ang = uRot * morph; float ca = cos(ang); float sa = sin(ang);
  vec2 q = p - c; q = vec2(ca * q.x + sa * q.y, -sa * q.x + ca * q.y);
  float w = mix(1.4, 0.75, morph) * uDpr;
  float dist = ellipse(q, ab) / w;
  o = over(o, mix(uAccent, uInk, morph), exp(-dist * dist) * mix(0.85, 0.8, morph));
  o = over(o, uAccent, exp(-max(r - uRs, 0.0) / (uRs * 0.55)) * 0.10 * lensK);

  // The name, bent by the lens.
  vec2 suv = src / uRes; float t = 0.0;
  if (suv.x > 0.0 && suv.x < 1.0 && suv.y > 0.0 && suv.y < 1.0) t = texture2D(uName, suv).r;
  o = over(o, mix(uTextN, uTextD, morph), t);

  // The lamp: a soft brightening where the light falls.
  vec2 dl = (p - uLamp) / uLampR;
  o = over(o, uGlow, exp(-dot(dl, dl)) * 0.16 * dev);

  // The shadow disk collapses early into a point (so it never reads as a grey eye mid-morph), rides to the
  // occupied focus, and turns from black to ink.
  float shrink = smoothstep(0.0, 0.35, morph);
  vec2 dc = mix(uLens, uFocus, morph); float dr = mix(uRs, 3.5 * uDpr, shrink);
  float inside = 1.0 - smoothstep(dr - 1.2 * uDpr, dr + 1.2 * uDpr, length(p - dc));
  o = over(o, uInk * smoothstep(0.2, 0.5, morph), inside);

  gl_FragColor = o;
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

export function start(hero: HTMLElement): () => void {
  const fx = hero.querySelector<HTMLElement>('[data-hero-fx]');
  const maybeName = hero.querySelector<HTMLElement>('[data-hero-name]');
  const readout = hero.querySelector<HTMLElement>('[data-readout]');
  const plate = hero.querySelector<HTMLElement>('.plate');
  const canvas = document.createElement('canvas');
  // No scene when WebGL would run in software (no usable GPU: blocklisted drivers, virtual machines,
  // remote desktops). There it drew at 11 fps and the switch lagged, so those devices keep the static hero.
  const maybeGl = canvas.getContext('webgl', { antialias: false, premultipliedAlpha: true, failIfMajorPerformanceCaveat: true });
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
  const prog = gl.createProgram();
  gl.attachShader(prog, shader(gl.VERTEX_SHADER, VS));
  gl.attachShader(prog, shader(gl.FRAGMENT_SHADER, FS));
  gl.linkProgram(prog);
  gl.useProgram(prog);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const aLoc = gl.getAttribLocation(prog, 'a');
  gl.enableVertexAttribArray(aLoc);
  gl.vertexAttribPointer(aLoc, 2, gl.FLOAT, false, 0, 0);
  const u = (n: string) => gl.getUniformLocation(prog, n);
  gl.uniform3fv(u('uTextN'), rgb('--night-text'));
  gl.uniform3fv(u('uTextD'), rgb('--day-on-print'));
  gl.uniform3fv(u('uAccent'), rgb('--night-accent'));
  gl.uniform3fv(u('uInk'), rgb('--day-on-print'));
  gl.uniform3fv(u('uGlow'), rgb('--day-print-muted'));
  gl.uniform1i(u('uName'), 0);
  gl.uniform1i(u('uArt'), 1);
  gl.uniform1i(u('uMask'), 2);
  gl.uniform1f(u('uRot'), TILT);

  const textures = [gl.createTexture(), gl.createTexture(), gl.createTexture()];
  const upload = (unit: number, src: HTMLCanvasElement) => {
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, textures[unit] ?? null);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  };
  const nameCanvas = document.createElement('canvas');
  const art = document.createElement('canvas');
  const mask = document.createElement('canvas'); // exposure, at 1/8 resolution: it is all soft light
  const MASK = 8;
  const mono = token('--font-mono');
  const ease = easing('--ease-in-out');
  const still = stillMotion(), reduce = reducedMotion();

  // Geometry. W, H, glyphTop and the lens are device pixels; the orbit is CSS pixels from the top.
  let W = 0, H = 0, dpr = 1, re = 0, lift = 0, glyphTop = 0;
  const orbit = { cx: 0, cy: 0, a: 0, b: 0 };

  function paintName() {
    const ctx = nameCanvas.getContext('2d');
    if (!ctx) return;
    nameCanvas.width = W;
    nameCanvas.height = H;
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#fff';
    const box = hero.getBoundingClientRect();
    glyphTop = H;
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
      ctx.fillText(el.textContent ?? '', (r.left - box.left) * dpr, baseline);
      glyphTop = Math.min(glyphTop, baseline - m.actualBoundingBoxAscent);
    }
    upload(0, nameCanvas);
  }

  // The orbit sits in the sky between the plate label and the name, centred, and never touches either.
  function placeOrbit() {
    const box = hero.getBoundingClientRect();
    const w = W / dpr, top = glyphTop / dpr, mobile = w < 768;
    const ceiling = (plate ? plate.getBoundingClientRect().bottom - box.top : 0) + 24;
    const a = Math.max(60, Math.min(w * (mobile ? 0.36 : 0.2), (top - 16 - ceiling) / 1.72));
    Object.assign(orbit, { a, b: a * Math.sqrt(1 - E * E), cx: w * 0.5, cy: top - 0.86 * a - 16 });
    const gx = orbit.cx * dpr, gy = H - orbit.cy * dpr, c = a * E * dpr;
    gl.uniform4f(u('uEll'), gx, gy, a * dpr, orbit.b * dpr);
    gl.uniform2f(u('uFocus'), gx + c * Math.cos(TILT), gy + c * Math.sin(TILT));
    gl.uniform1f(u('uLampR'), Math.min(w, H / dpr) * 0.2 * dpr);
  }

  // The drafting around the orbit, white on black (the shader inks it). The orbit line itself is the shader's.
  function paintArt() {
    const g = art.getContext('2d');
    if (!g) return;
    art.width = W;
    art.height = H;
    g.fillStyle = '#000';
    g.fillRect(0, 0, W, H);
    const { cx, cy, a, b } = orbit, c = a * E, mobile = W / dpr < 768;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.translate(cx, cy);
    g.rotate(-TILT);
    g.strokeStyle = g.fillStyle = '#fff';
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
    upload(1, art);
  }

  // Exposure: arrives half developed, fades back to the ghost, and builds wherever the lamp rests.
  const developed = () => {
    const m = mask.getContext('2d');
    if (!m) return;
    m.fillStyle = 'rgb(128, 128, 128)';
    m.fillRect(0, 0, mask.width, mask.height);
  };
  let frames = 0;
  function expose(x: number, y: number, decay: boolean) {
    const m = mask.getContext('2d');
    if (!m) return;
    // 8-bit buffers stall on tiny decrements, so a stronger fade every third frame stands in for a slow one.
    if (decay && ++frames % 3 === 0) {
      m.fillStyle = 'rgba(0, 0, 0, 0.03)';
      m.fillRect(0, 0, mask.width, mask.height);
    }
    const mx = x / MASK, my = (H - y) / MASK, R = Math.min(W, H) * 0.2 / MASK;
    const spot = m.createRadialGradient(mx, my, 0, mx, my, R);
    spot.addColorStop(0, 'rgba(255, 255, 255, 0.22)');
    spot.addColorStop(1, 'rgba(255, 255, 255, 0)');
    m.fillStyle = spot;
    m.fillRect(mx - R, my - R, R * 2, R * 2);
    upload(2, mask);
  }

  let mix = getMode() === 'day' ? 1 : 0;
  function resize() {
    dpr = Math.min(devicePixelRatio || 1, 2);
    const b = hero.getBoundingClientRect();
    W = Math.round(b.width * dpr);
    H = Math.round(b.height * dpr);
    canvas.width = W;
    canvas.height = H;
    gl.viewport(0, 0, W, H);
    gl.uniform2f(u('uRes'), W, H);
    gl.uniform1f(u('uDpr'), dpr);
    const mobile = b.width < 768;
    // Einstein radius scales with the name (0.43 em), so the bend reads the same at every width. Phones:
    // two short lines, so the lens is sized to the screen and rides higher, in the empty sky.
    re = (mobile ? Math.min(b.width, b.height) * 0.15 : parseFloat(getComputedStyle(nameEl).fontSize) * 0.43) * dpr;
    lift = mobile ? 0.6 : 0;
    gl.uniform1f(u('uRe'), re);
    gl.uniform1f(u('uRs'), re * 0.42);
    paintName();
    placeOrbit();
    paintArt();
    mask.width = Math.ceil(W / MASK);
    mask.height = Math.ceil(H / MASK);
    if (mix > 0.5) developed();
    upload(2, mask);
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

  let lens: [number, number] | null = null, lamp: [number, number] | null = null;
  let target: [number, number] | null = null, lastPointer = -1e9;
  let anim: { from: number; to: number; start: number; dur: number } | null = null;
  let prev = performance.now(), lastText = 0, raf = 0, visible = true;

  function frame(now: number) {
    raf = 0;
    const dt = Math.min(now - prev, 50) / 1000;
    prev = now;
    if (anim) {
      const k = anim.dur > 0 ? Math.min(1, (now - anim.start) / anim.dur) : 1;
      mix = anim.from + (anim.to - anim.from) * ease(k);
      if (k >= 1) anim = null;
    }
    const t = still ? 0 : now, steering = now - lastPointer < 4000 && target;
    const lensGoal = steering && target ? target : idleLens(t);
    const lampGoal = steering && target ? target : idleLamp(t);
    if (!lens || still) lens = [...lensGoal];
    if (!lamp || still) lamp = [...lampGoal];
    const kl = 1 - Math.exp(-dt * 3), kp = 1 - Math.exp(-dt * 7);
    lens[0] += (lensGoal[0] - lens[0]) * kl;
    lens[1] += (lensGoal[1] - lens[1]) * kl;
    lamp[0] += (lampGoal[0] - lamp[0]) * kp;
    lamp[1] += (lampGoal[1] - lamp[1]) * kp;
    if (mix > 0) expose(lamp[0], lamp[1], !still);
    gl.uniform1f(u('uMix'), mix);
    gl.uniform2f(u('uLens'), lens[0], lens[1]);
    gl.uniform2f(u('uLamp'), lamp[0], lamp[1]);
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
    resize();
    kick();
  };
  const offMode = onModeChange(onMode);
  addEventListener('pointermove', onMove);
  addEventListener('resize', onResize);
  const unwatch = whileVisible(hero, (v) => {
    visible = v;
    if (v) kick();
  });
  resize();
  kick();
  // Fade the scene in over the DOM name, then hand the name over to it.
  requestAnimationFrame(() => canvas.classList.add('on'));
  const handover = setTimeout(() => hero.classList.add('gl-on'), time('--dur-slow') + 50);

  return () => {
    cancelAnimationFrame(raf);
    clearTimeout(handover);
    offMode();
    removeEventListener('pointermove', onMove);
    removeEventListener('resize', onResize);
    unwatch();
    hero.classList.remove('gl-on');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    canvas.remove();
  };
}
