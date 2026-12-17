// Nav panel drafts (DESIGN.md "Nav panel drafts"), for src/pages/drafts/nav.astro: the picker and its switchboard,
// the section switches and who presses them in each scenario, the kill switch, and the draft intro.
import { time } from '../tokens';
import { url } from '../../lib/url';
import taRaw from '../../assets/ta-mark.svg?raw';
import ronRaw from '../../assets/ron-mark.svg?raw';
import type { CanRequest, PressRequest, PrimeRequest } from '../arm/index';
import type { Tool } from '../arm/rig';

type Draft = 'a' | 'b' | 'c';
type Mark = 'l' | 'w';

const root = document.documentElement;
const still = root.dataset.motion === 'still';
const hero = document.querySelector<HTMLElement>('[data-arm]');
const draft = (): Draft => (root.dataset.draft as Draft) ?? 'a';
const scenario = (): string => root.dataset.scenario ?? '1';
// How the claw works each draft's switch: a talon flicks a toggle, a pin presses a latching button, the shut claw
// taps a key.
const TOOL: Record<Draft, Tool> = { a: 'flick', b: 'pin', c: 'tap' };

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

/** Keep the picker's choices in the address, so a reload or a shared link shows the same thing. */
const save = (): void => {
  const u = new URL(location.href);
  u.searchParams.set('d', draft());
  u.searchParams.set('s', scenario());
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

// ---- The picker.
const NOTES: Record<string, string> = {
  a: 'Guarded toggles. A talon flicks the lever up; the section you are in stays up.',
  b: 'Latching buttons. A pin slides out of the claw and presses one in; the last one pops out.',
  c: 'Keys with a lit legend. The shut claw taps one; the section you are in stays lit.',
  '1': 'The arm presses in the hero. The bar that follows the page presses at once.',
  '2': 'The switches live in the hero only. The bar keeps the name plate and the kill switch.',
  '3': 'The arm always presses. From the bar, the page goes back up first.',
};
const picker = document.querySelector<HTMLElement>('[data-picker]');
if (picker) {
  const notes = (): void => {
    for (const p of picker.querySelectorAll<HTMLElement>('[data-note]')) {
      p.textContent = NOTES[p.dataset.note === 'd' ? draft() : scenario()] ?? '';
    }
  };
  for (const r of picker.querySelectorAll<HTMLInputElement>('input[type="radio"]')) {
    r.checked = r.value === (r.name === 'd' ? draft() : scenario());
    r.addEventListener('change', () => {
      if (r.name === 'd') root.dataset.draft = r.value;
      else root.dataset.scenario = r.value;
      notes();
      save();
      place();
    });
  }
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
  // Folded on smaller screens, so it does not sit on the page being judged.
  setFold(matchMedia('(width < 64rem)').matches);
  fold?.addEventListener('click', () => setFold(!picker.hasAttribute('data-folded')));
  replay?.addEventListener('click', () => playIntro());
  notes();
}
applyBoard();

// ---- The section switches.
const sws = [...document.querySelectorAll<HTMLAnchorElement>('a.sw[data-sec]')];
const inView = new Set<string>();
let busy = false;
let bypass = false;

/** Mark a section as the one you are in, on every panel: a toggle stays up, a button stays in, a key stays lit. */
const show = (id: string | null): void => {
  for (const a of sws) {
    const on = a.dataset.sec === id;
    a.toggleAttribute('data-on', on);
    if (on) a.setAttribute('aria-current', 'location');
    else a.removeAttribute('aria-current');
  }
};
// The section you are reading: the one crossing a line 40% down the screen. Not while a press or a trip is under
// way: the pressed switch holds until the page arrives.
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
for (const a of new Set(sws.map((a) => a.dataset.sec))) {
  const el = a ? document.getElementById(a) : null;
  if (el) io.observe(el);
}
new MutationObserver(sync).observe(root, { attributes: true, attributeFilter: ['data-travel'] });

/** Follow a link as the page would (fast travel picks it up), without the switch's own handling. */
const follow = (a: HTMLAnchorElement): void => {
  bypass = true;
  a.click();
  bypass = false;
};

/** The switch acts: it goes on (a key also dips and comes back), and once it has snapped over, the page travels. */
const act = (id: string, link: HTMLAnchorElement): void => {
  show(id);
  if (draft() === 'c') {
    for (const a of sws.filter((s) => s.dataset.sec === id)) {
      a.setAttribute('data-tap', '');
      setTimeout(() => a.removeAttribute('data-tap'), time('--dur-snap') * 2);
    }
  }
  setTimeout(() => {
    busy = false;
    follow(link);
  }, time('--dur-snap'));
};

/** Ask the arm to press this switch; the switch acts when the claw touches it. False if the arm cannot (out of its
 *  reach, still mode, its reach maps not built yet). */
const armPress = (sw: HTMLAnchorElement, id: string): boolean => {
  if (!hero || still) return false;
  let fired = false;
  const r: PressRequest = {
    el: sw.querySelector(`[data-press="${draft()}"]`) ?? sw,
    tool: TOOL[draft()],
    done: () => {
      if (fired) return;
      fired = true;
      act(id, sw);
    },
  };
  hero.dispatchEvent(new CustomEvent('arm:press', { detail: r }));
  // Should the press never land, the switch still acts.
  if (r.accepted) setTimeout(r.done, 4000);
  return !!r.accepted;
};

/** Scenario 3 from the bar: back up to the hero first, then the arm presses the same switch there. */
const viaHero = (id: string, from: HTMLAnchorElement): void => {
  const top = document.querySelector<HTMLAnchorElement>('[data-panel="hero"] [data-top]');
  const target = document.querySelector<HTMLAnchorElement>(`[data-panel="hero"] a.sw[data-sec="${id}"]`);
  if (!top || !target) return act(id, from);
  follow(top);
  const wait = (): void => {
    if ('travel' in root.dataset) {
      requestAnimationFrame(wait);
      return;
    }
    requestAnimationFrame(() => {
      if (!armPress(target, id)) act(id, target);
    });
  };
  requestAnimationFrame(wait);
};

// The pointer over a switch in the hero, or focus on it: the claw lines up to press it, so a click only has to push.
const prime = (el: Element | null): void => {
  if (!hero || still) return;
  const r: PrimeRequest = { el, tool: TOOL[draft()] };
  hero.dispatchEvent(new CustomEvent('arm:prime', { detail: r }));
};
for (const a of sws.filter((s) => s.closest('[data-panel="hero"]'))) {
  const on = (): void => {
    if (!busy) prime(a.querySelector(`[data-press="${draft()}"]`));
  };
  const off = (): void => {
    if (!busy) prime(null);
  };
  a.addEventListener('pointerenter', (e) => e.pointerType !== 'touch' && on());
  a.addEventListener('focus', on);
  a.addEventListener('pointerleave', off);
  a.addEventListener('blur', off);
}

for (const a of sws) {
  a.addEventListener('click', (e) => {
    if (bypass || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    if (busy) return;
    const id = a.dataset.sec ?? '';
    busy = true;
    // The keyboard always goes at once.
    if (e.detail === 0 || still) return act(id, a);
    if (a.closest<HTMLElement>('[data-panel]')?.dataset.panel === 'hero') {
      if (!armPress(a, id)) act(id, a);
      return;
    }
    if (scenario() === '3') return viaHero(id, a);
    act(id, a);
  });
}

// ---- Where the hanging plate goes: along the header to where the arm can press every switch on it, as near the
// middle as it can. The arm cannot reach up close to its own base, so how far along depends on its size. Where it
// does not fit between the name plate and the kill switch (phones), it hangs just under the header instead. Where no
// place there is in reach, scenarios 2 and 3 lower it on its rods until one is; scenario 1 leaves it, and its
// switches press themselves. Again whenever the arm rebuilds its reach (a resize), and when the draft (other
// switches) or the scenario changes.
const place = (): void => {
  const hang = document.querySelector<HTMLElement>('[data-panel="hero"] .hang');
  const panel = hang?.parentElement;
  const name = panel?.querySelector<HTMLElement>('.name');
  const kill = panel?.querySelector<HTMLElement>('.kill');
  if (!hero || !hang || !panel || !name || !kill) return;
  hang.style.removeProperty('--pend-x');
  hang.style.removeProperty('--pend-drop');
  const h = hero.getBoundingClientRect();
  const p = hang.getBoundingClientRect();
  const pr = panel.getBoundingClientRect();
  const cx = p.left + p.width / 2;
  // The switches, from the plate's centre (x) and the hero's top (y).
  const sw = [...hang.querySelectorAll<HTMLElement>(`[data-press="${draft()}"]`)].map((e) => {
    const b = e.getBoundingClientRect();
    return { dx: b.left + b.width / 2 - cx, y: b.top + b.height / 2 - h.top };
  });
  if (!sw.length) return;
  const can = (x: number, drop: number): boolean => {
    const r: CanRequest = { pts: sw.map((s) => ({ x: x - h.left + s.dx, y: s.y + drop })), tool: TOOL[draft()] };
    hero.dispatchEvent(new CustomEvent('arm:can', { detail: r }));
    return !!r.ok && r.ok.every(Boolean);
  };
  const gap = parseFloat(getComputedStyle(panel).columnGap) || 0;
  // Lowered this far, its top clears the header.
  const clear = Math.ceil(pr.bottom - p.top + gap);
  const between = [name.getBoundingClientRect().right + gap + p.width / 2, kill.getBoundingClientRect().left - gap - p.width / 2];
  const anywhere = [pr.left + p.width / 2, pr.right - p.width / 2];
  const fits = between[0] <= between[1];
  const set = (x: number, drop: number): void => {
    hang.style.setProperty('--pend-x', `${x - pr.left}px`);
    if (drop) hang.style.setProperty('--pend-drop', `${drop}px`);
  };
  const bench = document.querySelector<HTMLElement>('[data-arm-bench]')?.getBoundingClientRect().top ?? h.bottom;
  const first = fits ? 0 : clear;
  // No lower than three quarters of the way down to the bench, so the arm keeps its room under it.
  const top = pr.bottom - h.top;
  const lowest = scenario() === '1' ? first : Math.max(first, top + (bench - h.top - top) * 0.75 - (p.bottom - h.top));
  for (let drop = first; drop <= lowest; drop += 8) {
    const [lo, hi] = drop < clear ? between : anywhere;
    // The run of places in reach nearest the middle; the plate goes inside it, not at its edge, where the arm is at
    // full stretch and slow to line up.
    let run: [number, number] | null = null;
    let from: number | null = null;
    for (let x = lo; x <= hi + 4; x += 4) {
      const ok = x <= hi && can(x, drop);
      if (ok && from === null) from = x;
      if (!ok && from !== null) {
        const r: [number, number] = [from, x - 4];
        const off = (q: [number, number]): number => Math.max(0, q[0] - cx, cx - q[1]);
        if (!run || off(r) < off(run)) run = r;
        from = null;
      }
    }
    if (!run) continue;
    const k = (run[1] - run[0]) / 4;
    return set(Math.min(Math.max(cx, run[0] + k), run[1] - k), drop);
  }
  // Out of reach: left where it hangs, at the middle.
  set(cx, first);
};
hero?.addEventListener('arm:ready', place);
place();

// ---- The bar that follows the page: away while the hero's header is on screen; on a phone, out of the way while
// scrolling down.
const bar = document.querySelector<HTMLElement>('[data-dbar]');
const heroTop = document.querySelector<HTMLElement>('[data-arm-top]');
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

// ---- The kill switch: the first press lifts the guard and lights the lamp, the second flips the toggle. Left
// alone, the guard drops back. What it sets off is the next phase; for now it says so.
const toastEl = document.querySelector<HTMLElement>('[data-toast]');
let toastTimer = 0;
const toast = (text: string): void => {
  if (!toastEl) return;
  toastEl.textContent = text;
  toastEl.setAttribute('data-on', '');
  clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => toastEl.removeAttribute('data-on'), 3200);
};
for (const k of document.querySelectorAll<HTMLElement>('[data-kill]')) {
  const guard = k.querySelector<HTMLButtonElement>('[data-kill-guard]');
  const toggle = k.querySelector<HTMLButtonElement>('[data-kill-toggle]');
  if (!guard || !toggle) continue;
  let timer = 0;
  const lift = (up: boolean): void => {
    k.toggleAttribute('data-armed', up);
    guard.setAttribute('aria-expanded', String(up));
    guard.setAttribute('aria-label', up ? 'Kill switch guard, lifted' : 'Kill switch guard');
    toggle.disabled = !up;
    if (!up && document.activeElement === toggle) guard.focus();
  };
  guard.addEventListener('click', () => lift(!k.hasAttribute('data-armed')));
  toggle.addEventListener('click', () => {
    if (k.hasAttribute('data-off')) return;
    k.setAttribute('data-off', '');
    toast('Kill switch: off. The crash screen, the game and the repair come in the next phase.');
    setTimeout(() => {
      k.removeAttribute('data-off');
      lift(false);
    }, 2400);
  });
  const leave = (): void => {
    clearTimeout(timer);
    timer = window.setTimeout(() => {
      // Kept up while the pointer is on it or the keyboard is in it (a click's own focus does not count).
      if (!k.matches(':hover') && !k.querySelector(':focus-visible') && !k.hasAttribute('data-off')) lift(false);
    }, time('--kill-wait'));
  };
  k.addEventListener('pointerleave', leave);
  k.addEventListener('focusout', leave);
  k.addEventListener('pointerenter', () => clearTimeout(timer));
  guard.addEventListener('click', () => k.matches(':hover') || leave());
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
for (const k of ['pointerdown', 'keydown', 'wheel', 'touchstart'] as const) {
  addEventListener(k, () => introOn && endIntro(), { capture: true, passive: true });
}
if (root.dataset.dintro === 'play') {
  if (board.intro.size === 0) endIntro();
  else watchIntro();
}
