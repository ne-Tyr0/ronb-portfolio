// Weight (DESIGN.md "Heavy"): what a push feels like, the same for every arm and every button on the site. The owner:
// "for the entire site I want the visitors to feel the weight as the rod pushed the buttons". So a button is a heavy
// cap on a thick spring. The rod meets it and the load comes on before anything moves; it goes in slowly against the
// spring; near the end it gives way and drops home, and the blow goes through the bar and the page. The arm sags under
// the load and springs up when it goes. A section's button stays down while you are in that section; the one before it
// is thrown back out.
import { BUTTON } from './strip/hardware';
import { easing, time } from './tokens';

const clamp01 = (v: number): number => Math.min(1, Math.max(0, v));
const smooth = (t: number): number => t * t * (3 - 2 * t);
const still = (): boolean => document.documentElement.dataset.motion === 'still' || matchMedia('(prefers-reduced-motion: reduce)').matches;

/** A push from first touch to home, s. */
export const PUSH = 0.82;
/** Where in the push the load is on, and where the button gives way (shares of PUSH), and how far in it is by then. */
const LOADED = 0.24;
const GIVES = 0.82;
const TAKEN = 0.07;
const STRAINED = 0.62;
/** How far in the button is, 0 to 1, t (0 to 1) into the push. */
export const resist = (t: number): number => {
  const x = clamp01(t);
  if (x < LOADED) return TAKEN * smooth(x / LOADED);
  if (x < GIVES) return TAKEN + (STRAINED - TAKEN) * smooth((x - LOADED) / (GIVES - LOADED));
  return STRAINED + (1 - STRAINED) * ((x - GIVES) / (1 - GIVES)) ** 2;
};
/** How hard the button pushes back on the arm then, 0 to 1: on early, hardest just before it gives, and then gone. */
export const load = (t: number): number => {
  const x = clamp01(t);
  if (x < LOADED) return 0.6 * smooth(x / LOADED);
  if (x < GIVES) return 0.6 + 0.4 * ((x - LOADED) / (GIVES - LOADED));
  return 1 - 0.75 * smooth((x - GIVES) / (1 - GIVES));
};

/** A blow through the page: the bar jumps the way it was hit (up), the view under it a little after and less. A
 *  phone that can, taps the finger too. */
export function thud(): void {
  if (still()) return;
  const jolt = time('--thud');
  const hit = (el: Element | null, px: number, delay: number): void => {
    el?.animate(
      [0, -1, 0.55, -0.28, 0.12, 0].map((k, i) => ({ translate: `0 ${(k * px).toFixed(2)}px`, offset: [0, 0.12, 0.34, 0.56, 0.78, 1][i] })),
      { duration: jolt, delay, easing: 'ease-out' },
    );
  };
  hit(document.querySelector('[data-dbar]'), 4, 0);
  hit(document.getElementById(document.documentElement.dataset.view ?? 'top'), 3, 20);
  if (matchMedia('(pointer: coarse)').matches) navigator.vibrate?.(18);
}

/** A button's cap on its spring: the rod holds it, or it goes to where it rests (down, for the section you are in). */
export interface Cap {
  /** How far in it is, in the drawing's units. */
  readonly depth: number;
  /** The rod has it, this far in. */
  hold(d: number): void;
  /** The rod lets it go: the spring has it. */
  free(): void;
}
const caps = new WeakMap<SVGSVGElement, Cap>();
/** The cap in a button's drawing. */
export function cap(svg: SVGSVGElement): Cap {
  const known = caps.get(svg);
  if (known) return known;
  const barrel = svg.querySelector<SVGGElement>('[data-barrel]');
  const spring = svg.querySelector<SVGGElement>('[data-spring]');
  const link = svg.closest<HTMLElement>('[data-sec]');
  const { nut, coil, latch } = BUTTON;
  let depth = 0;
  let held = false;
  let raf = 0;
  const set = (d: number): void => {
    depth = d;
    barrel?.setAttribute('transform', `translate(0 ${(-d).toFixed(2)})`);
    // The spring, squeezed between the housing and the cap.
    const k = (coil - d) / coil;
    spring?.setAttribute('transform', `translate(0 ${(nut * (1 - k)).toFixed(2)}) scale(1 ${k.toFixed(3)})`);
  };
  /** Thrown to where it rests: past it a little, and back. */
  const rest = (): void => {
    cancelAnimationFrame(raf);
    const to = link?.hasAttribute('data-on') ? latch : 0;
    const from = depth;
    const ms = time('--cap-spring');
    if (Math.abs(from - to) < 0.05 || ms <= 0 || still()) return set(to);
    const ease = easing('--ease-out');
    const t0 = performance.now();
    const step = (now: number): void => {
      const t = Math.min(1, (now - t0) / ms);
      set(to + (from - to) * (1 - ease(t)) * Math.cos(t * Math.PI * 2.2));
      if (t < 1) raf = requestAnimationFrame(step);
      else set(to);
    };
    raf = requestAnimationFrame(step);
  };
  if (link) new MutationObserver(() => held || rest()).observe(link, { attributes: true, attributeFilter: ['data-on'] });
  const c: Cap = {
    get depth() {
      return depth;
    },
    hold(d) {
      cancelAnimationFrame(raf);
      held = true;
      set(d);
    },
    free() {
      if (!held) return;
      held = false;
      rest();
    },
  };
  caps.set(svg, c);
  if (link?.hasAttribute('data-on')) set(latch);
  return c;
}
