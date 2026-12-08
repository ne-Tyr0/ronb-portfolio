// Fast travel: an in-page link scrolls quickly to its place instead of jumping there ("I don't want to
// teleport"). A trip of a screen or less takes --dur-travel; longer trips take longer, by the square root of
// the screens crossed, up to --dur-travel-max, on --ease-in-out: a quick start, a rush, a settle. Any wheel,
// touch, key or press stops it where it is. Reduced motion sets both durations to 0, and links jump as before.
// On arrival the link's own navigation runs (the address, :target, where Tab goes next) from where the page
// already is, so nothing moves. html[data-travel] marks a trip, so bars that step away on scroll stay put.
import { easing, time } from './tokens';

export function travel(when: () => boolean = () => true) {
  const ease = easing('--ease-in-out');
  const root = document.documentElement;
  const page = () => location.origin + location.pathname + location.search;
  // Where the browser would put the target: its top under the page's scroll padding and its own margin.
  const place = (el: HTMLElement | null) => {
    if (!el) return 0;
    const pad = parseFloat(getComputedStyle(root).scrollPaddingBlockStart) || 0;
    const margin = parseFloat(getComputedStyle(el).scrollMarginBlockStart) || 0;
    const y = el.getBoundingClientRect().top + scrollY - pad - margin;
    return Math.min(Math.max(y, 0), root.scrollHeight - innerHeight);
  };

  let frame = 0;
  const inputs = ['wheel', 'touchstart', 'keydown', 'pointerdown'] as const;
  const stop = () => {
    cancelAnimationFrame(frame);
    frame = 0;
    inputs.forEach((t) => removeEventListener(t, stop));
    // A trip's last scroll event comes a frame after its last step: keep the mark until it has passed.
    requestAnimationFrame(() => frame || delete root.dataset.travel);
  };

  document.addEventListener('click', (e) => {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || !when()) return;
    const a = e.target instanceof Element ? e.target.closest('a') : null;
    if (!a || !a.href.includes('#')) return;
    const url = new URL(a.href);
    if (url.origin + url.pathname + url.search !== page()) return;
    const id = decodeURIComponent(url.hash.slice(1));
    const target = id ? document.getElementById(id) : null;
    if (id && !target) return;

    const from = scrollY;
    const screens = Math.abs(place(target) - from) / innerHeight;
    const dur = Math.min(time('--dur-travel-max'), time('--dur-travel') * Math.sqrt(Math.max(1, screens)));
    if (!dur || screens * innerHeight < 1) return; // reduced motion, or already there: the link's own jump

    e.preventDefault();
    stop();
    inputs.forEach((t) => addEventListener(t, stop, { passive: true }));
    root.dataset.travel = '';
    const start = performance.now();
    const step = (now: number) => {
      const p = Math.min(Math.max((now - start) / dur, 0), 1);
      // Read the target every frame, so anything that shifts on the way is followed, not overshot.
      scrollTo({ top: from + (place(target) - from) * ease(p), behavior: 'instant' });
      if (p < 1) {
        frame = requestAnimationFrame(step);
        return;
      }
      stop();
      if (!url.hash) history.pushState(null, '', location.pathname + location.search);
      else if (location.hash !== url.hash) location.hash = url.hash;
    };
    frame = requestAnimationFrame(step);
  });
}
