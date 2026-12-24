// The windows (src/components/Windows.astro): a project opens as a window with weight. It
// grows out of the thing you clicked, is carried by its bar on a spring, tilts as it goes and glides on when let go; flung
// off an edge, it is gone. Each has something live in it (toys.ts). Several can be open; Escape shuts the one in front.
// Another view through the door shuts them all. They are on the machine's screen (Desk.astro): back out of it and they
// shrink with it.
import { isStill } from './bodies';
import { genie, type Genie } from './genie';
import { play } from './phone';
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
  /** The phone in it, whose film plays while it is open. */
  phone: HTMLElement | null;
  /** Under Work's icons, with only the room there is there. */
  under: boolean;
  /** Opened for the visitor, and not touched since. */
  given: boolean;
  /** Where it lies is ours, not the visitor's. */
  put: boolean;
  from: HTMLElement | null;
  /** On its way out of it, or back in. */
  way: Genie | null;
}
const SMALL = 130; // px: a thing no bigger than this has edges to come out at; of a bigger one, it is the middle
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
  clear(w);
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

/** Out of the thing it belongs to, or back into it. False: there is nothing to go to, or nothing is to move. */
function grow(w: Win, out: boolean): boolean {
  if (w.way) {
    w.way.turn(out);
    return true;
  }
  // Into the drawing, not the name under it.
  const to = w.from?.isConnected ? (w.from.querySelector(':scope > svg') ?? w.from).getBoundingClientRect() : null;
  if (slow || !to?.width) return false;
  const page = w.el.parentElement!.getBoundingClientRect();
  const [x, y] = [clamp(to.left + to.width / 2 - page.left, 0, innerWidth), clamp(to.top + to.height / 2 - page.top, bar(), innerHeight)];
  const small = Math.max(to.width, to.height) <= SMALL;
  const [rx, ry] = small ? [to.width / 2, to.height / 2] : [SMALL / 4, SMALL / 4];
  // Under the drawing is its name: past that.
  const foot = small ? Math.max(ry, w.from!.getBoundingClientRect().bottom - page.top - y) : ry;
  const nod = (by: number): void => void w.from?.querySelector(':scope > svg')?.animate([{ scale: 1 }, { scale: by, offset: 0.35 }, { scale: 1 }], { duration: time('--dur-base'), easing: getComputedStyle(root).getPropertyValue('--ease-out') });
  w.w = w.el.offsetWidth;
  w.h = w.el.offsetHeight;
  w.way = genie(w.el, w, { x, y, l: x - rx, t: y - ry, r: x + rx, b: y + foot }, out ? 1 : 0, (open) => {
    w.way = null;
    if (open) return clear(w);
    done(w);
    // It takes it with a little weight.
    nod(1.14);
  });
  // And gives a little as it lets it go.
  if (out) nod(0.88);
  return true;
}
/** What opens it says whether it is open. */
const lamp = (w: Win): void => {
  for (const b of document.querySelectorAll(`[data-open="${w.id}"]`)) b.setAttribute('aria-expanded', String(w.open));
};
function done(w: Win): void {
  w.way?.stop();
  w.way = null;
  w.gone = false;
  w.open = false;
  w.el.hidden = true;
  w.phone?.querySelector('video')!.pause();
  clear(w);
  delete w.el.dataset.top;
  lamp(w);
}
/** The lowest part of what hangs from the bar over the page, measured from the bar, which may still be on its way in. */
const hung = (): number => {
  const from = document.querySelector('[data-dbar]')?.getBoundingClientRect().top ?? 0;
  return Math.max(bar(), ...[...document.querySelectorAll('[data-strip="bar"] .ink > *')].map((e) => e.getBoundingClientRect()).map((r) => (r.width ? r.bottom - from : 0)));
};

function size(w: Win): void {
  w.el.hidden = false;
  w.w = w.el.offsetWidth;
  w.h = w.el.offsetHeight;
}

/** No taller than the room there is from y down. */
function room(w: Win, y: number): void {
  w.el.style.maxBlockSize = '';
  size(w);
  const tall = innerHeight - y - 14;
  if (w.h <= tall || tall <= 180) return;
  w.el.style.maxBlockSize = `${tall}px`;
  size(w);
}
/** What of it scrolls: all that is in it, or beside a picture the words alone. */
const pane = (w: Win): Element => [...w.el.querySelectorAll('.in, .body')].find((e) => e.scrollHeight > e.clientHeight + 1 && getComputedStyle(e).overflowY === 'auto') ?? w.el.querySelector('.in')!;
/** How much of it is under its edge. */
const spill = (w: Win): number => {
  const e = pane(w);
  return e.scrollHeight - e.clientHeight - e.scrollTop;
};
/** The arrow in its corner, while there is more of it. The phone's app has no more. */
const more = (w: Win): void => {
  const b = w.el.querySelector<HTMLElement>('[data-more]');
  if (!b) return;
  b.hidden = 'app' in w.el.dataset || spill(w) < 12;
  // Its words keep out from under the arrow, and stay so at the end, or they would jump.
  if (!b.hidden) w.el.dataset.long = '';
};
/** As wide as it likes; or, where that would lie over the icons, as wide as there is room for beside them. */
const breadth = (w: Win, icons?: DOMRect | null): void => {
  w.el.style.maxInlineSize = '';
  delete w.el.dataset.long;
  size(w);
  const beside = icons ? innerWidth - icons.right - 48 : 0;
  if (icons && w.w > beside && beside >= BESIDE) w.el.style.maxInlineSize = `${beside}px`;
  size(w);
};
/** px: a window narrower than this, beside the icons, is no use. */
const BESIDE = 440;
/** Under the icons with no room for all of it: over them. */
function raise(w: Win): boolean {
  const y0 = hung() + 14;
  if (!w.under || spill(w) < 1) return false;
  w.under = false;
  const was = w.el.style.transform;
  room(w, y0);
  w.y = clamp(w.y, y0, Math.max(y0, innerHeight - w.h - 14));
  w.home = null;
  place(w);
  if (!slow) follow(w, w.el.animate([{ transform: was }, { transform: w.el.style.transform }], { duration: time('--win-shut'), easing: getComputedStyle(root).getPropertyValue('--ease-out') }));
  if (w.toy) fit(w.toy);
  clear(w);
  more(w);
  wake();
  return true;
}

/** Where it lies: when it is opened, and again when the screen is another shape, unless it was moved by hand. */
function lie(w: Win, quick: boolean): void {
  const from = w.from;
  const icons = from?.closest('[data-icons]')?.getBoundingClientRect();
  const aside = icons && innerWidth - icons.right - 40 >= w.w;
  // The middle of the room there is, each new one a step down and along: clear of the icons and the page's big word,
  // beside or under them; or of the thing it came from, where there is room.
  const n = [...wins.values()].filter((o) => o.open && !o.inline && o !== w).length;
  const r = from?.getBoundingClientRect();
  const word = aside ? from!.closest('section')!.querySelector('.big')!.getBoundingClientRect() : null;
  const x0 = aside ? icons.right + 24 : 8;
  // A phone on its side has no room under the icons: over them.
  let under = icons && !aside && innerHeight - icons.bottom > 260;
  if (under) room(w, icons!.bottom + 14);
  // Too much in it for the room under them: asked for, it may lie over them.
  if (under && !quick && spill(w) > 0) under = false;
  w.under = !!under;
  const y0 = (under ? icons!.bottom : hung()) + 14;
  room(w, y0);
  const side = !icons && r && innerWidth > 1000 ? (r.left + r.width / 2 > innerWidth / 2 ? -0.36 : 0.36) : 0;
  const x1 = innerWidth - w.w - (aside ? 24 : 8);
  const y1 = innerHeight - w.h - 14;
  const left = word && x1 > word.width ? word.left + word.width + 16 : x0;
  w.x = clamp((left + x1) / 2 + side * (x1 - x0) + n * 34, Math.min(x0, x1), Math.max(8, x1));
  w.y = clamp((under ? y0 : (y0 + y1) / 2) + n * 30, y0, Math.max(y0, y1));
  w.put = true;
}

/** Open a window out of an element. quick: it is there at once; without focus the page keeps it. */
export function openWindow(id: string, from: HTMLElement | null, { focus = true, quick = false } = {}): void {
  const w = wins.get(id);
  if (!w) return;
  // Still on its way back in, it turns round.
  const was = (w.open || !!w.way) && !w.gone;
  w.from = from;
  w.open = true;
  w.gone = false;
  w.given = quick;
  if (!was) w.el.style.maxBlockSize = '';
  size(w);
  const icons = was ? null : from?.closest('[data-icons]')?.getBoundingClientRect();
  if (!was) breadth(w, icons);
  const aside = icons && innerWidth - icons.right - 40 >= w.w;
  // There with the page, it never lies on the page's own things: with no room for it, it waits to be opened.
  if (quick && icons && !aside && innerHeight - icons.bottom < 260) return done(w);
  // What nobody asked for, and nobody touched, goes back where it came from.
  if (!quick) for (const o of wins.values()) if (o.given && o.open && o !== w) close(o);
  if (!was) {
    lie(w, quick);
    w.vx = w.vy = w.tilt = 0;
    w.home = null;
    pane(w).scrollTop = 0;
  } else if (w.way) w.way.turn(true);
  else if (!quick) raise(w);
  lamp(w);
  front(w);
  place(w);
  if (w.toy) {
    fit(w.toy);
    w.toy.run(0);
  }
  more(w);
  if (!was && !quick) grow(w, true);
  clear(w);
  // Nothing moves that nobody asked for: there with the page, the film waits to be pointed at.
  if (w.phone && !quick) play(w.el);
  if (focus) w.el.focus({ preventScroll: true });
  wake();
}
/** The old screen's lines (Screen.astro) keep off a phone, or small words on it are hard to read: a hole in them, where it is,
 *  for as long as it is there. */
const lines = document.querySelector<HTMLElement>('[data-lines]');
function clear(w: Win): void {
  if (!w.phone) return;
  let hole = '';
  const app = w.phone.querySelector<HTMLElement>('[data-quiz]')!;
  const room = w.el.querySelector('.in')!.getBoundingClientRect();
  // The app is in the phone, or on a small screen fills the window.
  const full = 'app' in w.el.dataset && app.offsetParent !== w.phone.firstElementChild;
  const r = (full ? w.el.querySelector('.in')! : w.phone).getBoundingClientRect();
  const [t, b] = [Math.max(r.top, room.top), Math.min(r.bottom, room.bottom)];
  if (!w.el.hidden && !w.way && b - t > 8) {
    const c = full ? 0 : Math.min(r.width * 0.143, (b - t) / 2);
    const [ct, cb] = [t > r.top ? 0 : c, b < r.bottom ? 0 : c];
    const v = (x: number): string => x.toFixed(1);
    const turn = (q: number, dx: number, dy: number): string => `a${v(q)} ${v(q)} 0 0 1 ${v(dx)} ${v(dy)}`;
    hole = `path(evenodd, "M0 0H${innerWidth}V${innerHeight}H0ZM${v(r.left + ct)} ${v(t)}H${v(r.right - ct)}${turn(ct, ct, ct)}V${v(b - cb)}${turn(cb, -cb, cb)}H${v(r.left + cb)}${turn(cb, -cb, -cb)}V${v(t + ct)}${turn(ct, ct, -ct)}Z")`;
  }
  if (lines && lines.style.clipPath !== hole) lines.style.clipPath = hole;
}
/** Kept in step with something that moves it. */
function follow(w: Win, a: Animation | null): void {
  if (!w.phone || !a) return;
  const look = (): void => {
    clear(w);
    if (a.playState === 'running') requestAnimationFrame(look);
  };
  look();
}
function close(w: Win): void {
  if (!w.open) return;
  const back = w.from;
  if (grow(w, false)) {
    w.open = false;
    lamp(w);
    clear(w);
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
    w.put = false;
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
    const w: Win = { el, id: el.dataset.win!, inline, x: 0, y: 0, vx: 0, vy: 0, w: 0, h: 0, tilt: 0, open: inline, held: false, gone: false, tx: 0, ty: 0, home: null, toy: c && toy(c, wake), phone: el.querySelector<HTMLElement>('[data-phone]'), under: false, given: false, put: false, from: null, way: null };
    wins.set(w.id, w);
    el.addEventListener('pointerdown', () => {
      w.given = false;
      front(w);
    }, true);
    el.querySelector('[data-close]')?.addEventListener('click', () => close(w));
    el.querySelector('[data-more]')?.addEventListener('click', () => {
      if (raise(w)) return;
      const p = pane(w);
      p.scrollBy({ top: p.clientHeight * 0.8, behavior: slow ? 'auto' : 'smooth' });
    });
    el.addEventListener('scroll', () => more(w), { passive: true, capture: true });
    el.addEventListener('turn', () => {
      raise(w);
      more(w);
    });
    if (w.phone) {
      const seen = (): void => clear(w);
      el.querySelector('.in')!.addEventListener('scroll', seen, { passive: true });
      el.addEventListener('turn', seen);
      addEventListener('scroll', seen, { passive: true });
    }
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
      // On its way when the screen changes: it is there.
      if (w.way && !w.open) done(w);
      w.way?.stop();
      w.way = null;
      if (!w.open) continue;
      if (w.inline) {
        w.w = w.el.offsetWidth;
        w.h = w.el.offsetHeight;
        w.x = w.y = 0;
      } else if (!w.held && !w.gone) {
        // All of it on the screen, whichever way that is turned.
        const { x, y } = (w.home ??= { x: w.x, y: w.y });
        const y0 = hung() + 14;
        const icons = w.from?.closest('[data-icons]')?.getBoundingClientRect();
        breadth(w, icons);
        if (w.given && icons && innerWidth - icons.right - 40 < w.w && innerHeight - icons.bottom < 260) {
          done(w);
          continue;
        }
        if (w.put) lie(w, w.given);
        else {
          room(w, y0);
          w.x = clamp(x, 8, Math.max(8, innerWidth - w.w - 8));
          w.y = clamp(y, y0, Math.max(y0, innerHeight - w.h - 14));
        }
      }
      if (w.toy) fit(w.toy);
      place(w);
      clear(w);
      more(w);
    }
    wake();
  });
}
