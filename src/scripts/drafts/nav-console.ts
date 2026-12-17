// The nav console (DESIGN.md "Nav console"), for src/pages/drafts/nav.astro. The robot arm does every click: a
// visitor's click on a switch is only the order. The claw lines up under the lever, pushes it up past centre, and its
// spring snaps it over; the lever follows the claw the whole way. Then the page travels. From the bar that follows the
// page, the page first goes back up to the arm. The kill switch is the arm's too: it lifts the cover, then flips the
// toggle, and the red lamp lights. The keyboard always goes at once, and so does still mode, without the arm.
// Also here: where the rig hangs (where the arm can reach every switch), the marks switchboard and the draft intro.
import { easing, px, time, token } from '../tokens';
import { url } from '../../lib/url';
import taRaw from '../../assets/ta-mark.svg?raw';
import ronRaw from '../../assets/ron-mark.svg?raw';
import type { CanRequest, PressRequest, PrimeRequest } from '../arm/index';
import type { Vec } from '../arm/rig';
import { BAT, COVER, LEVER, drawBat, drawCover, drawLever, tween, type Tween } from './console-gear';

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
  // Folded on smaller screens, and to start with everywhere, so it does not sit on the console being judged.
  setFold(true);
  fold?.addEventListener('click', () => setFold(!picker.hasAttribute('data-folded')));
  replay?.addEventListener('click', () => playIntro());
}
applyBoard();

// ---- Geometry: a point in a drawing's own units, in the viewport, and back.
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

// ---- The section toggles. Each lever is down unless its section is the one you are in.
interface Toggle {
  id: string;
  link: HTMLAnchorElement;
  svg: SVGSVGElement;
  g: SVGGElement;
  a: number;
  run: Tween | null;
}
const mods = [...document.querySelectorAll<HTMLAnchorElement>('[data-rig] a.mod[data-sec]')];
const toggles: Toggle[] = mods.flatMap((link) => {
  const svg = link.querySelector<SVGSVGElement>('[data-gear]');
  const g = svg?.querySelector<SVGGElement>('[data-lever]');
  if (!svg || !g) return [];
  drawLever(g, -LEVER.throw);
  return [{ id: link.dataset.sec ?? '', link, svg, g, a: -LEVER.throw, run: null }];
});
const setLever = (t: Toggle, a: number): void => {
  t.a = a;
  drawLever(t.g, a);
};
/** Move a lever to up or down on its own, as a held toggle's solenoid does: quick, hard against its stop. */
const throwLever = (t: Toggle, up: boolean, then?: () => void): void => {
  const to = up ? LEVER.throw : -LEVER.throw;
  t.run?.stop();
  if (t.a === to) return then?.();
  t.run = tween(t.a, to, time('--dur-snap'), easing('--ease-out'), (a) => setLever(t, a), () => {
    t.run = null;
    then?.();
  });
};

const links = [...document.querySelectorAll<HTMLAnchorElement>('a[data-sec]')];
const inView = new Set<string>();
let busy = false;
let bypass = false;
/** The section you are in, on the console and the bar: its lamp lit, its lever up, the others down. */
const show = (id: string | null): void => {
  for (const a of links) {
    const on = a.dataset.sec === id;
    a.toggleAttribute('data-on', on);
    if (on) a.setAttribute('aria-current', 'location');
    else a.removeAttribute('aria-current');
  }
  for (const t of toggles) throwLever(t, t.id === id);
};
// The section you are reading: the one crossing a line 40% down the screen. Not while an order or a trip is under
// way: the switch the arm flipped holds until the page arrives.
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

/** Follow a link as the page would (fast travel picks it up), without the console's own handling. */
const follow = (a: HTMLAnchorElement): void => {
  bypass = true;
  a.click();
  bypass = false;
};

// ---- Orders for the arm.
/** Send the arm a push; if it is still finishing the last one (backing off), try again each frame for a moment.
 *  without: what to do if the arm never takes it (still mode, no arm). */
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
/** Whether the arm's tip, in a drawing's units, is on the part it pushes: within half a width of its centre line. */
const onLine = (p: Vec, half: number): boolean => Math.abs(p.x) <= half;

/** The push under a section lever: from just under its paddle, down, to just past its centre. */
const leverPath = (t: Toggle): [Vec, Vec] => {
  const tip = LEVER.length * Math.sin(LEVER.throw);
  return [out(t.svg, 0, tip + 9), out(t.svg, 0, -4)];
};

/** The arm flips a section's lever up. The lever follows the claw's tip until it is past centre, then snaps over. */
const flip = (t: Toggle, then: () => void): void => {
  t.run?.stop();
  let over = false;
  let finished = false;
  const snap = (): void => {
    if (over) return;
    over = true;
    throwLever(t, true, () => show(t.id));
  };
  const finish = (): void => {
    if (finished) return;
    finished = true;
    snap();
    setTimeout(then, time('--dur-snap') * 2);
  };
  order(
    {
      path: leverPath(t),
      tool: 'tap',
      done: finish,
      track: (tip) => {
        if (over) return;
        const p = into(t.svg, tip);
        if (!onLine(p, LEVER.bladeW)) return;
        // The tip is on the paddle's end, which is half the paddle's thickness below the end's centre.
        const s = Math.max(-1, Math.min(1, -(p.y - LEVER.thick / 2) / LEVER.length));
        const a = Math.min(LEVER.throw, Math.asin(s));
        if (a > t.a) setLever(t, a);
        if (a >= 0) snap();
      },
    },
    finish,
  );
  // Should the push never end, the switch still goes.
  setTimeout(finish, time('--kill-wait') + 2000);
};

/** A section: its lever up and the page on its way. From the console with the arm; from the keyboard at once. */
const go = (t: Toggle, arm: boolean): void => {
  busy = true;
  const travel = (): void => {
    busy = false;
    follow(t.link);
  };
  if (arm) flip(t, travel);
  else {
    show(t.id);
    setTimeout(travel, time('--dur-snap'));
  }
};

/** From the bar: back up to the arm, then the arm works the switch. */
const toArm = (then: () => void): void => {
  const top = document.querySelector<HTMLAnchorElement>('[data-bar-top]');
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

const prime = (path: [Vec, Vec] | null): void => {
  if (!hero || still) return;
  const r: PrimeRequest = { path, tool: 'tap' };
  hero.dispatchEvent(new CustomEvent('arm:prime', { detail: r }));
};

for (const t of toggles) {
  // The pointer over a switch: the claw lines up under its lever, so a click only has to push.
  t.link.addEventListener('pointerenter', (e) => {
    if (e.pointerType !== 'touch' && !busy && t.a < 0) prime(leverPath(t));
  });
  t.link.addEventListener('pointerleave', () => busy || prime(null));
}

for (const a of links) {
  a.addEventListener('click', (e) => {
    if (bypass || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    if (busy) return;
    const t = toggles.find((x) => x.id === a.dataset.sec);
    if (!t) return follow(a);
    // The keyboard goes at once, and so does still mode.
    const arm = e.detail !== 0 && !still;
    if (!a.closest('[data-rig]') && arm) {
      busy = true;
      toArm(() => go(t, true));
      return;
    }
    go(t, arm);
  });
}

// ---- The kill switch: the arm lifts the cover, then flips the toggle; the lamp lights. What it sets off (the crash
// screen, the game, the repair) comes next; for now it says so, and the cover drops back, knocking the toggle off.
const kill = document.querySelector<HTMLElement>('[data-rig] [data-kill]');
const kgear = kill?.querySelector<SVGSVGElement>('[data-kgear]');
const coverG = kgear?.querySelector<SVGGElement>('[data-cover]');
const batG = kgear?.querySelector<SVGGElement>('[data-bat]');
const toastEl = document.querySelector<HTMLElement>('[data-toast]');
let toastTimer = 0;
const toast = (text: string): void => {
  if (!toastEl) return;
  toastEl.textContent = text;
  toastEl.setAttribute('data-on', '');
  clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => toastEl.removeAttribute('data-on'), time('--kill-wait'));
};

const coverPath = (): [Vec, Vec] | null =>
  kgear ? [out(kgear, 0, COVER.hinge + COVER.length + 9), out(kgear, 0, COVER.hinge + COVER.length * Math.cos(1.33))] : null;
const batPath = (): [Vec, Vec] | null => {
  if (!kgear) return null;
  const tip = BAT.pivot + BAT.length * Math.sin(BAT.throw);
  return [out(kgear, 0, tip + BAT.ball + 4), out(kgear, 0, BAT.pivot - 4)];
};

if (kill && kgear && coverG && batG) {
  const k = { cover: 0, bat: -BAT.throw, run: null as Tween | null };
  const setCover = (a: number): void => {
    k.cover = a;
    drawCover(coverG, a);
  };
  const setBat = (a: number): void => {
    k.bat = a;
    drawBat(batG, a);
  };
  setCover(0);
  setBat(-BAT.throw);
  const state = (s: 'safe' | 'open' | 'on'): void => {
    kill.dataset.state = s;
  };

  /** The cover drops back; on its way down it knocks the toggle off, as a guard does. */
  const reset = (): void => {
    k.run?.stop();
    k.run = tween(k.cover, 0, time('--dur-base'), easing('--ease-in-out'), (a) => {
      setCover(a);
      if (a < COVER.detent && k.bat > -BAT.throw) {
        setBat(-BAT.throw);
        state('safe');
      }
    }, () => {
      k.run = null;
      state('safe');
      busy = false;
    });
  };
  const fire = (): void => {
    state('on');
    toast('Kill switch on. The crash screen, the game and the repair come in the next stage.');
    setTimeout(reset, time('--kill-wait'));
  };
  const openCover = (then: () => void): void => {
    k.run?.stop();
    k.run = tween(k.cover, COVER.open, time('--dur-snap') * 2, easing('--ease-out'), setCover, () => {
      k.run = null;
      state('open');
      then();
    });
  };
  const batOn = (then: () => void): void => {
    k.run?.stop();
    k.run = tween(k.bat, BAT.throw, time('--dur-snap'), easing('--ease-out'), setBat, () => {
      k.run = null;
      then();
    });
  };

  /** The arm's way: push the cover's lip up past its detent, then push the toggle's ball up past centre. */
  const byArm = (): void => {
    const cover = coverPath();
    const bat = batPath();
    if (!cover || !bat) return;
    let opened = false;
    let flipped = false;
    const toggleStep = (): void => {
      const flipNow = (): void => {
        if (flipped) return;
        flipped = true;
        batOn(fire);
      };
      order(
        {
          path: batPath() ?? bat,
          tool: 'tap',
          done: flipNow,
          track: (tip) => {
            if (flipped) return;
            const p = into(kgear, tip);
            if (!onLine(p, BAT.ball * 1.6)) return;
            const s = Math.max(-1, Math.min(1, -(p.y - BAT.ball - BAT.pivot) / BAT.length));
            const a = Math.min(BAT.throw, Math.asin(s));
            if (a > k.bat) setBat(a);
            if (a >= 0) flipNow();
          },
        },
        flipNow,
      );
    };
    const openNow = (): void => {
      if (opened) return;
      opened = true;
      openCover(toggleStep);
    };
    order(
      {
        path: cover,
        tool: 'tap',
        done: openNow,
        track: (tip) => {
          if (opened) return;
          const p = into(kgear, tip);
          if (!onLine(p, COVER.half + 4)) return;
          // The tip is under the lip: the cover's open as far as the lip has been pushed up.
          const c = Math.max(-1, Math.min(1, (p.y - 2 - COVER.hinge) / COVER.length));
          const a = Math.acos(c);
          if (a > k.cover) setCover(a);
          if (a >= COVER.detent) openNow();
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
    if (!arm) return now();
    if (fromBar) toArm(byArm);
    else byArm();
  };
  kill.querySelector<HTMLButtonElement>('[data-kill-btn]')?.addEventListener('click', (e) => start(e.detail !== 0 && !still, false));
  document.querySelector<HTMLButtonElement>('[data-kill-bar]')?.addEventListener('click', (e) => start(e.detail !== 0 && !still, true));
  kill.addEventListener('pointerenter', (e) => {
    if (e.pointerType !== 'touch' && !busy && kill.dataset.state === 'safe') prime(coverPath());
  });
  kill.addEventListener('pointerleave', () => busy || prime(null));
}

// ---- Where the rig hangs: where the arm can reach every switch on it and the parked arm covers none of it, as high
// as it can, as near the middle as it can. The arm cannot reach close to its own base, nor the top corners, and at
// rest it stands in front of much of what it can reach, so where that is depends on its size: beside the parked arm,
// lower or higher, on rods from the header.
const rig = document.querySelector<HTMLElement>('[data-rig]');
const paths = (): [Vec, Vec][] => {
  const all = toggles.map(leverPath);
  const c = coverPath();
  const b = batPath();
  if (c) all.push(c);
  if (b) all.push(b);
  return all;
};
function place(): void {
  if (!rig || !hero) return;
  const body = rig.firstElementChild as HTMLElement | null;
  const h = hero.getBoundingClientRect();
  const set = (x: number, drop: number): void => {
    rig.style.setProperty('--rig-x', `${Math.round(x)}px`);
    rig.style.setProperty('--drop', `${Math.round(drop)}px`);
    rig.toggleAttribute('data-drop', drop > 0);
    rig.setAttribute('data-placed', '');
  };
  const ask = (q: CanRequest): CanRequest => {
    hero.dispatchEvent(new CustomEvent('arm:can', { detail: q }));
    return q;
  };
  // The parked arm, and a margin round it, so the rig never sits under it.
  const park = still ? [] : (ask({ pts: [], tool: 'tap' }).park ?? []);
  const name = hero.querySelector('[data-console] .name')?.getBoundingClientRect();
  const top = hero.querySelector('[data-arm-top]');
  const margin = parseFloat(getComputedStyle(top ?? hero).paddingInlineStart) || 0;
  const bar = (top?.getBoundingClientRect().bottom ?? h.top) - h.top;
  const bench = (hero.querySelector('[data-arm-bench]')?.getBoundingClientRect().top ?? h.bottom) - h.top;

  /** Where the rig can hang at its present size: [x, drop], or null. Level with the RON plate in the header, or
   *  hung below the header's edge on rods at least a step long; as high as it can, as near the middle as it can. */
  const fit = (): [number, number] | null => {
    const r = rig.getBoundingClientRect();
    const drop0 = parseFloat(rig.style.getPropertyValue('--drop')) || 0;
    const top0 = r.top - h.top - drop0;
    const left0 = r.left - h.left;
    const centre = (h.width - r.width) / 2;
    const right = h.width - margin - r.width;
    if (still) return [centre, 0];
    // Each push, as offsets from the rig's top left.
    const rel = paths().map(([a, b]) => [
      { x: a.x - h.left - left0, y: a.y - h.top - top0 - drop0 },
      { x: b.x - h.left - left0, y: b.y - h.top - top0 - drop0 },
    ]);
    const air = r.height * 0.06;
    const clear = (x: number, drop: number): boolean => {
      const y = top0 + drop;
      return park.every((c) => {
        const dx = Math.max(x - c.x, 0, c.x - (x + r.width));
        const dy = Math.max(y - c.y, 0, c.y - (y + r.height));
        return Math.hypot(dx, dy) > c.r + air;
      });
    };
    // Every push whole: its two ends, then points along it, since the claw goes round any place on the way it cannot
    // reach instead of pushing straight up the lever.
    const along = [0.2, 0.4, 0.6, 0.8];
    const can = (x: number, drop: number): boolean => {
      const at = (p: Vec): Vec => ({ x: x + p.x, y: top0 + drop + p.y });
      const ends = ask({ pts: rel.map(([, b]) => at(b)), froms: rel.map(([a]) => at(a)), tool: 'tap' }).ok;
      if (!ends?.length || !ends.every(Boolean)) return false;
      const mids = rel.flatMap(([a, b]) => along.map((k) => at({ x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k })));
      return ask({ pts: mids, tool: 'tap' }).ok?.every(Boolean) ?? false;
    };
    const hang = bar + px('--space-4') - top0;
    const lowest = bench - top0 - r.height - air;
    const drops = [0];
    for (let d = hang; d <= lowest; d += 8) drops.push(d);
    for (const drop of drops) {
      const lo = drop === 0 && name ? name.right - h.left + air : margin;
      // The run of places that work nearest the middle; the rig goes well inside it, not at its edge.
      let run: [number, number] | null = null;
      let from: number | null = null;
      for (let x = lo; x <= right + 4; x += 4) {
        const ok = x <= right && clear(x, drop) && can(x, drop);
        if (ok && from === null) from = x;
        if (!ok && from !== null) {
          const q: [number, number] = [from, x - 4];
          const off = (z: [number, number]): number => Math.max(0, z[0] - centre, centre - z[1]);
          if (!run || off(q) < off(run)) run = q;
          from = null;
        }
      }
      if (!run) continue;
      const k = (run[1] - run[0]) / 4;
      return [Math.min(Math.max(centre, run[0] + k), run[1] - k), drop];
    }
    return null;
  };
  // As big as the arm's size asks for, a little bigger where there is room (never past the largest), smaller only
  // where it must be.
  const max = parseFloat(token('--console-max')) || 1;
  for (const f of [1.3, 1.15, 1, 0.92, 0.85, 0.78]) {
    body?.style.setProperty('--fit', String(f));
    if (f > 1 && (parseFloat(getComputedStyle(body ?? rig).zoom) || 1) > max + 0.001) continue;
    const at = fit();
    if (at) return set(...at);
  }
  // Nowhere that works (the arm not set up yet): the middle, level with the header, for now.
  body?.style.setProperty('--fit', '1');
  set((h.width - rig.getBoundingClientRect().width) / 2, 0);
}
// Measured once the fonts are in, since the legends set the plates' widths.
const placeSoon = (): void => void document.fonts.ready.then(place);
hero?.addEventListener('arm:ready', placeSoon);
if (still || !hero) placeSoon();
// Should the arm never say it is ready, show the rig anyway.
setTimeout(() => rig?.hasAttribute('data-placed') || place(), time('--kill-wait'));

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
