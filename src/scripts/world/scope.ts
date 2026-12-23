// The telescope on About's floor (src/components/About.astro): it turns, with the weight it has, to look where the
// pointer is, and over the top rather than through its own legs. Left alone it looks up. A click opens ORBIT.
import { isStill } from './bodies';
import { openWindow } from './windows';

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
  if (!still) {
    root.addEventListener('pointermove', (e) => {
      const r = scope.getBoundingClientRect();
      const x = e.clientX - (r.left + r.width / 2);
      const y = e.clientY - (r.top + r.height * 0.473);
      if (Math.hypot(x, y) < r.width * 0.2) return;
      // From straight down round to straight down, by way of up: -PI*1.5 to PI*0.5, so it never swings through the floor.
      let t = Math.atan2(y, x);
      if (t > Math.PI / 2) t -= Math.PI * 2;
      to = Math.min(LOW, Math.max(-Math.PI - LOW, t));
      wake();
    });
    root.addEventListener('pointerleave', () => {
      to = REST;
      wake();
    });
  }
  scope.addEventListener('click', () => openWindow('orbit', scope));
  draw();
}
