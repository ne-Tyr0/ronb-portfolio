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
  /** A film in it plays while it is open. */
  film: HTMLVideoElement | null;
  /** The window it opens with it. */
  also: string | undefined;
  /** Opened for the visitor, and not touched since. */
  given: boolean;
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
  w.film?.pause();
  delete w.el.dataset.top;
  lamp(w);
}
/** The lowest part of what hangs from the bar over the page. */
const hung = (): number => Math.max(bar(), ...[...document.querySelectorAll('[data-strip="bar"] .ink')].map((e) => e.getBoundingClientRect()).map((r) => (r.width ? r.bottom : 0)));

const GAP = 24; // px between two that open together
/** Where the second of two goes: at the first's side, over its far side where there is no room for both; on a phone, low and
 *  in the middle, over it. */
function beside(a: Win, b: Win, y0: number): void {
  const phone = innerWidth < 700;
  b.x = phone ? (innerWidth - b.w) / 2 : Math.min(a.x + a.w + GAP, innerWidth - 16 - b.w);
  b.y = clamp(phone ? innerHeight : a.y + (a.h - b.h) / 2, y0, Math.max(y0, innerHeight - b.h - 14));
}
function size(w: Win): void {
  w.el.hidden = false;
  w.w = w.el.offsetWidth;
  w.h = w.el.offsetHeight;
}

/** Open a window out of an element. quick: it is there at once; without focus the page keeps it. */
export function openWindow(id: string, from: HTMLElement | null, { focus = true, quick = false } = {}): void {
  const w = wins.get(id);
  if (!w) return;
  const was = w.open && !w.gone;
  // Nobody asked for the first, and on a phone the second would lie over it.
  const b = w.also && !(quick && innerWidth < 700) ? wins.get(w.also) : undefined;
  w.from = from;
  w.open = true;
  w.gone = false;
  w.given = quick;
  if (!was) {
    w.el.style.removeProperty('--win-w');
    w.el.style.maxBlockSize = '';
  }
  size(w);
  if (b && !b.open) size(b);
  // What nobody asked for, and nobody touched, goes back where it came from.
  if (!quick) for (const o of wins.values()) if (o.given && o.open && o !== w && o !== b) close(o);
  if (!was) {
    // The middle of the room there is, each new one a step down and along: clear of the icons and the page's big word,
    // beside or under them; or of the thing it came from, where there is room.
    const n = [...wins.values()].filter((o) => o.open && !o.inline && o !== w).length;
    const icons = from?.closest('[data-icons]')?.getBoundingClientRect();
    const r = from?.getBoundingClientRect();
    const aside = icons && innerWidth - icons.right - 40 >= w.w;
    const word = aside ? from!.closest('section')!.querySelector('.big')!.getBoundingClientRect() : null;
    const x0 = aside ? icons.right + 24 : 8;
    // A phone on its side has no room under the icons: over them.
    const under = icons && !aside && (quick || innerHeight - icons.bottom > 260);
    let y0 = (under ? icons.bottom : hung()) + 14;
    // Room for the one that opens with it, this one narrower if it must be.
    if (b && innerWidth >= 700) {
      const room = innerWidth - 16 - x0 - GAP - b.w;
      if (room < w.w) {
        w.el.style.setProperty('--win-w', `${Math.max(340, room)}px`);
        size(w);
      }
      // Under the page's big word, where there is height for that.
      if (word && x0 < word.right && innerHeight - word.bottom > 500) y0 = Math.max(y0, word.bottom + 8);
    }
    // No taller than the room it has.
    const tall = innerHeight - y0 - 14;
    if (w.h > tall && tall > 240) {
      w.el.style.maxBlockSize = `${tall}px`;
      size(w);
    }
    const side = !icons && r && innerWidth > 1000 ? (r.left + r.width / 2 > innerWidth / 2 ? -0.36 : 0.36) : 0;
    const x1 = innerWidth - w.w - (aside ? 24 : 8);
    const y1 = innerHeight - w.h - 14;
    const left = word && x1 > word.width ? word.left + word.width + 16 : x0;
    w.x = clamp((left + x1) / 2 + side * (x1 - x0) + n * 34, Math.min(x0, x1), Math.max(8, x1));
    w.y = clamp((under ? y0 : (y0 + y1) / 2) + n * 30, y0, Math.max(y0, y1));
    w.vx = w.vy = w.tilt = 0;
    w.home = null;
    if (b && innerWidth >= 700) w.x = x0 + Math.max(0, (innerWidth - 16 - x0 - w.w - GAP - b.w) / 2);
  }
  lamp(w);
  front(w);
  place(w);
  if (w.toy) fit(w.toy);
  if (!was && !quick) grow(w, true);
  if (b && !b.open) join(b, w, quick);
  else if (b && !quick) {
    b.given = false;
    film(b);
  }
  if (focus) w.el.focus({ preventScroll: true });
  wake();
}
/** The old screen's lines (Screen.astro) keep off a film, or small words in it are hard to read: a hole in them, where it is,
 *  for as long as it is there. */
function clear(w: Win): void {
  const lines = document.querySelector<HTMLElement>('[data-lines]');
  let was = '';
  const look = (): void => {
    let hole = '';
    if (!w.el.hidden) {
      const r = w.film!.getBoundingClientRect();
      const c = r.width * 0.143;
      const n = (v: number): string => v.toFixed(1);
      const turn = (dx: number, dy: number): string => `a${n(c)} ${n(c)} 0 0 1 ${n(dx)} ${n(dy)}`;
      hole = `path(evenodd, "M0 0H${innerWidth}V${innerHeight}H0ZM${n(r.left + c)} ${n(r.top)}H${n(r.right - c)}${turn(c, c)}V${n(r.bottom - c)}${turn(-c, c)}H${n(r.left + c)}${turn(-c, -c)}V${n(r.top + c)}${turn(c, -c)}Z")`;
      requestAnimationFrame(look);
    }
    if (hole !== was) lines?.style.setProperty('clip-path', hole);
    was = hole;
  };
  look();
}
/** The second of two, out of the same thing. */
function join(b: Win, a: Win, quick: boolean): void {
  b.from = a.from;
  b.open = true;
  b.gone = false;
  b.given = quick;
  b.vx = b.vy = b.tilt = 0;
  b.home = null;
  beside(a, b, hung() + 14);
  b.el.style.zIndex = String(++top);
  place(b);
  if (!quick) grow(b, true);
  if (!b.film) return;
  clear(b);
  b.film.currentTime = 0;
  // Nothing moves that nobody asked for: there with the page, it waits to be pointed at.
  if (!quick) film(b);
}
const film = (w: Win): void => {
  if (w.film?.paused && !slow) void w.film.play().catch(() => {});
};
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
    const w: Win = { el, id: el.dataset.win!, inline, x: 0, y: 0, vx: 0, vy: 0, w: 0, h: 0, tilt: 0, open: inline, held: false, gone: false, tx: 0, ty: 0, home: null, toy: c && toy(c, wake), film: el.querySelector('video'), also: el.dataset.with, given: false, from: null };
    wins.set(w.id, w);
    el.addEventListener('pointerdown', () => {
      w.given = false;
      front(w);
    }, true);
    el.querySelector('[data-close]')?.addEventListener('click', () => close(w));
    if (w.film) el.addEventListener('pointerenter', () => film(w));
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
