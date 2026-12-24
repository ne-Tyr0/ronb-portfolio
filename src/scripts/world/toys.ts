// The live toys in the windows (src/components/Windows.astro): each a canvas you can play with, in the site's own ink.
// Small toys after the owner's projects, not the projects themselves. A toy only runs while its window is open, and with reduced motion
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
/** The words, or fewer of them where there is no room (px, at that size). */
const fits = (long: string, short: string, size: number, room: number): string => (long.length * size * 0.62 <= room ? long : short);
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
      if (noise(i + 3) > 0.45) { g.fillStyle = INK; g.fillRect(i * 18 + 4, r + 6, 3, 4); g.fillRect(i * 18 + 11, r + 6, 3, 4); }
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
    word(t, go ? (best ? `Best ${best} m` : '') : fits('Hold to swing', 'Hold', f, t.w - 15 * s - f * 3), t.w - 5 * s, 9 * s, f, 'right');
    return go;
  };
};

/** ORBIT's first mission: the Earth, 400 km up, and a launch speed to pick. Its numbers and its verdicts are the game's own;
    only the height is drawn larger, to be seen. */
const orbit: Make = (t, wake) => {
  const BEST = Math.sqrt((6.6743e-11 * 5.972e24) / (6.371e6 + 4e5)) / 1000;
  const LOW = 5, HIGH = 11, UP = 1.6; // km/s, and the launch height in Earths
  let v = 6.5, from = 0, was = v, held = false;
  // Flying: place and speed, with the launch height and the speed of a circle there as 1.
  let fly = false, down = false, x = 0, y = -1, vx = 0, vy = 0, path: Pt[] = [], gone = 0;
  const set = (n: number): void => { v = Math.round(Math.max(LOW, Math.min(HIGH, n)) * 20) / 20; fly = false; path = []; };
  const step = (d: number): void => {
    const pull = (): Pt => { const r = Math.hypot(x, y) ** 3; return [-x / r, -y / r]; };
    let [ax, ay] = pull();
    vx += (ax * d) / 2; vy += (ay * d) / 2; x += vx * d; y += vy * d;
    [ax, ay] = pull();
    vx += (ax * d) / 2; vy += (ay * d) / 2;
    gone += d;
    down = Math.hypot(x, y) < 1 / UP;
    path.push([x, y]);
    if (path.length > 900) path.shift();
  };
  const launch = (): void => {
    fly = true; down = false; x = 0; y = -1; vx = v / BEST; vy = 0; path = [[x, y]]; gone = 0;
    if (still) while (!down && gone < TURN * 1.4 && Math.hypot(x, y) < 4) step(0.012);
  };
  touch(t, wake, {
    down: (p) => { held = true; from = p[0]; was = v; set(v); },
    move: (p, on) => { if (on) set(was + ((p[0] - from) / t.w) * 8); },
    up: () => { held = false; launch(); },
  });
  button(t, wake, () => undefined, launch);
  t.c.addEventListener('keydown', (e) => {
    const k = { ArrowLeft: -0.1, ArrowDown: -0.1, ArrowRight: 0.1, ArrowUp: 0.1 }[e.key];
    if (!k) return;
    e.preventDefault(); set(v + k); wake();
  });
  const verdict = (): string => {
    const off = (Math.abs(v - BEST) / BEST) * 100;
    const say = off <= 2 ? 'Perfect orbit' : off <= 5 ? 'Stable orbit' : off <= 10 ? 'Unstable orbit' : 'Mission failed';
    return `${say}, ${off.toFixed(1)}% ${v < BEST ? 'too slow' : 'too fast'}`;
  };
  return (dt) => {
    const out = Math.hypot(x, y) > 6;
    if (fly && !still && !down && !out) for (let k = 0; k < 6; k++) if (!down) step((dt * 1.5) / 6);
    const { g } = t, L = t.h * 0.27, R = L / UP, cx = t.w / 2, cy = t.h * 0.52;
    const at = (a: number, b: number): Pt => [cx + a * L, cy + b * L];
    clear(t);
    g.lineWidth = 1; g.strokeStyle = DIM; g.setLineDash([2, 5]); g.beginPath(); g.arc(cx, cy, L, 0, TURN); g.stroke(); g.setLineDash([]);
    g.strokeStyle = INK; g.lineWidth = 1.6; g.beginPath(); g.arc(cx, cy, R, 0, TURN); g.stroke();
    g.lineWidth = 0.9;
    for (const k of [0.35, 0.75]) { g.beginPath(); g.ellipse(cx, cy, R * k, R, 0, 0, TURN); g.stroke(); }
    for (const k of [-0.5, 0, 0.5]) { const q = Math.sqrt(1 - k * k) * R; g.beginPath(); g.moveTo(cx - q, cy + k * R); g.lineTo(cx + q, cy + k * R); g.stroke(); }
    if (path.length > 1) { g.lineWidth = 1.8; g.strokeStyle = BLUE; g.beginPath(); for (const [a, b] of path) g.lineTo(...at(a, b)); g.stroke(); g.strokeStyle = INK; }
    const [sx, sy] = fly ? at(x, y) : at(0, -1);
    const f = Math.max(12, t.h * 0.05), m = f * 0.9;
    if (!fly) {
      const e = sx + (v / BEST) * L * 0.55;
      g.lineWidth = 1.6; g.beginPath(); g.moveTo(sx, sy); g.lineTo(e, sy); g.moveTo(e - 6, sy - 5); g.lineTo(e, sy); g.lineTo(e - 6, sy + 5); g.stroke();
    }
    g.fillStyle = INK;
    if (down) { g.lineWidth = 1.6; g.beginPath(); for (const q of [-1, 1]) { g.moveTo(sx - 6, sy - 6 * q); g.lineTo(sx + 6, sy + 6 * q); } g.stroke(); } else { g.beginPath(); g.arc(sx, sy, 5, 0, TURN); g.fill(); }
    word(t, `${v.toFixed(2)} km/s`, m, f * 1.6, f);
    word(t, fits('Earth, 400 km up', 'Earth', f, t.w - m * 3 - f * 5.6), t.w - m, f * 1.6, f, 'right');
    if (fly) word(t, verdict(), m, t.h - m, f);
    else if (!held) word(t, fits('Drag, then let go to launch', 'Drag, let go', f, t.w - m * 2), m, t.h - m, f);
    return fly && !still && !down && !out;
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
    g.clearRect(0, 0, t.w, t.h); // on whatever paper it lies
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

const MAKE: Record<string, Make> = { swing, orbit, pen };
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
