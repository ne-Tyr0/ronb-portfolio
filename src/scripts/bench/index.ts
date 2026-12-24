// The Lab bench (components/Lab.astro): the whole screen under the bar, a mat you move about to look. Drag it
// (it glides on a little when let go), or the wheel and the trackpad move it every way, or the arrow keys; a link on it
// that takes focus is brought into view. The pieces are things on a table (src/scripts/world/bodies.ts): they slide, knock
// each other and turn back until their words read; a click opens a piece's window. The page itself never scrolls.
import { World, nums } from '../world/bodies';
import { openWindow } from '../world/windows';
import { startPlayer } from './player';

/** Circles to fill a box with. */
const fill = (w: number, h: number): [number, number, number][] => {
  const r = Math.min(w, h) / 4;
  const nx = Math.max(2, Math.round(w / (2 * r)));
  const ny = Math.max(2, Math.round(h / (2 * r)));
  return Array.from({ length: nx * ny }, (_, i) => [-w / 2 + r + ((i % nx) * (w - 2 * r)) / (nx - 1), -h / 2 + r + (Math.floor(i / nx) * (h - 2 * r)) / (ny - 1), r]);
};
/** Upright and not wide, the console lies over the title, not beside it (Lab.astro data-small). */
const tall = (): boolean => innerWidth < 900 && innerHeight >= 600;
function lay(mat: HTMLElement): void {
  let front = 1;
  const console = mat.querySelector<HTMLElement>('[data-plays]')!;
  const plays = startPlayer(console);
  const table = new World(mat, {
    g: 0,
    took: (b) => void (b.el.style.zIndex = String(++front)),
    click: (b) => void ((b.el === console && plays()) || openWindow(b.el.dataset.piece!, b.el)),
  });
  table.w = mat.offsetWidth;
  table.floor = mat.offsetHeight;
  // Its title stays clear.
  const t = mat.querySelector<HTMLElement>('[data-keep]')!;
  table.solids = [{ x0: t.offsetLeft + 60, y0: t.offsetTop + 20, x1: t.offsetLeft + t.offsetWidth - 60, y1: t.offsetTop + t.offsetHeight - 10 }];
  for (const el of mat.querySelectorAll<HTMLElement>('[data-piece]')) {
    const [w, h] = nums(el.dataset.size) as [number, number];
    const [px, py, deg] = nums(el.dataset.rest) as [number, number, number];
    const [x, y] = tall() && el.dataset.small ? (nums(el.dataset.small) as [number, number]) : [px, py];
    const a = (deg * Math.PI) / 180;
    Object.assign(table.add(el, fill(w, h), [w, h]), { x, y, a, home: { x, y, a, k: 0, turn: 16 } });
  }
  table.draw();
}
const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));
const still = (): boolean => document.documentElement.dataset.motion === 'still' || matchMedia('(prefers-reduced-motion: reduce)').matches;

export function startBench(bench: HTMLElement): void {
  const world = bench.querySelector<HTMLElement>('[data-world]')!;
  const WW = Number(bench.dataset.worldW);
  const WH = Number(bench.dataset.worldH);

  // The view: the mat's offset in the bench, and its scale (smaller on a phone, so more of it shows).
  let W = 0;
  let H = 0;
  let k = 1;
  let tx = 0;
  let ty = 0;
  const PAD = 160;
  const place = (): void => void (world.style.transform = `translate(${tx}px, ${ty}px) scale(${k})`);
  const bound = (): void => {
    tx = clamp(tx, Math.min(PAD, W - WW * k - PAD), PAD);
    ty = clamp(ty, Math.min(PAD, H - WH * k - PAD), PAD);
  };
  const moveBy = (dx: number, dy: number): void => {
    tx += dx;
    ty += dy;
    bound();
    place();
  };

  function measure(): void {
    // Out of sight (another view behind the door): nothing to fit; back in sight, the mat starts again at its middle.
    if (!bench.clientWidth) return void (W = 0);
    const fresh = !W;
    const keep = fresh ? [WW / 2, WH / 2] : [(W / 2 - tx) / k, (H / 2 - ty) / k];
    W = bench.clientWidth;
    H = bench.clientHeight;
    k = W < 600 || H < 440 ? 0.72 : 1;
    // The first look has the console in it: clear of what hangs from the bar, or its far side in view.
    const c = world.querySelector<HTMLElement>('[data-plays]');
    if (fresh && c) {
      const [cw, ch] = nums(c.dataset.size) as [number, number];
      if (tall()) keep[1] = Math.min(keep[1]!, nums(c.dataset.small)[1]! - ch / 2 + (H / 2 - (W < 600 ? 42 : 64)) / k);
      else keep[0] = Math.max(keep[0]!, nums(c.dataset.rest)[0]! + cw / 2 + 24 - W / 2 / k);
    }
    tx = W / 2 - keep[0]! * k;
    ty = H / 2 - keep[1]! * k;
    bound();
    place();
  }

  // Dragging the mat, and its glide when let go.
  let drag: { id: number; x0: number; y0: number; t0: [number, number]; moved: boolean; trail: [number, number, number][] } | null = null;
  let swallow = false;
  let glide = 0;
  const stopGlide = (): void => cancelAnimationFrame(glide);
  bench.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    stopGlide();
    if ((e.target as Element).closest('[data-piece]')) return;
    drag = { id: e.pointerId, x0: e.clientX, y0: e.clientY, t0: [tx, ty], moved: false, trail: [] };
  });
  bench.addEventListener('pointermove', (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const dx = e.clientX - drag.x0;
    const dy = e.clientY - drag.y0;
    if (!drag.moved && Math.hypot(dx, dy) > 6) {
      drag.moved = true;
      bench.setPointerCapture(e.pointerId);
      bench.toggleAttribute('data-drag', true);
    }
    if (!drag.moved) return;
    tx = drag.t0[0] + dx;
    ty = drag.t0[1] + dy;
    bound();
    place();
    drag.trail.push([e.timeStamp, e.clientX, e.clientY]);
    if (drag.trail.length > 8) drag.trail.shift();
  });
  const release = (e: PointerEvent): void => {
    if (!drag || e.pointerId !== drag.id) return;
    const d = drag;
    drag = null;
    bench.removeAttribute('data-drag');
    if (!d.moved) return;
    // A drag that ends on the name's link is not a click on it.
    swallow = true;
    setTimeout(() => (swallow = false), 0);
    const recent = d.trail.filter(([t]) => e.timeStamp - t < 90);
    if (still() || recent.length < 2) return;
    const a = recent[0]!;
    const b = recent[recent.length - 1]!;
    const dt = Math.max(1, b[0] - a[0]);
    // A flick glides on, but never faster than a hand could throw it (px/ms).
    const sp = Math.hypot(b[1] - a[1], b[2] - a[2]) / dt;
    const cap = sp > 1.6 ? 1.6 / sp : 1;
    let vx = ((b[1] - a[1]) / dt) * cap;
    let vy = ((b[2] - a[2]) / dt) * cap;
    let last = performance.now();
    const step = (t: number): void => {
      const ms = t - last;
      last = t;
      moveBy(vx * ms, vy * ms);
      const f = 0.94 ** (ms / 16);
      vx *= f;
      vy *= f;
      if (Math.hypot(vx, vy) > 0.02) glide = requestAnimationFrame(step);
    };
    glide = requestAnimationFrame(step);
  };
  bench.addEventListener('pointerup', release);
  bench.addEventListener('pointercancel', release);
  bench.addEventListener(
    'click',
    (e) => {
      if (!swallow) return;
      e.stopPropagation();
      e.preventDefault();
      swallow = false;
    },
    true,
  );

  // The wheel and the trackpad move the mat, every way; a pinch stays the browser's.
  bench.addEventListener(
    'wheel',
    (e) => {
      if (e.ctrlKey) return;
      e.preventDefault();
      stopGlide();
      const m = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? H : 1;
      moveBy(-e.deltaX * m, -e.deltaY * m);
    },
    { passive: false },
  );

  // The keyboard: the arrows move the mat; whatever on it takes focus comes into view.
  bench.addEventListener('focusin', (e) => {
    const el = e.target as HTMLElement;
    if (el === bench) return;
    const r = el.getBoundingClientRect();
    const b = bench.getBoundingClientRect();
    const dx = r.left < b.left + 32 ? b.left + 32 - r.left : r.right > b.right - 32 ? b.right - 32 - r.right : 0;
    const dy = r.top < b.top + 32 ? b.top + 32 - r.top : r.bottom > b.bottom - 32 ? b.bottom - 32 - r.bottom : 0;
    moveBy(dx, dy);
  });
  bench.addEventListener('keydown', (e) => {
    if (e.target !== bench) return;
    const d = { ArrowLeft: [1, 0], ArrowRight: [-1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[e.key];
    if (!d) return;
    e.preventDefault();
    moveBy(d[0]! * 90, d[1]! * 90);
  });

  new ResizeObserver(() => measure()).observe(bench);
  measure();
  lay(world);
}
