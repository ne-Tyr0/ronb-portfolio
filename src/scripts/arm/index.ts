// The robot arm drafts (DESIGN.md "Redesign brief: the engineering workshop"): mounts the arm on the hero, feeds it the
// pointer, the keyboard and the nav, runs it only while something moves, and hands each frame to the look that is
// showing. ?look=a|b|c|d picks the look. ?rec stops the clock and exposes window.__arm, so a script can drive the arm
// frame by frame for recordings.
import { Arm, TOOLS, degrees, geometry, type Frame, type Status, type Tool, type Vec } from './rig';
import { createCad } from './cad';
import { createInk } from './ink';
import { createGl, type GlLook } from './gl';
import { paint } from './lcd';
import { px, time, token } from '../tokens';

type LookId = 'a' | 'b' | 'c' | 'd';
const LOOKS: readonly string[] = ['a', 'b', 'c', 'd'];
const WORDS: Record<Status, string> = {
  parked: 'Parked',
  parking: 'Parking',
  tracking: 'Tracking',
  reach: 'Reaching',
  grip: 'Grip',
  holding: 'Holding',
  tool: 'Tool change',
};
// The status light: green while the arm follows, orange while it acts, dark when parked.
const LIGHT: Record<Status, string> = { parked: 'off', parking: 'live', tracking: 'live', reach: 'live', grip: 'act', holding: 'act', tool: 'act' };

const root = document.querySelector<HTMLElement>('[data-arm]');
if (root) mount(root);

function mount(root: HTMLElement): void {
  const one = <T extends Element>(s: string): T => {
    const e = root.querySelector<T>(s);
    if (!e) throw new Error(`arm: missing ${s}`);
    return e;
  };
  const layer = one<HTMLElement>('.ws-arm');
  const bar = one<HTMLElement>('.ws-bar');
  const block = one<HTMLElement>('.ws-block');
  const sheet = one<HTMLElement>('.ws-sheet');
  const lcd = one<HTMLCanvasElement>('.ws-readout');
  const light = one<HTMLElement>('.ws-led');
  const word = one<HTMLElement>('.ws-status-text');
  const aimOut = one<HTMLElement>('[data-aim]');
  const toolKeys = [...root.querySelectorAll<HTMLButtonElement>('[data-tool]')];
  const lookKeys = [...root.querySelectorAll<HTMLButtonElement>('[data-look-id]')];
  const navLinks = [...root.querySelectorAll<HTMLElement>('[data-reach]')];
  const params = new URLSearchParams(location.search);
  const rec = params.has('rec');
  const still = document.documentElement.dataset.motion === 'still';
  const idleAfter = time('--ws-idle') / 1000;
  const arm = new Arm(idleAfter);
  const cad = createCad(layer);
  const ink = createInk(layer, time('--ws-boil') / 1000);
  let gl: GlLook | null | undefined;
  let look: LookId = 'a';
  let g = arm.g;
  let recClock = 0;
  const clock = (): number => (rec ? recClock : performance.now());
  let lastInput = -1e9;

  // The readouts: joint angles on the dot-matrix display, the status light, the aim.
  const ctx = lcd.getContext('2d');
  const pitch = px('--ws-lcd-read');
  const share = parseFloat(token('--ws-lcd-gap')) || 0;
  const on = token('--ws-text');
  const off = token('--ws-dot-off');
  let shown = '';
  const readout = (f: Frame): void => {
    const text = f.q.map((q, i) => `J${i} ${degrees(q)}`).join('|');
    if (ctx && text !== shown) {
      shown = text;
      const dpr = devicePixelRatio || 1;
      const step = Math.max(2, Math.round(pitch * dpr));
      const w = 9 * 6 - 1;
      const h = 4 * 8 - 1;
      if (lcd.width !== w * step) {
        lcd.width = w * step;
        lcd.height = h * step;
        lcd.style.width = `${(w * step) / dpr}px`;
        lcd.style.height = `${(h * step) / dpr}px`;
      }
      paint(ctx, text, step, share, on, off);
    }
    const p = f.aim ?? f.tcp;
    const xy = `${String(Math.max(0, Math.round(p.x))).padStart(4, '0')}, ${String(Math.max(0, Math.round(p.y))).padStart(4, '0')}`;
    if (aimOut.textContent !== xy) aimOut.textContent = xy;
    if (word.textContent !== WORDS[f.status]) word.textContent = WORDS[f.status];
    light.dataset.state = LIGHT[f.status];
  };

  const draw = (): Frame => {
    const f = arm.frame();
    if (look === 'b') ink.draw(f);
    else if ((look === 'c' || look === 'd') && gl) gl.draw(f, look === 'c' ? 'halftone' : 'render');
    else cad.draw(f);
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

  const measure = (): void => {
    const r = root.getBoundingClientRect();
    const top = bar.getBoundingClientRect().bottom - r.top;
    const bench = block.getBoundingClientRect().top - r.top;
    const next = geometry(r.width, r.height, top, bench);
    // The observer also fires for changes that move nothing the arm stands on; only a real change resets it.
    if (next.w === g.w && next.h === g.h && next.top === g.top && next.bench === g.bench) {
      draw();
      return;
    }
    g = next;
    arm.resize(g);
    root.style.setProperty('--ws-wall', `${g.wall}px`);
    cad.size(g);
    ink.size(g);
    gl?.size(g);
    draw();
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
    // A click or a tap anywhere but a control: the arm goes there and grips.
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

  const setTool = (t: Tool): void => {
    arm.setTool(t, still);
    for (const k of toolKeys) k.setAttribute('aria-pressed', String(k.dataset.tool === t));
    wake();
  };
  for (const k of toolKeys) k.addEventListener('click', () => setTool(k.dataset.tool as Tool));

  const setLook = (id: LookId): void => {
    if ((id === 'c' || id === 'd') && gl === undefined) {
      gl = createGl(layer, rec);
      if (gl) gl.size(g);
      else root.dataset.nogl = '';
    }
    look = id;
    root.dataset.look = id;
    for (const k of lookKeys) k.setAttribute('aria-pressed', String(k.dataset.lookId === id));
    draw();
  };
  for (const k of lookKeys) k.addEventListener('click', () => setLook(k.dataset.lookId as LookId));
  document.addEventListener('keydown', (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const k = e.key.toLowerCase();
    if (LOOKS.includes(k)) setLook(k as LookId);
    else if (k === '1' || k === '2' || k === '3') setTool(TOOLS[Number(k) - 1]);
  });

  const first = params.get('look') ?? '';
  setLook(LOOKS.includes(first) ? (first as LookId) : 'a');
  measure();

  if (rec) {
    const at = (): void => {
      lastInput = recClock;
    };
    Object.assign(window, {
      __arm: {
        aim: (x: number, y: number) => (arm.point({ x, y }), at()),
        click: (x: number, y: number) => (arm.click({ x, y }), at()),
        leave: () => arm.point(null),
        reach: (i: number) => {
          const a = navLinks[i];
          arm.reach(a ? centre(a) : null);
          at();
        },
        tool: (t: Tool) => setTool(t),
        look: (id: LookId) => setLook(id),
        tick: (ms: number) => {
          for (let n = Math.round(ms / (1000 / 60)); n > 0; n--) {
            recClock += 1000 / 60;
            arm.step(1 / 60, (recClock - lastInput) / 1000);
          }
          const f = draw();
          return { status: f.status, moving: f.moving, card: f.card, tcp: f.tcp, u: f.g.u, bench: f.g.bench, w: f.g.w, h: f.g.h };
        },
      },
    });
  }
}
