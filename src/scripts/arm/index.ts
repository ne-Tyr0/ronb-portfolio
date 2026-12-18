// The robot arm (DESIGN.md "Robot arm: the ink claw", "Monochrome"): mounts the arm on the hero, feeds it the
// pointer, the keyboard and the header's links, runs it only while something moves, and draws each frame in ink.
// The hero marks its parts with data attributes: data-arm on the hero, data-arm-layer for the drawing,
// data-arm-top (the header: the arm hangs below it), data-arm-bench (the name block: the bench is its top edge),
// data-arm-sheet (the keyboard's focus), and optionally data-arm-light, data-arm-status and data-aim for the
// readout, and data-arm-hang on hardware hanging from the header (the nav strip's switches: no part of the arm goes
// above their underside). ?rec stops the clock and exposes window.__arm, so a script can drive the arm frame by frame
// for stills.
import { Arm, geometry, type Frame, type Keepout, type RodAsk, type Status, type Tool, type Vec } from './rig';
import { createInk } from './ink';
import { colliders, type Circle } from './parts';
import { time } from '../tokens';

const WORDS: Record<Status, string> = {
  parked: 'Parked',
  parking: 'Parking',
  tracking: 'Tracking',
  reach: 'Reaching',
  grip: 'Grip',
  holding: 'Holding',
  press: 'Pressing',
};

/** What a nav button sends the arm (event 'arm:press' on the hero): the part to press (its centre), or a path for the
 *  tool's tip in viewport coordinates (it lines up at the first point and pushes to the second: under a lever, then up
 *  past its centre); the tool; what to run at contact; and, for a path, what to tell each frame of the push about
 *  where the tip is (viewport coordinates), so the part can move with it. The arm sets accepted when it takes the
 *  press. */
/** A switch the rod pushes up, as RodAsk in rig.ts, in viewport coordinates. */
export type RodRequest = RodAsk;

export interface PressRequest {
  el?: Element;
  path?: [Vec, Vec];
  /** Press with the rod instead (tool 'rod'). */
  rod?: RodRequest;
  tool: Tool;
  done: () => void;
  track?: (tip: Vec) => void;
  /** The press is over: the arm has let go of the part. */
  end?: () => void;
  accepted?: boolean;
}

/** A switch the pointer is over or focus is on (event 'arm:prime' on the hero): the claw lines up to press it with
 *  the tool (its centre, or a path as in PressRequest), so a click only has to push. Neither: the pointer or focus
 *  left. */
export interface PrimeRequest {
  el?: Element | null;
  path?: [Vec, Vec] | null;
  rod?: RodRequest | null;
  tool: Tool;
}

/** What a page asks the arm (event 'arm:can' on the hero): could it press at each of these points (hero
 *  coordinates) with this tool, each from the matching point of froms if given (a push along a line)? The answers
 *  come back in ok, one per point; all false until its reach maps are built ('arm:ready' says when). With them, in
 *  park, the parked arm as circles (hero coordinates), for the page to keep clear of. */
export interface CanRequest {
  pts: Vec[];
  froms?: Vec[];
  tool: Tool;
  /** Switches the rod presses (as in PressRequest, viewport coordinates): answers in rodOk. */
  rods?: RodRequest[];
  rodOk?: boolean[];
  ok?: boolean[];
  park?: Circle[];
}
// The status light: lit while the arm moves or holds, dark when parked.
const LIGHT: Record<Status, string> = { parked: 'off', parking: 'live', tracking: 'live', reach: 'live', grip: 'act', holding: 'act', press: 'act' };

const root = document.querySelector<HTMLElement>('[data-arm]');
if (root) mount(root);

function mount(root: HTMLElement): void {
  const one = <T extends Element>(s: string): T => {
    const e = root.querySelector<T>(s);
    if (!e) throw new Error(`arm: missing ${s}`);
    return e;
  };
  const layer = one<HTMLElement>('[data-arm-layer]');
  const bar = one<HTMLElement>('[data-arm-top]');
  const block = one<HTMLElement>('[data-arm-bench]');
  const sheet = one<HTMLElement>('[data-arm-sheet]');
  const light = root.querySelector<HTMLElement>('[data-arm-light]');
  const word = root.querySelector<HTMLElement>('[data-arm-status]');
  const aimOut = root.querySelector<HTMLElement>('[data-aim]');
  const navLinks = [...root.querySelectorAll<HTMLElement>('[data-reach]')];
  const hangs = [...root.querySelectorAll<Element>('[data-arm-hang]')];
  const rec = new URLSearchParams(location.search).has('rec');
  const still = document.documentElement.dataset.motion === 'still';
  const idleAfter = time('--arm-idle') / 1000;
  const arm = new Arm(idleAfter);
  const ink = createInk(layer, time('--arm-boil') / 1000);
  let g = arm.g;
  let recClock = 0;
  const clock = (): number => (rec ? recClock : performance.now());
  let lastInput = -1e9;

  // The readout: the status in words, the light, and where the claw is aimed.
  const readout = (f: Frame): void => {
    const p = f.aim ?? f.tcp;
    const xy = `${String(Math.max(0, Math.round(p.x))).padStart(4, '0')}, ${String(Math.max(0, Math.round(p.y))).padStart(4, '0')}`;
    if (aimOut && aimOut.textContent !== xy) aimOut.textContent = xy;
    if (word && word.textContent !== WORDS[f.status]) word.textContent = WORDS[f.status];
    if (light) light.dataset.state = LIGHT[f.status];
  };

  // A push along a path: each frame, where the tool's tip is, in viewport coordinates, for the part it moves.
  let track: ((tip: Vec) => void) | null = null;
  let end: (() => void) | null = null;
  // Where the hero sits in the viewport, kept between frames: read mid-frame, after the page's own animations have
  // written, it would lay the page out an extra time every frame. It moves only with a scroll, a resize, a change of
  // the hero's size or a font arriving, which clear it.
  let rootBox: DOMRect | null = null;
  const rootRect = (): DOMRect => (rootBox ??= root.getBoundingClientRect());
  const moved = (): void => void (rootBox = null);
  addEventListener('scroll', moved, { passive: true, capture: true });
  addEventListener('resize', moved);
  document.fonts?.addEventListener('loadingdone', moved);

  const draw = (): Frame => {
    const f = arm.frame();
    ink.draw(f);
    // The rod's tip goes to the page before the readout writes its text: where the hero is, and where the page's own
    // switches are, are read while the layout is still clean, so the read costs no layout of its own.
    if (track) {
      const t = arm.pressTip;
      const r = rootRect();
      if (t) track({ x: t.x + r.left, y: t.y + r.top });
      if (f.status !== 'press') track = null;
    }
    if (end && f.status !== 'press') {
      const e = end;
      end = null;
      e();
    }
    readout(f);
    return f;
  };

  // The loop runs only while something moves; a resting pointer sets a timer for the park instead.
  let raf = 0;
  let last = 0;
  let timer = 0;
  const frame = (now: number): void => {
    raf = 0;
    const dt = last ? (now - last) / 1000 : 1 / 60;
    last = now;
    arm.step(dt, (clock() - lastInput) / 1000);
    const f = draw();
    if (f.moving) {
      raf = requestAnimationFrame(frame);
      return;
    }
    last = 0;
    const left = idleAfter - (clock() - lastInput) / 1000;
    if (f.status !== 'parked' && left > 0) timer = window.setTimeout(wake, left * 1000 + 40);
  };
  function wake(): void {
    if (still || rec) {
      draw();
      return;
    }
    clearTimeout(timer);
    if (!raf) raf = requestAnimationFrame(frame);
  }
  const input = (): void => {
    lastInput = clock();
    wake();
  };

  // The reach maps are worked out a few milliseconds at a time, each slice its own task, so a click, a scroll or a frame
  // is never held up behind them; the arm stays parked until they are done (on a first load, under the intro).
  // ?rec builds them at once, so scripts can drive the arm straight away; still mode never moves, so never needs them.
  const slices = new MessageChannel();
  let building = false;
  slices.port1.onmessage = (): void => {
    if (arm.work(6)) {
      building = false;
      draw();
      wake();
      root.dispatchEvent(new CustomEvent('arm:ready'));
      return;
    }
    slices.port2.postMessage(0);
  };
  const build = (): void => {
    if (rec) {
      arm.work(Infinity);
      queueMicrotask(() => root.dispatchEvent(new CustomEvent('arm:ready')));
      return;
    }
    if (still || building) return;
    building = true;
    slices.port2.postMessage(0);
  };

  const measure = (): void => {
    const r = root.getBoundingClientRect();
    rootBox = r;
    const top = bar.getBoundingClientRect().bottom - r.top;
    const bench = block.getBoundingClientRect().top - r.top;
    // Hardware a page hangs from the header (data-arm-hang) is drawn at the arm's scale, so the unit goes out first;
    // then the arm keeps below the lowest of it.
    let ceil = 0;
    if (hangs.length) {
      root.style.setProperty('--arm-u', String(Math.round(geometry(r.width, r.height, top, bench).u)));
      for (const e of hangs) ceil = Math.max(ceil, e.getBoundingClientRect().bottom - r.top);
    }
    const next = geometry(r.width, r.height, top, bench, ceil);
    // The observer also fires for changes that move nothing the arm stands on; only a real change resets it.
    if (next.w === g.w && next.h === g.h && next.top === g.top && next.bench === g.bench && next.ceil === g.ceil) {
      draw();
      return;
    }
    g = next;
    arm.resize(g);
    build();
    root.style.setProperty('--arm-wall', `${g.wall}px`);
    root.style.setProperty('--arm-u', String(Math.round(g.u)));
    ink.size(g);
    draw();
    wake();
  };
  const ro = new ResizeObserver(measure);
  for (const e of [root, bar, block]) ro.observe(e);

  const local = (x: number, y: number): Vec => {
    const r = root.getBoundingClientRect();
    return { x: x - r.left, y: y - r.top };
  };
  const centre = (e: Element): Vec => {
    const r = e.getBoundingClientRect();
    return local(r.left + r.width / 2, r.top + r.height / 2);
  };

  if (!still) {
    root.addEventListener('pointermove', (e) => {
      if (e.pointerType === 'touch') return;
      arm.point(local(e.clientX, e.clientY));
      input();
    });
    root.addEventListener('pointerleave', () => {
      arm.point(null);
      wake();
    });
    // A click or a tap anywhere but a control: the claw goes there and grips; on the card, it picks it up.
    root.addEventListener('click', (e) => {
      if (e.target instanceof Element && e.target.closest('a, button')) return;
      arm.click(local(e.clientX, e.clientY));
      input();
    });
    for (const a of navLinks) {
      const reach = (): void => {
        arm.reach(centre(a));
        input();
      };
      const stop = (): void => {
        arm.reach(null);
        wake();
      };
      a.addEventListener('pointerenter', reach);
      a.addEventListener('focus', reach);
      a.addEventListener('pointerleave', stop);
      a.addEventListener('blur', stop);
    }
    // A rod request, in the sheet's own coordinates.
    const box = (b: Keepout): Keepout => {
      const r = root.getBoundingClientRect();
      return { x0: b.x0 - r.left, y0: b.y0 - r.top, x1: b.x1 - r.left, y1: b.y1 - r.top };
    };
    const ask = (r: RodRequest): RodAsk => ({ ...r, at: local(r.at.x, r.at.y), avoid: r.avoid.map(box) });
    root.addEventListener('arm:prime', (e) => {
      const d = (e as CustomEvent<PrimeRequest>).detail;
      if (d.rod !== undefined) {
        arm.primeRod(d.rod && ask(d.rod));
        if (d.rod) input();
        else wake();
        return;
      }
      const from = d.path ? local(d.path[0].x, d.path[0].y) : undefined;
      const p = d.path ? local(d.path[1].x, d.path[1].y) : d.el ? centre(d.el) : null;
      arm.prime(p, d.tool, from);
      if (p) input();
      else wake();
    });
    root.addEventListener('arm:can', (e) => {
      const d = (e as CustomEvent<CanRequest>).detail;
      d.ok = d.pts.map((p, i) => arm.canPress(p, d.tool, d.froms?.[i]));
      d.rodOk = d.rods?.map((r) => !!arm.rodPlan(ask(r)));
      d.park = arm.parked();
    });
    // A nav button asks to be pressed: the claw lines up and presses it, and the button acts at contact.
    root.addEventListener('arm:press', (e) => {
      const d = (e as CustomEvent<PressRequest>).detail;
      if (d.rod) {
        if (!arm.pressRod(ask(d.rod), d.done)) return;
        d.accepted = true;
        track = d.track ?? null;
        end = d.end ?? null;
        input();
        return;
      }
      const from = d.path && local(d.path[0].x, d.path[0].y);
      const p = d.path ? local(d.path[1].x, d.path[1].y) : d.el && centre(d.el);
      if (!p || !arm.canPress(p, d.tool, from) || !arm.press(p, d.tool, d.done, from)) return;
      d.accepted = true;
      track = d.track ?? null;
      end = d.end ?? null;
      input();
    });
    // The sheet takes the keyboard: arrows move the target (Shift for bigger steps), Space or Enter grips.
    sheet.addEventListener('keydown', (e) => {
      const p = arm.aimPoint;
      const s = (e.shiftKey ? 1 : 0.25) * g.u;
      const moves: Record<string, [number, number]> = { ArrowLeft: [-s, 0], ArrowRight: [s, 0], ArrowUp: [0, -s], ArrowDown: [0, s] };
      const m = moves[e.key];
      if (m) arm.point({ x: Math.min(g.w, Math.max(0, p.x + m[0])), y: Math.min(g.h, Math.max(0, p.y + m[1])) });
      else if (e.key === ' ' || e.key === 'Enter') arm.click(p);
      else return;
      e.preventDefault();
      input();
    });
  }

  measure();

  if (rec) {
    const at = (): void => {
      lastInput = recClock;
    };
    Object.assign(window, {
      __arm: {
        // The machine itself, and the arm's hit circles at any pose, for scripts that inspect its state.
        rig: arm,
        colliders,
        aim: (x: number, y: number) => (arm.point({ x, y }), at()),
        click: (x: number, y: number) => (arm.click({ x, y }), at()),
        leave: () => arm.point(null),
        press: (i: number, tool: Tool) => {
          const a = navLinks[i];
          const r = { el: a, tool, done: () => void 0, accepted: false };
          root.dispatchEvent(new CustomEvent('arm:press', { detail: r }));
          at();
          return r.accepted;
        },
        canPress: (i: number, tool: Tool) => {
          const a = navLinks[i];
          return !!a && arm.canPress(centre(a), tool);
        },
        reach: (i: number) => {
          const a = navLinks[i];
          arm.reach(a ? centre(a) : null);
          at();
        },
        tick: (ms: number) => {
          for (let n = Math.round(ms / (1000 / 60)); n > 0; n--) {
            recClock += 1000 / 60;
            arm.step(1 / 60, (recClock - lastInput) / 1000);
          }
          const f = draw();
          return { status: f.status, moving: f.moving, card: f.card, tcp: f.tcp, q: f.q, u: f.g.u, bench: f.g.bench, w: f.g.w, h: f.g.h, j0: f.g.j0 };
        },
      },
    });
  }
}
