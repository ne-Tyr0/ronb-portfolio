// The marks switchboard and the draft intro, for src/pages/drafts/nav.astro only (DESIGN.md "Nav strip"): the TA mark
// and the RON wordmark, each on or off in each place (the header, the hero's name, the footer, the intro, the tab), kept
// in the address. The home page ships the defaults below. The strip itself is src/scripts/strip.
import { url } from '../../lib/url';
import taRaw from '../../assets/ta-mark.svg?raw';
import ronRaw from '../../assets/ron-mark.svg?raw';

type Mark = 'l' | 'w';

const root = document.documentElement;
const still = root.dataset.motion === 'still';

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

// The kill switch's restart asks for the intro.
document.addEventListener('intro-replay', () => playIntro());
