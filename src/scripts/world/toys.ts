// The live toys in the windows (src/components/Windows.astro): each a canvas you can play with, in the site's own ink.
// They are stand-ins until the real projects are in. A toy only runs while its window is open, and with reduced motion
// only while you play it.
import type { Pt } from '../pen';
import { isStill } from './bodies';

export interface Toy {
  c: HTMLCanvasElement;
  g: CanvasRenderingContext2D;
  w: number;
  h: number;
  /** One frame. True while there is more to come. */
  run(dt: number): boolean;
}
type Wake = () => void;
type Make = (t: Toy, wake: Wake) => Toy['run'];

const css = getComputedStyle(document.documentElement);
const col = (n: string): string => css.getPropertyValue(n).trim();
const INK = col('--mono-text');
const DIM = col('--mono-strong');
const GROUND = col('--mono-ground');
const BLUE = col('--crash-blue');
const MONO = '"Space Mono"';
const TURN = Math.PI * 2;
const still = isStill();
const noise = (i: number): number => {
  const s = Math.sin(i * 127.1) * 43758.5453;
  return s - Math.floor(s);
};
/** The pointer on a canvas: down, moved and up, in its px. */
function touch(t: Toy, wake: Wake, on: { down?(p: Pt): void; move?(p: Pt, held: boolean): void; up?(p: Pt): void }): void {
  let id = -1;
  const at = (e: PointerEvent): Pt => {
    const r = t.c.getBoundingClientRect();
    return [((e.clientX - r.left) / r.width) * t.w, ((e.clientY - r.top) / r.height) * t.h];
  };
  t.c.addEventListener('pointerdown', (e) => {
    if (e.button) return;
    id = e.pointerId;
    t.c.setPointerCapture(id);
    on.down?.(at(e));
    wake();
  });
  t.c.addEventListener('pointermove', (e) => {
    on.move?.(at(e), e.pointerId === id);
    wake();
  });
  const up = (e: PointerEvent): void => {
    if (e.pointerId !== id) return;
    id = -1;
    on.up?.(at(e));
    wake();
  };
  t.c.addEventListener('pointerup', up);
  t.c.addEventListener('pointercancel', up);
}
/** Space or Enter held, for the toys with one button. */
function button(t: Toy, wake: Wake, down: () => void, up: () => void): void {
  const mine = (e: KeyboardEvent): boolean => e.key === ' ' || e.key === 'Enter';
  t.c.addEventListener('keydown', (e) => {
    if (!mine(e)) return;
    e.preventDefault();
    if (!e.repeat) down();
    wake();
  });
  t.c.addEventListener('keyup', (e) => {
    if (mine(e)) up();
    wake();
  });
}
const clear = (t: Toy): void => {
  t.g.setLineDash([]);
  t.g.fillStyle = GROUND;
  t.g.fillRect(0, 0, t.w, t.h);
};
const word = (t: Toy, s: string, x: number, y: number, size: number, align: CanvasTextAlign = 'left'): void => {
  t.g.font = `700 ${size}px ${MONO}`;
  t.g.textAlign = align;
  t.g.textBaseline = 'alphabetic';
  t.g.fillText(s, x, y);
};

/** A town of roofs with hooks above it: hold, and a line shoots to the next hook and swings you. */
const swing: Make = (t, wake) => {
  const hook = (i: number): Pt => [i * 46 + 20, 10 + noise(i) * 16];
  const roof = (i: number): number => 74 + noise(i + 90) * 18;
  let x = 0, y = 0, vx = 0, vy = 0;
  let rope: { x: number; y: number; l: number } | null = null;
  let held = false, first = true, go = false, over = 0, best = 0, cx = 0;
  let trail: Pt[] = [];
  const reset = (): void => {
    x = 4; y = 40; vx = 24; vy = 0; over = 0;
    first = true; go = false; trail = [];
    const [hx, hy] = hook(0);
    rope = { x: hx, y: hy, l: Math.hypot(hx - x, hy - y) };
  };
  reset();
  const grab = (): void => {
    held = go = true;
    if (first || over) return;
    let pick = hook(Math.ceil((x + 4) / 46));
    if (pick[0] - x > 52) pick = hook(Math.floor(x / 46));
    rope = { x: pick[0], y: pick[1], l: Math.max(14, Math.hypot(pick[0] - x, pick[1] - y)) };
  };
  const loose = (): void => {
    held = false;
    if (go) { rope = null; first = false; }
  };
  touch(t, wake, { down: grab, up: loose });
  button(t, wake, grab, loose);
  return (dt) => {
    if (go) for (let k = 0; k < 4; k++) {
      const d = dt / 4;
      vy += 105 * d;
      if (rope && (held || first)) {
        const dx = x - rope.x, dy = y - rope.y, l = Math.hypot(dx, dy) || 1;
        rope.l = Math.max(12, rope.l - 5 * d);
        if (l > rope.l) {
          const n = (vx * dx + vy * dy) / l;
          if (n > 0) { vx -= (n * dx) / l; vy -= (n * dy) / l; }
          x = rope.x + (dx / l) * rope.l; y = rope.y + (dy / l) * rope.l;
          const s = Math.hypot(vx, vy) || 1;
          if (vx > 0 && s < 90) { vx += (vx / s) * 34 * d; vy += (vy / s) * 34 * d; }
        }
      }
      x += vx * d; y += vy * d;
      if (y > roof(Math.floor(x / 18)) - 2 && !over) { over = 0.7; vy = -40; vx *= 0.3; rope = null; best = Math.max(best, Math.round(x / 8)); }
      if (over) { over -= d; if (over <= 0 || y > 130) { reset(); break; } }
    }
    if (go) { trail.push([x, y]); if (trail.length > 46) trail.shift(); }
    cx += (x - 34 - cx) * Math.min(1, dt * 6);
    const { g } = t, s = t.h / 100, vis = t.w / s;
    clear(t);
    g.save(); g.scale(s, s); g.translate(-cx, 0); g.lineWidth = 0.7;
    g.strokeStyle = DIM;
    for (let i = Math.floor((cx * 0.5) / 26) - 1; i < (cx * 0.5 + vis) / 26 + 1; i++) g.strokeRect(i * 26 + cx * 0.5, 52 + noise(i + 7) * 22, 26, 90);
    g.strokeStyle = INK;
    for (let i = Math.floor(cx / 18) - 1; i < (cx + vis) / 18 + 1; i++) {
      const r = roof(i);
      g.fillStyle = GROUND; g.fillRect(i * 18, r, 18, 60); g.strokeRect(i * 18, r, 18, 60);
      if (noise(i + 3) > 0.45) { g.fillStyle = noise(i + 5) > 0.7 ? BLUE : INK; g.fillRect(i * 18 + 4, r + 6, 3, 4); g.fillRect(i * 18 + 11, r + 6, 3, 4); }
    }
    g.fillStyle = GROUND;
    for (let i = Math.floor(cx / 46) - 1; i < (cx + vis) / 46 + 1; i++) {
      const [hx, hy] = hook(i);
      g.beginPath(); g.moveTo(hx, 0); g.lineTo(hx, hy - 2); g.stroke();
      g.beginPath(); g.arc(hx, hy, 2, 0, TURN); g.fill(); g.stroke();
    }
    if (trail.length > 1) { g.beginPath(); trail.forEach(([a, b], i) => (i ? g.lineTo(a, b) : g.moveTo(a, b))); g.setLineDash([1.4, 2]); g.stroke(); g.setLineDash([]); }
    if (rope && (held || first)) { g.lineWidth = 0.9; g.beginPath(); g.moveTo(rope.x, rope.y); g.lineTo(x, y); g.stroke(); }
    g.fillStyle = INK; g.beginPath(); g.arc(x, y, 3.1, 0, TURN); g.fill();
    g.lineWidth = 1.2; g.beginPath(); g.moveTo(x, y + 2); g.lineTo(x - vx * 0.05, y + 8); g.moveTo(x, y + 2); g.lineTo(x - vx * 0.02 + 2, y + 8.6); g.stroke();
    g.restore();
    const f = Math.max(12, 5 * s);
    g.fillStyle = INK;
    word(t, `${Math.max(0, Math.round(x / 8))} m`, 5 * s, 9 * s, f);
    word(t, go ? (best ? `Best ${best} m` : '') : 'Hold to swing', t.w - 5 * s, 9 * s, f, 'right');
    return go;
  };
};

/** Notes that pull on the ones they belong with. */
const notes: Make = (t, wake) => {
  const words = ['idea', 'why', 'sketch', 'space', 'test', 'maybe', 'later', 'game'];
  const link = [[0, 1], [0, 2], [2, 4], [0, 3], [3, 5], [5, 6], [2, 7], [4, 7]] as const;
  const n = words.map((w, i) => ({ w, x: 0.5 + Math.cos(i * 0.9 + 0.4) * (i ? 0.33 : 0), y: 0.5 + Math.sin(i * 0.9 + 0.4) * (i ? 0.33 : 0), vx: 0, vy: 0 }));
  let hold = -1, over = -1, px = 0, py = 0;
  const near = (p: Pt): [number, number] => n.map((a, i) => [Math.hypot(a.x * t.w - p[0], a.y * t.h - p[1]), i] as [number, number]).sort((a, b) => a[0] - b[0])[0]!;
  touch(t, wake, {
    down: (p) => { [px, py] = p; hold = near(p)[1]; },
    move: (p) => { [px, py] = p; const [d, i] = near(p); over = d < t.h * 0.14 ? i : -1; },
    up: () => { hold = -1; },
  });
  return (dt) => {
    let e = 0;
    const far = t.h * 0.42;
    n.forEach((a, i) => {
      let fx = (0.5 - a.x) * t.w * 1.4, fy = (0.5 - a.y) * t.h * 2;
      n.forEach((b, j) => {
        if (i === j) return;
        const dx = (a.x - b.x) * t.w, dy = (a.y - b.y) * t.h, d = Math.max(20, Math.hypot(dx, dy)), f = (far * far * 7) / (d * d);
        fx += (dx / d) * f * 30; fy += (dy / d) * f * 22;
      });
      for (const [p, q] of link) {
        if (p !== i && q !== i) continue;
        const b = n[p === i ? q : p]!, dx = (b.x - a.x) * t.w, dy = (b.y - a.y) * t.h, d = Math.hypot(dx, dy) || 1, f = (d - far) * 9;
        fx += (dx / d) * f; fy += (dy / d) * f;
      }
      if (i === hold) { fx = (px - a.x * t.w) * 260; fy = (py - a.y * t.h) * 260; a.vx *= Math.exp(-dt * 22); a.vy *= Math.exp(-dt * 22); }
      a.vx = (a.vx + fx * dt) * Math.exp(-dt * 3.2); a.vy = (a.vy + fy * dt) * Math.exp(-dt * 3.2);
    });
    for (const a of n) {
      a.x = Math.max(0.09, Math.min(0.91, a.x + (a.vx * dt) / t.w));
      a.y = Math.max(0.1, Math.min(0.9, a.y + (a.vy * dt) / t.h));
      e += Math.abs(a.vx) + Math.abs(a.vy);
    }
    const { g } = t, f = Math.max(12, t.h * 0.062);
    clear(t);
    g.lineWidth = 1.5;
    for (const [p, q] of link) {
      const lit = over === p || over === q || hold === p || hold === q;
      g.strokeStyle = lit ? INK : DIM;
      g.beginPath(); g.moveTo(n[p]!.x * t.w, n[p]!.y * t.h); g.lineTo(n[q]!.x * t.w, n[q]!.y * t.h); g.stroke();
    }
    g.strokeStyle = INK;
    g.font = `700 ${f}px ${MONO}`; g.textAlign = 'center'; g.textBaseline = 'middle';
    n.forEach((a, i) => {
      const w = g.measureText(a.w).width / 2 + f * 0.7, x = a.x * t.w, y = a.y * t.h, lit = i === hold || i === over;
      g.fillStyle = lit ? BLUE : i ? GROUND : INK; g.fillRect(x - w, y - f, w * 2, f * 2); g.strokeRect(x - w, y - f, w * 2, f * 2);
      g.fillStyle = i === 0 && !lit ? GROUND : INK; g.fillText(a.w, x, y + 1);
    });
    return hold >= 0 || e > 8;
  };
};

/** The Earth and what goes round it. */
const globe: Make = (t, wake) => {
  let a = 0.4, b = 0.38, va = 0, held = false, last: Pt = [0, 0], seen: Pt = [-1e3, -1e3], T = 0;
  touch(t, wake, {
    down: (p) => { held = true; last = p; },
    move: (p, on) => {
      seen = p;
      if (!on) return;
      va = (p[0] - last[0]) * 0.6; a += (p[0] - last[0]) * 0.008; b = Math.max(-1.2, Math.min(1.2, b + (p[1] - last[1]) * 0.008)); last = p;
    },
    up: () => { held = false; },
  });
  t.c.addEventListener('keydown', (e) => {
    const k = { ArrowLeft: -0.15, ArrowRight: 0.15 }[e.key];
    if (!k) return;
    e.preventDefault(); a += k; wake();
  });
  const sats = [{ r: 1.35, i: 0.9, s: 0.7, n: 'SAT 1' }, { r: 1.6, i: -0.5, s: 0.5, n: 'SAT 2' }, { r: 1.95, i: 0.15, s: 0.34, n: 'SAT 3' }];
  return (dt) => {
    if (!still) T += dt;
    if (!held) { a += va * dt; va *= Math.exp(-dt * 1.6); }
    const { g } = t, R = t.h * 0.25, cx = t.w / 2, cy = t.h / 2;
    type P3 = [number, number, number];
    const put = (x: number, y: number, z: number): P3 => {
      const X = x * Math.cos(a) + z * Math.sin(a), Z = -x * Math.sin(a) + z * Math.cos(a);
      return [cx + X * R, cy + (y * Math.cos(b) - Z * Math.sin(b)) * R, y * Math.sin(b) + Z * Math.cos(b)];
    };
    clear(t);
    const path = (f: (k: number) => P3, front: boolean): void => {
      g.beginPath();
      let pen = false;
      for (let k = 0; k <= 72; k++) {
        const [x, y, z] = f(k / 72), hid = z < 0 && Math.hypot(x - cx, y - cy) < R;
        if ((front ? z >= 0 : z < 0) && !hid) { if (pen) g.lineTo(x, y); else g.moveTo(x, y); pen = true; } else pen = false;
      }
      g.stroke();
    };
    const ring = (s: (typeof sats)[number]) => (k: number): P3 => { const q = k * TURN; return put(Math.cos(q) * s.r, Math.sin(q) * Math.sin(s.i) * s.r, Math.sin(q) * Math.cos(s.i) * s.r); };
    g.lineWidth = 1.1; g.strokeStyle = DIM;
    for (const s of sats) path(ring(s), false);
    g.strokeStyle = INK; g.fillStyle = GROUND; g.lineWidth = 1.6; g.beginPath(); g.arc(cx, cy, R, 0, TURN); g.fill(); g.stroke();
    g.lineWidth = 0.9;
    for (let m = 0; m < 6; m++) path((k) => { const q = k * TURN, l = (m / 6) * Math.PI; return put(Math.cos(q) * Math.cos(l), Math.sin(q), Math.cos(q) * Math.sin(l)); }, true);
    for (const l of [-1, -0.5, 0, 0.5, 1]) path((k) => { const q = k * TURN; return put(Math.cos(q) * Math.cos(l), Math.sin(l), Math.sin(q) * Math.cos(l)); }, true);
    for (const s of sats) path(ring(s), true);
    for (const s of sats) {
      const [x, y, z] = ring(s)(((T * s.s) / 6 + 0.05) % 1);
      if (z < 0 && Math.hypot(x - cx, y - cy) < R) continue;
      const on = Math.hypot(seen[0] - x, seen[1] - y) < 40, q = on ? 6 : 4;
      g.fillStyle = on ? BLUE : INK; g.fillRect(x - q, y - q, q * 2, q * 2);
      if (on) g.strokeRect(x - q, y - q, q * 2, q * 2);
      g.fillStyle = INK; word(t, s.n, x + 11, y + 4, Math.max(11, t.h * 0.045));
    }
    return !still || held || Math.abs(va) > 0.02;
  };
};

/** Pull the probe back and let go: the planet bends its way. */
const sling: Make = (t, wake) => {
  let p: { x: number; y: number; vx: number; vy: number } | null = null, pull: Pt | null = null, rest = 0, best = 0, turns = 0, was = 0;
  let trail: Pt[] = [];
  const start = (): Pt => [t.w * 0.2, t.h * 0.62], sun = (): Pt => [t.w * 0.56, t.h * 0.48];
  const M = (): number => t.h ** 3 * 0.32;
  const fling = (to: Pt): void => {
    const [x, y] = start();
    p = { x, y, vx: (x - to[0]) * 3.4, vy: (y - to[1]) * 3.4 };
    trail = []; turns = 0; was = Math.atan2(y - sun()[1], x - sun()[0]);
  };
  touch(t, wake, { down: (q) => { p = null; pull = q; }, move: (q, on) => { if (on) pull = q; }, up: (q) => { pull = null; fling(q); } });
  button(t, wake, () => { p = null; pull = [start()[0] - t.h * 0.03, start()[1] + t.h * 0.27]; }, () => { if (pull) fling(pull); pull = null; });
  const fall = (q: { x: number; y: number; vx: number; vy: number }, d: number): number => {
    const [sx, sy] = sun(), dx = sx - q.x, dy = sy - q.y, r = Math.hypot(dx, dy) || 1, f = M() / (r * r * r);
    q.vx += dx * f * d; q.vy += dy * f * d; q.x += q.vx * d; q.y += q.vy * d;
    return r;
  };
  return (dt) => {
    const { g } = t, [sx, sy] = sun(), R = t.h * 0.12;
    if (p) for (let i = 0; i < 6 && p; i++) {
      const r = fall(p, dt / 6), a = Math.atan2(p.y - sy, p.x - sx);
      let d = a - was;
      if (d > Math.PI) d -= TURN; if (d < -Math.PI) d += TURN;
      was = a; turns += Math.abs(d) / TURN;
      if (r < R + 3 || r > t.w * 1.4) { best = Math.max(best, turns); p = null; rest = 0.5; }
    }
    if (p) { trail.push([p.x, p.y]); if (trail.length > 700) trail.shift(); best = Math.max(best, turns); }
    else if (rest > 0) rest -= dt;
    clear(t);
    g.lineWidth = 1.5; g.strokeStyle = DIM;
    for (const k of [2, 3, 4.2]) { g.setLineDash([2, 7]); g.beginPath(); g.arc(sx, sy, R * k, 0, TURN); g.stroke(); }
    g.setLineDash([]); g.strokeStyle = INK;
    if (trail.length > 1) { g.beginPath(); trail.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke(); }
    g.fillStyle = BLUE; g.beginPath(); g.arc(sx, sy, R, 0, TURN); g.fill(); g.stroke();
    g.save(); g.clip();
    for (let i = 0; i < 9; i++) { g.beginPath(); g.moveTo(sx + R * (0.05 + i * 0.2), sy - R * 0.1); g.lineTo(sx + R * (i * 0.2 - 0.75), sy + R); g.stroke(); }
    g.restore();
    const [x0, y0] = start();
    if (pull) {
      const q = { x: x0, y: y0, vx: (x0 - pull[0]) * 3.4, vy: (y0 - pull[1]) * 3.4 };
      g.setLineDash([3, 6]); g.beginPath(); g.moveTo(x0, y0);
      for (let i = 0; i < 90; i++) { if (fall(q, 1 / 60) < R) break; g.lineTo(q.x, q.y); }
      g.stroke(); g.setLineDash([]);
      g.beginPath(); g.moveTo(x0 - 12, y0); g.lineTo(pull[0], pull[1]); g.lineTo(x0 + 12, y0); g.stroke();
    }
    const [px, py] = pull ?? (p ? [p.x, p.y] : [x0, y0]);
    g.beginPath(); g.arc(x0, y0, 15, 0, TURN); g.stroke();
    g.fillStyle = INK; g.beginPath(); g.arc(px, py, 7, 0, TURN); g.fill();
    const f = Math.max(12, t.h * 0.05);
    word(t, `${turns.toFixed(1)} orbits`, f, f * 1.8, f);
    word(t, p || pull ? `Best ${best.toFixed(1)}` : 'Pull back, let go', t.w - f, f * 1.8, f, 'right');
    return !!p || !!pull || rest > 0;
  };
};

/** Hold to burn; come down soft on the pad. */
const lander: Make = (t, wake) => {
  let x = 0.5, y = 0.1, v = 0, fuel = 1, burn = false, go = false, end = '', wait = 0, wins = 0;
  const pad = 0.86;
  const again = (): void => { y = 0.1; v = 0; fuel = 1; end = ''; go = false; wait = 0; };
  const down = (): void => { if (end) { if (wait <= 0) again(); return; } go = burn = true; };
  const up = (): void => { burn = false; };
  touch(t, wake, { down, up });
  button(t, wake, down, up);
  return (dt) => {
    const lit = burn && fuel > 0 && go && !end;
    if (go && !end) {
      v += (lit ? -0.62 : 0.4) * dt; if (lit) fuel = Math.max(0, fuel - dt * 0.42);
      y += v * dt;
      if (y < 0.06) { y = 0.06; v = Math.max(0, v); }
      if (y >= pad) { y = pad; end = v < 0.16 ? 'Soft landing' : 'Too fast'; if (v < 0.16) wins++; v = 0; wait = 0.5; }
    }
    if (wait > 0) wait -= dt;
    const { g } = t, s = t.h / 100, X = x * t.w, Y = y * t.h, bad = end === 'Too fast';
    clear(t);
    g.strokeStyle = DIM; g.lineWidth = 1.4;
    for (let i = 0; i < 40; i++) { g.fillStyle = DIM; g.fillRect(noise(i) * t.w, noise(i + 50) * t.h * 0.8, 2, 2); }
    g.strokeStyle = INK; g.beginPath(); g.moveTo(0, 95 * s);
    for (let i = 0; i <= 16; i++) { const px = (i / 16) * t.w, mid = Math.abs(px - X) < 22 * s; g.lineTo(px, (mid ? 95 : 88 + noise(i + 11) * 10) * s); }
    g.stroke();
    g.strokeRect(X - 18 * s, 95 * s, 36 * s, 2 * s);
    g.save(); g.translate(X, Y); if (bad) g.rotate(0.5); g.fillStyle = GROUND; g.lineWidth = 1.6;
    const line = (...pts: number[]): void => { g.beginPath(); for (let i = 0; i < pts.length; i += 2) g.lineTo(pts[i]! * s, pts[i + 1]! * s); g.stroke(); };
    if (lit) { g.fillStyle = BLUE; g.beginPath(); g.moveTo(-2.4 * s, 3 * s); g.lineTo(0, (9 + noise(Math.floor(fuel * 90)) * 5) * s); g.lineTo(2.4 * s, 3 * s); g.fill(); g.stroke(); g.fillStyle = GROUND; }
    line(-4, 1, -8, 8.6); line(4, 1, 8, 8.6); line(-10, 8.6, -6, 8.6); line(6, 8.6, 10, 8.6);
    g.fillRect(-5.5 * s, -8 * s, 11 * s, 11 * s); g.strokeRect(-5.5 * s, -8 * s, 11 * s, 11 * s); g.beginPath(); g.arc(0, -3 * s, 2.6 * s, 0, TURN); g.stroke();
    g.restore();
    const f = Math.max(12, 5 * s);
    g.fillStyle = INK;
    word(t, `${Math.round(v * 100)} m/s`, f, f * 1.8, f);
    word(t, end ? `${end}. Again?` : go ? `Fuel ${Math.round(fuel * 100)}` : wins ? `Landed ${wins}. Hold to burn` : 'Hold to burn', t.w - f, f * 1.8, f, 'right');
    return (go && !end) || wait > 0;
  };
};

/** A pen with mirrors: whatever you draw is drawn all round. */
const pen: Make = (t, wake) => {
  const n = Number(t.c.dataset.folds) || 6;
  let lines: Pt[][] = [], now: Pt[] | null = null;
  // Something on the sheet to start from.
  const first: Pt[] = [];
  for (let i = 0; i < 40; i++) first.push([0.13 + 0.2 * Math.sin(i / 9), i / 105]);
  lines.push(first);
  let mine = false;
  const unit = (p: Pt): Pt => [(p[0] - t.w / 2) / t.h, (p[1] - t.h / 2) / t.h];
  touch(t, wake, {
    down: (p) => { if (!mine) { lines = []; mine = true; } now = [unit(p)]; lines.push(now); if (lines.length > 60) lines.shift(); },
    move: (p, on) => { if (on && now) { const q = unit(p), l = now[now.length - 1]!; if (Math.hypot(q[0] - l[0], q[1] - l[1]) > 0.006) now.push(q); } },
    up: () => { now = null; },
  });
  return () => {
    const { g } = t;
    clear(t);
    g.save(); g.translate(t.w / 2, t.h / 2); g.scale(t.h, t.h); g.lineCap = g.lineJoin = 'round';
    g.strokeStyle = INK; g.lineWidth = 1.7 / t.h;
    for (let i = 0; i < n; i++) for (const m of [1, -1]) {
      g.save(); g.rotate((i / n) * TURN); g.scale(1, m);
      for (const l of lines) { g.beginPath(); for (const [x, y] of l) g.lineTo(x, y); g.stroke(); }
      g.restore();
    }
    g.restore();
    if (!mine) { g.fillStyle = INK; const f = Math.max(12, t.h * 0.05); word(t, 'Draw on it', t.w - f, f * 1.8, f, 'right'); }
    return false;
  };
};

const MAKE: Record<string, Make> = { swing, notes, globe, sling, lander, pen };
export function toy(c: HTMLCanvasElement, wake: Wake): Toy {
  const t: Toy = { c, g: c.getContext('2d')!, w: 1, h: 1, run: () => false };
  t.run = MAKE[c.dataset.toy!]!(t, wake);
  return t;
}
/** Fit the canvas to the size it is shown at. */
export function fit(t: Toy): void {
  const w = t.c.clientWidth, h = t.c.clientHeight;
  if (!w || (w === t.w && h === t.h)) return;
  const d = Math.min(2, devicePixelRatio || 1);
  t.w = w; t.h = h;
  t.c.width = Math.round(w * d); t.c.height = Math.round(h * d);
  t.g.setTransform(d, 0, 0, d, 0, 0);
}
