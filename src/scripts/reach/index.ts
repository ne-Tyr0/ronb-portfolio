// The arm out of view (DESIGN.md "Out-of-view arm drafts", "Work, centered"): on Work and the Lab there is no arm on
// screen, yet the bar's switches are still pushed by one, each view's own (src/scripts/reach/jointed.ts): Work's let
// down out of the bar at one spot, the Lab's from off the right edge. It waits out of sight and comes out only when a
// switch is clicked: it lines its tool up under the switch, pointing up, and a rod slides out of the tool and pushes
// the button in, against its spring (src/scripts/weight.ts), at a real servo's pace, on every trip. A section's lamp
// lights as it goes home, and a moment later the page sets off through the blast door (src/scripts/views.ts),
// which shuts over the arm going back; the section you are in has its button down. Kill: the rod nudges its guard aside, or presses the armed button; a click while
// the arm goes back waits until it is home. On About a satellite dish does it, by a signal to a
// dial let down out of the bar (src/scripts/reach/signal.ts); the page goes back up to it first, and stands still until it
// is done. The switch's state, the prompt and the crash stay the strip's
// (src/scripts/strip, 'kill:reach'), and the bar's guard follows its state, whoever moved it. The keyboard, still mode
// and reduced motion are left to the strip, which works the switches at once.
import type { Vec } from '../arm/math';
import { BUTTON, GUARD, PLATE_DEPTH, discAngle, discY, plateTransforms } from '../strip/hardware';
import { easing, px, time } from '../tokens';
import { PUSH, cap, load, resist, thud } from '../weight';
import { antenna } from '../world/antenna';
import { jointed } from './jointed';
import { signal } from './signal';
import { clamp, tween, servo, wait, PACE, type Machine } from './motion';

/** A thing the rod pushes, on screen: where the rod meets it, how much further it goes, and what to do as it goes. */
interface Push {
  at: Vec;
  depth: number;
  track: (tip: Vec) => void;
  /** The rod is back in. */
  end?: () => void;
}

/** Each view's arm. The others have none: there the strip works the bar's switches. */
const MACHINES: Record<string, () => Machine> = {
  work: () => jointed('ink', 'top'),
  lab: () => jointed('cast', 'side'),
};

export function startReach(layer: SVGSVGElement): void {
  const root = document.documentElement;
  const bar = document.querySelector<HTMLElement>('[data-dbar]');
  if (!bar) return;
  const still = (): boolean => root.dataset.motion === 'still' || matchMedia('(prefers-reduced-motion: reduce)').matches;
  const inOut = easing('--ease-in-out');
  const out = easing('--ease-out');
  const secs = [...bar.querySelectorAll<HTMLAnchorElement>('a[data-sec]')];
  const killBtn = bar.querySelector<HTMLButtonElement>('[data-kill-bar]');
  const kill = killBtn?.closest<HTMLElement>('[data-kill]') ?? null;
  const guard = killBtn?.querySelector<SVGSVGElement>('[data-guard]') ?? null;

  let view = '';
  let machine: Machine | null = null;
  let busy = false;
  /** The last switch clicked while the arm was going back: it does that next, once it is home. */
  let next: (() => void) | null = null;
  /** The visit under way: a new view ends it, and the old arm's last moves go on unseen. */
  let visit = 0;
  /** The dish's trip under way: only the last one lets the page go again. */
  let trip = 0;
  /** Where the switches were when the machine was built. */
  let built = '';

  // ---- Where a switch is on screen: its drawing's units to the viewport.
  const toScreen = (svg: SVGSVGElement, x: number, y: number): Vec => {
    const r = svg.getBoundingClientRect();
    const k = r.width / (BUTTON.half * 2);
    return { x: r.left + (x + BUTTON.half) * k, y: r.top + y * k };
  };
  const scaleOf = (svg: SVGSVGElement): number => svg.getBoundingClientRect().width / (BUTTON.half * 2);
  const switches = (): SVGSVGElement[] =>
    [...secs.map((a) => a.querySelector<SVGSVGElement>('[data-button]')), guard].filter((s): s is SVGSVGElement => !!s);
  const where = (): { targets: Vec[]; key: string } => {
    const targets = switches().map((sv) => toScreen(sv, 0, BUTTON.bottom));
    return { targets, key: `${innerWidth}x${innerHeight} ${targets.map((p) => `${Math.round(p.x)},${Math.round(p.y)}`).join(' ')}` };
  };

  /** The view's machine, parked out of sight, told where the switches are. */
  function build(): void {
    layer.replaceChildren();
    built = '';
    if (!machine) return;
    const { targets, key } = where();
    if (!targets.length || !switches()[0]?.getBoundingClientRect().width) return;
    layer.setAttribute('viewBox', `0 0 ${innerWidth} ${innerHeight}`);
    const g = document.createElementNS('http://www.w3.org/2000/svg', 'g');
    layer.append(g);
    // Work's arm comes down between the last section and Kill, clear of both.
    const n = targets.length;
    const spot = n > 1 ? (targets[n - 2]!.x + targets[n - 1]!.x) / 2 : targets[0]!.x;
    machine.setUp(g, layer, { W: innerWidth, H: innerHeight, targets, bar: px('--bar-h'), spot });
    built = key;
  }
  /** The view's title, its words on screen, a box a line, as tall as the letters: the arm keeps off them. */
  const title = (): DOMRect[] =>
    [...document.querySelectorAll(`#${CSS.escape(view)} [data-keep] > *`)].flatMap((e) => {
      const r = document.createRange();
      r.selectNodeContents(e);
      return [...r.getClientRects()].map((b) => new DOMRect(b.x, b.y + b.height * 0.2, b.width, b.height * 0.6));
    });
  /** On a new view, its own machine (or none). */
  const enter = (): void => {
    const v = root.dataset.view ?? '';
    if (v === view) return;
    view = v;
    visit++;
    trip++;
    busy = false;
    next = null;
    delete root.dataset.pressing;
    machine = MACHINES[v]?.() ?? null;
    antenna?.free();
    build();
  };

  /** Comes out, pushes, and goes back; a moment after the push is home, what follows from it. */
  async function reach(p: Push, then?: () => void): Promise<void> {
    const m = machine;
    if (!m) return;
    const my = ++visit;
    const on = (): boolean => my === visit;
    busy = true;
    const r = await m.out(p.at, title());
    if (!on()) return;
    // The rod slides out until it meets the switch; then the load comes on, and it goes in; then it slides back.
    await tween(PACE.rodOut, (t) => on() && void m.rod(r * servo(t)));
    if (!on()) return;
    await tween(PUSH * 1000, (t) => on() && p.track(m.rod(r + p.depth * resist(t), load(t))));
    if (!on()) return;
    await wait(time('--thud-hold'));
    if (!on()) return;
    then?.();
    await tween(PACE.rodBack, (t) => on() && p.track(m.rod((r + p.depth) * (1 - servo(t)), 0.25 * (1 - t))));
    p.end?.();
    if (!on()) return;
    await m.back();
    if (!on()) return;
    busy = false;
    const queued = next;
    next = null;
    queued?.();
  }

  // ---- The section switches: a push button each; home, it acts, and the blow goes through the page. rest: how far in it
  // stays.
  const pushButton = (svg: SVGSVGElement, rest: number, home: () => void): Push => {
    const k = scaleOf(svg);
    const face = toScreen(svg, 0, BUTTON.bottom);
    const c = cap(svg);
    let done = false;
    return {
      at: face,
      depth: BUTTON.travel * k,
      track: (tp) => {
        const d = clamp((face.y - tp.y) / k, 0, BUTTON.travel);
        if (done && d <= rest) c.free();
        else c.hold(d);
        if (!done && d >= BUTTON.travel - 0.2) {
          done = true;
          thud();
          home();
        }
      },
      end: () => c.free(),
    };
  };
  /** Its lamp, on the bar and in the hero's strip: the strip takes the lamps back once the page has gone. */
  const light = (id: string): void => {
    for (const a of document.querySelectorAll<HTMLAnchorElement>('a[data-sec]')) a.toggleAttribute('data-on', a.dataset.sec === id);
  };
  /** Back, forward or an address, while an arm is at a switch: that is where the visitor goes, and the press ends there. */
  let moved = 0;
  addEventListener('popstate', () => {
    moved++;
    next = null;
    asks = false;
  });
  /** The page sets off for the section: the blast door takes the trip (src/scripts/views.ts). */
  const travel = (a: HTMLAnchorElement): void => void document.dispatchEvent(new CustomEvent('strip:follow', { detail: a, cancelable: true }));

  // ---- Kill: its guard nudged aside, or its armed button pressed. The strip keeps the state and asks.
  /** The prompt is on its way: a switch clicked while the arm was at Kill is not pressed under it. */
  let asks = false;
  const killPressed = (): void => {
    asks = !document.dispatchEvent(new CustomEvent('kill:reach', { detail: 'press', cancelable: true }));
    if (asks) next = null;
  };
  if (kill) new MutationObserver(() => (asks = false)).observe(kill, { attributes: true, attributeFilter: ['data-state'] });
  let nudgeKill: (() => Push) | null = null;
  let pressKill: (() => Push) | null = null;
  let settleKill = (): void => {};
  if (kill && guard) {
    const plate = guard.querySelector<SVGGElement>('[data-plate]');
    const depthG = guard.querySelector<SVGGElement>('[data-plate-depth]');
    if (plate && depthG) {
      const { open: OPEN, detent: DETENT, nudge: NUDGE } = GUARD;
      const [DX, DY] = PLATE_DEPTH;
      let angle = 0;
      const setPlate = (a: number): void => {
        angle = a;
        const [d, f] = plateTransforms(a);
        depthG.setAttribute('transform', d);
        plate.setAttribute('transform', f);
      };
      /** The plate's move, the latest one only: up and aside, quick; let go, down by its weight. */
      let flight = 0;
      const fly = (to: number): void => {
        const my = ++flight;
        const from = angle;
        const ms = still() ? 0 : to > from ? 160 : 520;
        void tween(ms, (t) => my === flight && setPlate(from + (to - from) * (to > from ? out(t) : inOut(t))));
      };
      // The bar's guard follows the switch, whoever moved it: this arm, the keyboard, the hero's arm, the restart.
      const follow = (): void => {
        const s = kill.dataset.state;
        if (s === 'safe') {
          if (angle > 0.001) fly(0);
        } else if (angle < OPEN - 0.001) fly(OPEN);
      };
      new MutationObserver(follow).observe(kill, { attributes: true, attributeFilter: ['data-state'] });
      follow();

      /** Into the face's own units, from the screen. */
      const faceAt = (p: Vec): Vec => {
        const r = guard.getBoundingClientRect();
        const k = r.width / (BUTTON.half * 2);
        return { x: (p.x - r.left) / k - BUTTON.half - DX, y: (p.y - r.top) / k - DY };
      };
      /** Under the shut disc, right of its middle: pushed past the detent, the plate flies aside and the switch is
       *  armed. */
      nudgeKill = (): Push => {
        let flown = false;
        return {
          at: toScreen(guard, NUDGE + DX, discY(NUDGE, 0) + DY),
          depth: (discY(NUDGE, 0) - discY(NUDGE, DETENT) + 2) * scaleOf(guard),
          track: (tp) => {
            if (flown) return;
            const f = faceAt(tp);
            if (f.y >= discY(NUDGE, 0)) return;
            const a = discAngle({ x: NUDGE, y: f.y }, 0, OPEN);
            if (a > angle) setPlate(a);
            if (a >= DETENT) {
              flown = true;
              document.dispatchEvent(new CustomEvent('kill:reach', { detail: 'open' }));
            }
          },
        };
      };
      pressKill = (): Push =>
        pushButton(guard, 0, killPressed);
      // Should the strip not have taken it, the plate falls back.
      settleKill = follow;
    }
  }

  // ---- A click on the bar: in a view with an arm, the arm does it. Capture, so the strip never sees it.
  bar.addEventListener(
    'click',
    (e) => {
      if ((!machine && !sends()) || e.detail === 0 || still() || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const t = e.target instanceof Element ? e.target : null;
      const a = t?.closest<HTMLAnchorElement>('a[data-sec]');
      const k = t?.closest('[data-kill-bar]');
      if (!a && !k) return;
      e.preventDefault();
      e.stopPropagation();
      if ('door' in root.dataset || asks) return;
      if (busy) {
        // Kill only once its cover is open: a double click on the cover is not a press on the button under it.
        if (a || kill?.dataset.state === 'open') next = () => work(a);
        return;
      }
      work(a);
    },
    { capture: true },
  );
  /** On About the dish is there to do it. */
  const sends = (): boolean => view === 'about' && !!antenna;
  /** The page back up to the dish: scrolled at all, it is on its way out of the screen, and it would be somewhere
   *  else by the time it is done. */
  async function up(): Promise<void> {
    const there = (): boolean => scrollY < 1 && !('out' in root.dataset);
    if (there()) return;
    scrollTo({ top: 0, behavior: 'smooth' });
    for (let i = 0; i < 50 && !there(); i++) await wait(30);
    if (scrollY >= 1) scrollTo({ top: 0, behavior: 'instant' });
    await wait(60);
  }
  /** The dish presses a section's switch, or (none) Kill's. */
  async function send(a: HTMLAnchorElement | null): Promise<void> {
    const name = (a ?? killBtn)?.querySelector('.name');
    const state = kill?.dataset.state;
    if (!name || !antenna || (!a && state !== 'safe' && state !== 'open')) return;
    const my = ++trip;
    const on = (): boolean => my === trip;
    const was = moved;
    busy = true;
    root.dataset.pressing = '';
    await up();
    if (!on()) return;
    const r = name.getBoundingClientRect();
    // Kill's guard first, then its button, in one go.
    await signal(layer, antenna, bar!.offsetHeight, {
      x: r.left + r.width / 2,
      kill: a ? undefined : state,
      on,
      opened: () => void document.dispatchEvent(new CustomEvent('kill:reach', { detail: 'open' })),
      full: () => {
        thud();
        if (!a) return killPressed();
        if (was !== moved) return;
        light(a.dataset.sec ?? '');
        setTimeout(() => on() && was === moved && travel(a), time('--thud-hold'));
      },
    });
    if (!on()) return;
    delete root.dataset.pressing;
    busy = false;
    const queued = next;
    next = null;
    queued?.();
  }
  /** A section's button, pushed home: its lamp. */
  const press = (a: HTMLAnchorElement): Push | null => {
    const svg = a.querySelector<SVGSVGElement>('[data-button]');
    const was = moved;
    return svg && pushButton(svg, BUTTON.latch, () => was === moved && light(a.dataset.sec ?? ''));
  };
  /** Press a section's switch, or (none) Kill's. */
  function work(a: HTMLAnchorElement | null | undefined): void {
    if (sends()) {
      if (a?.dataset.sec === view) return void scrollTo({ top: 0, behavior: 'smooth' });
      return void send(a ?? null);
    }
    // The switches may have moved since the machine was built (a font arriving, the hero's arm setting its unit).
    if (where().key !== built) build();
    if (!built) return;
    if (a) {
      const id = a.dataset.sec ?? '';
      // The section you are in: its button is down already, and the page only goes back to its top.
      if (id === view) return void scrollTo({ top: 0, behavior: 'smooth' });
      const p = press(a);
      const was = moved;
      if (p) void reach(p, () => was === moved && travel(a));
      return;
    }
    const s = kill?.dataset.state;
    if (s === 'safe' && nudgeKill) void reach(nudgeKill()).then(settleKill);
    else if (s === 'open' && pressKill) void reach(pressKill());
  }

  new MutationObserver(enter).observe(root, { attributes: true, attributeFilter: ['data-view'] });
  addEventListener('resize', () => busy || build());
  enter();
}
