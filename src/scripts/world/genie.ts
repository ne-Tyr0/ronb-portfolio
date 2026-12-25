// A window goes back into the thing it belongs to, and comes out of it again, as the Mac's do (DESIGN.md "Back where it came
// from"). It bends towards it, narrows to its width and is drawn in, the near edge first. A picture of the window, cut into
// strips across the way it goes, each strip a trapezium, so its edges run on as one curve. Turned round halfway, it goes back
// the way it came from where it is.
import { easing, px, time } from '../tokens';

interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}
/** What it goes to: its middle, and its edges, one of which faces the window. */
export interface Mouth {
  x: number;
  y: number;
  l: number;
  t: number;
  r: number;
  b: number;
}
export interface Genie {
  /** Out of it, or back in. */
  turn(out: boolean): void;
  stop(): void;
}
const STRIP = 26; // px: thin enough that the curve is one
const LAP = 3; // px of each under the next, so nothing shows between them
const NARROW = 0.55; // of the thing it goes to: how wide it is there
const DOT = 6; // px: and the last of it
const LAG = 0.42; // the far edge sets off this far into it
const mix = (a: number, b: number, k: number): number => a + (b - a) * k;
const hold = (v: number): number => Math.min(1, Math.max(0, v));
const smooth = (k: number): number => k * k * (3 - 2 * k);

/** A still copy of the window, to cut up. Films and drawings do not copy: their pictures are laid in, strip by strip. */
function still(el: HTMLElement, w: number, h: number): HTMLElement {
  const c = el.cloneNode(true) as HTMLElement;
  for (const e of [c, ...c.querySelectorAll('[id]')]) e.removeAttribute('id');
  for (const a of ['data-win', 'role', 'aria-labelledby', 'tabindex']) c.removeAttribute(a);
  // What is not up is not copied.
  if (!('app' in el.dataset)) c.querySelector('[data-phone] > *')?.replaceChildren();
  for (const e of c.querySelectorAll('.sr-only')) e.remove();
  for (const v of c.querySelectorAll('video')) for (const a of ['src', 'poster']) v.removeAttribute(a);
  c.style.cssText = `position:absolute;inset:0 auto auto 0;inline-size:${w}px;block-size:${h}px;max-block-size:none;z-index:0;border-color:transparent;transform:none;opacity:1;will-change:auto`;
  return c;
}

/**
 * @param from the window where it stands  @param to what it goes to
 * @param k 1: it starts shut, 0: open
 */
export function genie(el: HTMLElement, from: Box, to: Mouth, k: number, end: (out: boolean) => void): Genie {
  const cast = px('--win-cast');
  const [W, H] = [from.w + cast, from.h + cast];
  // It goes the way that is longer: up or down to what is over or under it, sideways to what is beside it; lying over it, along its own length.
  const gap = (p: number, a: number, n: number): number => Math.max(a - p, p - a - n, 0);
  const [beside, over] = [gap(to.x, from.x, W), gap(to.y, from.y, H)];
  const across = beside || over ? beside > over : W > H;
  const long = across ? W : H;
  const wide = across ? H : W;
  const at = across ? from.x : from.y;
  const side = across ? from.y : from.x;
  const heart = across ? to.x : to.y;
  const mouth = Math.min((across ? to.b - to.t : to.r - to.l) * NARROW, wide * 0.5);
  const mid = across ? to.y : to.x;
  // The edge nearer to it leads.
  const first = heart < at + long / 2;
  // In at the edge that faces it, so it never lies over the thing itself; at its heart where the window is over it.
  const face = first ? Math.min(across ? to.r : to.b, at) : Math.max(across ? to.l : to.t, at + long);
  const goal = heart > at && heart < at + long ? heart : face;

  const box = document.createElement('div');
  box.className = 'genie';
  box.setAttribute('aria-hidden', 'true');
  box.inert = true;
  const copy = still(el, from.w, from.h);
  // What is on the screens in it.
  const base = el.getBoundingClientRect();
  const room = el.querySelector('.in')!.getBoundingClientRect();
  const shots = [...el.querySelectorAll<HTMLCanvasElement | HTMLVideoElement>('canvas, video')].flatMap((s) => {
    const r = s.getBoundingClientRect();
    const film = s instanceof HTMLVideoElement;
    if (!r.width || (film && 'app' in el.dataset)) return [];
    // At the size it has with the window whole, whatever it is shown at now.
    const z = from.w / base.width;
    const b = { x: (r.left - base.left) * z, y: (r.top - base.top) * z, w: r.width * z, h: r.height * z };
    let src: CanvasImageSource = s;
    if (film && s.readyState < 2) {
      const p = new Image();
      p.src = s.poster;
      src = p;
    } else if (film) {
      // The film's picture once, not once a strip.
      const p = document.createElement('canvas');
      p.width = Math.round(b.w * 2);
      p.height = Math.round(b.h * 2);
      p.getContext('2d')!.drawImage(s, 0, 0, p.width, p.height);
      src = p;
    }
    const seen = { top: (room.top - base.top) * z, foot: (room.bottom - base.top) * z };
    return [{ src, b, seen, film }];
  });

  // Whole px, so each is as sharp as the window; no more than 18 of them, or they are slow to make.
  const cut = Math.max(STRIP, Math.ceil(long / 18));
  const n = Math.ceil(long / cut);
  const strips: HTMLElement[] = [];
  /** Over what is written on each: its paper, for when that is too narrow to be read and would only flicker. */
  const papers: (HTMLElement | null)[] = [];
  const line = px('--win-line');
  const top = ((room.top - base.top) * from.w) / base.width;
  const scroll = [...el.querySelectorAll('.in, .body')].map((e) => e.scrollTop);
  for (let i = 0; i < n; i++) {
    const s = document.createElement('div');
    const a = i * cut;
    const thick = Math.min(cut + LAP, long - a);
    s.style.cssText = across ? `inline-size:${thick}px;block-size:${H}px` : `inline-size:${W}px;block-size:${thick}px`;
    const c = i ? (copy.cloneNode(true) as HTMLElement) : copy;
    c.style.translate = across ? `${-a}px 0` : `0 ${-a}px`;
    s.append(c);
    for (const { src, b, seen, film } of shots) {
      const x0 = Math.max(b.x, across ? a : 0);
      const x1 = Math.min(b.x + b.w, across ? a + thick : W);
      const y0 = Math.max(b.y, seen.top, across ? 0 : a);
      const y1 = Math.min(b.y + b.h, seen.foot, across ? H : a + thick);
      if (x1 - x0 < 1 || y1 - y0 < 1) continue;
      const p = document.createElement('canvas');
      const d = Math.min(2, devicePixelRatio || 1);
      p.width = Math.ceil((x1 - x0) * d);
      p.height = Math.ceil((y1 - y0) * d);
      p.style.cssText = `position:absolute;inset:0 auto auto 0;aspect-ratio:auto;border:0;inline-size:${x1 - x0}px;block-size:${y1 - y0}px;translate:${x0 - (across ? a : 0)}px ${y0 - (across ? 0 : a)}px`;
      const g = p.getContext('2d')!;
      g.scale(d, d);
      g.translate(b.x - x0, b.y - y0);
      if (film) {
        // The screen's own round corners.
        g.beginPath();
        g.roundRect(b.w * 0.007, b.h * 0.0035, b.w * 0.986, b.h * 0.993, b.w * 0.143);
        g.clip();
      }
      const draw = (): void => g.drawImage(src, 0, 0, b.w, b.h);
      if (src instanceof HTMLImageElement && !src.complete) src.addEventListener('load', draw, { once: true });
      else draw();
      s.append(p);
    }
    const [y0, y1] = across ? [top, from.h - line] : [Math.max(0, top - a), Math.min(thick, from.h - line - a)];
    const [x0, x1] = across ? [Math.max(0, line - a), Math.min(thick, from.w - line - a)] : [line, from.w - line];
    const paper = y1 > y0 && x1 > x0 ? document.createElement('i') : null;
    if (paper) {
      paper.style.cssText = `inline-size:${x1 - x0}px;block-size:${y1 - y0}px;translate:${x0}px ${y0}px`;
      s.append(paper);
    }
    papers.push(paper);
    strips.push(s);
    box.append(s);
  }
  // Its edge, one line all round, a stroke a strip: the window's own, squeezed, breaks up.
  const strokes: HTMLElement[] = [];
  box.style.zIndex = el.style.zIndex;
  el.after(box);
  if (scroll.some(Boolean)) for (const s of strips) [...s.querySelectorAll('.in, .body')].forEach((e, i) => (e.scrollTop = scroll[i] ?? 0));
  el.style.opacity = '0';
  el.style.pointerEvents = 'none';

  const bend = easing('--ease-genie');
  const [open, shut] = [time('--win-open'), time('--win-shut')];
  let dir = k ? -1 : 1;
  let raf = 0;
  let last = 0;
  /** How long the frame before took, ms. */
  let slow = 0;
  let wait = 2;

  /** Where a line of it, u along it (0 the near edge, 1 the far one), is by now. */
  const along = (u: number): number => {
    const own = at + (first ? u : 1 - u) * long;
    return mix(own, goal, bend(hold((k - LAG * u) / (1 - LAG))));
  };
  const far = first ? at + long : at;
  /** Its edges there: its own at the far end, the mouth's at what it goes to. */
  const edges = (p: number): [number, number] => {
    const b = smooth(hold((p - far) / (goal - far))) * smooth(hold(k / 0.5));
    // The last of it, and the first, is a point.
    const half = mix(mouth, DOT, smooth(hold((k - 0.7) / 0.3))) / 2;
    return [mix(side, mid - half, b), mix(side + wide, mid + half, b)];
  };
  /** Without its shadow, how much of it there is, along and across. */
  const [body, breadth] = across ? [from.w / W, from.h / H] : [from.h / H, from.w / W];
  const outline = (): void => {
    const near: [number, number][] = [];
    const other: [number, number][] = [];
    for (let i = 0; i <= n; i++) {
      const u = Math.min(body, (i * cut) / long);
      const p = along(first ? u : 1 - u);
      const [l, r] = edges(p);
      const q = l + (r - l) * breadth;
      const pt = (v: number): [number, number] => (across ? [p, v] : [v, p]);
      near.push(pt(l));
      other.unshift(pt(q));
    }
    const all = [...near, ...other];
    all.forEach(([x, y], i) => {
      const [x2, y2] = all[(i + 1) % all.length]!;
      const s = (strokes[i] ??= box.appendChild(document.createElement('b')));
      s.style.transform = `translate(${x.toFixed(2)}px,${y.toFixed(2)}px) rotate(${Math.atan2(y2 - y, x2 - x).toFixed(4)}rad) scaleX(${(Math.hypot(x2 - x, y2 - y) + 0.5).toFixed(2)})`;
    });
  };
  const paint = (): void => {
    outline();
    for (let i = 0; i < n; i++) {
      const len = Math.min(cut, long - i * cut);
      const u0 = (i * cut) / long;
      const u1 = u0 + len / long;
      const p0 = along(first ? u0 : 1 - u0);
      const p1 = along(first ? u1 : 1 - u1);
      const st = strips[i]!.style;
      if (Math.abs(p1 - p0) < 0.05) {
        st.visibility = 'hidden';
        continue;
      }
      st.visibility = '';
      const [l0, r0] = edges(p0);
      const [l1, r1] = edges(p1);
      const thin = Math.min((r0 - l0 + r1 - l1) / 2 / wide, Math.abs(p1 - p0) / len);
      if (papers[i]) papers[i]!.style.opacity = (1 - smooth(hold((thin - 0.16) / 0.34))).toFixed(3);
      // The rectangle on to that trapezium.
      const d = (r0 - l0) / (r1 - l1);
      const g = (d - 1) / len;
      const a = (r0 - l0) / wide;
      const b = (l1 * d - l0) / len;
      const e = (p1 * d - p0) / len;
      st.transform = across ? `matrix3d(${e},${b},0,${g},0,${a},0,0,0,0,1,0,${p0},${l0},0,1)` : `matrix3d(${a},0,0,0,${b},${e},0,${g},0,0,1,0,${l0},${p0},0,1)`;
    }
  };
  const stop = (): void => {
    cancelAnimationFrame(raf);
    box.remove();
    el.style.opacity = '';
    el.style.pointerEvents = '';
  };
  const frame = (now: number): void => {
    // The strips are first painted in the first two frames, which are long: it sets off after them.
    // One slow frame does not make it jump; where they all are slow, it keeps to its time.
    const took = now - last;
    const early = wait-- > 0;
    const dt = early ? 0 : Math.min(took, Math.max(50, slow));
    slow = early ? 0 : took;
    last = now;
    // It starts at once: out of the thing it is quickest at first.
    k = hold(k + ((dir * dt) / (dir < 0 ? open : shut)) * (dir < 0 ? mix(0.85, 1.75, smooth(k)) : 1));
    if (k === (dir < 0 ? 0 : 1)) {
      stop();
      end(dir < 0);
      return;
    }
    paint();
    raf = requestAnimationFrame(frame);
  };
  paint();
  raf = requestAnimationFrame(frame);
  return { turn: (out) => void (dir = out ? -1 : 1), stop };
}
