// The satellite dish on About's floor (src/components/About.astro): it turns, with the weight it has, to look where the
// pointer is, never quite side on, so you always see into it. Left alone it looks up. A click opens ORBIT. A switch
// pressed on About, it turns to that and sends (src/scripts/reach/signal.ts).
import type { Vec } from '../pen';
import { servo, tween } from '../reach/motion';
import { isStill } from './bodies';
import { BOWL, dish, paint } from './dish';
import { RESTING } from './looks';
import { openWindow } from './windows';

/** The dish, for what it sends. */
export interface Antenna {
  /** Looking at p: that way, where its rim's middle will be on the screen, and half its width, px. */
  face: (p: Vec) => { look: Vec; at: Vec; half: number };
  /** Turn to look at p in this many ms, and hold there, whatever the pointer does. */
  turn: (p: Vec, ms: number) => Promise<void>;
  /** The horn driven in toward the bowl, 0 to 1. */
  punch: (k: number) => void;
  free: () => void;
}
export let antenna: Antenna | null = null;

/** The drawing: its width, and its pivot's middle down it. */
const DRAWN = { w: 224, mid: 119 / 192 };
/** The most it looks to a side, and the lowest (always up, so its rim clears the floor); how near the pointer is before it turns to face you. */
const MOST = 0.85;
const DOWN = -0.42;
const NEAR = 1.15;
const PULL = 18;
const DRAG = 8;
/** The pen's width on the screen, at least, px. */
const PEN = 1.3;

export function startAntenna(root: HTMLElement): void {
  const box = root.querySelector<HTMLElement>('[data-antenna]')!;
  const g = box.querySelector<SVGGElement>('[data-dish]')!;
  const rest = RESTING.look;
  let a: Vec = { ...rest };
  let v: Vec = { x: 0, y: 0 };
  let to: Vec = rest;
  let pushed = 0;
  let raf = 0;
  let last = 0;
  /** Held on something, and turned there by hand, one turn at a time. */
  let held = false;
  let turns = 0;
  let turning = 0;
  const scale = (): number => box.getBoundingClientRect().width / DRAWN.w;
  const draw = (): void => paint(g, dish({ ...RESTING, look: a, punch: pushed, w: Math.max(RESTING.w, PEN / (scale() || 1)) }));
  const frame = (now: number): void => {
    raf = 0;
    if (turning) return void (last = 0);
    const dt = Math.min(1 / 30, last ? (now - last) / 1000 : 1 / 60);
    last = now;
    v = { x: v.x + ((to.x - a.x) * PULL - v.x * DRAG) * dt, y: v.y + ((to.y - a.y) * PULL - v.y * DRAG) * dt };
    a = { x: a.x + v.x * dt, y: a.y + v.y * dt };
    draw();
    if (Math.hypot(to.x - a.x, to.y - a.y) + Math.hypot(v.x, v.y) > 0.002) raf = requestAnimationFrame(frame);
    else last = 0;
  };
  const wake = (): void => void (raf ||= requestAnimationFrame(frame));
  const centre = (): Vec => {
    const r = box.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height * DRAWN.mid };
  };
  /** As if p were on the glass and the dish a little behind it. */
  const toward = (p: Vec): Vec => {
    const c = centre();
    const [x, y] = [p.x - c.x, p.y - c.y];
    const l = MOST / Math.hypot(x, y, NEAR * RESTING.r * scale() || 1);
    return { x: x * l, y: Math.min(DOWN, y * l) };
  };
  antenna = {
    face(p) {
      const c = centre();
      const look = toward(p);
      const r = RESTING.r * scale();
      const out = (BOWL.hub + BOWL.deep) * r;
      return { look, at: { x: c.x + look.x * out, y: c.y + look.y * out }, half: r };
    },
    async turn(p, ms) {
      held = true;
      const my = ++turns;
      turning = my;
      const from = a;
      to = toward(p);
      const end = to;
      v = { x: 0, y: 0 };
      await tween(ms, (t) => {
        if (turning !== my) return;
        const k = servo(t);
        a = { x: from.x + (end.x - from.x) * k, y: from.y + (end.y - from.y) * k };
        draw();
      });
      if (turning === my) turning = 0;
    },
    punch(k) {
      if (k === pushed) return;
      pushed = k;
      if (!turning) draw();
    },
    free() {
      turning = 0;
      held = false;
      pushed = 0;
      to = rest;
      wake();
    },
  };
  if (!isStill()) {
    root.addEventListener('pointermove', (e) => {
      if (held) return;
      to = toward({ x: e.clientX, y: e.clientY });
      wake();
    });
    root.addEventListener('pointerleave', () => {
      if (held) return;
      to = rest;
      wake();
    });
  }
  box.addEventListener('click', () => openWindow('orbit', box));
  draw();
}
