// From the page's marks (src/components/Thing.astro) to bodies.
import type { Pt } from '../pen';
import type { Body, World } from './bodies';

type Circle = [number, number, number];
export const nums = (s: string | undefined): number[] => (s ?? '').split(' ').map(Number);

/** Size a thing: its drawing, its name under it, and its body. */
export function shape(world: World, b: Body, k: number): void {
  const d = b.el.dataset;
  const [w, h] = nums(d.size) as [number, number];
  b.el.querySelector<SVGElement>('svg')!.style.scale = String(k);
  world.size(b, JSON.parse(d.body!) as Circle[], [w, h], k);
  b.el.style.setProperty('--hw', `${b.hw}px`);
  b.el.style.setProperty('--hh', `${b.hh}px`);
}
export const hookOf = (b: Body): Pt => {
  const [x, y] = nums(b.el.dataset.hook) as [number, number];
  return [x * b.k, y * b.k];
};
export function things(world: World): Body[] {
  return [...world.root.querySelectorAll<HTMLElement>('.thing')].map((el) => {
    const b = world.add(el, [], [0, 0]);
    shape(world, b, Number(el.dataset.k));
    return b;
  });
}
/** How big the things are on this screen. */
export const scaleOf = (w: number, h: number): number => Math.max(0.42, Math.min(1.25, Math.min(w / 1440, h / 900)));
