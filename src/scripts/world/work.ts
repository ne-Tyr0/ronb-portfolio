// Work's icons (src/components/Work.astro): point at one and it acts out what its project does, once; click it and the
// project's window opens beside them. As the door opens on Work the first is open already.
import { isStill } from './bodies';
import { openWindow } from './windows';
import { time } from '../tokens';

export function startWork(work: HTMLElement): void {
  const icons = [...work.querySelectorAll<HTMLButtonElement>('[data-open]')];
  const root = document.documentElement;
  for (const b of icons) {
    const play = (): void => {
      if (isStill() || 'play' in b.dataset) return;
      b.dataset.play = '';
      setTimeout(() => delete b.dataset.play, time('--icon-play'));
    };
    b.addEventListener('pointerenter', (e) => e.pointerType === 'mouse' && play());
    b.addEventListener('focus', () => b.matches(':focus-visible') && play());
    b.addEventListener('click', () => openWindow(b.dataset.open!, b));
  }
  // Behind the shut door, so it is simply there; the focus stays with the page.
  const first = (): void => {
    if (root.dataset.view === 'work') openWindow(icons[0]!.dataset.open!, icons[0]!, { focus: false, quick: true });
  };
  new MutationObserver(first).observe(root, { attributes: true, attributeFilter: ['data-view'] });
  void document.fonts.ready.then(first);
}
