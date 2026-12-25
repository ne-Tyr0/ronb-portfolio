// A piece off the mat (DESIGN.md "Picked up, and put back"): clicked, it lifts from where it lies, straightens, grows and
// turns over on the way, for what there is to say of it is on its back; put back, it goes the same way to the same place,
// at the angle it had. The console does not turn: its screen is its face, and the sheet about it slides out from behind it.
// What it leaves on the mat is its shadow, where it goes back to. One is up at a time. The way there is worked out anew
// each frame from where the piece's place is by then, so the mat can be moved meanwhile, and a second click turns it round.
import { isStill } from '../world/bodies';
import { fit, toy, type Toy } from '../world/toys';
import { easing, time } from '../tokens';
import { sheet, type Held } from './ink';
import { tour, type Tour } from './player';

interface Sheet {
  el: HTMLElement;
  piece: HTMLElement;
  kind: Held;
  paper: HTMLElement;
  tray: HTMLElement | null;
  /** The piece as it lay: the side of it seen till it has turned half way. */
  face: HTMLElement | null;
  toy: Toy | null;
  tour: Tour | null;
  up: boolean;
  /** 0 on the mat, 1 in the hand. */
  p: number;
  /** Which way it turns over: towards the middle. */
  way: number;
}
export interface Hand {
  pick(piece: HTMLElement): void;
  layAll(): void;
  /** The screen, or what hangs over it, has changed. */
  fit(top: number): void;
}
const EYE = 1700; // px: how far off it is seen from
const EDGE = 0.8; // its size as it is edge on, of its size in the hand
const LIFT = [-7, -10] as const; // px of the mat: how far a piece held is off it (Lab.astro)
const FOOT = 26; // px: room under it for its shadow

export function startHand(hand: HTMLElement, world: HTMLElement): Hand {
  const still = isStill();
  const ease = easing('--ease-hand');
  const all = new Map<HTMLElement, Sheet>();
  let over = 0;
  let raf = 0;
  let last = 0;
  /** How long the frame before took, ms. */
  let slow = 0;

  /** Where its piece is, in the hand's px. */
  const spot = (s: Sheet): { x: number; y: number; a: number; k: number } => {
    const r = s.piece.getBoundingClientRect();
    const o = hand.getBoundingClientRect();
    const m = new DOMMatrixReadOnly(getComputedStyle(s.piece).transform);
    const a = Math.atan2(m.b, m.a);
    const k = world.getBoundingClientRect().width / world.offsetWidth;
    const [c, n] = [Math.cos(a) * k, Math.sin(a) * k];
    return { x: r.left + r.width / 2 - o.left + LIFT[0] * c - LIFT[1] * n, y: r.top + r.height / 2 - o.top + LIFT[0] * n + LIFT[1] * c, a, k };
  };
  const under = (s: Sheet): boolean => s.tray!.offsetTop > s.paper.offsetHeight / 2;
  /** As big as there is room for, in the middle of it, drawn to its size. */
  function lay(s: Sheet): void {
    const { el } = s;
    hand.style.setProperty('--room', `${hand.clientHeight - over - FOOT}px`);
    el.hidden = false;
    const u = Math.min(1.7, el.offsetWidth / 300);
    el.style.setProperty('--u', u.toFixed(3));
    // Its sheet under the console: the console has the room that leaves.
    if (s.tray) {
      el.style.removeProperty('--left');
      if (under(s)) el.style.setProperty('--left', `${hand.clientHeight - over - FOOT - s.tray.querySelector<HTMLElement>('.in')!.scrollHeight + s.paper.offsetHeight - s.tray.offsetTop}px`);
    }
    const top = parseFloat(getComputedStyle(el).marginBlockStart) || 0;
    el.style.left = `${Math.round((hand.clientWidth - el.offsetWidth) / 2)}px`;
    el.style.top = `${Math.round(over + Math.max(0, (hand.clientHeight - over - FOOT - el.offsetHeight - top) / 2))}px`;
    const svg = el.querySelector<SVGElement>('[data-sheet-ink]')!;
    const [w, h] = [svg.parentElement!.offsetWidth, svg.parentElement!.offsetHeight];
    svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
    svg.innerHTML = sheet(s.kind, Number(svg.dataset.sheetInk), w, h, u);
    if (s.toy) {
      fit(s.toy);
      s.toy.run(0);
    }
  }
  /** The side of it that lay up, at the size it has edge on, so it is sharp all the way. */
  function face(s: Sheet): number {
    const h = s.piece.offsetHeight;
    const k = (s.paper.offsetHeight * EDGE) / h;
    if (s.face) return k;
    const f = document.createElement('div');
    f.className = 'face blue';
    f.dataset.copy = '';
    f.style.setProperty('--k', world.style.getPropertyValue('--k'));
    const c = s.piece.cloneNode(true) as HTMLElement;
    for (const a of ['data-piece', 'data-held', 'data-up', 'aria-expanded']) c.removeAttribute(a);
    c.inert = true;
    c.style.transform = 'none';
    c.querySelector('.shadow')?.remove();
    if (CSS.supports('zoom', '2')) c.style.zoom = f.dataset.z = String(Math.max(1, k));
    f.append(c);
    hand.append(f);
    s.face = f;
    return k;
  }
  function pose(s: Sheet): void {
    const at = spot(s);
    const { paper } = s;
    const [x1, y1] = [s.el.offsetLeft + paper.offsetLeft + paper.offsetWidth / 2, s.el.offsetTop + paper.offsetTop + paper.offsetHeight / 2];
    const f = (n: number): string => n.toFixed(2);
    // The console is there first, then its sheet.
    const e = ease(s.tray ? Math.min(1, s.p / 0.66) : s.p);
    const x = at.x + (x1 - at.x) * e;
    const y = at.y + (y1 - at.y) * e;
    if (s.tray) {
      const k0 = (at.k * s.piece.offsetHeight) / paper.offsetHeight;
      paper.style.transform = `translate(${f(x - x1)}px, ${f(y - y1)}px) rotate(${(at.a * (1 - e)).toFixed(4)}rad) scale(${(k0 + (1 - k0) * e).toFixed(4)})`;
      const t = 1 - ease(Math.max(0, (s.p - 0.5) / 0.5));
      const down = under(s);
      s.tray.style.clipPath = down ? 'inset(0 -4rem -4rem)' : 'inset(-4rem -4rem -4rem 0)';
      (s.tray.firstElementChild as HTMLElement).style.transform = `translate${down ? 'Y' : 'X'}(${f(-106 * t)}%)`;
      s.tray.style.visibility = t < 1 ? '' : 'hidden';
      return;
    }
    const k = face(s);
    const near = e < 0.5;
    const turn = `translate(${f(near ? x : x - x1)}px, ${f(near ? y : y - y1)}px) perspective(${EYE}px) rotateY(${f(s.way * 180 * (near ? e : e - 1))}deg)`;
    s.face!.style.visibility = near ? '' : 'hidden';
    paper.style.visibility = near ? 'hidden' : '';
    if (near) s.face!.style.transform = `${turn} rotate(${(at.a * (1 - 2 * e)).toFixed(4)}rad) scale(${((at.k + (k - at.k) * 2 * e) / Number(s.face!.dataset.z ?? 1)).toFixed(4)})`;
    else paper.style.transform = `${turn} scale(${(EDGE + (1 - EDGE) * (2 * e - 1)).toFixed(4)})`;
  }
  /** It has got there. */
  function end(s: Sheet): void {
    s.face?.remove();
    s.face = null;
    for (const e of [s.paper, s.tray, s.tray?.firstElementChild as HTMLElement | undefined]) e?.removeAttribute('style');
    if (s.up) return;
    s.el.hidden = true;
    // Let go of, it settles on the mat.
    delete s.piece.dataset.up;
  }
  function frame(now: number): void {
    raf = 0;
    // One slow frame does not make it jump; where they all are slow, it keeps to its time.
    const took = last ? now - last : 16;
    const dt = Math.min(took, Math.max(33, slow));
    slow = took;
    last = now;
    let busy = false;
    for (const s of all.values()) {
      if (s.p === Number(s.up)) continue;
      s.p = s.up ? Math.min(1, s.p + dt / time('--hand-up')) : Math.max(0, s.p - dt / time('--hand-down'));
      if (s.p === Number(s.up)) end(s);
      else {
        pose(s);
        busy = true;
      }
    }
    if (busy) raf = requestAnimationFrame(frame);
    else last = slow = 0;
  }
  function go(s: Sheet, up: boolean): void {
    s.up = up;
    s.piece.setAttribute('aria-expanded', String(up));
    if (still) {
      s.p = Number(up);
      return end(s);
    }
    raf ||= requestAnimationFrame(frame);
  }
  function down(s: Sheet): void {
    if (!s.up) return;
    s.tour?.set(false);
    const had = s.el.contains(document.activeElement);
    go(s, false);
    if (had) s.piece.focus({ preventScroll: true });
  }
  /** At once: the door has shut over it. */
  const drop = (): void => {
    for (const s of all.values()) {
      if (!s.up && !s.p) continue;
      s.tour?.set(false);
      s.up = false;
      s.p = 0;
      s.piece.setAttribute('aria-expanded', 'false');
      end(s);
    }
  };

  for (const el of hand.querySelectorAll<HTMLElement>('[data-sheet]')) {
    const piece = world.querySelector<HTMLElement>(`[data-piece="${el.dataset.sheet}"]`)!;
    const c = el.querySelector<HTMLCanvasElement>('canvas');
    const player = el.querySelector<HTMLElement>('[data-player]');
    const s: Sheet = { el, piece, kind: el.dataset.kind as Held, paper: el.querySelector<HTMLElement>('[data-paper]')!, tray: el.querySelector<HTMLElement>('[data-tray]'), face: null, toy: null, tour: player && tour(player), up: false, p: 0, way: 1 };
    if (c) s.toy = toy(c, () => requestAnimationFrame(() => s.toy!.run(0)));
    piece.setAttribute('aria-haspopup', 'dialog');
    piece.setAttribute('aria-expanded', 'false');
    all.set(piece, s);
    el.querySelector('[data-close]')!.addEventListener('click', () => down(s));
  }
  addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || e.defaultPrevented || document.querySelector('dialog[open]')) return;
    for (const s of all.values()) down(s);
  });
  new MutationObserver(drop).observe(document.documentElement, { attributes: true, attributeFilter: ['data-view'] });

  return {
    pick(piece) {
      const s = all.get(piece)!;
      if (s.up) return down(s);
      for (const o of all.values()) down(o);
      if (!s.p) {
        // What the console on the mat was playing, it goes on playing.
        const on = piece.querySelector<HTMLElement>('[data-player]');
        if (on) s.tour?.from(on);
        lay(s);
        const at = spot(s);
        s.way = at.x > hand.clientWidth / 2 ? -1 : 1;
        piece.dataset.up = '';
        if (!still) pose(s);
      }
      hand.append(s.el);
      s.tour?.set(true);
      go(s, true);
      s.el.focus({ preventScroll: true });
    },
    layAll: () => all.forEach(down),
    fit(top) {
      over = top;
      for (const s of all.values()) {
        if (!s.up && !s.p) continue;
        // On its way when the screen changes: it is there.
        s.p = Number(s.up);
        end(s);
        if (s.up) lay(s);
      }
    },
  };
}
