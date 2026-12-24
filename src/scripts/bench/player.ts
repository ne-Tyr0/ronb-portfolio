// The Ronsole on the mat (components/Handheld.astro) plays its tour for as long as it is pointed at, from the start each time.
// By touch the first tap plays it and the second opens its window. With reduced motion its screen shows a still picture.
import { isStill } from '../world/bodies';
import { time } from '../tokens';

/** Returns what a click does first: true, and the click was only to play it. */
export function startPlayer(piece: HTMLElement): () => boolean {
  const it = piece.querySelector<HTMLElement>('[data-player]')!;
  const film = it.querySelector('video')!;
  const root = document.documentElement;
  const still = isStill();
  let timer = 0;
  let touch = false;
  const set = (on: boolean): void => {
    if (on === it.hasAttribute('data-on')) return;
    it.toggleAttribute('data-on', on);
    if (!on) delete it.dataset.tapped;
    if (still) return;
    clearTimeout(timer);
    timer = window.setTimeout(
      () => {
        if (!on) return film.pause();
        film.currentTime = 0;
        void film.play().catch(() => {});
      },
      time(on ? '--cart-in' : '--dur-base'),
    );
  };
  piece.addEventListener('pointerenter', (e) => e.pointerType === 'mouse' && set(true));
  piece.addEventListener('pointerleave', (e) => e.pointerType === 'mouse' && !piece.matches(':focus-visible') && set(false));
  piece.addEventListener('focus', () => piece.matches(':focus-visible') && set(true));
  piece.addEventListener('blur', () => piece.matches(':hover') || set(false));
  // Anywhere else tapped, it goes off.
  addEventListener('pointerdown', (e) => {
    touch = e.pointerType !== 'mouse';
    if (touch && !piece.contains(e.target as Node)) set(false);
  });
  // The drawings of its cartridges, set into the page itself so their parts can move.
  const art = (): void =>
    document.querySelectorAll<HTMLElement>('[data-art]').forEach((c) => {
      const from = c.dataset.art!;
      delete c.dataset.art;
      void fetch(from)
        .then((r) => (r.ok ? r.text() : Promise.reject(r.status)))
        .then((s) => void (c.innerHTML = s))
        .catch(() => (c.dataset.art = from)); // again, the next time the Lab opens
    });
  // The tour and the drawings are fetched as the Lab opens, so they are there when wanted; and it is off when the Lab is left.
  const view = (): void => {
    if (root.dataset.view === 'lab') {
      if (!still) film.preload = 'auto';
      art();
    } else set(false);
  };
  new MutationObserver(view).observe(root, { attributes: true, attributeFilter: ['data-view'] });
  view();
  return () => {
    if (!touch || 'tapped' in it.dataset) return false;
    set(true);
    it.dataset.tapped = '';
    return true;
  };
}
