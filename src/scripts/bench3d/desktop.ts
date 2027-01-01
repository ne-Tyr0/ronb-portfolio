// The laptop's screen: a real desktop, made of page (components/bench/Desktop.astro), laid on the 3D glass. Each time the camera or
// the lid moves, the page's four corners go to where the glass's are; so its letters are sharp, and what runs in it is pointed at,
// typed to and scrolled as anywhere else. Here is what its windows do, and the terminal under ORBIT (orbit.ts).
import { type Camera, type Mesh, MeshStandardMaterial, Vector3 } from 'three';
import { box, css, picture, plate, put } from './make';
import { SCREEN } from './moves.js';
import { orbit, type Terminal } from './orbit';

/** Glass that is read through: the window hardly shows in it. */
export const HUSH = `#include <lights_fragment_end>
reflectedLight.directSpecular *= 0.12;
reflectedLight.indirectSpecular *= 0.12;`;
type App = 'ronsole' | 'orbit' | 'abante' | 'archive' | 'old';
type Win = 'web' | 'term';
type Tab = 'ronsole' | 'abante' | 'archive' | 'old' | 'new';
export interface Desktop {
  screen: Mesh;
  /** Laid out for a screen this many of the page's dots across. */
  fit(across: number): void;
  /** Lit, or dark: 0 to 1. */
  lit(k: number): void;
  /** Open, or shut: what runs in it stops when it is shut. */
  on(go: boolean): void;
  /** On the glass, as this camera sees it. */
  place(camera: Camera, w: number, h: number): void;
}
const RUN = 'python orbitalis_Minigame.py';

/** What the glass shows: broad folds of the mat's blue, turned about one point. */
function wallpaper(c: CanvasRenderingContext2D, W: number, h: number): void {
  const g = c.createLinearGradient(0, 0, W * 0.4, h);
  g.addColorStop(0, css('--b3-mat'));
  g.addColorStop(1, css('--b3-glass'));
  c.fillStyle = g;
  c.fillRect(0, 0, W, h);
  c.translate(W * 0.5, h * 1.02);
  for (let i = 0; i < 15; i++) {
    c.save();
    c.rotate(-1.62 + i * 0.232);
    const l = h * (1.18 + 0.16 * Math.sin(i * 2.1));
    const fold = c.createLinearGradient(-l * 0.16, 0, l * 0.2, 0);
    ([[0, '--b3-mat'], [0.42, '--print-raised'], [0.62, '--b3-cord'], [0.7, '--b3-fill'], [0.74, '--print-ground'], [1, '--b3-mat']] as const).forEach(([at, ink]) => fold.addColorStop(at, css(ink)));
    c.fillStyle = fold;
    c.shadowColor = css('--b3-black', 0.55);
    c.shadowBlur = 34;
    c.beginPath();
    c.moveTo(0, 0);
    c.bezierCurveTo(-l * 0.3, -l * 0.34, -l * 0.2, -l * 0.86, l * 0.03, -l);
    c.bezierCurveTo(l * 0.24, -l * 0.84, l * 0.2, -l * 0.3, 0, 0);
    c.fill();
    c.restore();
  }
}

export function buildDesktop(pc: HTMLElement, back: () => void): Desktop {
  const $ = <T extends HTMLElement>(q: string, from: ParentNode = pc): T => from.querySelector<T>(q)!;
  const all = <T extends HTMLElement>(q: string): T[] => [...pc.querySelectorAll<T>(q)];
  const still = document.documentElement.dataset.motion === 'still';
  for (const s of all('[data-ico]')) s.replaceWith($<HTMLTemplateElement>(`[data-icon="${s.dataset.ico}"]`).content.cloneNode(true));
  const wall = $<HTMLCanvasElement>('[data-wall]');
  wallpaper(wall.getContext('2d')!, wall.width, wall.height);

  // ---- The glass itself: dark, with the page over it.
  const m = new MeshStandardMaterial({ color: 0x050506, roughness: 0.62, emissive: 0xffffff, emissiveIntensity: 0, emissiveMap: picture(1280, 800, wallpaper) });
  m.onBeforeCompile = (s) => void (s.fragmentShader = s.fragmentShader.replace('#include <lights_fragment_end>', HUSH));
  m.customProgramCacheKey = () => 'desktop';
  const screen = put(plate(box(SCREEN.w, SCREEN.h, 0.03), SCREEN.w, SCREEN.h), m);
  screen.castShadow = false;

  // ---- The windows.
  const wins = { web: $('[data-win=web]'), term: $('[data-win=term]') };
  const frames = all<HTMLIFrameElement>('iframe');
  let [W, H, scale, small, running] = [1280, 800, 1, false, false];
  let front: Win | null = 'web';
  let high = 2;
  const gone = (w: Win): boolean => wins[w].hasAttribute('data-gone');
  const show = (): void => {
    for (const w of ['web', 'term'] as const) {
      wins[w].toggleAttribute('data-front', w === front);
      const t = $(`[data-task=${w}]`);
      t.toggleAttribute('data-front', w === front && !gone(w));
      t.toggleAttribute('data-running', !wins[w].hasAttribute('data-shut'));
    }
  };
  const ease = 'cubic-bezier(0.1, 0.9, 0.2, 1)';
  const raise = (w: Win): void => {
    const was = gone(w);
    wins[w].removeAttribute('data-gone');
    wins[w].removeAttribute('data-shut');
    wins[w].style.zIndex = String(++high);
    front = w;
    show();
    if (was && !small && !still) wins[w].animate([{ transform: 'translateY(40px) scale(0.92)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 200, easing: ease });
  };
  const next = (): void => {
    const left = (['web', 'term'] as const).filter((w) => !gone(w));
    front = left.sort((a, b) => Number(wins[b].style.zIndex) - Number(wins[a].style.zIndex))[0] ?? null;
    show();
  };
  const away = (w: Win, shut: boolean): void => {
    const go = (): void => {
      wins[w].setAttribute('data-gone', '');
      wins[w].toggleAttribute('data-shut', shut);
      if (shut) wins[w].removeAttribute('data-big');
      next();
    };
    if (still) return go();
    wins[w].animate([{ transform: 'none', opacity: 1 }, { transform: shut ? 'scale(0.94)' : 'translateY(60px) scale(0.88)', opacity: 0 }], { duration: 130, easing: 'ease-in' }).onfinish = go;
  };

  // ---- The browser's tabs. A site is asked for when it is first looked at, and let go of when the laptop is shut.
  let tab: Tab = 'ronsole';
  const live = (): HTMLIFrameElement | undefined => frames.find((f) => f.closest<HTMLElement>('[data-page]')!.dataset.page === tab);
  const drop = (f: HTMLIFrameElement): void => {
    f.removeAttribute('src');
    delete f.dataset.here;
  };
  const load = (): void => {
    const frame = live();
    if (!running || !frame || frame.src) return;
    frame.src = frame.dataset.src!;
  };
  for (const frame of frames) frame.addEventListener('load', () => {
    if (!frame.src || frame.src === 'about:blank') return;
    // On the live site Ronsole is of the same house, so Escape in it can be heard too.
    try {
      const seen = frame.contentWindow!;
      // The blog's own way to the portfolio: it is this one, so the laptop is laid back instead of holding a second bench.
      if (new URL(frame.dataset.src!, location.href).origin !== seen.location.origin) {
        drop(frame);
        home();
        return back();
      }
      seen.addEventListener('keydown', (ev) => {
        if (ev.key === 'Escape' && !ev.defaultPrevented && !frame.contentDocument!.fullscreenElement) out();
      });
    } catch {
      // Elsewhere it is not: the button is there.
    }
    frame.dataset.here = '';
  });
  const turn = (to: Tab): void => {
    // The old portfolio draws all the time it is there: it is there only while it is looked at.
    for (const f of frames) if (to !== tab && f === live() && 'alone' in f.dataset) drop(f);
    tab = to;
    const mine = $(`[data-tab=${to}]`);
    mine.hidden = false;
    for (const t of all('[data-tab]')) {
      const on = t === mine;
      t.toggleAttribute('data-on', on);
      $('[data-face]', t).setAttribute('aria-pressed', String(on));
    }
    for (const p of all('[data-page]')) p.hidden = p.dataset.page !== to;
    const { at = '', href = '' } = $(`[data-page=${to}]`).dataset;
    $('[data-address]').textContent = at;
    $<HTMLAnchorElement>('[data-out]').href = href;
    for (const q of ['[data-out]', '[data-reload]']) $(q).hidden = !href;
    load();
  };
  const untab = (t: Tab): void => {
    const row = all('[data-tab]').filter((q) => !q.hidden);
    const i = row.findIndex((q) => q.dataset.tab === t);
    if (row.length < 2) return away('web', true);
    row[i]!.hidden = true;
    if (t === tab) turn((row[i + 1] ?? row[i - 1])!.dataset.tab as Tab);
  };

  // ---- Opening one; on a small screen it takes the whole page, out of its icon.
  const menu = (on: boolean): void => {
    $('[data-start]').hidden = !on;
    $('[data-menu]').setAttribute('aria-expanded', String(on));
  };
  const open = (app: App, from: HTMLElement): void => {
    menu(false);
    const was = from.getBoundingClientRect();
    if (app === 'orbit') raise('term');
    else {
      if (wins.web.hasAttribute('data-shut')) for (const t of all('[data-tab]')) t.hidden = t.dataset.tab !== app;
      raise('web');
      turn(app);
    }
    if (small && !pc.hasAttribute('data-full')) {
      pc.setAttribute('data-full', app);
      const [w, h] = [pc.offsetWidth, pc.offsetHeight];
      if (!still) pc.animate([{ clipPath: `inset(${was.top}px ${w - was.right}px ${h - was.bottom}px ${was.left}px round 18px)` }, { clipPath: 'inset(0 round 0)' }], { duration: 380, easing: ease });
    }
    if (app === 'orbit') tty.look(!small);
  };
  const home = (): void => {
    pc.removeAttribute('data-full');
    (document.activeElement as HTMLElement | null)?.blur?.();
  };
  const out = (): void => (pc.hasAttribute('data-full') ? home() : back());

  pc.addEventListener('click', (ev) => {
    const t = ev.target as HTMLElement;
    const hit = (q: string): HTMLElement | null => t.closest<HTMLElement>(q);
    const w = hit('[data-win]')?.dataset.win as Win | undefined;
    if (!hit('[data-start], [data-menu]')) menu(false);
    if (hit('[data-open]')) return open(hit('[data-open]')!.dataset.open as App, hit('[data-open]')!);
    if (hit('[data-off]')) { menu(false); return back(); }
    if (hit('[data-menu]')) return menu(!!$('[data-start]').hidden);
    if (hit('[data-task]')) {
      const k = hit('[data-task]')!.dataset.task as Win;
      if (front === k && !gone(k)) return away(k, false);
      if (k === 'web' && wins.web.hasAttribute('data-shut')) return open('ronsole', hit('[data-task]')!);
      raise(k);
      if (k === 'term') tty.look(true);
      return;
    }
    if (!w) return;
    if (hit('[data-close]')) return small ? home() : away(w, true);
    if (hit('[data-min]')) return away(w, false);
    if (hit('[data-max]')) return void wins[w].toggleAttribute('data-big');
    if (hit('[data-untab]')) return untab(hit('[data-untab]')!.dataset.untab as Tab);
    if (hit('[data-plus]')) return turn('new');
    if (hit('[data-face]')) return turn(hit('[data-tab]')!.dataset.tab as Tab);
    const frame = live();
    if (hit('[data-reload]') && frame) {
      delete frame.dataset.here;
      frame.src = frame.dataset.src!;
    }
  });
  for (const w of ['web', 'term'] as const) {
    wins[w].addEventListener('pointerdown', () => { if (front !== w) raise(w); }, true);
    // Moved by its bar; twice pressed there, it fills the screen.
    const bar = $('[data-bar]', wins[w]);
    bar.addEventListener('dblclick', (ev) => { if (!(ev.target as HTMLElement).closest('button')) wins[w].toggleAttribute('data-big'); });
    bar.addEventListener('pointerdown', (ev) => {
      if (small || ev.button || (ev.target as HTMLElement).closest('button') || wins[w].hasAttribute('data-big')) return;
      const [x, y, l, t] = [ev.clientX, ev.clientY, wins[w].offsetLeft, wins[w].offsetTop];
      bar.setPointerCapture(ev.pointerId);
      const move = (e: PointerEvent): void => {
        const hold = (v: number, a: number, b: number): number => Math.max(a, Math.min(b, v));
        wins[w].style.left = `${hold(l + (e.clientX - x) / scale, 120 - wins[w].offsetWidth, W - 120)}px`;
        wins[w].style.top = `${hold(t + (e.clientY - y) / scale, 0, H - 48 - 41)}px`;
      };
      // A site would take the pointer as it passes over.
      for (const f of frames) f.style.pointerEvents = 'none';
      bar.addEventListener('pointermove', move);
      bar.addEventListener('lostpointercapture', () => {
        bar.removeEventListener('pointermove', move);
        for (const f of frames) f.style.pointerEvents = '';
      }, { once: true });
    });
  }
  // The bench does not hear what is typed here, but for Escape, which goes back a step.
  pc.addEventListener('keydown', (ev) => {
    ev.stopPropagation();
    if (ev.key === 'Escape') return out();
    const step = { ArrowRight: 1, ArrowLeft: -1 }[ev.key];
    if (!step || !(ev.target as HTMLElement).matches('[data-face]')) return;
    const row = all('[data-tab]').filter((q) => !q.hidden);
    const to = row[(row.findIndex((q) => q.contains(ev.target as Node)) + step + row.length) % row.length]!;
    turn(to.dataset.tab as Tab);
    $('[data-face]', to).focus();
  });

  // ---- The terminal.
  const tty = (() => {
    const [box3, log, line, ask, key, enter] = [$('[data-tty]'), $('[data-log]'), $('.line'), $('[data-ask]'), $<HTMLInputElement>('[data-key]'), $('[data-enter]')];
    /** What is waited for: one key, or a line. What is typed while nothing is stays in the line until something is, as in a real one. */
    let one: ((k: string) => void) | null = null;
    let whole: ((s: string) => void) | null = null;
    const foot = (): void => void (box3.scrollTop = box3.scrollHeight);
    const print = (text = ''): void => {
      for (const s of text.split('\n')) {
        const p = document.createElement('p');
        const n = /^\[(\d)\]/.exec(s)?.[1] ?? (s.startsWith('Press any key') ? ' ' : '');
        if (n) {
          const b = document.createElement('button');
          [b.type, b.textContent, b.dataset.press] = ['button', s, n];
          p.append(b);
        } else p.textContent = s;
        // A ruled line is cut off where there is no room for it.
        p.toggleAttribute('data-rule', /^=+$/.test(s));
        log.append(p);
      }
      foot();
    };
    const give = (k: string): void => {
      const f = one;
      one = null;
      f?.(k);
    };
    const send = (): void => {
      if (!whole) return give('\r');
      const [f, s] = [whole, key.value];
      whole = null;
      print(ask.textContent + s);
      [ask.textContent, key.value, enter.hidden] = ['', '', true];
      f(s);
    };
    key.addEventListener('input', () => {
      if (!one) return;
      const k = key.value[0];
      key.value = key.value.slice(1);
      if (k) give(k);
    });
    key.addEventListener('keydown', (ev) => { if (ev.key === 'Enter' && !ev.isComposing) send(); });
    enter.addEventListener('click', send);
    enter.hidden = true;
    box3.addEventListener('click', (ev) => {
      const b = (ev.target as HTMLElement).closest<HTMLElement>('[data-press]');
      if (b) give(b.dataset.press!);
      // A finger on the menu does not want a keyboard; on the line it does.
      if (matchMedia('(pointer: fine)').matches ? !getSelection()?.toString() : whole && line.contains(ev.target as Node)) key.focus({ preventScroll: true });
    });
    const term: Terminal = {
      print,
      clear: () => log.replaceChildren(),
      getch: () => new Promise((yes) => {
        key.inputMode = 'numeric';
        if (key.value) {
          const k = key.value[0]!;
          key.value = key.value.slice(1);
          yes(k);
        } else one = yes;
      }),
      input: (q, number) => new Promise((yes) => {
        [ask.textContent, key.inputMode, enter.hidden, whole] = [q, number ? 'decimal' : 'text', false, yes];
        foot();
      }),
      sleep: (s) => new Promise((yes) => setTimeout(yes, s * 1000)),
      now: () => performance.now() / 1000,
    };
    /** The shell it is run from: there it is again after EXIT. */
    const shell = async (): Promise<void> => {
      print(`PS C:\\orbitalis> ${RUN}`);
      await orbit(term);
      for (;;) {
        key.value = RUN;
        const said = (await term.input('PS C:\\orbitalis> ')).trim();
        if (said === RUN || said === 'py orbitalis_Minigame.py') await orbit(term);
        else if (/^(cls|clear)$/i.test(said)) term.clear();
        else if (/^exit$/i.test(said)) small ? home() : away('term', true);
        else if (said) print(`${said}: this terminal only knows ${RUN}, cls and exit.`);
      }
    };
    let up = false;
    return {
      start: (): void => {
        if (up) return;
        up = true;
        void shell();
      },
      look: (type: boolean): void => {
        foot();
        if (type && matchMedia('(pointer: fine)').matches) key.focus({ preventScroll: true });
      },
    };
  })();

  // ---- The time.
  const clock = (): void => {
    const d = new Date();
    $('[data-time]').textContent = d.toLocaleTimeString('en', { hour: 'numeric', minute: '2-digit' });
    $('[data-date]').textContent = d.toLocaleDateString('en', { month: 'numeric', day: 'numeric', year: 'numeric' });
  };
  let tick = 0;
  let light = 0;
  turn('ronsole');
  wins.term.style.zIndex = '1';
  wins.web.style.zIndex = '2';
  show();

  const at = new Vector3();
  let was = '';
  return {
    screen,
    fit(across) {
      const little = across < 640;
      const w = little ? 520 : Math.round(Math.max(1000, Math.min(1280, across * 1.12)));
      if (w === W && little === small && pc.style.width) return;
      if (little !== small) pc.removeAttribute('data-full');
      [W, H, small] = [w, Math.round((w * SCREEN.h) / SCREEN.w), little];
      pc.toggleAttribute('data-small', small);
      pc.style.width = `${W}px`;
      pc.style.height = `${H}px`;
      // The browser in front, the terminal looking out from behind it.
      const put2 = (el: HTMLElement, x: number, y: number, ww: number, hh: number): void => void Object.assign(el.style, { left: `${x}px`, top: `${y}px`, width: `${ww}px`, height: `${hh}px` });
      put2(wins.web, 108, 16, W - 108 - 176, H - 48 - 16 - 48);
      put2(wins.term, W - 24 - 640, H - 48 - 14 - 480, 640, 480);
    },
    lit(k) {
      if (k === light) return;
      light = k;
      m.emissiveIntensity = 0.6 * k;
      pc.style.setProperty('--dark', String(1 - k));
      if (!k) {
        pc.removeAttribute('data-lit');
        pc.removeAttribute('data-full');
      }
    },
    on(go) {
      if (go === running) return;
      running = go;
      clearInterval(tick);
      if (go) {
        clock();
        tick = window.setInterval(clock, 5000);
        tty.start();
        // Once the lid is up: it is a whole site, and the lid would stutter.
        setTimeout(() => running && (small || load()), still ? 0 : 1300);
      } else {
        menu(false);
        frames.forEach(drop);
      }
    },
    place(camera, w, h) {
      if (!light) return;
      camera.updateMatrixWorld();
      screen.updateWorldMatrix(true, false);
      let near = true;
      const [x0, y0, x1, y1, x2, y2, x3, y3] = [[-1, -1], [1, -1], [1, 1], [-1, 1]].flatMap(([a, b]) => {
        at.set((a! * SCREEN.w) / 2, 0, (b! * SCREEN.h) / 2).applyMatrix4(screen.matrixWorld).project(camera);
        if (at.z > 1 || at.z < -1) near = false;
        return [((at.x + 1) / 2) * w, ((1 - at.y) / 2) * h];
      }) as [number, number, number, number, number, number, number, number];
      // Seen from behind there is nothing to see.
      const faces = near && (x1 - x0) * (y3 - y0) - (y1 - y0) * (x3 - x0) > 0;
      pc.toggleAttribute('data-lit', faces);
      if (!faces) return;
      const [ax, ay, bx, by] = [x1 - x2, y1 - y2, x3 - x2, y3 - y2];
      const [sx, sy] = [x0 - x1 + x2 - x3, y0 - y1 + y2 - y3];
      const det = ax * by - bx * ay;
      const [g, k] = [(sx * by - bx * sy) / det, (ax * sy - sx * ay) / det];
      const f = (n: number): string => n.toFixed(9);
      const to = `matrix3d(${[(x1 - x0 + g * x1) / W, (y1 - y0 + g * y1) / W, 0, g / W, (x3 - x0 + k * x3) / H, (y3 - y0 + k * y3) / H, 0, k / H, 0, 0, 1, 0, x0, y0, 0, 1].map(f).join(',')})`;
      if (to !== was) pc.style.transform = was = to;
      scale = Math.hypot(x1 - x0, y1 - y0) / W;
    },
  };
}
