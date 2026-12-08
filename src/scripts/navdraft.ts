// Navigation drafts (not shipped until one is picked): what every draft shares.
// track(): where the page is against the hero, so the bar never slices it.
//   data-over      the hero still fills the bar's strip: stay clear, in the hero's colours
//   data-scrolled  the page has moved at all
//   data-hidden    scrolling down past the hero's top: the bar steps out of the way; any scroll up brings it back.
//                  Not while its menu is open, focus is in it, or a link is travelling (html[data-travel]).
// sections(): which of the five sections crosses a line 40% down the screen, and how far through it you are.
import { sections as list } from '../data/sections';

export function track(root: HTMLElement, opts: { headroom?: boolean } = {}) {
  const hero = document.querySelector<HTMLElement>('section[data-hero]');
  const strip = () => (root.querySelector<HTMLElement>('[data-strip]') ?? root).offsetHeight;
  let io: IntersectionObserver | undefined;
  const watch = () => {
    io?.disconnect();
    if (!hero) return root.removeAttribute('data-over');
    io = new IntersectionObserver(([e]) => root.toggleAttribute('data-over', !!e?.isIntersecting), {
      rootMargin: `${-strip()}px 0px 0px 0px`,
    });
    io.observe(hero);
  };
  watch();
  addEventListener('resize', watch);

  let last = scrollY;
  const onScroll = () => {
    const y = scrollY;
    root.toggleAttribute('data-scrolled', y > 0);
    if (!opts.headroom) return;
    if (y <= strip()) root.removeAttribute('data-hidden');
    else if (Math.abs(y - last) > 8) {
      const busy =
        root.hasAttribute('data-menu') ||
        document.documentElement.hasAttribute('data-travel') ||
        !!root.querySelector(':focus-visible');
      root.toggleAttribute('data-hidden', y > last && !busy);
    } else return;
    last = y;
  };
  addEventListener('scroll', onScroll, { passive: true });
  onScroll();
  // Keyboard users never lose the bar: focus inside brings it back.
  root.addEventListener('focusin', () => root.removeAttribute('data-hidden'));
}

type Current = { id?: string; index: number; progress: number };

export function sections(fn: (c: Current) => void) {
  const els = list.map((s) => document.getElementById(s.id)).filter((e): e is HTMLElement => !!e);
  let raf = 0;
  const read = () => {
    raf = 0;
    const line = innerHeight * 0.4;
    const i = els.findIndex((el) => {
      const r = el.getBoundingClientRect();
      return r.top <= line && r.bottom > line;
    });
    const el = els[i];
    if (!el) return fn({ index: -1, progress: 0 });
    const r = el.getBoundingClientRect();
    fn({ id: el.id, index: i, progress: Math.min(Math.max((line - r.top) / r.height, 0), 1) });
  };
  const ask = () => (raf ||= requestAnimationFrame(read));
  addEventListener('scroll', ask, { passive: true });
  addEventListener('resize', ask);
  read();
}

// Links that point at sections get aria-current="location" while that section is the current one.
export function mark(root: HTMLElement, id?: string) {
  root.querySelectorAll<HTMLAnchorElement>('[data-sec]').forEach((a) => {
    if (a.dataset.sec === id) a.setAttribute('aria-current', 'location');
    else a.removeAttribute('aria-current');
  });
}
