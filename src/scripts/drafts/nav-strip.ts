// The nav strip (DESIGN.md "Nav strip"), for src/pages/drafts/nav.astro. The robot arm does every click: a visitor's
// click on a switch is only the order. The claw goes under the switch, aims, and a rod slides out of its centre and
// pushes the button in; the button follows the rod in and springs back out with it, and the page travels. The lamps
// show the section you are in. From the bar that follows the page, the page first goes back up to the arm. The kill
// switch is the arm's too, in two steps: a push button like the sections', behind a guard plate. The rod nudges the
// plate aside and the switch is armed; then it presses the button, and the page asks first (components/drafts/
// KillAsk.astro): Yes, and the site crashes (scripts/drafts/crash, loaded once the arm sets off for the switch). A
// click on the open plate has the rod knock it off its detent, and it swings back down. The keyboard always goes at
// once, and so does still mode, without the arm. No switch ever moves without the arm, but for the guard swinging
// shut once let go, and shut again when the site restarts.
// Also here: the marks switchboard and the draft intro.
import { easing, time } from '../tokens';
import { url } from '../../lib/url';
import taRaw from '../../assets/ta-mark.svg?raw';
import ronRaw from '../../assets/ron-mark.svg?raw';
import type { CanRequest, PressRequest, PrimeRequest, RodRequest } from '../arm/index';
import type { Keepout, Vec } from '../arm/rig';
import { BUTTON, BUTTON_CONE, GUARD, KILL_CONE, PLATE_DEPTH, plateOutline, plateTransforms, swung } from './ink-svg';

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
// While the rod pushes a part, its tip comes in every frame, just after the page's own animations (a button springing
// back, the guard swinging) have written: reading the part's box then would lay the page out again each frame. So
// the boxes are kept between frames; a scroll, a resize, a font arriving, the hero changing size, or the arm setting
// its unit on the hero (the strip is laid out in it) clears them.
const kept = new Map<SVGSVGElement, ReturnType<typeof box>>();
const unkeep = (): void => kept.clear();
addEventListener('scroll', unkeep, { passive: true, capture: true });
addEventListener('resize', unkeep);
document.fonts?.addEventListener('loadingdone', unkeep);
if (hero) {
  new MutationObserver(unkeep).observe(hero, { attributes: true, attributeFilter: ['style'] });
  new ResizeObserver(unkeep).observe(hero);
}
/** As into, from the kept box: for the rod's tip, every frame. */
const intoKept = (svg: SVGSVGElement, p: Vec): Vec => {
  let b = kept.get(svg);
  if (!b) kept.set(svg, (b = box(svg)));
  return { x: b.vb.x + (p.x - b.r.left) / b.k, y: b.vb.y + (p.y - b.r.top) / b.k };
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

// ---- The kill switch's guard plate: how far it is swung aside (radians, to the left of hanging shut). Its outline,
// face and thickness, with no edge longer than 2 units, so boxes made from its points miss none of it.
const guardSvg = document.querySelector<SVGSVGElement>('[data-strip="hero"] [data-guard]');
const plate = { a: 0 };
const PLATE_PTS: [number, number][] = (() => {
  const pts = plateOutline();
  const res: [number, number][] = [];
  for (let i = 0; i < pts.length; i++) {
    const [x1, y1] = pts[i]!;
    const [x2, y2] = pts[(i + 1) % pts.length]!;
    const n = Math.max(1, Math.ceil(Math.hypot(x2 - x1, y2 - y1) / 2));
    for (let k = 0; k < n; k++) res.push([x1 + ((x2 - x1) * k) / n, y1 + ((y2 - y1) * k) / n]);
  }
  return res;
})();
/** The plate swung aside, as boxes across it in strips, for the arm to keep clear of. Shut, it is inside its
 *  drawing's own box. Pressed itself, it counts only above the point the rod pushes, as a switch does. */
const plateKeepouts = (own: SVGSVGElement, at: Vec): Keepout[] => {
  if (!guardSvg || plate.a < 0.05) return [];
  const pts: Vec[] = [];
  for (const p of PLATE_PTS) {
    const [x, y] = swung(p, plate.a);
    pts.push(out(guardSvg, x, y), out(guardSvg, x + PLATE_DEPTH[0], y + PLATE_DEPTH[1]));
  }
  const xs = pts.map((p) => p.x);
  const x0 = Math.min(...xs);
  const w = (Math.max(...xs) - x0) / 5;
  const boxes: Keepout[] = [];
  for (let i = 0; i < 5; i++) {
    const lo = x0 + i * w;
    const ys = pts.filter((p) => p.x >= lo - 0.5 && p.x <= lo + w + 0.5).map((p) => p.y);
    if (!ys.length) continue;
    const y1 = Math.max(...ys);
    const mine = own === guardSvg && at.x >= lo && at.x <= lo + w;
    boxes.push({ x0: lo, y0: Math.min(...ys), x1: lo + w, y1: mine ? Math.min(y1, at.y) : y1 });
  }
  return boxes;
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
  all.push(...plateKeepouts(own, at));
  return all;
};
/** A push up at (x, y) in a drawing, by travel; the rod may slant up to cone (rad) and meet the face up to span either
 *  side of the middle (both in the drawing's units). */
const rodAt = (svg: SVGSVGElement, x: number, y: number, travel: number, span: number, cone?: number): RodRequest => {
  const at = out(svg, x, y);
  const { k } = box(svg);
  return { at, travel: travel * k, avoid: keepouts(svg, at), span: span * k, cone };
};

// ---- The push buttons, the sections' and Kill's: momentary, spring loaded. Each follows the rod in, and back out.
interface Barrel {
  svg: SVGSVGElement;
  barrel: SVGGElement;
  depth: number;
  run: Tween | null;
  /** The most the rod may slant to push it (rad), if not BUTTON_CONE. */
  cone?: number;
}
interface Button extends Barrel {
  id: string;
  link: HTMLAnchorElement;
}
const buttons: Button[] = [...document.querySelectorAll<HTMLAnchorElement>('[data-strip="hero"] a[data-sec]')].flatMap((link) => {
  const svg = link.querySelector<SVGSVGElement>('[data-button]');
  const barrel = svg?.querySelector<SVGGElement>('[data-barrel]');
  return svg && barrel ? [{ id: link.dataset.sec ?? '', link, svg, barrel, depth: 0, run: null }] : [];
});
const setDepth = (b: Barrel, d: number): void => {
  b.depth = d;
  b.barrel.setAttribute('transform', `translate(0 ${(-d).toFixed(2)})`);
};
/** The spring takes a button back out. */
const release = (b: Barrel): void => {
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
const buttonRod = (b: Barrel): RodRequest =>
  rodAt(b.svg, 0, BUTTON.bottom - b.depth, BUTTON.travel - b.depth + 1.5, BUTTON.barrel - 3, b.cone ?? BUTTON_CONE);

/** The arm presses a push button with the rod: the button follows the rod in, it acts at the bottom of the stroke
 *  (lit, once), and the button follows the rod back out. */
const press = (b: Barrel, lit: () => void): void => {
  b.run?.stop();
  let acted = false;
  const light = (): void => {
    if (acted) return;
    acted = true;
    lit();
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
        const p = intoKept(b.svg, tip);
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
  // The lamp lights at the bottom of the stroke; the page travels a moment later.
  if (arm)
    press(b, () => {
      show(b.id);
      setTimeout(travel, time('--dur-snap') * 2);
    });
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
// so a hover or a click never waits on it; and Kill's next presses, each time its guard moves.
const rods: (() => RodRequest)[] = buttons.map((b) => () => buttonRod(b));
const idle = (fn: () => void): void => void ('requestIdleCallback' in window ? requestIdleCallback(fn, { timeout: 2000 }) : setTimeout(fn, 50));
const warm = (list: (() => RodRequest)[] = rods): void => {
  if (!hero || still) return;
  const todo = [...list];
  const next = (): void => {
    const r = todo.shift();
    if (!r) return;
    const d: CanRequest = { pts: [], tool: 'rod', rods: [r()] };
    hero.dispatchEvent(new CustomEvent('arm:can', { detail: d }));
    idle(next);
  };
  idle(next);
};
hero?.addEventListener('arm:ready', () => warm());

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

// ---- The kill switch, in two steps. Shut, the guard plate hangs in front of the button by its weight. A click has the
// rod push its disc up, right of the middle, until it passes its detent and flies aside, held there by the detent: the
// switch is armed, its lamp lit. A click on the open plate has the rod knock it off the detent, and it swings back down
// by its weight. A click on Kill while it is still swinging waits for it to hang still. A click on Kill, armed, has the rod press the button, and the page asks first (KillAsk.astro): Yes, and the
// lamp glows and the site crashes; No, or Esc, and the switch is still armed. When the site restarts, the plate is
// shut again under the intro. Should the crash screen's code not load, the plate swings shut.
const kills = [...document.querySelectorAll<HTMLElement>('[data-kill]')];
const killBtn = document.querySelector<HTMLButtonElement>('[data-kill-btn]');
const killBar = document.querySelector<HTMLButtonElement>('[data-kill-bar]');
const coverBtn = document.querySelector<HTMLButtonElement>('[data-kill-cover]');
const askEl = document.querySelector<HTMLDialogElement>('[data-kill-ask]');
const plateG = guardSvg?.querySelector<SVGGElement>('[data-plate]');
const depthG = guardSvg?.querySelector<SVGGElement>('[data-plate-depth]');
const killBarrel = guardSvg?.querySelector<SVGGElement>('[data-barrel]');
let crashCode: Promise<typeof import('./crash')> | null = null;
const loadCrash = (): Promise<typeof import('./crash')> => (crashCode ??= import('./crash'));

if (guardSvg && plateG && depthG && killBarrel) {
  const { pin, R, L, open: OPEN, detent: DETENT, nudge: NUDGE, lift: LIFT } = GUARD;
  const [DX, DY] = PLATE_DEPTH;
  /** Flying up, the plate rides this far past its detent, then drops back into it (rad). */
  const CLICK = 0.035;
  /** Pushed this far past the detent, it is knocked off (rad). */
  const RAISE = 0.07;
  /** Open or nearly, the plate is pushed only between these (rad). */
  const NEAR = [0.85, 1.3] as const;
  /** Let go, its first swing carries it past hanging straight by this much of where it started: weight, no bounce. */
  const OVERSHOOT = 0.07;

  type State = 'safe' | 'open' | 'ask' | 'on';
  let ks: State = 'safe';
  const state = (s: State): void => {
    ks = s;
    for (const el of kills) el.dataset.state = s;
    const label = s === 'safe' ? 'Kill switch: open its cover' : 'Kill switch, armed: press it';
    killBtn?.setAttribute('aria-label', label);
    killBar?.setAttribute('aria-label', label);
    if (coverBtn) {
      if (s !== 'open' && document.activeElement === coverBtn) killBtn?.focus({ preventScroll: true });
      coverBtn.hidden = s !== 'open';
    }
  };

  // The plate, drawn swung a radians aside; moved by one tween or one swing at a time.
  let run: Tween | null = null;
  let swing = 0;
  const stop = (): void => {
    run?.stop();
    run = null;
    cancelAnimationFrame(swing);
    swing = 0;
  };
  const setPlate = (a: number): void => {
    plate.a = a;
    const [d, f] = plateTransforms(a);
    depthG.setAttribute('transform', d);
    plateG.setAttribute('transform', f);
  };

  // Where the disc's underside is to a rod straight under it at x, the plate swung a aside (the drawing's units, for
  // the face; its thickness shows DX, DY further on), and whether the rod is under the disc at all. Pushed up right of
  // the disc's middle, it swings away to the left; the underside rises as it goes, so the rod can follow it.
  const discY = (x: number, a: number): number => {
    const dx = x + L * Math.sin(a);
    return pin + L * Math.cos(a) + Math.sqrt(Math.max(0, R * R - dx * dx));
  };
  const under = (x: number, a: number): boolean => Math.abs(x + L * Math.sin(a)) <= R;
  /** The angle between lo and hi at which f, falling as the angle grows, comes to y. */
  const solve = (f: (a: number) => number, y: number, lo: number, hi: number): number => {
    for (let i = 0; i < 24; i++) {
      const m = (lo + hi) / 2;
      if (f(m) > y) lo = m;
      else hi = m;
    }
    return (lo + hi) / 2;
  };
  /** The rod's tip, in the face's own units. */
  const tipAt = (tip: Vec): Vec => {
    const p = intoKept(guardSvg, tip);
    return { x: p.x - DX, y: p.y - DY };
  };

  /** The push under the shut disc, right of its middle, that swings it past its detent. */
  const nudgeRod = (): RodRequest => {
    const y = discY(NUDGE, plate.a);
    return rodAt(guardSvg, NUDGE + DX, y + DY, y - discY(NUDGE, DETENT) + 1.5, 2);
  };
  /** The push under the open disc that knocks it off its detent. */
  const liftRod = (): RodRequest => {
    const y = discY(LIFT, Math.max(plate.a, NEAR[0]));
    return rodAt(guardSvg, LIFT + DX, y + DY, y - discY(LIFT, OPEN + RAISE) + 1, 2);
  };
  const killButton: Barrel = { svg: guardSvg, barrel: killBarrel, depth: 0, run: null, cone: KILL_CONE };
  rods.push(
    () => (ks === 'safe' ? nudgeRod() : liftRod()),
    () => buttonRod(killButton),
  );

  /** Past its detent the plate flies aside, rides a little past where the detent holds it, and settles back. */
  const fly = (then: () => void): void => {
    stop();
    if (still) {
      setPlate(OPEN);
      return then();
    }
    run = tween(plate.a, OPEN + CLICK, time('--kill-flick'), easing('--ease-out'), setPlate, () => {
      run = tween(OPEN + CLICK, OPEN, time('--dur-snap'), easing('--ease-out'), setPlate, () => {
        run = null;
        then();
      });
    });
  };
  /** Let go, the plate swings back down by its weight, a little past hanging straight and back, and hangs shut. While
   *  the rod is still under it, it rides down on the rod (hold), and swings free from where the rod leaves it. The
   *  lamp goes out as it passes its detent. */
  let hold = 0;
  const swingShut = (then: () => void): void => {
    stop();
    let a0 = plate.a;
    let lit = true;
    const dark = (a: number): void => {
      if (!lit || a >= DETENT) return;
      lit = false;
      state('safe');
    };
    if (still) {
      setPlate(0);
      dark(0);
      return then();
    }
    const T = time('--kill-swing') / 1000;
    const w = (2 * Math.PI) / T;
    const b = -Math.log(OVERSHOOT) / (T / 2);
    let t0 = performance.now();
    const step = (now: number): void => {
      const t = (now - t0) / 1000;
      const env = Math.exp(-b * t);
      const free = a0 * env * (Math.cos(w * t) + (b / w) * Math.sin(w * t));
      if (hold > 0 && hold >= free) {
        a0 = hold;
        t0 = now;
      }
      const a = hold > 0 ? Math.max(free, hold) : free;
      setPlate(a);
      dark(a);
      if (hold > 0 || a0 * env > 0.002) swing = requestAnimationFrame(step);
      else {
        swing = 0;
        setPlate(0);
        dark(0);
        then();
      }
    };
    swing = requestAnimationFrame(step);
  };

  /** A screen laid out once, unseen, while the page is idle (data-warm, for two frames: KillAsk.astro, Crash.astro),
   *  so that its first showing does not have to lay it out from nothing: the prompt as the arm lets go of the button,
   *  the crash as Yes is pressed. */
  const warmed = new Set<Element>();
  const warmUp = (el: HTMLElement | null, shown: (el: HTMLElement) => boolean): void => {
    if (!el || warmed.has(el) || shown(el)) return;
    warmed.add(el);
    el.toggleAttribute('data-warm', true);
    requestAnimationFrame(() => requestAnimationFrame(() => el.removeAttribute('data-warm')));
  };
  const crashEl = document.querySelector<HTMLElement>('[data-crash]');
  const warmAsk = (): void => warmUp(askEl, (el) => (el as HTMLDialogElement).open);
  const warmCrash = (): void => warmUp(crashEl, (el) => !el.hidden);
  /** Armed: the cover held aside, the lamp lit. The arm works out its next presses, and the page its prompt. */
  const armed = (): void => {
    state('open');
    busy = false;
    warm([() => buttonRod(killButton), liftRod]);
    idle(warmAsk);
  };
  /** A click on Kill while the cover is still swinging down: the order waits for it to hang still. */
  let closing = false;
  let queued: (() => void) | null = null;
  /** Shut: the lamp went out on the way down. */
  const shut = (): void => {
    busy = false;
    closing = false;
    warm([nudgeRod]);
    const next = queued;
    queued = null;
    next?.();
  };

  /** The arm's way to open: the rod comes up under the disc and pushes; the plate turns away from it, the rod
   *  following, until it passes its detent, and flies. */
  const nudgeOpen = (): void => {
    let flown = false;
    const go = (): void => {
      if (flown) return;
      flown = true;
      fly(armed);
    };
    order(
      {
        rod: nudgeRod(),
        tool: 'rod',
        done: go,
        track: (tip) => {
          if (flown) return;
          const { x, y } = tipAt(tip);
          if (x < 0 || !under(x, 0) || y >= discY(x, 0)) return;
          const a = solve((v) => discY(x, v), y, 0, Math.asin(Math.min(1, (R - x) / L)));
          if (a > plate.a) setPlate(a);
          if (a >= DETENT) go();
        },
      },
      go,
    );
  };
  /** The arm's way to shut: the rod comes up under the open disc and knocks it off its detent; the plate rides down
   *  on the rod as it goes back, and swings shut. */
  const liftShut = (): void => {
    let free = false;
    const letGo = (): void => {
      if (free) return;
      free = true;
      swingShut(shut);
    };
    const away = (): void => {
      hold = 0;
      letGo();
    };
    order(
      {
        rod: liftRod(),
        tool: 'rod',
        done: letGo,
        end: away,
        track: (tip) => {
          const { x, y } = tipAt(tip);
          // Below where the disc could be, near open, the rod is no longer under it.
          if (!under(x, NEAR[0]) || y > discY(x, NEAR[0])) return void (hold = 0);
          const a = solve((v) => discY(x, v), y, NEAR[0], NEAR[1]);
          if (free) hold = a;
          else {
            if (a > plate.a) setPlate(a);
            if (a >= OPEN + RAISE * 0.8) letGo();
          }
        },
      },
      away,
    );
    setTimeout(() => (hold = 0), time('--kill-wait') + 2000);
  };

  // ---- Kill asks first.
  let asking = false;
  const ask = (): void => {
    if (!askEl) return fire();
    asking = true;
    state('ask');
    askEl.showModal();
    if (still) {
      askEl.toggleAttribute('data-dim', true);
      askEl.toggleAttribute('data-in', true);
      return;
    }
    // The page dims first; the prompt comes up a moment later. While it asks, the crash is laid out, unseen.
    requestAnimationFrame(() => {
      askEl.toggleAttribute('data-dim', true);
      setTimeout(() => asking && askEl.toggleAttribute('data-in', true), time('--ask-wait'));
    });
    idle(warmCrash);
  };
  /** Yes: the prompt goes, the lamp glows, the site crashes. No: the prompt goes, and the switch is still armed. */
  const answer = (yes: boolean): void => {
    if (!askEl || !asking) return;
    asking = false;
    askEl.removeAttribute('data-in');
    askEl.removeAttribute('data-dim');
    const after = (): void => {
      if (askEl.open) askEl.close();
      if (yes) fire();
      else {
        state('open');
        busy = false;
      }
    };
    if (still) after();
    else setTimeout(after, time('--dur-base'));
  };
  askEl?.querySelector('form')?.addEventListener('submit', (e) => {
    e.preventDefault();
    answer((e as SubmitEvent).submitter?.getAttribute('value') === 'yes');
  });
  askEl?.addEventListener('cancel', (e) => {
    e.preventDefault();
    answer(false);
  });
  // Closed some other way (a browser may close it on Esc without asking the page): No.
  askEl?.addEventListener('close', () => {
    if (!asking) return;
    asking = false;
    askEl.removeAttribute('data-in');
    askEl.removeAttribute('data-dim');
    state('open');
    busy = false;
  });

  /** The site back: at its top, the switch shut and safe, the intro playing over it, focus back on the switch. */
  const restart = (): void => {
    stop();
    hold = 0;
    closing = false;
    queued = null;
    setPlate(0);
    killButton.run?.stop();
    setDepth(killButton, 0);
    state('safe');
    busy = false;
    scrollTo({ top: 0, behavior: 'instant' });
    playIntro();
    killBtn?.focus({ preventScroll: true });
    warm([nudgeRod]);
  };
  function fire(): void {
    state('on');
    setTimeout(() => {
      loadCrash().then(
        (m) => m.crash({ still, restart }),
        () => setTimeout(() => swingShut(shut), time('--kill-wait')),
      );
    }, time('--crash-hold'));
  }

  /** A click on Kill: shut, the arm swings the guard aside; armed, it presses the button. The keyboard, and still
   *  mode, go at once. */
  const onKill = (arm: boolean, fromBar: boolean): void => {
    if (busy && closing) return void (queued = () => onKill(arm, fromBar));
    if (busy || (ks !== 'safe' && ks !== 'open')) return;
    busy = true;
    void loadCrash().catch(() => void 0);
    const pressIt = (): void => {
      if (arm) press(killButton, () => setTimeout(ask, time('--dur-snap') * 2));
      else ask();
    };
    const step = ks === 'open' ? pressIt : arm ? nudgeOpen : () => fly(armed);
    if (arm && fromBar) toArm(step);
    else step();
  };
  killBtn?.addEventListener('click', (e) => onKill(e.detail !== 0 && !still, false));
  killBar?.addEventListener('click', (e) => onKill(e.detail !== 0 && !still, true));
  coverBtn?.addEventListener('click', (e) => {
    if (busy || ks !== 'open') return;
    busy = true;
    closing = true;
    if (e.detail !== 0 && !still) liftShut();
    else swingShut(shut);
  });
  // The pointer over Kill, or over its open cover: the claw goes under the part it would push, and waits.
  killBtn?.addEventListener('pointerenter', (e) => {
    if (e.pointerType === 'touch' || busy) return;
    if (ks === 'safe') prime(nudgeRod());
    else if (ks === 'open') prime(buttonRod(killButton));
  });
  killBtn?.addEventListener('pointerleave', () => busy || prime(null));
  coverBtn?.addEventListener('pointerenter', (e) => {
    if (e.pointerType !== 'touch' && !busy && ks === 'open') prime(liftRod());
  });
  coverBtn?.addEventListener('pointerleave', () => busy || prime(null));

  // ?ask: the switch armed and the page asking, for the design stills. ?rec: the switch's state, for test scripts.
  if (query.has('ask')) {
    busy = true;
    setPlate(OPEN);
    state('open');
    ask();
  }
  if (query.has('rec')) {
    const can = (): { ok: boolean[] | undefined; rods: RodRequest[] } => {
      const rs = [nudgeRod(), buttonRod(killButton), ...(plate.a > NEAR[0] ? [liftRod()] : [])];
      const d: CanRequest = { pts: [], tool: 'rod', rods: rs };
      hero?.dispatchEvent(new CustomEvent('arm:can', { detail: d }));
      return { ok: d.rodOk, rods: rs };
    };
    const arm = (): void => {
      setPlate(OPEN);
      state('open');
    };
    Object.assign(window, { __kill: { state: () => ks, angle: () => plate.a, can, arm } });
  }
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
