// The arm out of view (DESIGN.md "Out-of-view arm drafts", "Work, centered"): on Work and the Lab there is no arm on
// screen, yet the bar's switches are still pushed by one, each view's own (src/scripts/reach/jointed.ts): Work's let
// down out of the bar at one spot, the Lab's from off the right edge. It waits out of sight and comes out only when a
// switch is clicked: it lines its tool up under the switch, pointing up, and a rod slides out of the tool and pushes
// the button in, at a real servo's pace. A section's lamp lights at the bottom of the stroke; as the rod comes back
// the page sets off through the blast door (src/scripts/views.ts), which shuts over the arm going back. Kill: the rod
// nudges its guard aside, or presses the armed button. The switch's state, the prompt and the crash stay the strip's
// (src/scripts/strip, 'kill:reach'), and the bar's guard follows its state, whoever moved it. The keyboard, still mode
// and reduced motion are left to the strip, which works the switches at once.
import type { Vec } from '../arm/math';
import { BUTTON, GUARD, PLATE_DEPTH, plateTransforms } from '../strip/ink-svg';
import { easing, px } from '../tokens';
import { jointed } from './jointed';
import { clamp, tween, servo, wait, PACE, type Machine } from './motion';

/** A thing the rod pushes, on screen: where the rod meets it, how much further it goes, and what to do as it goes. */
interface Push {
  at: Vec;
  depth: number;
  track: (tip: Vec) => void;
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
  /** The visit under way: a new view ends it, and the old arm's last moves go on unseen. */
  let visit = 0;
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
  /** On a new view, its own machine (or none). */
  const enter = (): void => {
    const v = root.dataset.view ?? '';
    if (v === view) return;
    view = v;
    visit++;
    busy = false;
    machine = MACHINES[v]?.() ?? null;
    build();
  };

  /** Comes out, pushes, and goes back; then, as the rod is back in, what follows from the push. */
  async function reach(p: Push, then?: () => void): Promise<void> {
    const m = machine;
    if (!m) return;
    const my = ++visit;
    const on = (): boolean => my === visit;
    busy = true;
    const r = await m.out(p.at);
    if (!on()) return;
    // The rod slides out to the switch and on in, holds, then slides back.
    const r1 = r + p.depth;
    await tween(PACE.rodOut, (t) => on() && p.track(m.rod(r1 * servo(t))));
    if (!on()) return;
    await wait(PACE.hold);
    await tween(PACE.rodBack, (t) => on() && p.track(m.rod(r1 * (1 - servo(t)))));
    if (!on()) return;
    then?.();
    await m.back();
    if (on()) busy = false;
  }

  // ---- The section switches: a push button each; its lamp lights at the bottom of the stroke.
  const setDepth = (barrel: SVGGElement, d: number): void => barrel.setAttribute('transform', `translate(0 ${(-d).toFixed(2)})`);
  const pushButton = (svg: SVGSVGElement, barrel: SVGGElement, lit: () => void): Push => {
    const k = scaleOf(svg);
    const face = toScreen(svg, 0, BUTTON.bottom);
    let done = false;
    return {
      at: face,
      depth: (BUTTON.travel + 1.5) * k,
      track: (tp) => {
        const d = clamp((face.y - tp.y) / k, 0, BUTTON.travel);
        setDepth(barrel, d);
        if (!done && d >= BUTTON.travel - 0.5) {
          done = true;
          lit();
        }
      },
    };
  };
  /** Its lamp, on the bar and in the hero's strip: the strip takes the lamps back once the page has gone. */
  const light = (id: string): void => {
    for (const a of document.querySelectorAll<HTMLAnchorElement>('a[data-sec]')) a.toggleAttribute('data-on', a.dataset.sec === id);
  };
  /** The page sets off for the section: the blast door takes the trip (src/scripts/views.ts). */
  const travel = (a: HTMLAnchorElement): void => void document.dispatchEvent(new CustomEvent('strip:follow', { detail: a, cancelable: true }));

  // ---- Kill: its guard nudged aside, or its armed button pressed. The strip keeps the state and asks.
  let nudgeKill: (() => Push) | null = null;
  let pressKill: (() => Push) | null = null;
  let settleKill = (): void => {};
  if (kill && guard) {
    const plate = guard.querySelector<SVGGElement>('[data-plate]');
    const depthG = guard.querySelector<SVGGElement>('[data-plate-depth]');
    const barrel = guard.querySelector<SVGGElement>('[data-barrel]');
    if (plate && depthG && barrel) {
      const { pin, R, L: PL, open: OPEN, detent: DETENT, nudge: NUDGE } = GUARD;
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

      const discY = (x: number, a: number): number => {
        const dx = x + PL * Math.sin(a);
        return pin + PL * Math.cos(a) + Math.sqrt(Math.max(0, R * R - dx * dx));
      };
      /** The angle at which the disc's underside, at x, is at y (it rises as the plate swings aside). */
      const angleAt = (x: number, y: number): number => {
        let lo = 0;
        let hi: number = OPEN;
        for (let i = 0; i < 24; i++) {
          const m = (lo + hi) / 2;
          if (discY(x, m) > y) lo = m;
          else hi = m;
        }
        return (lo + hi) / 2;
      };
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
            const a = angleAt(NUDGE, f.y);
            if (a > angle) setPlate(a);
            if (a >= DETENT) {
              flown = true;
              document.dispatchEvent(new CustomEvent('kill:reach', { detail: 'open' }));
            }
          },
        };
      };
      pressKill = (): Push =>
        pushButton(guard, barrel, () => void document.dispatchEvent(new CustomEvent('kill:reach', { detail: 'press' })));
      // Should the strip not have taken it, the plate falls back.
      settleKill = follow;
    }
  }

  // ---- A click on the bar: in a view with an arm, the arm does it. Capture, so the strip never sees it.
  bar.addEventListener(
    'click',
    (e) => {
      if (!machine || e.detail === 0 || still() || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const t = e.target instanceof Element ? e.target : null;
      const a = t?.closest<HTMLAnchorElement>('a[data-sec]');
      const k = t?.closest('[data-kill-bar]');
      if (!a && !k) return;
      e.preventDefault();
      e.stopPropagation();
      if (busy || 'door' in root.dataset) return;
      // The switches may have moved since the machine was built (a font arriving, the hero's arm setting its unit).
      if (where().key !== built) build();
      if (!built) return;
      if (a) {
        const svg = a.querySelector<SVGSVGElement>('[data-button]');
        const barrel = svg?.querySelector<SVGGElement>('[data-barrel]');
        const id = a.dataset.sec ?? '';
        if (svg && barrel) void reach(pushButton(svg, barrel, () => light(id)), () => travel(a));
        return;
      }
      const s = kill?.dataset.state;
      if (s === 'safe' && nudgeKill) void reach(nudgeKill()).then(settleKill);
      else if (s === 'open' && pressKill) void reach(pressKill());
    },
    { capture: true },
  );

  new MutationObserver(enter).observe(root, { attributes: true, attributeFilter: ['data-view'] });
  addEventListener('resize', () => busy || build());
  enter();
}
