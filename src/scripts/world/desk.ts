// Backing out of the screen (src/components/Desk.astro). The camera stands at the glass at the top of the page and at the
// bench at its end; it follows the scroll with some weight, zooming evenly (each step back is the same share). Half way
// the screen is wiped to the message, and what was in it drops out from behind the monitor. On the bench everything has
// weight: throw it, knock the signs, drop it on the keys. In still mode there is no way between: the page, then the bench.
import { Pen, rect } from '../pen';
import { World, isStill, type Body } from './bodies';
import { nums, scaleOf, shape, things } from './mount';
import { cut } from './things';
import { openWindow } from './windows';

const root = document.documentElement;
type Watch = (at: number) => void;
const watch = new Set<Watch>();
/** Told how far back the camera is, 0 at the glass to 1 at the bench, each time it moves. */
export const onBack = (fn: Watch): void => void watch.add(fn);

const WIPE = 0.44;
const DROP = 0.5;
const PULL = 6.5; // how quickly the camera catches up with the scroll, per second

export function startDesk(desk: HTMLElement): void {
  const $ = <T extends Element = HTMLElement>(s: string): T => desk.querySelector<T>(s)!;
  const cam = $('[data-cam]');
  const pane = $('[data-pane]');
  const hello = $('[data-hello]');
  const front = $('[data-room]');
  const behind = $('[data-behind]');
  const kb = $('[data-kb]');
  const monitor = $('[data-monitor]');
  const back = $('[data-bench-back]');
  const still = isStill();
  let W = 0;
  let H = 0;
  let S = 0.5; // the screen's size on the bench
  let Y = 0; // and its top there
  let more = 0; // how much taller than the screen the page is: scrolled first, then you back out
  let at = -1;

  // ---- What is on the bench.
  const keys = [...kb.querySelectorAll<HTMLElement>('[data-key]')];
  const dip = (el: HTMLElement | undefined): void => {
    if (!el) return;
    el.dataset.down = '';
    setTimeout(() => delete el.dataset.down, 130);
  };
  const world = new World(front, {
    g: 2600,
    strings: front.querySelector<SVGSVGElement>('[data-strings]'),
    brush: 0.02,
    // Clear of the screen, a thing is in front of all of it from then on.
    before: () => {
      for (const b of goods) if (b.el.parentElement === behind && !b.off && (b.down || Math.abs(b.x - W / 2) - b.hw > (W * S) / 2 + 26)) front.append(b.el);
    },
    // Something landing on the keyboard presses what it lands on.
    hit: (a, b, v, x, y) => {
      if (b || a.sign || v < 260 || Math.abs(y - kb.offsetTop) > 3) return;
      dip(keys.find((k) => k.offsetTop < 4 && x > kb.offsetLeft + k.offsetLeft && x < kb.offsetLeft + k.offsetLeft + k.offsetWidth));
    },
    click: (b) => {
      if (b.el.dataset.opens) openWindow(b.el.dataset.opens, b.el);
    },
  });
  const all = things(world);
  let goods = all;
  const signs: Body[] = [...front.querySelectorAll<HTMLElement>('[data-sign]')].map((el) => world.add(el, [], [0, 0], 1, true));
  let out = false;
  let timers: number[] = [];

  function lay(): void {
    W = desk.clientWidth;
    H = innerHeight;
    if (!W) return;
    const slim = W < 768;
    world.apart = slim;
    few = slim || W < H;
    const wide = !slim && W > H;
    S = slim ? 0.64 : wide ? 0.48 : 0.52;
    // Clear of what hangs from the bar on Work, for the arm there.
    // Measured from the bar itself, which may still be on its way in.
    const strip = document.querySelector<HTMLElement>('[data-strip="bar"]');
    const barTop = strip?.getBoundingClientRect().top ?? 0;
    const hung = Math.max(0, ...[...(strip?.querySelectorAll('.ink') ?? [])].map((e) => e.getBoundingClientRect()).map((r) => (r.width ? r.bottom - barTop : 0)));
    Y = slim ? Math.max(92, hung + 23) : Math.max(96, hung + 40);
    const drop = slim ? 26 : 40; // the monitor's chin
    const foot = Y + S * H + drop + 22;
    const kw = Math.min(66, (W - 80) / 11.4);
    const kg = 8;
    const kh = Math.max(40, Math.min(58, (H - 26 - foot - 18) / 3 - kg));
    const fx = (W * (1 - S)) / 2;
    for (const l of [front, behind]) l.style.transform = `translate(${-fx / S}px, ${-Y / S}px) scale(${1 / S})`;
    kb.style.cssText = `--kw:${kw}px;--kh:${kh}px;--kg:${kg}px;inline-size:${kw * 10 + kg * 9}px;left:${(W - (kw * 10 + kg * 9)) / 2}px;top:${foot + 18}px`;

    // The monitor, in the pixels it is finally seen at, and the line the bench ends on behind it.
    const p = new Pen(311, 'mon', { w: 2.2 });
    const w = W * S;
    const h = H * S;
    const e = slim ? 13 : 26;
    let s = p.part([[w / 2 - w * 0.13, h + drop], [w / 2 + w * 0.13, h + drop], [w / 2 + w * 0.17, h + drop + 22], [w / 2 - w * 0.17, h + drop + 22]], 1);
    s += p.hatch([[w / 2, h + drop], [w / 2 + w * 0.13, h + drop], [w / 2 + w * 0.17, h + drop + 22], [w / 2, h + drop + 22]], -0.8, 6);
    s += p.part(cut(-e, -e, w + e, h + drop, 14), 1.4) + p.hatch([[w + 4, -e + 12], [w + e - 2, -e + 14], [w + e - 2, h + drop - 14], [w + 4, h + drop - 4]], -0.8, 6) + p.sides(rect(-6, -6, w + 6, h + 6), 0.9);
    s += p.disc(w - 14, h + drop / 2 + 3, 5, 0.8, 0) + p.line([[6, h + drop / 2 + 3], [w * 0.18, h + drop / 2 + 3]], 0.9);
    const q = new Pen(313, 'ben', { w: 2 });
    const line = (y: number): string => q.line([[-fx, y], [-fx + W * 0.5, y], [-fx + W, y]], 1.1);
    const box = (html: string): string => `<svg width="${w}" height="${h}" style="transform:scale(${1 / S});transform-origin:0 0" focusable="false">${html}</svg>`;
    monitor.innerHTML = box(s);
    back.innerHTML = box(line(foot - Y));

    // The things and the signs.
    world.w = W;
    world.floor = H - (slim ? 8 : 14);
    const K = slim ? 0.46 : scaleOf(W, H);
    goods = few ? all.filter((b) => b.el.dataset.opens) : all;
    for (const b of all) if (!goods.includes(b)) b.off = true;
    for (const b of goods) shape(world, b, Number(b.el.dataset.k) * K);
    for (const b of signs) {
      const a = b.el.firstElementChild as HTMLElement;
      const pw = a.offsetWidth;
      const ph = a.offsetHeight;
      const n = Math.max(1, Math.round(pw / ph));
      world.size(b, Array.from({ length: n }, (_, i) => [((i + 0.5) / n - 0.5) * pw, 0, ph / 2] as [number, number, number]), [pw, ph], 1);
      const [x, len] = nums(slim ? b.el.dataset.atSmall : b.el.dataset.at) as [number, number];
      // From the rail over a wide bench; on a phone from the monitor's chin.
      b.ropes = [{ nx: x * W, ny: slim ? Y + h + drop : bar(), hx: 0, hy: -ph / 2, len: Math.max(8, len * H), on: true, p: 0 }];
      b.x = x * W;
      b.y = b.ropes[0]!.ny + b.ropes[0]!.len + ph / 2;
      b.a = b.vx = b.vy = b.w = 0;
    }
    world.solids = slim ? [] : [{ x0: kb.offsetLeft, y0: kb.offsetTop, x1: kb.offsetLeft + kb.offsetWidth, y1: world.floor + 200 }];
    if (out) spill(true);
    else gather();
    world.draw();
    if (at >= 0) shoot();
  }
  const bar = (): number => document.querySelector<HTMLElement>('[data-dbar]')?.offsetHeight ?? 56;

  /** Behind the screen, out of sight. */
  let few = false; // an upright screen's bench has room for the projects only
  function gather(): void {
    out = false;
    timers.forEach(clearTimeout);
    timers = [];
    for (const b of goods) {
      b.off = true;
      b.down = false;
      behind.append(b.el);
    }
    world.draw();
  }
  /** Out from behind it, one after another; at once, they already lie there. */
  function spill(now = false): void {
    out = true;
    timers.forEach(clearTimeout);
    const fx = (W * (1 - S)) / 2;
    const go = (b: Body): void => {
      const [x, , v] = nums(b.el.dataset.from) as [number, number, number];
      b.off = false;
      b.down = false;
      b.x = fx + Math.max(b.hw * 0.6, Math.min(W * S - b.hw * 0.6, x * W * S));
      b.y = Y + H * S * 0.55;
      b.a = (Math.random() - 0.5) * 0.5;
      b.vx = v * (W / 1440) * (W < 768 ? 1.6 : 1.25);
      b.vy = -320;
      b.w = (v / 520) * 2;
      b.ropes = [];
    };
    if (now) {
      goods.forEach(go);
      front.append(...goods.map((b) => b.el));
      world.settle(5);
      return;
    }
    timers = goods.map((b) =>
      window.setTimeout(() => {
        go(b);
        world.wake();
      }, nums(b.el.dataset.from)[1]! * 1000),
    );
  }

  // ---- The camera.
  function shoot(): void {
    const e = at < 0.5 ? 2 * at * at : 1 - (2 - 2 * at) ** 2 / 2;
    const k = S ** e;
    const fy = Y / (1 - S);
    const away = at > 0.002;
    cam.toggleAttribute('data-on', away);
    // Under the glass's own transform at the glass, so nothing inside it is measured scaled.
    cam.style.transform = away ? `translate(${((W * (1 - k)) / 2).toFixed(2)}px, ${(fy * (1 - k)).toFixed(2)}px) scale(${k.toFixed(5)})` : '';
    hello.toggleAttribute('data-on', at > WIPE);
    pane.style.pointerEvents = at > 0.03 ? 'none' : '';
    pane.style.visibility = at > 0.9 ? 'hidden' : '';
    root.toggleAttribute('data-out', at > 0.03);
    if (at > DROP && !out) spill(still);
    else if (at < DROP - 0.12 && out) gather();
    for (const fn of watch) fn(at);
  }
  let raf = 0;
  let last = 0;
  function frame(now: number): void {
    raf = 0;
    const dt = Math.min(1 / 30, last ? (now - last) / 1000 : 1 / 60);
    last = now;
    const run = desk.offsetHeight - H - more;
    const s = Math.max(0, scrollY - more);
    let to = run > 1 ? Math.min(1, s / run) : 0;
    if (still) to = to > 0.3 ? 1 : 0;
    if (more) pane.style.translate = `0 ${-Math.min(more, scrollY).toFixed(1)}px`;
    if (at < 0) at = to;
    const near = Math.abs(to - at) < 0.0006;
    at = still || near ? to : at + (to - at) * (1 - Math.exp(-dt * PULL));
    shoot();
    if (Math.abs(to - at) > 0) raf = requestAnimationFrame(frame);
    else last = 0;
  }
  const wake = (): void => void (raf ||= requestAnimationFrame(frame));

  /** The view in the glass may be taller than it (a small phone): the page scrolls through it first. */
  function measure(): void {
    const v = [...pane.querySelectorAll<HTMLElement>(':scope main > section')].find((x) => !x.hasAttribute('data-off'));
    const m = v && root.dataset.view !== 'lab' ? Math.max(0, v.offsetHeight - innerHeight) : 0;
    if (m !== more) {
      more = m;
      desk.style.setProperty('--desk-more', `${m}px`);
      if (!m) pane.style.translate = '';
    }
  }

  // ---- The message.
  const form = $<HTMLFormElement>('[data-form]');
  const msg = form.querySelector<HTMLTextAreaElement>('textarea')!;
  const note = $('[data-note]');
  const calm = note.textContent!;
  const send = (): void => form.requestSubmit();
  const type = (k: string): void => {
    dip(keys.find((el) => el.dataset.key === k));
    if (k === 'Enter') return send();
    const [a, b] = [msg.selectionStart, msg.selectionEnd];
    const v = msg.value;
    msg.value = k === 'Backspace' ? v.slice(0, a === b ? Math.max(0, a - 1) : a) + v.slice(b) : v.slice(0, a) + (v.slice(0, a).trim() ? k : k.toUpperCase()) + v.slice(b);
    const c = k === 'Backspace' ? (a === b ? Math.max(0, a - 1) : a) : a + 1;
    msg.setSelectionRange(c, c);
    msg.scrollTop = msg.scrollHeight;
    note.textContent = calm;
  };
  for (const el of keys) {
    el.addEventListener('pointerdown', (e) => e.preventDefault()); // the message keeps its caret
    el.addEventListener('click', () => type(el.dataset.key!));
  }
  form.addEventListener('submit', (e) => {
    if ('live' in form.dataset) return;
    e.preventDefault();
    note.textContent = 'Not sent: this form isn’t connected yet. Your words stay here.';
  });
  addEventListener('keydown', (e) => {
    if (at < 0.7 || e.ctrlKey || e.metaKey || e.altKey || document.querySelector('dialog[open]')) return;
    if (document.activeElement === msg) return dip(keys.find((el) => el.dataset.key === (e.key.length === 1 ? e.key.toLowerCase() : e.key)));
    const on = document.activeElement;
    if (on && on !== document.body && !kb.contains(on)) return;
    const k = e.key.length === 1 ? e.key : '';
    if (!/^[a-z0-9.,!?']$/i.test(k)) return;
    e.preventDefault();
    msg.focus({ preventScroll: true });
    type(k.toLowerCase());
  });

  // ---- Focus goes where it can be seen: to the bench for the message and the signs, to the glass for the page.
  desk.addEventListener('focusin', (e) => {
    const el = e.target as HTMLElement;
    if ('travel' in root.dataset || 'door' in root.dataset) return;
    const end = desk.offsetHeight - H;
    if (hello.contains(el) || front.contains(el)) {
      if (scrollY < end - 4 && at < 0.9) scrollTo({ top: end, behavior: 'instant' });
    } else if (more) {
      const r = el.getBoundingClientRect();
      if (r.bottom > H - 20) scrollTo({ top: Math.min(more, scrollY + r.bottom - H + 60), behavior: 'instant' });
      else if (r.top < bar() + 20) scrollTo({ top: Math.max(0, scrollY + r.top - bar() - 60), behavior: 'instant' });
    } else if (at > 0.03 && el.matches(':focus-visible')) scrollTo({ top: 0, behavior: 'instant' });
  });

  addEventListener('scroll', wake, { passive: true });
  const again = (): void => {
    measure();
    lay();
    wake();
  };
  // A new size: everything in the glass measures itself unscaled first.
  addEventListener('resize', () => {
    cam.style.transform = '';
    requestAnimationFrame(() => requestAnimationFrame(again));
  });
  new MutationObserver(() => {
    at = -1;
    again();
  }).observe(root, { attributes: true, attributeFilter: ['data-view'] });
  // The bar's hardware is sized with the hero's arm, a little later.
  const ink = new ResizeObserver(() => lay());
  for (const e of document.querySelectorAll('[data-strip="bar"] .ink')) ink.observe(e);
  void document.fonts?.ready.then(again);
  again();
}
