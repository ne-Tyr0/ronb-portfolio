// What the cuts share (DESIGN.md "Crash cuts", "Tear into the bugs"): a picture of a crash screen as it shows now,
// painted into a canvas (its grounds, its words in their own fonts, each character where the page set it, and its
// drawings from their own shapes), so a cut can take the screen apart with no seam where the live screen gives way to
// its picture; the cut's canvas; and a loop that runs a cut's frames for its length.
import { token } from '../../tokens';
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

/** The dot grid for the screen, as the game lays it out: its own, once there is one. */
export function gridOf(s: Stage): Grid {
  const o = s.root.getBoundingClientRect();
  return grid(o.width, o.height);
}
export function gridFor(s: Stage): Grid {
  const G = gridOf(s);
  const d = s.dots;
  return d ? { ...G, pitch: d.pitch, cols: d.cols, rows: d.rows, ox: d.ox, oy: d.oy } : G;
}

/** A cell's square on a picture of the screen, out to the screen's edge where it is an edge cell. */
export function cellRect(G: Grid, pic: Pic, i: number): [number, number, number, number] {
  const c = i % G.cols;
  const r = Math.floor(i / G.cols);
  const x0 = c === 0 ? 0 : G.ox + c * G.pitch;
  const y0 = r === 0 ? 0 : G.oy + r * G.pitch;
  const x1 = c === G.cols - 1 ? pic.w : G.ox + (c + 1) * G.pitch;
  const y1 = r === G.rows - 1 ? pic.h : G.oy + (r + 1) * G.pitch;
  return [x0, y0, x1 - x0, y1 - y0];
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

/** A small repeatable random, so a cut's noise is the same from frame to frame where it should be. */
export const hash = (n: number): number => {
  const v = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return v - Math.floor(v);
};
