// The windows (src/components/Windows.astro): a project, or a piece on the Lab's mat, opens as a window with weight. It
// grows out of the thing you clicked, is carried by its bar on a spring, tilts as it goes and glides on when let go; flung
// off an edge, it is gone. Each has something live in it (toys.ts). Several can be open; Escape shuts the one in front.
// Another view through the door shuts them all, and scrolling well away lets them drop.
import { isStill } from './bodies';
import { fit, toy, type Toy } from './toys';
import { time } from '../tokens';

interface Win {
  el: HTMLElement;
  id: string;
  /** Part of the page (About's facts): moved about, never shut. */
  inline: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  w: number;
  h: number;
  tilt: number;
  open: boolean;
  held: boolean;
  gone: boolean;
  tx: number;
  ty: number;
  toy: Toy | null;
  from: HTMLElement | null;
  shut: (() => void) | null;
}
const FLING = 2300; // px/s: let go faster than this towards an edge, it leaves
const root = document.documentElement;
const wins = new Map<string, Win>();
let top = 1;
let raf = 0;
let last = 0;
let slow = false;
let openedAt = 0;

const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));
const bar = (): number => document.querySelector<HTMLElement>('[data-dbar]')?.offsetHeight ?? 56;
/** How far it may go: always some of its bar on the screen, under the nav. */
const limits = (w: Win): [number, number, number, number] => {
  if (!w.inline) return [-w.w * 0.5, bar() + 4, innerWidth - w.w * 0.5, innerHeight - 56];
  const p = w.el.offsetParent as HTMLElement;
  const l = w.el.offsetLeft;
  const t = w.el.offsetTop;
  return [-l + 8, -t + bar() + 8, p.clientWidth - l - w.w - 8, p.clientHeight - t - w.h - 8];
};
const place = (w: Win): void => void (w.el.style.transform = `translate(${w.x.toFixed(1)}px, ${w.y.toFixed(1)}px) rotate(${w.tilt.toFixed(3)}deg)`);
function front(w: Win): void {
  for (const o of wins.values()) if (o !== w) delete o.el.dataset.top;
  w.el.dataset.top = '';
  if (!w.inline) w.el.style.zIndex = String(++top);
}
const ahead = (): Win | null => [...wins.values()].filter((w) => w.open && !w.inline).sort((a, b) => Number(b.el.style.zIndex) - Number(a.el.style.zIndex))[0] ?? null;

function carry(w: Win, dt: number): boolean {
  if (w.held) {
    // The hand pulls it on a stiff spring, so it has a little weight.
    w.vx += ((w.tx - w.x) * 420 - w.vx * 38) * dt;
    w.vy += ((w.ty - w.y) * 420 - w.vy * 38) * dt;
  } else if (w.gone) w.vy += 5200 * dt;
  else {
    const f = Math.exp(-dt * 4.2);
    w.vx *= f;
    w.vy *= f;
  }
  w.x += w.vx * dt;
  w.y += w.vy * dt;
  if (w.gone) {
    if (w.y > innerHeight + 40 || w.y < -w.h - 40 || w.x > innerWidth + 40 || w.x < -w.w - 40) done(w);
  } else {
    const [a, b, c, d] = limits(w);
    if (w.x < a || w.x > c) {
      w.x = clamp(w.x, a, Math.max(a, c));
      w.vx *= -0.35;
    }
    if (w.y < b || w.y > d) {
      w.y = clamp(w.y, b, Math.max(b, d));
      w.vy *= -0.35;
    }
  }
  w.tilt += (clamp(w.vx * 0.0022, -3.5, 3.5) - w.tilt) * Math.min(1, dt * 12);
  if (Math.abs(w.tilt) < 0.01 && !w.held) w.tilt = 0;
  place(w);
  return w.held || w.gone || Math.abs(w.vx) + Math.abs(w.vy) > 4 || w.tilt !== 0;
}
function frame(now: number): void {
  raf = 0;
  const dt = Math.min(1 / 30, last ? (now - last) / 1000 : 1 / 60);
  last = now;
  let busy = false;
  for (const w of wins.values()) {
    if (!w.open || (w.inline && !w.el.offsetParent)) continue;
    if (carry(w, dt)) busy = true;
    if (w.toy?.run(dt)) busy = true;
  }
  if (busy) raf = requestAnimationFrame(frame);
  else last = 0;
}
const wake = (): void => void (raf ||= requestAnimationFrame(frame));

/** Out of the thing it belongs to, or back into it. */
function grow(w: Win, out: boolean): Animation | null {
  const r = w.from?.isConnected ? w.from.getBoundingClientRect() : null;
  if (slow || !r) return null;
  const small = { transform: `translate(${r.left + r.width / 2 - w.w / 2}px, ${r.top + r.height / 2}px) rotate(-5deg) scale(0.05)` };
  const big = { transform: `translate(${w.x}px, ${w.y}px)` };
  return w.el.animate(out ? [small, big] : [big, small], {
    duration: time(out ? '--win-open' : '--win-shut'),
    easing: getComputedStyle(root).getPropertyValue(out ? '--ease-out' : '--ease-in-out'),
  });
}
function done(w: Win): void {
  w.gone = false;
  w.open = false;
  w.el.hidden = true;
  delete w.el.dataset.top;
  const s = w.shut;
  w.shut = null;
  s?.();
}
/** Open a window out of an element; shut runs once it is closed. False if there is no such window. */
export function openWindow(id: string, from: HTMLElement | null, shut?: () => void, focus = true): boolean {
  const w = wins.get(id);
  if (!w) return false;
  const was = w.open && !w.gone;
  w.from = from;
  w.shut = shut ?? null;
  w.open = true;
  w.gone = false;
  w.el.hidden = false;
  w.w = w.el.offsetWidth;
  w.h = w.el.offsetHeight;
  if (!was) {
    // The middle of the screen, each new one a step down and along; clear of the thing it came from where there is room.
    const n = [...wins.values()].filter((o) => o.open && !o.inline && o !== w).length;
    const r = from?.getBoundingClientRect();
    const mid = innerWidth / 2;
    const side = r && innerWidth > 1000 ? (r.left + r.width / 2 > mid ? -1 : 1) : 0;
    w.x = clamp(mid - w.w / 2 + side * (innerWidth - w.w) * 0.36 + n * 34, 8, Math.max(8, innerWidth - w.w - 8));
    w.y = clamp(bar() + (innerHeight - bar() - w.h) * 0.5 + n * 30, bar() + 10, Math.max(bar() + 10, innerHeight - w.h - 10));
    w.vx = w.vy = w.tilt = 0;
  }
  openedAt = scrollY;
  front(w);
  place(w);
  if (w.toy) fit(w.toy);
  if (!was) grow(w, true);
  if (focus) w.el.focus({ preventScroll: true });
  wake();
  return true;
}
function close(w: Win): void {
  if (!w.open) return;
  const back = w.from;
  const a = grow(w, false);
  if (a) {
    w.open = false;
    a.onfinish = () => {
      if (!w.open) done(w);
    };
  } else done(w);
  if (w.el.contains(document.activeElement) || document.activeElement === document.body) back?.focus({ preventScroll: true });
}
/** All of them, at once: the door has shut over the page. */
export function shutAll(): void {
  for (const w of wins.values()) if (!w.inline && (w.open || !w.el.hidden)) done(w);
}

function grip(w: Win): void {
  const g = w.el.querySelector<HTMLElement>('[data-grip]')!;
  let ox = 0;
  let oy = 0;
  let id = -1;
  g.addEventListener('pointerdown', (e) => {
    if (e.button || (e.target as Element).closest('button')) return;
    g.setPointerCapture(e.pointerId);
    id = e.pointerId;
    ox = e.clientX - w.x;
    oy = e.clientY - w.y;
    w.w = w.el.offsetWidth;
    w.h = w.el.offsetHeight;
    w.tx = w.x;
    w.ty = w.y;
    w.held = true;
    wake();
  });
  g.addEventListener('pointermove', (e) => {
    if (e.pointerId !== id) return;
    w.tx = e.clientX - ox;
    w.ty = e.clientY - oy;
  });
  const off = (e: PointerEvent): void => {
    if (e.pointerId !== id) return;
    id = -1;
    w.held = false;
    if (!w.inline && Math.hypot(w.vx, w.vy) > FLING) {
      w.gone = true;
      w.from?.focus({ preventScroll: true });
    }
    wake();
  };
  g.addEventListener('pointerup', off);
  g.addEventListener('pointercancel', off);
}

export function startWindows(): void {
  slow = isStill();
  for (const el of document.querySelectorAll<HTMLElement>('[data-win]')) {
    const inline = 'inline' in el.dataset;
    const c = el.querySelector<HTMLCanvasElement>('canvas');
    const w: Win = { el, id: el.dataset.win!, inline, x: 0, y: 0, vx: 0, vy: 0, w: 0, h: 0, tilt: 0, open: inline, held: false, gone: false, tx: 0, ty: 0, toy: c && toy(c, wake), from: null, shut: null };
    wins.set(w.id, w);
    el.addEventListener('pointerdown', () => front(w), true);
    el.querySelector('[data-close]')?.addEventListener('click', () => close(w));
    grip(w);
  }
  addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || e.defaultPrevented || document.querySelector('dialog[open]')) return;
    const w = ahead();
    if (w) close(w);
  });
  new MutationObserver(shutAll).observe(root, { attributes: true, attributeFilter: ['data-view'] });
  addEventListener(
    'scroll',
    () => {
      if (Math.abs(scrollY - openedAt) < innerHeight * 0.4) return;
      for (const w of wins.values()) if (w.open && !w.inline && !w.gone && !w.held) slow ? done(w) : (w.gone = true);
      wake();
    },
    { passive: true },
  );
  addEventListener('resize', () => {
    for (const w of wins.values()) {
      if (!w.open) continue;
      w.w = w.el.offsetWidth;
      w.h = w.el.offsetHeight;
      if (w.inline) w.x = w.y = 0;
      if (w.toy) fit(w.toy);
    }
    wake();
  });
}
