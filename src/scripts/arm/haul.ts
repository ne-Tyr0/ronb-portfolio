// The panel the arm hauls up from under the floor (src/components/Haul.astro): its plate and lug, drawn in the site's pen
// at its size; where its lug hangs; and where the page's scroll wants it. The arm does the hauling (rig.ts, Hoist).
import { Pen, rect, type Pt } from '../pen';
import { px } from '../tokens';
import { thud } from '../weight';
import { LUG } from './parts';
import { GRAB } from './pose';
import type { Arm, Geometry } from './rig';
import { UNIT } from './unit';

/** The least room between what hangs from the header and the lug, for the arm holding it, u. */
const HEAD = 1.42;
/** The scroll that starts it and the scroll that has it up, as shares of the runway. */
const FROM = 0.04;
const TO = 0.8;

export interface Haul {
  measure(g: Geometry): void;
  /** Put the panel where the arm has it. */
  place(): void;
  /** Where the page's scroll wants it. now: there at once. */
  sync(now?: boolean): void;
}

export function startHaul(root: HTMLElement, arm: Arm, wake: () => void, still: boolean): Haul | null {
  const panel = root.querySelector<HTMLElement>('[data-haul]');
  const plate = panel?.querySelector<SVGSVGElement>('[data-haul-plate]');
  const inner = panel?.querySelector<HTMLElement>('[data-haul-in]');
  const run = root.closest<HTMLElement>('[data-run]');
  if (!panel || !plate || !inner || !run) return null;
  let u = 1;
  let at = NaN;
  const wants = (): number => {
    const room = run.offsetHeight - root.offsetHeight;
    const p = room > 0 ? scrollY / room : 0;
    const k = Math.min(1, Math.max(0, (p - FROM) / (TO - FROM)));
    return k * k * (3 - 2 * k);
  };
  const home = (): boolean => (document.documentElement.dataset.view ?? 'top') === 'top';
  const h: Haul = {
    measure(g) {
      u = g.u;
      const left = panel.offsetLeft;
      const low = g.ceil + HEAD * u;
      // On a phone it is as wide as the screen, so up it stops under the arm's mount; elsewhere the mount stands in front.
      const under = g.w < UNIT.narrow ? g.j0.y + 1.09 * u : 0;
      const w = panel.offsetWidth;
      // The lug: a little left of the middle, or further out, where the arm can lift it higher.
      const xs = [3.4, 3.8, 4.2, 4.6, 5, 3, 2.6, 2.2].map((v) => g.j0.x + v * u).filter((v) => v > left + 0.6 * u && v < left + w - 0.6 * u);
      const hoist = (top: number): number => arm.setHoist(xs.length ? xs : [left + w / 2], left, left + w, g.bench - GRAB * u, top);
      // As high as the arm can take it, what is on it fits what shows; with less on it, it stops lower.
      hoist(low);
      const most = g.h - Math.max(arm.hoistTop + LUG.foot * u, under);
      inner.style.setProperty('--haul-most', `${Math.floor(most)}px`);
      const tall = inner.offsetHeight;
      const x = hoist(Math.max(arm.hoistTop, g.h - tall - LUG.foot * u));
      panel.style.setProperty('--lug-x', `${Math.round(x - left)}px`);
      draw(plate, w, tall, x - left, u);
      panel.dataset.ready = '';
      at = NaN;
      h.sync(still || !home());
      h.place();
    },
    place() {
      const y = Math.round((arm.hoistY + LUG.foot * u) * 10) / 10;
      if (y === at) return;
      at = y;
      panel.style.transform = `translate3d(0,${y}px,0)`;
      panel.toggleAttribute('data-off-floor', y < root.offsetHeight - 2);
    },
    sync(now = false) {
      arm.hoistTo(home() ? wants() : 0, now);
      if (now) h.place();
      wake();
    },
  };
  arm.onLatch = () => thud();
  addEventListener('scroll', () => home() && h.sync(still), { passive: true });
  // Left through the door, it is back under the floor for the next visit.
  new MutationObserver(() => home() || h.sync(true)).observe(document.documentElement, { attributes: true, attributeFilter: ['data-view'] });
  // The keyboard on the panel, down: the page goes to where it is up.
  panel.addEventListener('focusin', () => {
    if (wants() < 1) scrollTo({ top: run.offsetHeight - root.offsetHeight, behavior: 'instant' });
  });
  return h;
}

/** The plate, w by h px, with its lug at x: a hazard stripe under its top edge, a bolt in each corner. */
function draw(svg: SVGSVGElement, w: number, h: number, x: number, u: number): void {
  const p = new Pen(911, 'haul', { w: px('--arm-ink-w'), amp: px('--arm-wobble'), step: 12 });
  const c = Math.min(22, u * 0.2);
  const low = h + 40;
  const face: Pt[] = [[c, 0], [w - c, 0], [w, c], [w, low], [0, low], [0, c]];
  const { neck, cap, capY0, capY1, foot } = LUG;
  const up = (y: number): number => (y - foot) * u;
  const s = Math.min(16, u * 0.12);
  const r = Math.max(2.6, u * 0.028);
  const flange: Pt[] = [[x - 0.5 * u, 0], [x - 0.4 * u, -0.09 * u], [x + 0.4 * u, -0.09 * u], [x + 0.5 * u, 0]];
  const lug =
    p.part(rect(x - neck * u, up(capY1), x + neck * u, 0), 1.2, 1.6) +
    p.hatch(rect(x + neck * u * 0.3, up(capY1), x + neck * u, 0)) +
    p.part([[x - cap * u, up(capY1)], [x - cap * u, up(capY0) + 0.03 * u], [x - cap * u * 0.82, up(capY0)], [x + cap * u * 0.82, up(capY0)], [x + cap * u, up(capY0) + 0.03 * u], [x + cap * u, up(capY1)]], 1.3, 1.8) +
    p.part(flange, 1.2);
  svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
  svg.innerHTML =
    lug +
    p.cover(face, 'p-raised') +
    p.bands(rect(c * 1.6, s, w - c * 1.6, s * 1.9), s * 2.6) +
    p.line([[0, low], [0, c], [c, 0], [w - c, 0], [w, c], [w, low]], 1.7) +
    [[c * 1.1, c * 1.9], [w - c * 1.1, c * 1.9]].map(([bx, by]) => p.disc(bx!, by!, r, 0.9, 0)).join('');
}
