// The telescope on About's floor (src/components/About.astro): it turns, with the weight it has, to look where the
// pointer is, and over the top rather than through its own legs. Left alone it looks up. A click opens ORBIT. A switch
// pressed on About, it turns to the first mirror and shines (src/scripts/reach/light.ts).
import { isStill } from './bodies';
import { openWindow } from './windows';

import type { Vec } from '../pen';

/** The telescope, for the light. */
export interface Telescope {
  /** Its mount's middle on the screen. */
  centre: () => Vec;
  /** Turn to look at p, whatever the pointer does; there is where its lens will be. */
  aim: (p: Vec) => void;
  muzzle: (p: Vec) => Vec;
  /** Exactly there, still. */
  lock: () => void;
  free: () => void;
}
export let telescope: Telescope | null = null;

/** The drawing: its width, its mount's middle down it, and its lens out from there. */
const DRAWN = { w: 350, mid: 175 / 370, lens: 158 };
const REST = -2.45;
const LOW = 0.42; // it looks no lower than this under level, to either side
const PULL = 26;
const DRAG = 9;

export function startScope(root: HTMLElement): void {
  const scope = root.querySelector<HTMLElement>('[data-scope]')!;
  const tube = scope.querySelector<SVGGElement>('[data-tube]')!;
  const still = isStill();
  let a = REST;
  let v = 0;
  let to = REST;
  let raf = 0;
  let last = 0;
  const draw = (): void => void tube.setAttribute('transform', `rotate(${((a * 180) / Math.PI).toFixed(2)})`);
  const frame = (now: number): void => {
    raf = 0;
    const dt = Math.min(1 / 30, last ? (now - last) / 1000 : 1 / 60);
    last = now;
    v += ((to - a) * PULL - v * DRAG) * dt;
    a += v * dt;
    draw();
    if (Math.abs(to - a) + Math.abs(v) > 0.002) raf = requestAnimationFrame(frame);
    else last = 0;
  };
  const wake = (): void => void (raf ||= requestAnimationFrame(frame));
  let held = false;
  const centre = (): Vec => {
    const r = scope.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height * DRAWN.mid };
  };
  /** From straight down round to straight down, by way of up: -PI*1.5 to PI*0.5, so it never swings through the floor. */
  const toward = (x: number, y: number): number => {
    const t = Math.atan2(y, x);
    return Math.min(LOW, Math.max(-Math.PI - LOW, t > Math.PI / 2 ? t - Math.PI * 2 : t));
  };
  telescope = {
    centre,
    aim(p) {
      const c = centre();
      held = true;
      to = toward(p.x - c.x, p.y - c.y);
      wake();
    },
    muzzle(p) {
      const c = centre();
      const t = toward(p.x - c.x, p.y - c.y);
      const l = (scope.getBoundingClientRect().width / DRAWN.w) * DRAWN.lens;
      return { x: c.x + Math.cos(t) * l, y: c.y + Math.sin(t) * l };
    },
    lock() {
      a = to;
      v = 0;
      draw();
    },
    free() {
      held = false;
      to = REST;
      wake();
    },
  };
  if (!still) {
    root.addEventListener('pointermove', (e) => {
      if (held) return;
      const c = centre();
      const [x, y] = [e.clientX - c.x, e.clientY - c.y];
      if (Math.hypot(x, y) < scope.clientWidth * 0.2) return;
      to = toward(x, y);
      wake();
    });
    root.addEventListener('pointerleave', () => {
      if (held) return;
      to = REST;
      wake();
    });
  }
  scope.addEventListener('click', () => openWindow('orbit', scope));
  draw();
}
