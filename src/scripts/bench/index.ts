// The Lab bench (components/Lab.astro): the whole screen under the bar, a mat you move about to look. Drag it
// (it glides on a little when let go), or the wheel and the trackpad move it every way, or the arrow keys; a link on it
// that takes focus is brought into view. The pieces are things on a table (src/scripts/world/bodies.ts): they slide, knock
// each other and turn back until their words read; a click picks a piece up (held.ts). The page itself never scrolls.
import { World, nums, type Body } from '../world/bodies';
import { drawBench } from './draw';
import { startHand, type Hand } from './held';
import { startPlayer } from './player';

/** Circles to fill a box with. */
const fill = (w: number, h: number): [number, number, number][] => {
  const r = Math.min(w, h) / 4;
  const nx = Math.max(2, Math.round(w / (2 * r)));
  const ny = Math.max(2, Math.round(h / (2 * r)));
  return Array.from({ length: nx * ny }, (_, i) => [-w / 2 + r + ((i % nx) * (w - 2 * r)) / (nx - 1), -h / 2 + r + (Math.floor(i / nx) * (h - 2 * r)) / (ny - 1), r]);
};
/** The first look at the mat, for each shape of screen: what is in it, whole (Lab.astro has where the pieces lie in each), px
 *  of the mat. Beside the title where there is room for that; upright, the console over it and the logbook under; on a
 *  short phone without the logbook; on a phone's side without it too, and on a small one only the console. */
type Look = 'rest' | 'small' | 'short' | 'low' | 'lean';
const LOOKS: Record<Look, [x0: number, y0: number, x1: number, y1: number]> = {
  rest: [672, 625, 1960, 1284],
  small: [1070, 258, 1530, 1282],
  short: [1070, 258, 1530, 1012],
  low: [660, 684, 1955, 1128],
  lean: [1060, 684, 1955, 1128],
};
function lay(mat: HTMLElement, hand: Hand): (look: Look) => void {
  let front = 1;
  startPlayer(mat.querySelector<HTMLElement>('[data-plays]')!);
  const table = new World(mat, {
    g: 0,
    took: (b) => void (b.el.style.zIndex = String(++front)),
    click: (b) => hand.pick(b.el),
  });
  table.w = mat.offsetWidth;
  table.floor = mat.offsetHeight;
  // Its title stays clear.
  const t = mat.querySelector<HTMLElement>('[data-keep]')!;
  table.solids = [{ x0: t.offsetLeft + 60, y0: t.offsetTop + 20, x1: t.offsetLeft + t.offsetWidth - 60, y1: t.offsetTop + t.offsetHeight - 10 }];
  const all: [HTMLElement, Body][] = [];
  for (const el of mat.querySelectorAll<HTMLElement>('[data-piece]')) {
    const [w, h] = nums(el.dataset.size) as [number, number];
    all.push([el, table.add(el, fill(w, h), [w, h])]);
  }
  return (look) => {
    for (const [el, b] of all) {
      const [px, py, deg] = nums(el.dataset.rest) as [number, number, number];
      const [x, y] = nums(el.dataset[look] ?? `${px} ${py}`) as [number, number];
      const a = (deg * Math.PI) / 180;
      Object.assign(b, { x, y, a, vx: 0, vy: 0, w: 0, home: { x, y, a, k: 0, turn: 16 } });
    }
    table.draw();
  };
}
const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));
const still = (): boolean => document.documentElement.dataset.motion === 'still' || matchMedia('(prefers-reduced-motion: reduce)').matches;

export function startBench(bench: HTMLElement): void {
  const world = bench.querySelector<HTMLElement>('[data-world]')!;
  drawBench(bench);
  const hand = startHand(bench.querySelector<HTMLElement>('[data-hand]')!, world);
  const put = lay(world, hand);
  const WW = Number(bench.dataset.worldW);
  const WH = Number(bench.dataset.worldH);

  // The view: the mat's offset in the bench, and its scale (smaller on a phone, so more of it shows).
  let W = 0;
  let H = 0;
  let k = 1;
  let tx = 0;
  let ty = 0;
  const PAD = 160;
  const GAP = 14; // px: the least room round the first look
  /** The mat has been moved about: where it was looked at stays. Till then it is the first look, whatever the screen. */
  let moved = false;
  let look: Look | '' = '';
  const strip = document.querySelector<HTMLElement>('[data-strip="bar"]');
  /** How far the bar's hardware hangs over the mat. */
  const hung = (): number => Math.max(0, ...[...(strip?.querySelectorAll('.ink > *') ?? [])].map((e) => e.getBoundingClientRect()).map((r) => (r.width ? r.bottom - strip!.getBoundingClientRect().top - bench.offsetTop : 0)));
  const place = (): void => void (world.style.transform = `translate(${tx}px, ${ty}px) scale(${k})`);
  const bound = (): void => {
    tx = clamp(tx, Math.min(PAD, W - WW * k - PAD), PAD);
    ty = clamp(ty, Math.min(PAD, H - WH * k - PAD), PAD);
  };
  const moveBy = (dx: number, dy: number): void => {
    if (dx || dy) moved = true;
    tx += dx;
    ty += dy;
    bound();
    place();
  };

  function measure(): void {
    // Out of sight (another view behind the door): nothing to fit; back in sight, the mat starts again at its middle.
    if (!bench.clientWidth) return void (W = 0);
    if (!W) moved = false;
    const at = [(W / 2 - tx) / k, (H / 2 - ty) / k];
    W = bench.clientWidth;
    H = bench.clientHeight;
    const top = hung() + GAP;
    const [tall, wide] = [H - top - GAP, W - 2 * GAP];
    const fits = (l: Look): number => Math.min(wide / (LOOKS[l][2] - LOOKS[l][0]), tall / (LOOKS[l][3] - LOOKS[l][1]));
    // Its small print is still readable at that size, or there is less in it.
    const to: Look = H < 456 ? (W < 740 ? 'lean' : 'low') : W < 900 && H > W * 0.9 ? (fits('small') > 0.66 ? 'small' : 'short') : 'rest';
    // On a big screen the mat is bigger, as everything is (--base).
    const most = (parseFloat(getComputedStyle(document.documentElement).fontSize) / 16) * (to === 'rest' ? 1.2 : 1.05);
    k = Math.min(most, fits(to));
    // Its small print stays readable on it.
    world.style.setProperty('--k', String(Math.min(1, k)));
    if (to !== look) put((look = to));
    if (moved) {
      tx = W / 2 - at[0]! * k;
      ty = H / 2 - at[1]! * k;
    } else {
      const [x0, y0, x1, y1] = LOOKS[to];
      // In the middle; where it is wider than the screen, the far side of it, with the console.
      tx = (x1 - x0) * k > wide ? W - GAP - x1 * k : (W - (x0 + x1) * k) / 2;
      ty = top + (tall - (y1 - y0) * k) / 2 - y0 * k;
    }
    bound();
    place();
    hand.fit(top);
  }

  // Dragging the mat, and its glide when let go.
  let drag: { id: number; x0: number; y0: number; t0: [number, number]; moved: boolean; trail: [number, number, number][] } | null = null;
  let swallow = false;
  let glide = 0;
  const stopGlide = (): void => cancelAnimationFrame(glide);
  bench.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    stopGlide();
    if ((e.target as Element).closest('[data-piece], [data-sheet]')) return;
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
    moved = true;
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

  // A click on the mat puts back what is in the hand.
  bench.addEventListener('click', (e) => void ((e.target as Element).closest('[data-piece], [data-sheet]') || hand.layAll()));

  // The wheel and the trackpad move the mat, every way; a pinch stays the browser's.
  bench.addEventListener(
    'wheel',
    (e) => {
      if (e.ctrlKey || (e.target as Element).closest('[data-sheet]')) return;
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
    if (el === bench || el.closest('[data-sheet]')) return;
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
  // The bar's hardware is sized with the hero's arm, a little later.
  for (const e of strip?.querySelectorAll('.ink') ?? []) new ResizeObserver(() => measure()).observe(e);
  measure();
}
