// A mouse wheel moves the page in steps; here each step is taken up and spent smoothly, so the page moves like the heavy
// thing it is (the desk backs out of it). Only for a wheel with notches: trackpads and fingers are smooth already and stay
// the browser's, as do the keys, the Lab (its own bench), anything open over the page, and boxes that scroll
// themselves. Off with reduced motion.
const TAU = 0.13;

export function glide(): void {
  const root = document.documentElement;
  if (root.dataset.motion === 'still') return;
  let at = 0;
  let to = 0;
  let raf = 0;
  let last = 0;
  const stop = (): void => {
    cancelAnimationFrame(raf);
    raf = 0;
  };
  const step = (now: number): void => {
    // Moved by something else (a key, a link, the door): that has it.
    if (Math.abs(scrollY - at) > 2) return stop();
    at += (to - at) * (1 - Math.exp(-Math.min(0.05, (now - last) / 1000) / TAU));
    last = now;
    const there = Math.abs(to - at) < 0.4;
    if (there) at = to;
    scrollTo({ top: at, behavior: 'instant' });
    if (there) return stop();
    at = Math.abs(scrollY - at) > 1 ? scrollY : at;
    raf = requestAnimationFrame(step);
  };
  const boxed = (e: WheelEvent): boolean =>
    e.composedPath().some((n) => {
      if (!(n instanceof HTMLElement) || n === document.body || n === root) return false;
      return n.scrollHeight > n.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(n).overflowY);
    });
  const notched = (e: WheelEvent): boolean => {
    const w = (e as WheelEvent & { wheelDeltaY?: number }).wheelDeltaY;
    return e.deltaMode === 1 || (!!w && Math.abs(w) >= 120 && w % 120 === 0);
  };
  addEventListener(
    'wheel',
    (e) => {
      if (e.defaultPrevented || e.ctrlKey || e.shiftKey || !e.deltaY || !notched(e)) return stop();
      if (root.dataset.view === 'lab' || 'door' in root.dataset || document.querySelector('dialog[open]') || getComputedStyle(root).overflowY === 'hidden' || boxed(e)) return stop();
      e.preventDefault();
      const most = root.scrollHeight - innerHeight;
      if (!raf) {
        at = to = scrollY;
        last = performance.now();
      }
      to = Math.min(most, Math.max(0, to + e.deltaY * (e.deltaMode === 1 ? 33 : 1)));
      raf ||= requestAnimationFrame(step);
    },
    { passive: false },
  );
}
