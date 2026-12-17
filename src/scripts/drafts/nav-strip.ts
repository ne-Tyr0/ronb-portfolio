// The nav strip (DESIGN.md "Nav strip"), for src/pages/drafts/nav.astro. The robot arm does every click: a visitor's
// click on a switch is only the order. The claw goes under the switch, aims, and a rod slides out of its centre and
// pushes the button in; the button follows the rod in and springs back out with it, and the page travels. The lamps
// show the section you are in. From the bar that follows the page, the page first goes back up to the arm. The kill
// switch is the arm's too: the rod pushes its cover up until it springs open, then flips the toggle, the red lamp
// lights, and the site crashes (scripts/drafts/crash, loaded once the arm sets off for it). The keyboard always goes
// at once, and so does still mode, without the arm. No switch ever moves without the arm, but for the kill switch
// going back to safe when the site restarts.
// Also here: the marks switchboard and the draft intro.
import { easing, time } from '../tokens';
import { url } from '../../lib/url';
import taRaw from '../../assets/ta-mark.svg?raw';
import ronRaw from '../../assets/ron-mark.svg?raw';
import type { CanRequest, PressRequest, PrimeRequest, RodRequest } from '../arm/index';
import type { Keepout, Vec } from '../arm/rig';
import { BUTTON, BUTTON_CONE, COVER_DETENT, COVER_OPEN, KILL } from './ink-svg';

type Mark = 'l' | 'w';

const root = document.documentElement;
const still = root.dataset.motion === 'still';
const hero = document.querySelector<HTMLElement>('[data-arm]');

// ---- The switchboard: the TA mark and the RON wordmark, each on or off in each place.
const SPOTS = ['nav', 'hero', 'foot', 'intro', 'tab'] as const;
type Spot = (typeof SPOTS)[number];
const DEFAULT: Record<Spot, string> = { nav: 'w', hero: 'n', foot: 'l', intro: 'l', tab: 'l' };
const query = new URLSearchParams(location.search);
const board = {} as Record<Spot, Set<Mark>>;
for (const s of SPOTS) {
  const v = query.get(s) ?? DEFAULT[s];
  board[s] = new Set(v === 'b' ? ['l', 'w'] : v === 'l' || v === 'w' ? [v] : []);
}
const code = (s: Set<Mark>): string => (s.size === 2 ? 'b' : s.size === 1 ? [...s][0] : 'n');

/** Keep the switchboard in the address, so a reload or a shared link shows the same thing. */
const save = (): void => {
  const u = new URL(location.href);
  for (const s of SPOTS) u.searchParams.set(s, code(board[s]));
  history.replaceState(history.state, '', u);
};

// The tab icon: the live favicon for the mark; the wordmark and both are drawn here, in the live favicon's colours.
const inner = (raw: string): string => raw.replace(/^<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '');
const iconStyle = '<style>path{fill:#0c2352}@media (prefers-color-scheme:dark){path{fill:#f4f7fb}}</style>';
const svgUrl = (box: string, body: string): string =>
  `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="${box}">${iconStyle}${body}</svg>`)}`;
const ICON: Record<string, string> = {
  l: url('favicon.svg'),
  w: svgUrl('0 -64 228 228', inner(ronRaw)),
  b: svgUrl(
    '0 0 512 512',
    `<g transform="translate(119 0) scale(0.58)">${inner(taRaw)}</g><g transform="translate(26 310) scale(2.02)">${inner(ronRaw)}</g>`,
  ),
};
const tabIcon = (): void => {
  const c = code(board.tab);
  const href = ICON[c] ?? 'data:,';
  let link = document.querySelector<HTMLLinkElement>('link[rel="icon"]');
  if (!link) {
    link = document.createElement('link');
    link.rel = 'icon';
    document.head.append(link);
  }
  link.type = c === 'n' ? '' : 'image/svg+xml';
  link.href = href;
  for (const img of document.querySelectorAll<HTMLImageElement>('[data-tab-prev]')) {
    img.src = ICON[c] ?? url('favicon.svg');
    img.style.visibility = c === 'n' ? 'hidden' : '';
  }
};
const applyBoard = (): void => {
  for (const s of SPOTS) {
    const show = [...board[s]].sort().join(' ');
    for (const el of document.querySelectorAll<HTMLElement>(`[data-spot="${s}"]`)) el.dataset.show = show;
  }
  tabIcon();
};

const picker = document.querySelector<HTMLElement>('[data-picker]');
if (picker) {
  // Replay needs something in the intro to draw.
  const replay = picker.querySelector<HTMLButtonElement>('[data-replay]');
  const canReplay = (): void => {
    if (replay) replay.disabled = board.intro.size === 0 || still;
  };
  canReplay();
  for (const c of picker.querySelectorAll<HTMLInputElement>('[data-board]')) {
    const s = c.dataset.board as Spot;
    const m = c.value as Mark;
    c.checked = board[s].has(m);
    c.addEventListener('change', () => {
      if (c.checked) board[s].add(m);
      else board[s].delete(m);
      applyBoard();
      canReplay();
      save();
    });
  }
  const fold = picker.querySelector<HTMLButtonElement>('[data-fold]');
  const setFold = (folded: boolean): void => {
    picker.toggleAttribute('data-folded', folded);
    fold?.setAttribute('aria-expanded', String(!folded));
    if (fold) fold.textContent = folded ? 'Show' : 'Hide';
  };
  // Folded to start with, so it does not sit on what is being judged.
  setFold(true);
  fold?.addEventListener('click', () => setFold(!picker.hasAttribute('data-folded')));
  replay?.addEventListener('click', () => playIntro());
}
applyBoard();

// ---- Geometry: a point in a drawing's own units, in the viewport, and back; the drawing's px per unit.
const box = (svg: SVGSVGElement): { r: DOMRect; k: number; vb: DOMRect } => {
  const r = svg.getBoundingClientRect();
  const vb = svg.viewBox.baseVal as unknown as DOMRect;
  return { r, k: r.width / vb.width, vb };
};
const out = (svg: SVGSVGElement, x: number, y: number): Vec => {
  const { r, k, vb } = box(svg);
  return { x: r.left + (x - vb.x) * k, y: r.top + (y - vb.y) * k };
};
const into = (svg: SVGSVGElement, p: Vec): Vec => {
  const { r, k, vb } = box(svg);
  return { x: vb.x + (p.x - r.left) / k, y: vb.y + (p.y - r.top) / k };
};
const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));

/** A value moved from one place to another over ms, eased; stop() halts it where it is. */
interface Tween {
  stop: () => void;
}
const tween = (from: number, to: number, ms: number, ease: (t: number) => number, draw: (v: number) => void, end?: () => void): Tween => {
  let raf = 0;
  const t0 = performance.now();
  const step = (now: number): void => {
    const t = ms > 0 ? Math.min(1, (now - t0) / ms) : 1;
    draw(from + (to - from) * ease(t));
    if (t < 1) raf = requestAnimationFrame(step);
    else end?.();
  };
  raf = requestAnimationFrame(step);
  return { stop: () => cancelAnimationFrame(raf) };
};

// ---- What the arm keeps clear of: the bar along the top, and every switch hanging from it. The switch being pressed
// counts only above the point the rod pushes, so the rod can come up to it.
const heroTop = document.querySelector<HTMLElement>('[data-arm-top]');
const inks = [...document.querySelectorAll<SVGSVGElement>('[data-strip="hero"] svg.ink')];
const keepouts = (own: SVGSVGElement, at: Vec): Keepout[] => {
  const all: Keepout[] = [];
  const t = heroTop?.getBoundingClientRect();
  if (t) all.push({ x0: t.left, y0: t.top - t.height, x1: t.right, y1: t.bottom });
  for (const svg of inks) {
    const r = svg.getBoundingClientRect();
    all.push({ x0: r.left, y0: r.top, x1: r.right, y1: svg === own ? Math.min(r.bottom, at.y) : r.bottom });
  }
  return all;
};
/** A push up at (x, y) in a drawing, by travel; the rod may slant up to cone (rad) and meet the face up to span either
 *  side of the middle (both in the drawing's units). */
const rodAt = (svg: SVGSVGElement, x: number, y: number, travel: number, span: number, cone?: number): RodRequest => {
  const at = out(svg, x, y);
  const { k } = box(svg);
  return { at, travel: travel * k, avoid: keepouts(svg, at), span: span * k, cone };
};

// ---- The section buttons: momentary, spring loaded. Each follows the rod in, and back out.
interface Button {
  id: string;
  link: HTMLAnchorElement;
  svg: SVGSVGElement;
  barrel: SVGGElement;
  depth: number;
  run: Tween | null;
}
const buttons: Button[] = [...document.querySelectorAll<HTMLAnchorElement>('[data-strip="hero"] a[data-sec]')].flatMap((link) => {
  const svg = link.querySelector<SVGSVGElement>('[data-button]');
  const barrel = svg?.querySelector<SVGGElement>('[data-barrel]');
  return svg && barrel ? [{ id: link.dataset.sec ?? '', link, svg, barrel, depth: 0, run: null }] : [];
});
const setDepth = (b: Button, d: number): void => {
  b.depth = d;
  b.barrel.setAttribute('transform', `translate(0 ${(-d).toFixed(2)})`);
};
/** The spring takes a button back out. */
const release = (b: Button): void => {
  b.run?.stop();
  if (b.depth <= 0) return;
  b.run = tween(b.depth, 0, time('--dur-snap'), easing('--ease-out'), (d) => setDepth(b, d), () => (b.run = null));
};

const links = [...document.querySelectorAll<HTMLAnchorElement>('a[data-sec]')];
const inView = new Set<string>();
let busy = false;
let bypass = false;
/** The section you are in, on the strip and the bar: its lamp lit. */
const show = (id: string | null): void => {
  for (const a of links) {
    const on = a.dataset.sec === id;
    a.toggleAttribute('data-on', on);
    if (on) a.setAttribute('aria-current', 'location');
    else a.removeAttribute('aria-current');
  }
};
// The section you are reading: the one crossing a line 40% down the screen. Not while an order or a trip is under
// way: the lamp the arm lit holds until the page arrives.
const sync = (): void => {
  if (busy || 'travel' in root.dataset) return;
  show([...inView][0] ?? null);
};
const io = new IntersectionObserver(
  (entries) => {
    for (const e of entries) {
      if (e.isIntersecting) inView.add(e.target.id);
      else inView.delete(e.target.id);
    }
    sync();
  },
  { rootMargin: '-40% 0px -59% 0px' },
);
for (const id of new Set(links.map((a) => a.dataset.sec))) {
  const el = id ? document.getElementById(id) : null;
  if (el) io.observe(el);
}
new MutationObserver(sync).observe(root, { attributes: true, attributeFilter: ['data-travel'] });

/** Follow a link as the page would (fast travel picks it up), without the strip's own handling. */
const follow = (a: HTMLAnchorElement): void => {
  bypass = true;
  a.click();
  bypass = false;
};

// ---- Orders for the arm.
/** Send the arm a push; if it is still finishing the last one, try again each frame for a moment. without: what to do
 *  if the arm never takes it (still mode, no arm, no way to the switch). */
const order = (r: PressRequest, without: () => void): void => {
  if (!hero || still) return without();
  const t0 = performance.now();
  const ask = (): void => {
    r.accepted = false;
    hero.dispatchEvent(new CustomEvent('arm:press', { detail: r }));
    if (r.accepted) return;
    if (performance.now() - t0 < time('--kill-wait')) requestAnimationFrame(ask);
    else without();
  };
  ask();
};
const prime = (rod: RodRequest | null): void => {
  if (!hero || still) return;
  const r: PrimeRequest = { rod, tool: 'rod' };
  hero.dispatchEvent(new CustomEvent('arm:prime', { detail: r }));
};

/** The push under a section button: the middle of its underside, in by its whole stroke and a little more, the rod
 *  near upright (a button pushed hard from the side would jam). */
const buttonRod = (b: Button): RodRequest =>
  rodAt(b.svg, 0, BUTTON.bottom - b.depth, BUTTON.travel - b.depth + 1.5, BUTTON.barrel - 3, BUTTON_CONE);

/** The arm presses a section button with the rod: the button follows the rod in, the lamp lights at the bottom of the
 *  stroke, and the button follows the rod back out. Then the page travels. */
const press = (b: Button, then: () => void): void => {
  b.run?.stop();
  let lit = false;
  const light = (): void => {
    if (lit) return;
    lit = true;
    show(b.id);
    setTimeout(then, time('--dur-snap') * 2);
  };
  const end = (): void => {
    light();
    release(b);
  };
  let pressing = true;
  // When the press is over, the spring has the button; should it never end, it still goes.
  const over = (): void => {
    if (!pressing) return;
    pressing = false;
    end();
  };
  order(
    {
      rod: buttonRod(b),
      tool: 'rod',
      done: light,
      end: over,
      track: (tip) => {
        if (!pressing) return;
        const p = into(b.svg, tip);
        if (Math.abs(p.x) > BUTTON.half) return;
        const d = clamp(BUTTON.bottom - p.y, 0, BUTTON.travel);
        // In with the rod, and back out with it.
        setDepth(b, d);
        if (d >= BUTTON.travel - 0.5) light();
      },
    },
    over,
  );
  setTimeout(over, time('--kill-wait') + 2000);
};

/** A section: its lamp lit and the page on its way. From the strip with the arm; from the keyboard at once. */
const go = (b: Button, arm: boolean): void => {
  busy = true;
  const travel = (): void => {
    busy = false;
    follow(b.link);
  };
  if (arm) press(b, travel);
  else {
    show(b.id);
    setTimeout(travel, time('--dur-snap'));
  }
};

/** From the bar: back up to the arm, then the arm works the switch. */
const toArm = (then: () => void): void => {
  const top = document.querySelector<HTMLAnchorElement>('[data-strip="bar"] [data-strip-top]');
  if (!top || scrollY < 2) return then();
  follow(top);
  const t0 = performance.now();
  const wait = (): void => {
    const there = scrollY < 2 && !('travel' in root.dataset);
    if (!there && performance.now() - t0 < time('--kill-wait')) return void requestAnimationFrame(wait);
    setTimeout(then, time('--dur-base'));
  };
  requestAnimationFrame(wait);
};

// Work out how the arm presses each switch while the page is idle, once the arm is ready (and again after a resize),
// so a hover or a click never waits on it.
const rods: (() => RodRequest)[] = buttons.map((b) => () => buttonRod(b));
const warm = (): void => {
  if (!hero || still) return;
  const todo = [...rods];
  const idle = (fn: () => void): void => void ('requestIdleCallback' in window ? requestIdleCallback(fn, { timeout: 2000 }) : setTimeout(fn, 50));
  const next = (): void => {
    const r = todo.shift();
    if (!r) return;
    const d: CanRequest = { pts: [], tool: 'rod', rods: [r()] };
    hero.dispatchEvent(new CustomEvent('arm:can', { detail: d }));
    idle(next);
  };
  idle(next);
};
hero?.addEventListener('arm:ready', warm);

for (const b of buttons) {
  // The pointer over a switch: the claw goes under it and waits, so a click only has to push.
  b.link.addEventListener('pointerenter', (e) => {
    if (e.pointerType !== 'touch' && !busy) prime(buttonRod(b));
  });
  b.link.addEventListener('pointerleave', () => busy || prime(null));
}

for (const a of links) {
  a.addEventListener('click', (e) => {
    if (bypass || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    if (busy) return;
    const b = buttons.find((x) => x.id === a.dataset.sec);
    if (!b) return follow(a);
    // The keyboard goes at once, and so does still mode.
    const arm = e.detail !== 0 && !still;
    if (a.closest('[data-strip="bar"]') && arm) {
      busy = true;
      toArm(() => go(b, true));
      return;
    }
    go(b, arm);
  });
}

// ---- The kill switch: the rod pushes the cover's lip up until it springs open, then pushes the toggle's ball up past
// centre and it snaps on; the lamp lights, and a moment later the site crashes. When it restarts, the switch is safe
// again under the intro. Should the crash screen's code not load, the cover drops back, knocking the toggle off.
const kills = [...document.querySelectorAll<HTMLElement>('[data-kill]')];
const guardSvg = document.querySelector<SVGSVGElement>('[data-strip="hero"] [data-guard]');
const coverG = guardSvg?.querySelector<SVGGElement>('[data-cover]');
const stemG = guardSvg?.querySelector<SVGGElement>('[data-stem]');
const ballG = guardSvg?.querySelector<SVGGElement>('[data-ball]');
let crashCode: Promise<typeof import('./crash')> | null = null;
const loadCrash = (): Promise<typeof import('./crash')> => (crashCode ??= import('./crash'));

if (guardSvg && coverG && stemG && ballG) {
  const { hinge, length, pivot, bat, ball, coverHalf } = KILL;
  const k = { cover: 0, bat: 0, run: null as Tween | null };
  // The cover folds up on its hinge; seen from the front, it shortens (and past level, shows its inside above it).
  const setCover = (a: number): void => {
    k.cover = a;
    const c = Math.cos(a);
    coverG.setAttribute('transform', `matrix(1 0 0 ${c.toFixed(4)} 0 ${(hinge * (1 - c)).toFixed(3)})`);
  };
  // The toggle flips up through level: its stem shortens to nothing, then points up.
  const setBat = (a: number): void => {
    k.bat = a;
    const c = Math.cos(a);
    stemG.setAttribute('transform', `matrix(1 0 0 ${c.toFixed(4)} 0 ${(pivot * (1 - c)).toFixed(3)})`);
    ballG.setAttribute('transform', `translate(0 ${(bat * (c - 1)).toFixed(3)})`);
  };
  setCover(0);
  setBat(0);
  const state = (s: 'safe' | 'open' | 'on'): void => {
    for (const el of kills) el.dataset.state = s;
  };

  /** The cover drops back; on its way down it knocks the toggle off, as a guard does. */
  const reset = (): void => {
    k.run?.stop();
    k.run = tween(
      k.cover,
      0,
      time('--dur-base'),
      easing('--ease-in-out'),
      (a) => {
        setCover(a);
        if (a < COVER_DETENT && k.bat > 0) {
          setBat(0);
          state('safe');
        }
      },
      () => {
        k.run = null;
        state('safe');
        busy = false;
      },
    );
  };
  /** The site back: at its top, the switch safe, the intro playing over it, focus back on the switch. */
  const restart = (): void => {
    k.run?.stop();
    k.run = null;
    setCover(0);
    setBat(0);
    state('safe');
    busy = false;
    scrollTo({ top: 0, behavior: 'instant' });
    playIntro();
    document.querySelector<HTMLButtonElement>('[data-kill-btn]')?.focus({ preventScroll: true });
  };
  const fire = (): void => {
    state('on');
    setTimeout(() => {
      loadCrash().then(
        (m) => m.crash({ still, restart }),
        () => setTimeout(reset, time('--kill-wait')),
      );
    }, time('--crash-hold'));
  };
  const openCover = (then: () => void): void => {
    k.run?.stop();
    k.run = tween(k.cover, COVER_OPEN, time('--dur-snap') * 2, easing('--ease-out'), setCover, () => {
      k.run = null;
      state('open');
      then();
    });
  };
  const batOn = (then: () => void): void => {
    k.run?.stop();
    k.run = tween(k.bat, Math.PI, time('--dur-snap'), easing('--ease-out'), setBat, () => {
      k.run = null;
      then();
    });
  };

  rods.push(() => coverRod(), () => batRod());
  const coverRod = (): RodRequest =>
    rodAt(guardSvg, 0, hinge + length * Math.cos(k.cover), length * (Math.cos(k.cover) - Math.cos(COVER_DETENT)) + 3, coverHalf - 2);
  const batRod = (): RodRequest => rodAt(guardSvg, 0, pivot + bat * Math.cos(k.bat) + ball, bat * Math.cos(k.bat) + 2, ball);

  /** The arm's way: the cover's lip up past its detent, then the toggle's ball up past centre. */
  const byArm = (): void => {
    let opened = false;
    let flipped = false;
    const flipStep = (): void => {
      const flipNow = (): void => {
        if (flipped) return;
        flipped = true;
        batOn(fire);
      };
      order(
        {
          rod: batRod(),
          tool: 'rod',
          done: flipNow,
          track: (tip) => {
            if (flipped) return;
            const p = into(guardSvg, tip);
            if (Math.abs(p.x) > ball * 2.5) return;
            const a = Math.acos(clamp((p.y - ball - pivot) / bat, -1, 1));
            if (a > k.bat) setBat(a);
            if (a >= Math.PI / 2) flipNow();
          },
        },
        flipNow,
      );
    };
    const openNow = (): void => {
      if (opened) return;
      opened = true;
      openCover(flipStep);
    };
    order(
      {
        rod: coverRod(),
        tool: 'rod',
        done: openNow,
        track: (tip) => {
          if (opened) return;
          const p = into(guardSvg, tip);
          if (Math.abs(p.x) > coverHalf + 3) return;
          // The rod is under the lip: the cover is as far open as the lip has been pushed up.
          const a = Math.acos(clamp((p.y - hinge) / length, -1, 1));
          if (a > k.cover) setCover(a);
          if (a >= COVER_DETENT) openNow();
        },
      },
      openNow,
    );
  };
  /** The keyboard's way, and still mode's: the same steps, at once. */
  const now = (): void => openCover(() => batOn(fire));

  const start = (arm: boolean, fromBar: boolean): void => {
    if (busy) return;
    busy = true;
    void loadCrash().catch(() => void 0);
    if (!arm) return now();
    if (fromBar) toArm(byArm);
    else byArm();
  };
  document.querySelector<HTMLButtonElement>('[data-kill-btn]')?.addEventListener('click', (e) => start(e.detail !== 0 && !still, false));
  document.querySelector<HTMLButtonElement>('[data-kill-bar]')?.addEventListener('click', (e) => start(e.detail !== 0 && !still, true));
  const heroKill = guardSvg.closest<HTMLElement>('[data-kill]');
  heroKill?.addEventListener('pointerenter', (e) => {
    if (e.pointerType !== 'touch' && !busy && heroKill.dataset.state === 'safe') prime(coverRod());
  });
  heroKill?.addEventListener('pointerleave', () => busy || prime(null));
}

// ---- The bar that follows the page: away while the hero's header is on screen; on a phone, out of the way while
// scrolling down.
const bar = document.querySelector<HTMLElement>('[data-dbar]');
// The bar's strip lines up with the hero's, which is set out in the arm's unit.
if (bar && hero) {
  const unit = (): void => bar.style.setProperty('--arm-u', hero.style.getPropertyValue('--arm-u'));
  unit();
  new MutationObserver(unit).observe(hero, { attributes: true, attributeFilter: ['style'] });
}
if (bar && heroTop) {
  new IntersectionObserver(([e]) => bar.toggleAttribute('data-away', !!e?.isIntersecting)).observe(heroTop);
  const phone = matchMedia('(width < 48rem)');
  let last = scrollY;
  addEventListener(
    'scroll',
    () => {
      const y = scrollY;
      if (Math.abs(y - last) < 8) return;
      const keep = 'travel' in root.dataset || busy || bar.contains(document.activeElement);
      bar.toggleAttribute('data-hidden', phone.matches && y > last && !keep);
      last = y;
    },
    { passive: true },
  );
  bar.addEventListener('focusin', () => bar.removeAttribute('data-hidden'));
}

// ---- The draft intro: what the switchboard puts in the intro, drawn by the pen. On load (the head script starts it
// before first paint) and from the picker's Replay. Any click, key, wheel or touch ends it.
const intro = document.querySelector<HTMLElement>('[data-dintro]');
let introOn = false;
const endIntro = (): void => {
  introOn = false;
  root.dataset.dintro = 'done';
};
const watchIntro = (): void => {
  if (!intro) return;
  introOn = true;
  const anims = intro.getAnimations({ subtree: true });
  Promise.all(anims.map((a) => a.finished)).then(endIntro, () => void 0);
};
function playIntro(): void {
  if (!intro || still || board.intro.size === 0) return;
  for (const a of intro.getAnimations({ subtree: true })) a.cancel();
  root.dataset.dintro = 'done';
  requestAnimationFrame(() => {
    root.dataset.dintro = 'play';
    watchIntro();
  });
}
for (const ev of ['pointerdown', 'keydown', 'wheel', 'touchstart'] as const) {
  addEventListener(ev, () => introOn && endIntro(), { capture: true, passive: true });
}
if (root.dataset.dintro === 'play') {
  if (board.intro.size === 0) endIntro();
  else watchIntro();
}
