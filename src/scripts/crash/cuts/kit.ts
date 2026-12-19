// What the cuts share (DESIGN.md "Crash cuts", "Tear into the bugs"): a picture of a crash screen as it shows now,
// painted into a canvas (its grounds, its words in their own fonts, each character where the page set it, and its
// drawings from their own shapes), so a cut can take the screen apart with no seam where the live screen gives way to
// its picture; the cut's canvas; and a loop that runs a cut's frames for its length.
import { px, token } from '../../tokens';
import { grid, type Grid } from '../dots';
import type { Stage } from '../cut';

export interface Pic {
  /** The picture, in device pixels; its size in CSS px. */
  c: HTMLCanvasElement;
  w: number;
  h: number;
  dpr: number;
}

const dprNow = (): number => Math.min(2, window.devicePixelRatio || 1);

function blank(s: Stage): { pic: Pic; g: CanvasRenderingContext2D; o: DOMRect } {
  const o = s.root.getBoundingClientRect();
  const dpr = dprNow();
  const c = document.createElement('canvas');
  c.width = Math.round(o.width * dpr);
  c.height = Math.round(o.height * dpr);
  const g = c.getContext('2d');
  if (!g) throw new Error('no 2d context');
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  return { pic: { c, w: o.width, h: o.height, dpr }, g, o };
}

/** Every text node under el that shows, each character where the page set it, in its font and colour. */
function words(g: CanvasRenderingContext2D, el: Element, o: DOMRect): void {
  const walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  const range = document.createRange();
  for (let n = walk.nextNode(); n; n = walk.nextNode()) {
    const t = n as Text;
    const p = t.parentElement;
    if (!p || !t.data.trim()) continue;
    const cs = getComputedStyle(p);
    if (cs.visibility !== 'visible') continue;
    g.font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
    g.fillStyle = cs.color;
    const m = g.measureText('H');
    const asc = m.fontBoundingBoxAscent;
    const tall = asc + m.fontBoundingBoxDescent;
    const up = cs.textTransform === 'uppercase';
    for (let i = 0; i < t.data.length; i++) {
      const ch = t.data[i] ?? ' ';
      if (!ch.trim()) continue;
      range.setStart(t, i);
      range.setEnd(t, i + 1);
      const r = range.getBoundingClientRect();
      if (!r.width && !r.height) continue;
      g.fillText(up ? ch.toUpperCase() : ch, r.left - o.left, r.top - o.top + (r.height - tall) / 2 + asc);
    }
  }
}

/** Every drawing under el (the RON wordmark, the culprit), from its own shapes. */
function drawings(g: CanvasRenderingContext2D, el: Element, o: DOMRect): void {
  for (const svg of el.querySelectorAll('svg')) {
    const r = svg.getBoundingClientRect();
    const vb = svg.viewBox.baseVal;
    if (!r.width || !r.height || !vb?.width || !vb.height) continue;
    const k = Math.min(r.width / vb.width, r.height / vb.height);
    g.save();
    g.translate(r.left - o.left + (r.width - vb.width * k) / 2 - vb.x * k, r.top - o.top + (r.height - vb.height * k) / 2 - vb.y * k);
    g.scale(k, k);
    for (const shape of svg.querySelectorAll('path, rect')) {
      const cs = getComputedStyle(shape);
      if (cs.display === 'none') continue;
      const p = new Path2D();
      if (shape instanceof SVGPathElement) p.addPath(new Path2D(shape.getAttribute('d') ?? ''));
      else if (shape instanceof SVGRectElement) p.rect(shape.x.baseVal.value, shape.y.baseVal.value, shape.width.baseVal.value, shape.height.baseVal.value);
      if (cs.fill !== 'none') {
        g.fillStyle = cs.fill;
        g.fill(p, cs.fillRule === 'evenodd' ? 'evenodd' : 'nonzero');
      }
      if (cs.stroke !== 'none') {
        g.strokeStyle = cs.stroke;
        g.lineWidth = parseFloat(cs.strokeWidth) || 1;
        g.stroke(p);
      }
    }
    g.restore();
  }
}

/** A copy of a picture, to draw on. */
export function copy(pic: Pic): Pic {
  const c = document.createElement('canvas');
  c.width = pic.c.width;
  c.height = pic.c.height;
  c.getContext('2d')?.drawImage(pic.c, 0, 0);
  return { ...pic, c };
}

/** The blue screen as it shows now. */
export function snapBsod(s: Stage): Pic {
  const { pic, g, o } = blank(s);
  g.fillStyle = token('--crash-blue');
  g.fillRect(0, 0, pic.w, pic.h);
  words(g, s.bsod, o);
  drawings(g, s.bsod, o);
  return pic;
}

/** The repair's screen as it shows now: the terminal's dark down to its writing head, the blue screen under it. */
export function snapRepair(s: Stage): Pic {
  const { pic, g, o } = blank(s);
  g.fillStyle = token('--crash-blue');
  g.fillRect(0, 0, pic.w, pic.h);
  words(g, s.bsod, o);
  drawings(g, s.bsod, o);
  const e = Math.min(pic.h, s.edge.getBoundingClientRect().top - o.top);
  g.fillStyle = token('--c-ground');
  g.fillRect(0, 0, pic.w, e);
  if (e < pic.h) {
    g.fillStyle = token('--c-text');
    g.fillRect(0, e, pic.w, px('--hair'));
  }
  words(g, s.text, o);
  return pic;
}

/** A picture of the screen before a cut, taken while it holds still (Cut.ready) and used once by the cut that follows;
 *  else taken when the cut starts. */
export function pictures(): { ready(s: Stage, part: 'into' | 'out'): void; take(s: Stage, part: 'into' | 'out'): Pic } {
  let ahead: { part: 'into' | 'out'; pic: Pic } | null = null;
  const snap = (s: Stage, part: 'into' | 'out'): Pic => (part === 'into' ? snapBsod(s) : snapRepair(s));
  return {
    ready(s, part) {
      ahead = { part, pic: snap(s, part) };
    },
    take(s, part) {
      const a = ahead;
      ahead = null;
      const o = s.root.getBoundingClientRect();
      return a && a.part === part && Math.abs(a.pic.w - o.width) < 1 && Math.abs(a.pic.h - o.height) < 1 ? a.pic : snap(s, part);
    },
  };
}

/** The cut's canvas, sized to the screen in device pixels and shown; its context draws in CSS px. */
export function canvasOf(s: Stage): { g: CanvasRenderingContext2D; w: number; h: number; dpr: number } {
  const o = s.root.getBoundingClientRect();
  const dpr = dprNow();
  s.fx.width = Math.round(o.width * dpr);
  s.fx.height = Math.round(o.height * dpr);
  const g = s.fx.getContext('2d');
  if (!g) throw new Error('no 2d context');
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  s.fx.hidden = false;
  return { g, w: o.width, h: o.height, dpr };
}

/** A canvas of the cut's own over the screen, sized like canvasOf's; gone with remove(). */
export function layer(s: Stage): { el: HTMLCanvasElement; g: CanvasRenderingContext2D; w: number; h: number; dpr: number } {
  const o = s.root.getBoundingClientRect();
  const dpr = dprNow();
  const el = document.createElement('canvas');
  el.setAttribute('aria-hidden', 'true');
  el.dataset.cutPart = '';
  el.width = Math.round(o.width * dpr);
  el.height = Math.round(o.height * dpr);
  Object.assign(el.style, { position: 'absolute', inset: '0', inlineSize: '100%', blockSize: '100%', pointerEvents: 'none' });
  s.fx.before(el);
  const g = el.getContext('2d');
  if (!g) throw new Error('no 2d context');
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  return { el, g, w: o.width, h: o.height, dpr };
}

/** The dot grid for the screen, as the game lays it out. */
export function gridOf(s: Stage): Grid {
  const o = s.root.getBoundingClientRect();
  return grid(o.width, o.height);
}

/** A cut's frames: tick(t, dt) with t running from 0 to 1 over ms, and dt the seconds since the last frame. Stops,
 *  untouched, once the run is skipped; resolves whether it ran to its end. */
export function frames(ms: number, s: Stage, tick: (t: number, dt: number) => void): Promise<boolean> {
  return new Promise((resolve) => {
    const t0 = performance.now();
    let last = t0;
    // A frame's time can come before the call that asked for it: never less than nothing.
    const f = (now: number): void => {
      if (!s.live()) return resolve(false);
      const t = Math.max(0, Math.min(1, (now - t0) / ms));
      tick(t, Math.max(0, Math.min(0.05, (now - last) / 1000)));
      last = Math.max(last, now);
      if (t >= 1) return resolve(true);
      requestAnimationFrame(f);
    };
    requestAnimationFrame(f);
  });
}

const probe = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
/** A CSS colour as r, g and b, 0 to 255. */
export function rgb(css: string): [number, number, number] {
  if (!probe) return [0, 0, 0];
  probe.clearRect(0, 0, 1, 1);
  probe.fillStyle = '#000';
  probe.fillStyle = css;
  probe.fillRect(0, 0, 1, 1);
  const d = probe.getImageData(0, 0, 1, 1).data;
  return [d[0] ?? 0, d[1] ?? 0, d[2] ?? 0];
}

/** A small repeatable random, so a cut's noise is the same from frame to frame where it should be. */
export const hash = (n: number): number => {
  const v = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return v - Math.floor(v);
};

/** The unlit dot grid as a fill: the page's dark with a --dot-off square in each cell, lined up with the game's. */
export function unlit(g: CanvasRenderingContext2D, G: Grid, dpr: number, ground = token('--c-ground'), dot = token('--dot-off')): CanvasPattern | null {
  const tile = document.createElement('canvas');
  const p = Math.round(G.pitch * dpr);
  tile.width = tile.height = p;
  const t = tile.getContext('2d');
  if (!t) return null;
  t.fillStyle = ground;
  t.fillRect(0, 0, p, p);
  t.fillStyle = dot;
  t.fillRect(0, 0, Math.round(G.dot * dpr), Math.round(G.dot * dpr));
  const pat = g.createPattern(tile, 'repeat');
  pat?.setTransform(new DOMMatrix([1 / dpr, 0, 0, 1 / dpr, G.ox, G.oy]));
  return pat;
}
