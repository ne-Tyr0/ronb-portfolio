// The letters answer the pointer (DESIGN.md "Old screen"): the one it touches drops its shape, runs through others cut the
// same way, slower and slower, as a worn display hunts for its character, and lands back on its own. Each letter on its
// own, so a sweep across the name leaves a wave behind it. A tap does the same. Each step tells the page ('letter').
import { GLYPHS, NOISE } from '../lib/glyphs';

/** How many shapes a letter runs through, and how long the first and the last one stay, ms. */
const STEPS = 9;
const FIRST = 38;
const LAST = 120;

const busy = new WeakSet<SVGSVGElement>();
export function scramble(svg: SVGSVGElement, steps = STEPS): void {
  const own = svg.dataset.letter as keyof typeof GLYPHS | undefined;
  const path = svg.querySelector('path');
  if (!own || !path || busy.has(svg) || document.documentElement.dataset.motion === 'still') return;
  busy.add(svg);
  svg.dataset.live = '';
  let i = 0;
  let was = -1;
  const next = (): void => {
    svg.dispatchEvent(new CustomEvent('letter', { bubbles: true }));
    if (i === steps) {
      svg.setAttribute('viewBox', `0 0 ${GLYPHS[own][0]} 100`);
      path.setAttribute('d', GLYPHS[own][1]);
      delete svg.dataset.live;
      busy.delete(svg);
      return;
    }
    let n = Math.floor(Math.random() * (NOISE.length - 1));
    if (n >= was) n++;
    was = n;
    const [w, d] = NOISE[n % NOISE.length]!;
    // In the letter's own cell, so its neighbours never move.
    svg.setAttribute('viewBox', `0 0 ${w} 100`);
    path.setAttribute('d', d);
    const k = i++ / (steps - 1);
    setTimeout(next, FIRST + (LAST - FIRST) * k * k);
  };
  next();
}

/** Every live letter in the page. */
export function startLetters(): void {
  const all = [...document.querySelectorAll<SVGSVGElement>('svg[data-letter]')];
  for (const svg of all) {
    svg.addEventListener('pointerenter', () => scramble(svg));
    svg.addEventListener('pointerdown', () => scramble(svg));
  }
  // Once, left to right, as the page is first seen: they are there to be touched.
  const name = all.filter((s) => s.closest('h1'));
  const run = (): void => name.forEach((s, i) => setTimeout(() => scramble(s, 5 + i), 250 + i * 70));
  if (document.documentElement.dataset.intro === 'play') document.addEventListener('intro-end', run, { once: true });
  else run();
}
