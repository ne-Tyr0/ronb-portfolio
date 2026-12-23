// Work's icons (src/components/Work.astro): point at one and it acts out what its project does until you leave; click it and the
// project's window opens beside them. As the door opens on Work the first is open already.
import { isStill } from './bodies';
import { openWindow } from './windows';

/** How much faster than it plays an icon goes back to rest. */
const HURRY = 3.2;

export function startWork(work: HTMLElement): void {
  const icons = [...work.querySelectorAll<HTMLButtonElement>('[data-open]')];
  const root = document.documentElement;
  for (const b of icons) {
    const moves = (): Animation[] => b.querySelector('svg')!.getAnimations({ subtree: true }).filter((a) => a instanceof CSSAnimation);
    const play = (): void => {
      if (isStill()) return;
      b.dataset.play = '';
      // Still on its way back: on again from there.
      for (const a of moves()) {
        a.effect!.updateTiming({ iterations: Infinity });
        a.updatePlaybackRate(1);
      }
    };
    /** Left: it does not see its turn out. From where it is it hurries on to the end, or back to the start, whichever is
     *  nearer; both are the icon at rest. */
    const rest = (): void => {
      if (!('play' in b.dataset) || b.matches(':focus-visible')) return;
      const all = moves();
      for (const a of all) {
        const { duration, progress } = a.effect!.getComputedTiming();
        const k = progress ?? 0;
        a.effect!.updateTiming({ iterations: 1 });
        a.currentTime = k * Number(duration);
        a.updatePlaybackRate(k < 0.5 ? -HURRY : HURRY);
      }
      void Promise.all(all.map((a) => a.finished)).then(
        () => all.every((a) => a.playState === 'finished') && delete b.dataset.play,
        () => {},
      );
    };
    b.addEventListener('pointerenter', (e) => e.pointerType === 'mouse' && play());
    b.addEventListener('pointerleave', rest);
    b.addEventListener('focus', () => b.matches(':focus-visible') && play());
    b.addEventListener('blur', () => b.matches(':hover') || rest());
    b.addEventListener('click', () => openWindow(b.dataset.open!, b));
  }
  // Behind the shut door, so it is simply there; the focus stays with the page.
  const first = (): void => {
    if (root.dataset.view === 'work') openWindow(icons[0]!.dataset.open!, icons[0]!, { focus: false, quick: true });
  };
  new MutationObserver(first).observe(root, { attributes: true, attributeFilter: ['data-view'] });
  void document.fonts.ready.then(first);
}
