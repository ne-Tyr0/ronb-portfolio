// The robot arm (DESIGN.md "Robot arm: the ink claw", "Monochrome"): mounts the arm on the hero, feeds it the
// pointer, the keyboard and the nav strip's switches, runs it only while something moves, and draws each frame in ink.
// The hero marks its parts with data attributes: data-arm on the hero, data-arm-layer for the drawing,
// data-arm-top (the header: the arm hangs below it), data-arm-bench (the floor: its top edge),
// data-arm-sheet (the keyboard's focus), and optionally data-arm-light, data-arm-status and data-aim for the
// readout, and data-arm-hang on hardware hanging from the header (the nav strip's switches: no part of the arm goes
// above their underside), data-arm-solid on a block on the floor the arm cannot go into (RON), whose letters it can pull off (letter.ts), and data-arm-glass on what
// the arm goes behind, glitching where it shows there (ARANETA: ink.ts). ?rec stops the clock and exposes window.__arm, so a script can drive the arm frame by frame
// for stills.
import { Arm, geometry, type Frame, type Keepout, type RodAsk, type Status, type Vec } from './rig';
import { createInk } from './ink';
import { startHaul, type Haul } from './haul';
import { lose, lost, onLoose, restore, type Cut } from '../loose';
import { thud } from '../weight';
import { time } from '../tokens';

const WORDS: Record<Status, string> = {
  parked: 'Parked',
  parking: 'Parking',
  tracking: 'Tracking',
  reach: 'Reaching',
  grip: 'Grip',
  press: 'Pressing',
  haul: 'Hauling',
  pull: 'Pulling',
  hold: 'Holding',
  slip: 'Slipped',
};

/** What a switch sends the arm (event 'arm:press' on the hero): the switch the rod pushes up (as RodAsk in rig.ts, in
 *  viewport coordinates); what to run at the end of the stroke; what to tell each frame of the push about where the
 *  rod's tip is, so the part can move with it; and what to run once the arm has let go of it. The arm sets accepted
 *  when it takes the press. */
export interface PressRequest {
  rod: RodAsk;
  done: () => void;
  track?: (tip: Vec) => void;
  end?: () => void;
  accepted?: boolean;
}
/** Event 'arm:prime': the switch the pointer is over, so the claw lines up under it and a click only has to push; null
 *  when it leaves. */
export type PrimeRequest = RodAsk | null;
/** Event 'arm:can': could the rod press these? The answers come back in ok, all false until the reach maps are built
 *  ('arm:ready' says when). Asking also works the presses out ahead of time. */
export interface CanRequest {
  rods: RodAsk[];
  ok?: boolean[];
}
// The status light: lit while the arm moves or holds, dark when parked.
const LIGHT: Record<Status, string> = { parked: 'off', parking: 'live', tracking: 'live', reach: 'live', grip: 'act', press: 'act', haul: 'act', pull: 'act', hold: 'act', slip: 'live' };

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
  const solid = root.querySelector<HTMLElement>('[data-arm-solid]');
  const cuts = [...(solid?.querySelectorAll<SVGSVGElement>('.letters > svg') ?? [])];
  /** Which letters are in the Lab, in the readout. */
  const away = root.querySelector<HTMLElement>('[data-arm-away]');
  const glass = root.querySelector<HTMLElement>('[data-arm-glass]');
  // What is written over it on an upright stage.
  const over = root.querySelector<HTMLElement>('[data-arm-over]');
  const hangs = [...root.querySelectorAll<Element>('[data-arm-hang]')];
  const rec = new URLSearchParams(location.search).has('rec');
  const still = document.documentElement.dataset.motion === 'still';
  const idleAfter = time('--arm-idle') / 1000;
  const arm = new Arm(idleAfter);
  const ink = createInk(layer);
  let g = arm.g;
  let haul: Haul | null = null;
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

  // A push: each frame, where the rod's tip is, in viewport coordinates, for the part it moves.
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

  // The loose letters on the page: off their places by as much as the arm has got them; gone from it, the socket is bare and
  // the arm's own drawing has the letter.
  const lies: string[] = [];
  const lay = (): void => {
    for (const [i, { on, off }] of arm.lying.entries()) {
      const { x, y, r } = off;
      const how = !on ? 'off' : x || y || r ? `translate(${x.toFixed(2)}px, ${y.toFixed(2)}px) rotate(${r.toFixed(5)}rad)` : '';
      const cut = cuts[i];
      if (!cut || how === (lies[i] ?? '')) continue;
      lies[i] = how;
      cut.style.transform = on ? how : '';
      if (how) cut.dataset.loose = on ? 'on' : 'off';
      else delete cut.dataset.loose;
    }
  };
  arm.onKnock = thud;
  arm.onLost = lose;
  onLoose(() => {
    const l = lost();
    if (!l.length) {
      arm.mend(true);
      draw();
    }
    if (!away) return;
    away.textContent = l.join(' ');
    away.parentElement!.hidden = !l.length;
  });
  // The site starting again after the crash starts with the name whole.
  document.addEventListener('intro-replay', restore);

  let bare = 0;
  const slices = new MessageChannel();
  const draw = (): Frame => {
    const f = arm.frame();
    ink.draw(f);
    lay();
    haul?.place();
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
    // The next letter is worked out while this one is on its way.
    const n = f.sockets.length;
    if (n !== bare && !still) slices.port2.postMessage(1);
    bare = n;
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

  // The reach map is worked out a few milliseconds at a time, each slice its own task, so a click, a scroll or a frame
  // is never held up behind them; the arm stays parked until it is done (on a first load, under the intro).
  // ?rec builds it at once, so scripts can drive the arm straight away; still mode never moves, so never needs it.
  let building = false;
  slices.port1.onmessage = (e): void => {
    // The maps are done, or a letter is off: how the claw takes the next one, in a task of its own.
    if (e.data === 1) return void (arm.plan() || slices.port2.postMessage(1));
    // With a click waiting and the arm standing still, there is less to hold up, and more of a hurry.
    if (arm.work(arm.awaited ? 20 : 6)) {
      building = false;
      slices.port2.postMessage(1);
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
    if (!r.height) return;
    rootBox = r;
    const top = bar.getBoundingClientRect().bottom - r.top;
    const bench = block.getBoundingClientRect().top - r.top;
    // Hardware a page hangs from the header (data-arm-hang) is drawn at the arm's scale, so the unit goes out first;
    // then the arm keeps below the lowest of it.
    let ceil = 0;
    let hang = 0;
    if (hangs.length) {
      root.style.setProperty('--arm-u', String(Math.round(geometry(r.width, r.height, top, bench).u)));
      hang = Infinity;
      for (const e of hangs) {
        const b = e.getBoundingClientRect();
        ceil = Math.max(ceil, b.bottom - r.top);
        if (b.width) hang = Math.min(hang, b.left - r.left);
      }
    }
    const s = solid?.getBoundingClientRect();
    const next = geometry(r.width, r.height, top, bench, ceil, hang, s?.width ? { x: Math.round(s.right - r.left), y: Math.round(s.top - r.top) } : null, over && glass && r.width < r.height ? [over.getBoundingClientRect().bottom - r.top, glass.getBoundingClientRect().top - r.top] : null);
    ink.behind(glass ? [...glass.querySelectorAll('svg')].map((e) => e.getBoundingClientRect()).map((b) => ({ x: b.left - r.left, y: b.top - r.top, w: b.width, h: b.height })) : []);
    // The observer also fires for changes that move nothing the arm stands on; only a real change resets it.
    if (next.w === g.w && next.h === g.h && next.top === g.top && next.bench === g.bench && next.j0.y === g.j0.y && next.ceil === g.ceil && next.hang === g.hang && next.block?.x === g.block?.x && next.block?.y === g.block?.y) {
      draw();
      return;
    }
    g = next;
    arm.resize(g);
    // The loose letters' places, side by side from the block's left, as they are set (Letters.astro).
    const h = s?.height ?? 0;
    let x = s ? s.left - r.left : 0;
    const line = glass?.getBoundingClientRect().top ?? 0;
    const under = s && line >= s.bottom - 1 ? line - r.top : Infinity;
    const words = over?.getBoundingClientRect() ?? null;
    arm.setLetters(
      s && h
        ? cuts.map((e, i) => {
            const at = x + (Number(e.style.getPropertyValue('--in')) * h) / 100;
            x = at + (Number(e.style.getPropertyValue('--w')) * h) / 100;
            return { c: 'RON'[i] as Cut, x: at, y: s.top - r.top, h, under };
          })
        : [],
      words && { x0: words.left - r.left, y0: words.top - r.top, x1: words.right - r.left, y1: words.bottom - r.top },
    );
    build();
    root.style.setProperty('--arm-u', String(Math.round(g.u)));
    ink.size(g);
    haul?.measure(g);
    draw();
    wake();
  };
  const ro = new ResizeObserver(measure);
  for (const e of [root, bar, block, solid, over]) if (e) ro.observe(e);
  // A letter runs through its shapes (src/scripts/scramble.ts), and what shows of the arm behind it with it.
  glass?.addEventListener('letter', (e) => {
    ink.stir([...glass.querySelectorAll('svg')].indexOf(e.target as SVGSVGElement));
    if (!raf) draw();
  });

  const local = (x: number, y: number): Vec => {
    const r = root.getBoundingClientRect();
    return { x: x - r.left, y: y - r.top };
  };
  // The word answers a click anywhere on it: which of its letters it was on, if it was.
  const onWord = (p: Vec): Cut | null => {
    const b = solid?.getBoundingClientRect();
    const r = rootRect();
    if (!b || p.x < b.left - r.left || p.x > b.right - r.left || p.y < b.top - r.top || p.y > b.bottom - r.top) return null;
    const k = (p.x + r.left - b.left) / b.height;
    // Between two letters, the nearer.
    return k < 0.795 ? 'R' : k < 1.55 ? 'O' : 'N';
  };
  const tug = (p: Vec): boolean => {
    const c = onWord(p);
    return !!c && arm.tug(p, c);
  };
  // Behind the shut door, what the arm still held has gone where the rest of it goes, and what is left stands straight.
  new MutationObserver(() => {
    if ((document.documentElement.dataset.view ?? 'top') === 'top') return;
    arm.mend(false);
    draw();
  }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-view'] });
  if (still) {
    root.addEventListener('click', (e) => {
      const c = onWord(local(e.clientX, e.clientY));
      if (!c) return;
      arm.tugNow(c);
      draw();
    });
  } else {
    root.addEventListener('pointermove', (e) => {
      if (e.pointerType === 'touch') return;
      arm.point(local(e.clientX, e.clientY));
      input();
    });
    root.addEventListener('pointerleave', () => {
      arm.point(null);
      wake();
    });
    // A click or a tap anywhere but a control: the claw goes there and shuts.
    root.addEventListener('click', (e) => {
      if (e.target instanceof Element && e.target.closest('a, button, .thing')) return;
      const p = local(e.clientX, e.clientY);
      if (!tug(p)) arm.click(p);
      input();
    });
    // A rod request, in the sheet's own coordinates.
    const box = (b: Keepout): Keepout => {
      const r = root.getBoundingClientRect();
      return { x0: b.x0 - r.left, y0: b.y0 - r.top, x1: b.x1 - r.left, y1: b.y1 - r.top };
    };
    const ask = (r: RodAsk): RodAsk => ({ ...r, at: local(r.at.x, r.at.y), avoid: r.avoid.map(box) });
    root.addEventListener('arm:prime', (e) => {
      const r = (e as CustomEvent<PrimeRequest>).detail;
      arm.primeRod(r && ask(r));
      if (r) input();
      else wake();
    });
    root.addEventListener('arm:can', (e) => {
      const d = (e as CustomEvent<CanRequest>).detail;
      d.ok = d.rods.map((r) => !!arm.rodPlan(ask(r)));
    });
    root.addEventListener('arm:press', (e) => {
      const d = (e as CustomEvent<PressRequest>).detail;
      if (!arm.pressRod(ask(d.rod), d.done)) return;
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
      else if (e.key === ' ' || e.key === 'Enter') void (tug(p) || arm.click(p));
      else return;
      e.preventDefault();
      input();
    });
  }

  haul = startHaul(root, arm, wake, still);
  measure();
  // Its words' type arrives late: the panel is as tall as they are.
  void document.fonts?.ready.then(() => {
    haul?.measure(g);
    draw();
  });

  if (rec) {
    const at = (): void => {
      lastInput = recClock;
    };
    Object.assign(window, {
      __arm: {
        // The machine itself, for scripts that inspect its state.
        rig: arm,
        aim: (x: number, y: number) => (arm.point({ x, y }), at()),
        click: (x: number, y: number) => (tug({ x, y }) || arm.click({ x, y }), at()),
        leave: () => arm.point(null),
        tick: (ms: number) => {
          for (let n = Math.round(ms / (1000 / 60)); n > 0; n--) {
            recClock += 1000 / 60;
            arm.step(1 / 60, (recClock - lastInput) / 1000);
          }
          const f = draw();
          return { status: f.status, moving: f.moving, tcp: f.tcp, q: f.q, u: f.g.u, bench: f.g.bench, w: f.g.w, h: f.g.h, j0: f.g.j0 };
        },
      },
    });
  }
}
