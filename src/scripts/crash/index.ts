// The crash screen's script (DESIGN.md "Crash screen"), loaded only when the kill switch fires. crash() runs the
// sequence: the page cuts to the blue screen and the dump counts to 100%; the dot screen runs down over it and the
// bugs break out of the frame into their formation; one wave; the bubble's verdict; the cut back to blue, and the
// terminal writes the repair over it, the dark coming down with each line, until the writing head runs to the foot
// and the page restarts with the logo intro. Skip, or Esc, goes straight there. In still mode the crash screen shows
// at 100% with Restart, and nothing moves. stills() shows one beat as it looks mid-way (?crash=crash, game or repair),
// for the design stills.
import { time, token } from '../tokens';
import { Dots } from './dots';
import { Wave, type End, type Input } from './game';
import { draw, sample } from './scene';

export interface Options {
  still: boolean;
  /** Put the page back: at its top, the kill switch safe, the intro playing. The crash screen goes after it. */
  restart: () => void;
}

const root = document.querySelector<HTMLElement>('[data-crash]');
const canvas = root?.querySelector<HTMLCanvasElement>('[data-dots]');
const pct = root?.querySelector<HTMLElement>('[data-pct]');
const term = root?.querySelector<HTMLElement>('[data-term]');
const termText = root?.querySelector<HTMLElement>('[data-term-text]');
const termEdge = root?.querySelector<HTMLElement>('[data-term-edge]');
const game = root?.querySelector<HTMLElement>('[data-game]');
const wipe = root?.querySelector<HTMLElement>('[data-wipe]');
const culprit = root?.querySelector<SVGElement>('.culprit');
const skip = root?.querySelector<HTMLButtonElement>('[data-crash-skip]');
const say = root?.querySelector<HTMLElement>('[data-crash-say]');

type Beat = 'crash' | 'drop' | 'game' | 'repair';
const beat = (b: Beat): void => {
  if (root) root.dataset.beat = b;
};
const sleep = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));

/** The repair's log: what the terminal writes, with what it found in bold. Each label is padded with dots to one
 *  column, as a log is. */
const pad = (label: string): string => `${label} ${'.'.repeat(Math.max(3, 28 - label.length))}`;
const PROMPT = 'ron@site ~ % ';
const COMMAND = 'repair --from kill_switch.dmp';
function log(fixed: number, of: number): [string, string][] {
  return [
    [pad('reading the dump'), 'ok'],
    [pad('bugs fixed'), `${fixed} of ${of}`],
    ...(fixed < of ? [[pad('quarantining the rest'), String(of - fixed)] as [string, string]] : []),
    [pad('patching hero.arm'), 'ok'],
    [pad('patching hero.arm.rod'), 'ok'],
    [pad('patching nav.strip'), 'ok'],
    [pad('resetting the kill switch'), 'safe'],
    [pad('clearing the screen'), 'ok'],
    [pad('redrawing the ink'), 'ok'],
    [pad('reloading the type'), 'ok'],
    [pad('rebuilding the page'), 'ok'],
  ];
}
const esc = (s: string): string => s.replace(/[&<>]/g, (c) => `&${{ '&': 'amp', '<': 'lt', '>': 'gt' }[c]};`);
const CURSOR = '<b>▍</b>';

/** Write the terminal: the lines so far, the one being written, and the cursor; the dark comes down to just under
 *  the newest line. */
function write(done: readonly string[], current: string): void {
  if (!termText) return;
  termText.innerHTML = `${[...done, current + CURSOR].join('\n')}`;
  edgeTo(termText.offsetTop + termText.offsetHeight);
}
function edgeTo(h: number): void {
  if (!term || !termEdge) return;
  const H = root?.clientHeight ?? innerHeight;
  term.style.clipPath = `inset(0 0 ${Math.max(0, H - h)}px 0)`;
  termEdge.style.transform = `translateY(${Math.min(h, H)}px)`;
}
const line = ([a, b]: readonly [string, string]): string => `${esc(a)}${b ? ` <b>${esc(b)}</b>` : ''}`;

// ---- The run: one at a time. A skip bumps the run, and every step of the old one stops at its next await.
let run = 0;
let opts: Options | null = null;
let inerted: Element[] = [];
let raf = 0;
const live = (): boolean => !!opts;

function open(o: Options): void {
  if (!root) return;
  opts = o;
  root.hidden = false;
  root.toggleAttribute('data-still', o.still);
  beat('crash');
  document.documentElement.style.overflow = 'hidden';
  // Everything else on the page is out of reach while it is down.
  inerted = [...document.body.children].filter(
    (el) => el !== root && !el.matches('[data-intro-root], [data-dintro]') && !(el instanceof HTMLScriptElement) && !el.hasAttribute('inert'),
  );
  for (const el of inerted) el.setAttribute('inert', '');
  skip?.focus({ preventScroll: true });
}

function close(): void {
  if (!root || !opts) return;
  const o = opts;
  opts = null;
  run++;
  cancelAnimationFrame(raf);
  for (const a of root.getAnimations({ subtree: true })) a.cancel();
  for (const el of inerted) el.removeAttribute('inert');
  inerted = [];
  document.documentElement.style.overflow = '';
  o.restart();
  // The intro is up over it by the next frame or two (it starts on a frame of its own); then it goes.
  requestAnimationFrame(() =>
    requestAnimationFrame(() => {
      if (opts) return;
      root.hidden = true;
      beat('crash');
      if (term) term.style.cssText = '';
      if (termEdge) termEdge.style.cssText = '';
      if (termText) termText.textContent = '';
      if (say) say.textContent = '';
    }),
  );
}

/** The dump counts to 100% in uneven jumps, as a dump does. */
async function dump(my: number): Promise<void> {
  const total = time('--crash-dump');
  const t0 = performance.now();
  let n = 0;
  while (n < 100) {
    await sleep(60 + Math.random() * 130);
    if (my !== run) return;
    const x = Math.min(1, (performance.now() - t0) / total);
    n = Math.min(100, Math.max(n + 1, Math.round(100 * x ** 0.8)));
    if (pct) pct.textContent = String(n);
  }
}

// ---- The game.
const keys: Input = { left: false, right: false, fire: false, aim: null, auto: false };
let dots: Dots | null = null;
let wave: Wave | null = null;

function aimAt(e: PointerEvent): void {
  if (!canvas || !dots) return;
  const r = canvas.getBoundingClientRect();
  keys.aim = (e.clientX - r.left - dots.ox) / dots.pitch;
}
/** The pointer that is steering the ship, if one is: a drag on the screen. A mouse fires while it is held; a touch
 *  turns the ship's own fire on. */
let drag: number | null = null;
canvas?.addEventListener('pointerdown', (e) => {
  if (!wave || drag !== null) return;
  drag = e.pointerId;
  try {
    canvas.setPointerCapture(e.pointerId);
  } catch {
    // Off the screen's edge the drag still steers while it is over it.
  }
  aimAt(e);
  if (e.pointerType === 'mouse') keys.fire = true;
  else keys.auto = true;
});
canvas?.addEventListener('pointermove', (e) => {
  if (wave && e.pointerId === drag) aimAt(e);
});
for (const ev of ['pointerup', 'pointercancel'] as const) {
  canvas?.addEventListener(ev, (e) => {
    if (e.pointerId !== drag) return;
    drag = null;
    keys.aim = null;
    if (e.pointerType === 'mouse') keys.fire = false;
  });
}
const KEY: Record<string, 'left' | 'right' | 'fire'> = { ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', Space: 'fire' };
addEventListener('keydown', (e) => {
  if (!live()) return;
  if (e.key === 'Escape') {
    e.preventDefault();
    return close();
  }
  const k = KEY[e.code];
  // Space on Skip is Skip's.
  if (!k || !wave || (k === 'fire' && e.target === skip)) return;
  e.preventDefault();
  keys[k] = true;
});
addEventListener('keyup', (e) => {
  const k = KEY[e.code];
  if (k) keys[k] = false;
});
addEventListener('blur', () => {
  keys.left = keys.right = keys.fire = false;
  keys.aim = null;
  drag = null;
});
addEventListener('resize', () => {
  if (!dots || !wave) return;
  dots.fit();
  wave.fit(dots);
});

/** The dot screen runs down over the blue behind a hairline, the bugs still in their frame. */
async function drop(my: number): Promise<void> {
  if (!canvas || !game || !wipe) return;
  beat('drop');
  dots = new Dots(canvas);
  dots.fit();
  const r = culprit?.getBoundingClientRect();
  const origin = r ? { x: (r.left + r.width / 2) / innerWidth, y: (r.top + r.height / 2) / innerHeight } : { x: 0.1, y: 0.85 };
  wave = new Wave(dots, origin, { enter: time('--crash-enter') / 1000, stagger: time('--crash-stagger') / 1000, wave: time('--crash-wave') / 1000 });
  keys.auto = matchMedia('(pointer: coarse)').matches;
  // For the tests, as the arm's ?rec: the wave, its screen and its input.
  if (new URLSearchParams(location.search).has('rec')) Object.assign(window, { __crash: { wave, dots, keys } });
  frame();
  const H = root?.clientHeight ?? innerHeight;
  const timing = { duration: time('--crash-drop'), easing: token('--ease-in-out'), fill: 'forwards' as const };
  const a = game.animate({ clipPath: ['inset(0 0 100% 0)', 'inset(0 0 0% 0)'] }, timing);
  wipe.animate({ transform: ['translateY(0)', `translateY(${H}px)`] }, timing);
  await a.finished.catch(() => void 0);
  if (my !== run) return;
  beat('game');
  for (const x of game.getAnimations()) x.cancel();
  canvas.focus({ preventScroll: true });
  if (say) say.textContent = `${wave.g.bugs.length} bugs loose. Move with the arrow keys or A and D, fire with Space.`;
}

function frame(): void {
  if (!dots || !wave) return;
  draw(dots, wave.g);
  dots.paint();
}

/** One wave, to its end; then its verdict holds. Resolves with how many bugs were fixed. */
function play(my: number): Promise<{ fixed: number; of: number; end: End }> {
  return new Promise((resolve) => {
    let last = performance.now();
    let ended = 0;
    const tick = (now: number): void => {
      if (my !== run || !wave) return;
      const dt = Math.max(0, Math.min(0.05, (now - last) / 1000));
      last = now;
      wave.update(dt, keys);
      frame();
      if (wave.end && !ended) {
        ended = now;
        if (say) say.textContent = wave.g.say.toLowerCase().replace(/^./, (c) => c.toUpperCase());
      }
      if (ended && now - ended >= time('--crash-verdict')) {
        const of = wave.g.bugs.length;
        return resolve({ fixed: of - wave.alive, of, end: wave.end as End });
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
  });
}

/** The cut back to blue, and the terminal writes the repair over it. */
async function repair(my: number, fixed: number, of: number): Promise<void> {
  beat('repair');
  wave = null;
  if (pct) pct.textContent = '100';
  skip?.focus({ preventScroll: true });
  if (say) say.textContent = 'Repairing the site.';
  const done: string[] = [];
  write(done, esc(PROMPT));
  await sleep(time('--crash-line'));
  for (let i = 1; i <= COMMAND.length; i++) {
    if (my !== run) return;
    write(done, esc(PROMPT + COMMAND.slice(0, i)));
    await sleep(time('--crash-key'));
  }
  done.push(esc(PROMPT + COMMAND));
  for (const l of log(fixed, of)) {
    await sleep(time('--crash-line'));
    if (my !== run) return;
    // The label and its dots first, the result a beat after.
    write(done, esc(l[0]));
    await sleep(time('--crash-line') / 2);
    if (my !== run) return;
    done.push(line(l));
    write(done, '');
  }
  await sleep(time('--crash-line'));
  if (my !== run) return;
  write(done, 'restarting ');
  if (say) say.textContent = 'Restarting.';
  await sleep(time('--crash-line') * 2);
  if (my !== run || !termEdge || !term) return;
  // The writing head runs to the foot, and the screen is the page's dark.
  const t = `${time('--crash-run')}ms ${token('--ease-in-out')}`;
  term.style.transition = `clip-path ${t}`;
  termEdge.style.transition = `transform ${t}`;
  edgeTo(root?.clientHeight ?? innerHeight);
  await sleep(time('--crash-run'));
}

export async function crash(o: Options): Promise<void> {
  if (!root || live()) return;
  open(o);
  const my = ++run;
  if (pct) pct.textContent = o.still ? '100' : '0';
  if (o.still) return;
  await dump(my);
  await sleep(time('--crash-wait'));
  if (my !== run) return;
  await drop(my);
  if (my !== run) return;
  const r = await play(my);
  if (my !== run) return;
  await repair(my, r.fixed, r.of);
  if (my === run) close();
}

skip?.addEventListener('click', close);

/** One beat, as it looks mid-way, for the design stills. */
export function stills(): void {
  const b = new URLSearchParams(location.search).get('crash');
  if (!root || !canvas || (b !== 'crash' && b !== 'game' && b !== 'repair')) return;
  root.hidden = false;
  beat(b);
  document.documentElement.style.overflow = 'hidden';
  if (pct) pct.textContent = b === 'repair' ? '100' : '62';
  if (b === 'game') {
    const d = new Dots(canvas);
    const paint = (): void => {
      d.fit();
      draw(d, sample(d));
      d.paint();
    };
    paint();
    addEventListener('resize', paint);
  }
  if (b === 'repair') {
    const done = [esc(PROMPT + COMMAND), ...log(24, 24).slice(0, 7).map(line)];
    write(done, '');
  }
  skip?.focus();
}
