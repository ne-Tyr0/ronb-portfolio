// Abante Minds' phone (src/components/Phone.astro): the film on its screen, and the app over it to try. Pressed, or by the
// button beside it, the app comes up and the film waits; its own X puts it away and the film goes on.
import { isStill } from './bodies';

/** The film in a window goes on, unless the app is over it. */
export function play(win: HTMLElement): void {
  const v = win.querySelector('video');
  if (v?.paused && !('app' in win.dataset) && !isStill()) void v.play().catch(() => {});
}

export function startPhone(win: HTMLElement): void {
  const phone = win.querySelector<HTMLElement>('[data-phone]')!;
  const app = phone.querySelector<HTMLElement>('[data-quiz]')!;
  const cover = phone.querySelector<HTMLElement>('[data-try]')!;
  const beside = win.querySelector<HTMLElement>('[data-turn]')!;
  const words = [beside.textContent!, beside.dataset.turn!];
  const turn = (on: boolean): void => {
    win.toggleAttribute('data-app', on);
    app.inert = !on;
    cover.inert = on;
    beside.textContent = words[on ? 1 : 0]!;
    // It fills the window on a phone, from the top of it.
    win.querySelector('.in')!.scrollTop = 0;
    if (on) {
      phone.querySelector('video')!.pause();
      app.focus({ preventScroll: true });
    } else {
      play(win);
      beside.focus({ preventScroll: true });
    }
    win.dispatchEvent(new Event('turn'));
  };
  cover.addEventListener('click', () => turn(true));
  beside.addEventListener('click', () => turn(!('app' in win.dataset)));
  phone.querySelector('[data-back]')!.addEventListener('click', () => turn(false));
  phone.addEventListener('pointerenter', () => play(win));
}
