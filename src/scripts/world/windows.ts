// The windows (src/components/Windows.astro): a project, or a piece on the Lab's mat, opens as a window with weight. It
// grows out of the thing you clicked, is carried by its bar on a spring, tilts as it goes and glides on when let go; flung
// off an edge, it is gone. Each has something live in it (toys.ts). Several can be open; Escape shuts the one in front.
// Another view through the door shuts them all. They are on the machine's screen (Desk.astro): back out of it and they
// shrink with it.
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
  /** Where it was before a smaller screen pushed it in: it goes back there as the room does. */
  home: { x: number; y: number } | null;
  toy: Toy | null;
  from: HTMLElement | null;
}
const FLING = 2300; // px/s: let go faster than this towards an edge, it leaves
const root = document.documentElement;
const wins = new Map<string, Win>();
let top = 1;
let raf = 0;
let last = 0;
let slow = false;

const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));
const bar = (): number => document.querySelector<HTMLElement>('[data-dbar]')?.offsetHeight ?? 56;
/** How far it may go: always some of its bar on the screen, under the nav. */
const limits = (w: Win): [number, number, number, number] => {
  if (!w.inline) return [-w.w * 0.5, bar() + 4, innerWidth - w.w * 0.5, innerHeight - 56];
  // Where it sits in its section, all of which it may be moved about.
  const p = w.el.closest<HTMLElement>('main > section')!;
  let l = 0;
  let t = 0;
  for (let e: HTMLElement | null = w.el; e && e !== p; e = e.offsetParent as HTMLElement | null) {
    l += e.offsetLeft;
    t += e.offsetTop;
  }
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
/** What opens it says whether it is open. */
const lamp = (w: Win): void => {
  for (const b of document.querySelectorAll(`[data-open="${w.id}"]`)) b.setAttribute('aria-expanded', String(w.open));
};
function done(w: Win): void {
  w.gone = false;
  w.open = false;
  w.el.hidden = true;
  delete w.el.dataset.top;
  lamp(w);
}
/** The lowest part of what hangs from the bar over the page. */
const hung = (): number => Math.max(bar(), ...[...document.querySelectorAll('[data-strip="bar"] .ink')].map((e) => e.getBoundingClientRect()).map((r) => (r.width ? r.bottom : 0)));

/** Open a window out of an element. quick: it is there at once; without focus the page keeps it. */
export function openWindow(id: string, from: HTMLElement | null, { focus = true, quick = false } = {}): void {
  const w = wins.get(id);
  if (!w) return;
  const was = w.open && !w.gone;
  w.from = from;
  w.open = true;
  w.gone = false;
  w.el.hidden = false;
  w.w = w.el.offsetWidth;
  w.h = w.el.offsetHeight;
  if (!was) {
    // The middle of the room there is, each new one a step down and along: clear of the icons and the page's big word,
    // beside or under them; or of the thing it came from, where there is room.
    const n = [...wins.values()].filter((o) => o.open && !o.inline && o !== w).length;
    const icons = from?.closest('[data-icons]')?.getBoundingClientRect();
    const r = from?.getBoundingClientRect();
    const beside = icons && innerWidth - icons.right - 40 >= w.w;
    const word = beside ? from!.closest('section')!.querySelector('.big')!.getBoundingClientRect() : null;
    const x0 = beside ? icons.right + 24 : 8;
    const y0 = (icons && !beside ? icons.bottom : hung()) + 14;
    const side = !icons && r && innerWidth > 1000 ? (r.left + r.width / 2 > innerWidth / 2 ? -0.36 : 0.36) : 0;
    const x1 = innerWidth - w.w - (beside ? 24 : 8);
    const y1 = innerHeight - w.h - 14;
    const left = word && x1 > word.width ? word.left + word.width + 16 : x0;
    w.x = clamp((left + x1) / 2 + side * (x1 - x0) + n * 34, Math.min(x0, x1), Math.max(8, x1));
    w.y = clamp((icons && !beside ? y0 : (y0 + y1) / 2) + n * 30, y0, Math.max(y0, y1));
    w.vx = w.vy = w.tilt = 0;
    w.home = null;
  }
  lamp(w);
  front(w);
  place(w);
  if (w.toy) fit(w.toy);
  if (!was && !quick) grow(w, true);
  if (focus) w.el.focus({ preventScroll: true });
  wake();
}
function close(w: Win): void {
  if (!w.open) return;
  const back = w.from;
  const a = grow(w, false);
  if (a) {
    w.open = false;
    lamp(w);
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
    w.home = null;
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
    const w: Win = { el, id: el.dataset.win!, inline, x: 0, y: 0, vx: 0, vy: 0, w: 0, h: 0, tilt: 0, open: inline, held: false, gone: false, tx: 0, ty: 0, home: null, toy: c && toy(c, wake), from: null };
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
  addEventListener('resize', () => {
    for (const w of wins.values()) {
      if (!w.open) continue;
      w.w = w.el.offsetWidth;
      w.h = w.el.offsetHeight;
      if (w.inline) w.x = w.y = 0;
      else if (!w.held && !w.gone) ({ x: w.x, y: w.y } = w.home ??= { x: w.x, y: w.y });
      if (w.toy) fit(w.toy);
    }
    wake();
  });
}
