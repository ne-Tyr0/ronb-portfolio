// The dial's motion, after vs-goods.store's footer watch: it sits on the floor and rolls sideways after the
// pointer, on a spring with a little overshoot, turning as it rolls (no slipping: it turns by the distance
// over its radius), and keeps time all the while. On touch the floor takes a sideways drag or a tap and the
// dial rolls there; up and down still scroll the page. The face's time: the body on the orbit at the minute's
// mean anomaly, solved for Kepler's time, with the slice swept since the last mark hatched; the bezel pointer
// at the plain second. Runs while on screen; in still mode it does not roll, and the time steps once a second.
import { ellipse, atMean, sweep } from './kepler';
import { stillMotion } from '../../scripts/mode';
import { time, token } from '../../scripts/tokens';

const TAU = Math.PI * 2;
const A = 52;
const E = 0.55;
const MU = (TAU * TAU * A ** 3) / 3600;
const ORBIT = ellipse(MU, A, E, -Math.PI / 2, 1, 0, 0);
const STEP = TAU / 12;

/** floor: the strip the dial rolls on (pointer events, width); el: the dial. onRoll is told where the dial
 *  touches the floor, before and after each step, in px from the floor's left and top. */
export function dial(floor: HTMLElement, el: HTMLElement, onRoll?: (x0: number, x1: number, y: number) => void) {
  const body = el.querySelector<SVGCircleElement>('[data-body]');
  const swept = el.querySelector<SVGPathElement>('[data-swept]');
  const mean = el.querySelector<SVGPathElement>('[data-mean]');
  if (!body || !swept || !mean) return;
  const still = stillMotion();
  const w0 = TAU / ((time('--spring-roll') || 700) / 1000);
  const zeta = 1 - (parseFloat(token('--spring-roll-bounce')) || 0);

  let x = 0; // the dial's centre, from the floor's centre
  let v = 0;
  let target = 0;
  let R = 100; // its radius, px
  let lim = 0;
  let home = 0; // where the floor's centre is, from its left
  let visible = false;
  let frame = 0;
  let timer = 0;
  let last = 0;

  const measure = () => {
    const f = floor.getBoundingClientRect();
    const fs = getComputedStyle(floor);
    R = el.offsetWidth / 2 || R;
    // The dial's untransformed centre, from the floor's left: its layout box, not its rolled one. It rolls
    // within the page's columns, not into the margin.
    home = el.offsetLeft + el.offsetWidth / 2;
    const left = parseFloat(fs.paddingLeft) || 0;
    const right = f.width - (parseFloat(fs.paddingRight) || 0);
    lim = Math.max(0, Math.min(home - R - left, right - home - R));
    target = Math.max(-lim, Math.min(lim, target));
  };

  const face = () => {
    const s = (Date.now() / 1000) % 60;
    const m = (TAU * (still ? Math.floor(s) : s)) / 60;
    const p = atMean(ORBIT, m);
    body.setAttribute('cx', p.x.toFixed(2));
    body.setAttribute('cy', p.y.toFixed(2));
    swept.setAttribute('d', sweep(ORBIT, Math.floor(m / STEP) * STEP, m));
    mean.setAttribute('transform', `rotate(${((m / TAU) * 360).toFixed(2)})`);
  };
  const place = () => {
    el.style.transform = `translateX(${x.toFixed(2)}px) rotate(${((x / R) * 180) / Math.PI}deg)`;
  };

  const loop = (t: number) => {
    frame = 0;
    if (!visible) return;
    const dt = Math.min((t - last) / 1000, 1 / 20);
    last = t;
    const x0 = x;
    // Semi-implicit Euler in four steps: steady for any frame length up to a twentieth of a second.
    for (let i = 0; i < 4; i++) {
      const h = dt / 4;
      v += (-w0 * w0 * (x - target) - 2 * zeta * w0 * v) * h;
      x += v * h;
    }
    if (Math.abs(x - target) < 0.05 && Math.abs(v) < 0.05) {
      x = target;
      v = 0;
    }
    if (x !== x0) {
      place();
      onRoll?.(home + x0, home + x, floor.clientHeight);
    }
    face();
    frame = requestAnimationFrame(loop);
  };
  const tick = () => {
    clearTimeout(timer);
    if (!visible) return;
    face();
    timer = window.setTimeout(tick, 1000 - (Date.now() % 1000));
  };
  const run = () => {
    cancelAnimationFrame(frame);
    frame = 0;
    clearTimeout(timer);
    if (!visible) return;
    if (still) tick();
    else {
      last = performance.now();
      frame = requestAnimationFrame(loop);
    }
  };

  // The pointer sets where the dial rolls to: its x over the floor, kept on the floor.
  const aim = (e: PointerEvent) => {
    const f = floor.getBoundingClientRect();
    target = Math.max(-lim, Math.min(lim, e.clientX - f.left - home));
  };
  if (!still) {
    floor.addEventListener('pointermove', (e) => {
      if (e.pointerType !== 'touch' || e.buttons) aim(e);
    });
    floor.addEventListener('pointerdown', aim);
  }

  face();
  new ResizeObserver(() => {
    measure();
    if (!still) {
      x = Math.max(-lim, Math.min(lim, x));
      place();
    }
  }).observe(floor);
  new IntersectionObserver(([e]) => {
    visible = !!e?.isIntersecting;
    if (visible) measure();
    run();
  }).observe(floor);
}
