// Sections behind the blast door (DESIGN.md "Sections behind the door"). The owner: "we see the hero/home first, and
// when we click a section it transitions as if its closing a blast door, then it opens again showing the new
// section." So the page is four views, one shown at a time: the home view (the hero, with the arm), Work, the Lab
// and About. A trip to another view shuts the door over the one you are in; sealed, the view behind it changes and
// the page is back at its top; then the door opens on the new one. Within a view, links travel as before.
// - The address follows the view (#work, #about, #contact; the home view has none), so Back and Forward work and a
//   link to a section opens on it. The nav strip hands its trips here ('strip:follow') once the arm has pressed the
//   switch; any other link to another view (the hero's) comes here on its click.
// - html[data-view] names the view shown; html[data-door] marks a run. The home view, hidden, keeps its size (out of
//   sight, inert), so the arm keeps its measure; the others leave the page.
// - The door always takes its whole time (DESIGN.md "Heavy"). A click on another view's link while it runs goes on there
//   once it has opened.
// - Still mode and reduced motion change the view at once. Keyboard trips go through the door like any other: it
//   is the page changing, not a button's feedback.
import { build, type Built } from './door';

const root = document.documentElement;
const still = root.dataset.motion === 'still' || matchMedia('(prefers-reduced-motion: reduce)').matches;
const door = document.querySelector<HTMLElement>('[data-door]');
/** A view's id: 'top' (the home view, the hero) or a section's. */
type View = string;
const panes = new Map<View, HTMLElement>();
let names: readonly { id: string; title: string }[] = [];
const title = document.title;

/** The view an element is in: the view itself, or the one holding it. */
const viewOf = (id: string): View | null => {
  const el = id ? document.getElementById(id) : null;
  if (!el) return null;
  for (const [v, box] of panes) if (box === el || box.contains(el)) return v;
  return null;
};
/** A place every view but the Lab ends on (the bench, #contact): in none of them. */
const shared = (id: string): boolean => !!id && !!document.getElementById(id)?.hasAttribute('data-place');
const fromHash = (): { view: View; at: string } => {
  const at = decodeURIComponent(location.hash.slice(1));
  if (shared(at)) return { view: current === 'lab' ? 'top' : current, at };
  return { view: viewOf(at) ?? 'top', at };
};

let current: View = 'top';
/** Show one view: the rest out of sight and out of reach. */
const show = (v: View): void => {
  current = v;
  for (const [id, el] of panes) {
    const on = id === v;
    el.toggleAttribute('data-off', !on);
    el.inert = !on;
  }
  root.dataset.view = v;
  const name = document.querySelector<HTMLElement>('[data-page-name]');
  if (name) name.hidden = v === 'top';
  const t = names.find((x) => x.id === v)?.title;
  document.title = t ? `${t}: ${title}` : title;
};
/** At the view's top, or at the place in it a link named. */
const land = (v: View, at: string): void => {
  const el = at && at !== v ? document.getElementById(at) : null;
  if (el) el.scrollIntoView({ behavior: 'instant', block: 'start' });
  else scrollTo({ top: 0, behavior: 'instant' });
};
/** Focus where a screen reader should start: the heading of the place a link named, else the view's. */
const focusIn = (v: View, at = ''): void => {
  const el = at && at !== v ? document.getElementById(at) : null;
  const place = el?.hasAttribute('data-place') ? (el.parentElement?.querySelector<HTMLElement>('[data-hello]') ?? null) : el;
  const h = place?.querySelector<HTMLElement>('h2, h3') ?? panes.get(v)?.querySelector<HTMLElement>(v === 'top' ? 'h1' : 'h2');
  if (!h) return;
  if (!h.hasAttribute('tabindex')) h.setAttribute('tabindex', '-1');
  h.focus({ preventScroll: true });
};
const address = (v: View, at: string): string => {
  const u = new URL(location.href);
  u.hash = v === 'top' ? '' : at || v;
  return u.href;
};

const frame = (): Promise<number> => new Promise((r) => requestAnimationFrame(r));
let running = false;
/** The most the door moves on in one frame (ms). */
const STEP = 50;
/** Where the run under way is going. */
let bound: View = 'top';
let queued: { v: View; at: string; push: boolean } | null = null;
/** A trip to view v (at a place in it): through the door, or at once in still mode. */
async function go(v: View, at: string, push: boolean): Promise<void> {
  if (running) {
    queued = { v, at, push };
    return;
  }
  if (push) history.pushState(null, '', address(v, at));
  if (still || !door) {
    show(v);
    land(v, at);
    focusIn(v, at);
    return;
  }
  running = true;
  bound = v;
  root.dataset.door = '';
  const run: Built = build(innerWidth, innerHeight);
  door.innerHTML = run.html;
  let last = performance.now();
  let swapped = false;
  for (let t = 0; t < run.T || !swapped; ) {
    run.apply(door, Math.min(t, run.T - 1));
    if (!swapped && t >= run.swap) {
      swapped = true;
      show(v);
      land(v, at);
    }
    const now = await frame();
    // However slow a frame (the view laid out behind it is one), the door goes on from where it was and never skips, and
    // is seen shut before the view changes.
    t = Math.min(t + Math.min(now - last, STEP), swapped ? Infinity : Math.max(t, run.swap));
    last = now;
  }
  run.apply(door, run.T);
  door.innerHTML = '';
  delete root.dataset.door;
  running = false;
  focusIn(v, at);
  const next = queued;
  queued = null;
  if (next && next.v !== current) void go(next.v, next.at, next.push);
}

/** Where a link goes, if it is to a view of this page other than from. */
const target = (a: HTMLAnchorElement, from = current): { view: View; at: string } | null => {
  const u = new URL(a.href);
  if (u.origin + u.pathname + u.search !== location.origin + location.pathname + location.search || !u.hash) return null;
  const at = decodeURIComponent(u.hash.slice(1));
  const view = shared(at) ? (from === 'lab' ? 'top' : null) : viewOf(at);
  return view && view !== from ? { view, at } : null;
};

/** The page's views: the home view and these sections, each the element with its id. */
export function startViews(list: readonly { id: string; title: string }[]): void {
  names = list;
  for (const id of ['top', ...list.map((s) => s.id)]) {
    const el = document.getElementById(id);
    if (el) panes.set(id, el);
  }
  if (!panes.size) return;
  const first = fromHash();
  show(first.view);
  if (first.view !== 'top' || shared(first.at)) land(first.view, first.at);

  // The strip's switches: the arm has pressed one, and the page would go.
  document.addEventListener('strip:follow', (e) => {
    const a = (e as CustomEvent<HTMLAnchorElement>).detail;
    const t = target(a);
    if (!t) return;
    e.preventDefault();
    void go(t.view, t.at, true);
  });
  // Any other link to another view. The strip's own switches are the strip's (it sends them here once pressed).
  document.addEventListener(
    'click',
    (e) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = e.target instanceof Element ? e.target.closest('a') : null;
      if (running) {
        const t = a && target(a, bound);
        if (t) queued = { v: t.view, at: t.at, push: true };
        if (a && (t || target(a, ''))) {
          e.preventDefault();
          e.stopPropagation();
        }
        return;
      }
      if (!a || a.hasAttribute('data-sec')) return;
      const t = target(a);
      if (!t) return;
      e.preventDefault();
      void go(t.view, t.at, true);
    },
    { capture: true },
  );
  // The site restarting after the crash (the strip's 'intro-replay', under the intro) starts again on the home view.
  document.addEventListener('intro-replay', () => {
    if (current === 'top') return;
    history.replaceState(null, '', address('top', ''));
    show('top');
  });
  addEventListener('popstate', () => {
    const t = fromHash();
    // With the door under way: from where it is going.
    if (t.view !== (running ? bound : current)) void go(t.view, t.at, false);
    else queued = null;
  });
}
