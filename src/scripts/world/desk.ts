// Backing out of the screen (src/components/Desk.astro). The camera stands at the glass at the top of the page and at the
// bench at its end; it follows the scroll with some weight, zooming evenly (each step back is the same share). On the way
// the page's pixels turn into the message (pixels.ts). The monitor is wider than the page: its glass goes on past the
// page's sides, which shows only once you are back from it. In still mode there is no way between: the page, then the bench.
import { cut, Pen, rect } from '../pen';
import { nums, World, isStill, type Body } from './bodies';
import { Pixels } from './pixels';

const root = document.documentElement;
// The part of the way the pixels take.
const FROM = 0.05;
const TO = 0.76;
const PULL = 6.5; // how quickly the camera catches up with the scroll, per second

export function startDesk(desk: HTMLElement): void {
  const $ = <T extends Element = HTMLElement>(s: string): T => desk.querySelector<T>(s)!;
  const cam = $('[data-cam]');
  const pane = $('[data-pane]');
  const hello = $('[data-hello]');
  const front = $('[data-room]');
  const kb = $('[data-kb]');
  const monitor = $('[data-monitor]');
  const back = $('[data-bench-back]');
  const pixels = new Pixels($<HTMLCanvasElement>('[data-pixels]'), $('[data-glass]'), pane, hello);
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
  });
  const signs: Body[] = [...front.querySelectorAll<HTMLElement>('[data-sign]')].map((el) => world.add(el, [], [0, 0]));

  function lay(): void {
    W = desk.clientWidth;
    H = innerHeight;
    if (!W) return;
    const slim = W < 768;
    const wide = !slim && W > H;
    // Clear of what hangs from the bar on Work, for the arm there.
    // Measured from the bar itself, which may still be on its way in.
    const strip = document.querySelector<HTMLElement>('[data-strip="bar"]');
    const barTop = strip?.getBoundingClientRect().top ?? 0;
    const hung = Math.max(0, ...[...(strip?.querySelectorAll('.ink') ?? [])].map((e) => e.getBoundingClientRect()).map((r) => (r.width ? r.bottom - barTop : 0)));
    Y = slim ? Math.max(92, hung + 23) : Math.max(96, hung + 40);
    const drop = slim ? 26 : 40; // the monitor's chin
    const side = Math.max(...signs.map((b) => (b.el.firstElementChild as HTMLElement).offsetWidth));
    const e = slim ? 13 : 26; // and its rim
    // As big as leaves the keys their room, and as wide as leaves the signs theirs.
    const under = wide || slim ? 0 : H * 0.16; // an upright screen's signs, over the keys
    S = slim ? 0.64 : Math.max(0.4, Math.min(wide ? 0.6 : 0.5, (H - Y - drop - 66 - under - 3 * (H < 800 ? 50 : 62)) / H));
    const w = slim ? W * S : wide ? Math.max(W * S, Math.min(W - 2 * (side + e + 40), H * S * 2.15)) : Math.max(W * S, W - 2 * (e + 28));
    const past = (w / S - W) / 2; // how far the glass goes on past the page, either side
    desk.style.setProperty('--wide', `${past.toFixed(1)}px`);
    pixels.stale();
    const foot = Y + S * H + drop + 22 + under;
    const kw = Math.min(66, (W - 80) / 11.4);
    const kg = 8;
    const kh = Math.max(40, Math.min(58, (H - 26 - foot - 18) / 3 - kg));
    const fx = (W * (1 - S)) / 2;
    front.style.transform = `translate(${-fx / S}px, ${-Y / S}px) scale(${1 / S})`;
    kb.style.cssText = `--kw:${kw}px;--kh:${kh}px;--kg:${kg}px;inline-size:${kw * 10 + kg * 9}px;left:${(W - (kw * 10 + kg * 9)) / 2}px;top:${foot + 18}px`;

    // The monitor, in the pixels it is finally seen at, and the line the bench ends on behind it.
    const p = new Pen(311, 'mon', { w: 2.2 });
    const h = H * S;
    let s = p.part([[w / 2 - w * 0.13, h + drop], [w / 2 + w * 0.13, h + drop], [w / 2 + w * 0.17, h + drop + 22], [w / 2 - w * 0.17, h + drop + 22]], 1);
    s += p.hatch([[w / 2, h + drop], [w / 2 + w * 0.13, h + drop], [w / 2 + w * 0.17, h + drop + 22], [w / 2, h + drop + 22]], -0.8, 6);
    s += p.part(cut(-e, -e, w + e, h + drop, 14), 1.4) + p.hatch([[w + 4, -e + 12], [w + e - 2, -e + 14], [w + e - 2, h + drop - 14], [w + 4, h + drop - 4]], -0.8, 6) + p.sides(rect(-6, -6, w + 6, h + 6), 0.9);
    s += p.disc(w - 14, h + drop / 2 + 3, 5, 0.8, 0) + p.line([[6, h + drop / 2 + 3], [w * 0.18, h + drop / 2 + 3]], 0.9);
    const q = new Pen(313, 'ben', { w: 2 });
    const line = (y: number): string => q.line([[-fx, y], [-fx + W * 0.5, y], [-fx + W, y]], 1.1);
    const box = (html: string, x = 0): string => `<svg width="${w}" height="${h}" style="left:${-x}px;transform:scale(${1 / S});transform-origin:0 0" focusable="false">${html}</svg>`;
    monitor.innerHTML = box(s, past);
    back.innerHTML = box(line(foot - Y));

    // The signs.
    world.w = W;
    world.floor = H + 400;
    for (const b of signs) {
      const a = b.el.firstElementChild as HTMLElement;
      const pw = a.offsetWidth;
      const ph = a.offsetHeight;
      const n = Math.max(1, Math.round(pw / ph));
      world.size(b, Array.from({ length: n }, (_, i) => [((i + 0.5) / n - 0.5) * pw, 0, ph / 2] as [number, number, number]), [pw, ph], 1);
      const [at, len] = nums(wide ? b.el.dataset.at : b.el.dataset.atSmall) as [number, number];
      // Down the middle of the room beside the screen, the lower one's string behind the upper; or from its chin.
      const gap = ((W - w) / 2 - e) / 2;
      const x = wide ? (at < 0 ? gap : W - gap) : at * W;
      const low = wide ? Math.max(0, hung + 14 - bar() - 0.1 * H) : 0; // all of them clear of the bar's hardware
      b.ropes = [{ nx: x, ny: wide ? bar() : Y + h + drop, hx: 0, hy: -ph / 2, len: Math.max(8, len * H + low), p: 0 }];
      b.x = x;
      b.y = b.ropes[0]!.ny + b.ropes[0]!.len + ph / 2;
      b.a = b.vx = b.vy = b.w = 0;
    }
    world.draw();
    if (at >= 0) shoot();
  }
  const bar = (): number => document.querySelector<HTMLElement>('[data-dbar]')?.offsetHeight ?? 56;

  // ---- The camera.
  function shoot(): void {
    const e = at < 0.5 ? 2 * at * at : 1 - (2 - 2 * at) ** 2 / 2;
    const k = S ** e;
    const fy = Y / (1 - S);
    const away = at > 0.002;
    cam.toggleAttribute('data-on', away);
    // Under the glass's own transform at the glass, so nothing inside it is measured scaled.
    cam.style.transform = away ? `translate(${((W * (1 - k)) / 2).toFixed(2)}px, ${(fy * (1 - k)).toFixed(2)}px) scale(${k.toFixed(5)})` : '';
    const turned = still ? Number(at > 0.5) : Math.min(1, Math.max(0, (at - FROM) / (TO - FROM)));
    pixels.at(turned);
    hello.toggleAttribute('data-on', turned === 1);
    pane.style.pointerEvents = at > 0.03 ? 'none' : '';
    pane.style.visibility = at > 0.9 ? 'hidden' : '';
    root.toggleAttribute('data-out', at > 0.03);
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
