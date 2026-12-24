// The Ronsole on the mat (components/Handheld.astro) plays its tour for as long as it is pointed at, from the start each time,
// and in the hand for as long as it is held (held.ts). With reduced motion its screen shows a still picture.
import { isStill } from '../world/bodies';
import { time } from '../tokens';

export interface Tour {
  set(on: boolean): void;
  /** As this other one is: its cartridge in, and as far into the tour. */
  from(other: HTMLElement): void;
}
export function tour(it: HTMLElement): Tour {
  const film = it.querySelector('video')!;
  const still = isStill();
  let timer = 0;
  /** Taken over from the other: where in the tour it was. */
  let at = -1;
  return {
    set(on) {
      if (on === it.hasAttribute('data-on') && at < 0) return;
      // Its cartridge is seen to go in.
      if (on) void it.offsetWidth;
      it.toggleAttribute('data-on', on);
      if (still) return;
      clearTimeout(timer);
      const t = at;
      at = -1;
      const run = (): void => {
        if (!on) return film.pause();
        film.currentTime = Math.max(0, t);
        void film.play().catch(() => {});
      };
      if (t > 0) run();
      else timer = window.setTimeout(run, time(on ? '--cart-in' : '--dur-base'));
    },
    from(other) {
      const on = other.hasAttribute('data-on');
      it.toggleAttribute('data-on', on);
      at = on ? other.querySelector('video')!.currentTime : -1;
    },
  };
}

export function startPlayer(piece: HTMLElement): void {
  const { set } = tour(piece.querySelector<HTMLElement>('[data-player]')!);
  const root = document.documentElement;
  const film = piece.querySelector('video')!;
  piece.addEventListener('pointerenter', (e) => e.pointerType === 'mouse' && set(true));
  piece.addEventListener('pointerleave', (e) => e.pointerType === 'mouse' && !piece.matches(':focus-visible') && set(false));
  piece.addEventListener('focus', () => piece.matches(':focus-visible') && set(true));
  piece.addEventListener('blur', () => piece.matches(':hover') || set(false));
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
      if (!isStill()) film.preload = 'auto';
      art();
    } else set(false);
  };
  new MutationObserver(view).observe(root, { attributes: true, attributeFilter: ['data-view'] });
  view();
}
