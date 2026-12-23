// A small picture of a part of the page, for the pixels it breaks into (src/scripts/world/pixels.ts). A page cannot be
// drawn to a canvas, but at a few pixels to the block it does not have to be exact: grounds and rules, words, line
// drawings and canvases, each where it is, in its own colour.
const shapes = 'path, circle, line, rect, ellipse, polyline, polygon';

function outline(e: SVGElement): Path2D | null {
  const n = (k: string): number => Number(e.getAttribute(k)) || 0;
  const p = new Path2D();
  if (e instanceof SVGPathElement) return new Path2D(e.getAttribute('d') ?? '');
  if (e instanceof SVGCircleElement) p.arc(n('cx'), n('cy'), n('r'), 0, 7);
  else if (e instanceof SVGLineElement) {
    p.moveTo(n('x1'), n('y1'));
    p.lineTo(n('x2'), n('y2'));
  } else if (e instanceof SVGRectElement) p.rect(n('x'), n('y'), n('width'), n('height'));
  else return null;
  return p;
}
const clear = (c: string): boolean => c === 'none' || c === 'transparent' || /[,/]\s*0\)$/.test(c);

/** root, as it is inside frame, drawn w by h, one pixel for each `cell` of the frame's own. */
export function picture(root: HTMLElement, frame: HTMLElement, w: number, h: number, cell: number): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const c = canvas.getContext('2d')!;
  const f = frame.getBoundingClientRect();
  // The frame may be on its way back from the glass: everything is measured at its size now, and drawn at its own.
  const k = f.width / frame.offsetWidth;
  const to = 1 / (k * cell);
  const page = (): void => c.setTransform(1 / cell, 0, 0, 1 / cell, 0, 0);
  const at = (r: DOMRect): [number, number, number, number] => [(r.left - f.left) / k, (r.top - f.top) / k, r.width / k, r.height / k];
  const range = document.createRange();

  const words = (t: Text, s: CSSStyleDeclaration): void => {
    c.font = `${s.fontWeight} ${s.fontSize} ${s.fontFamily}`;
    c.fillStyle = s.color;
    if ('letterSpacing' in c) c.letterSpacing = s.letterSpacing === 'normal' ? '0px' : s.letterSpacing;
    const up = c.measureText('x').fontBoundingBoxAscent;
    for (const m of t.data.matchAll(/\S+/g)) {
      range.setStart(t, m.index);
      range.setEnd(t, m.index + m[0].length);
      const [x, y, rw] = at(range.getBoundingClientRect());
      if (rw) c.fillText(s.textTransform === 'uppercase' ? m[0].toUpperCase() : m[0], x, y + up);
    }
  };
  const drawing = (svg: SVGSVGElement): void => {
    for (const e of svg.querySelectorAll<SVGGraphicsElement>(shapes)) {
      const s = getComputedStyle(e);
      const m = e.getScreenCTM();
      const p = m && s.visibility !== 'hidden' && outline(e);
      if (!p) continue;
      c.setTransform(m.a * to, m.b * to, m.c * to, m.d * to, (m.e - f.left) * to, (m.f - f.top) * to);
      if (!clear(s.fill)) {
        c.fillStyle = s.fill;
        c.fill(p, s.fillRule as CanvasFillRule);
      }
      if (!clear(s.stroke)) {
        c.strokeStyle = s.stroke;
        c.lineWidth = parseFloat(s.strokeWidth) || 1;
        c.stroke(p);
      }
    }
    page();
  };
  const walk = (el: HTMLElement): void => {
    const s = getComputedStyle(el);
    if (s.display === 'none' || (el !== root && s.opacity === '0') || el.classList.contains('sr-only')) return;
    if (s.visibility !== 'hidden') {
      const [x, y, bw, bh] = at(el.getBoundingClientRect());
      if (!clear(s.backgroundColor)) {
        c.fillStyle = s.backgroundColor;
        c.fillRect(x, y, bw, bh);
      }
      const edge = (width: string, color: string, box: (n: number) => [number, number, number, number]): void => {
        const n = parseFloat(width);
        if (!n || clear(color)) return;
        c.fillStyle = color;
        c.fillRect(...box(n));
      };
      edge(s.borderTopWidth, s.borderTopColor, (n) => [x, y, bw, n]);
      edge(s.borderBottomWidth, s.borderBottomColor, (n) => [x, y + bh - n, bw, n]);
      edge(s.borderLeftWidth, s.borderLeftColor, (n) => [x, y, n, bh]);
      edge(s.borderRightWidth, s.borderRightColor, (n) => [x + bw - n, y, n, bh]);
      if (el instanceof HTMLCanvasElement && el.width && bw) c.drawImage(el, x, y, bw, bh);
      if (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement) {
        c.font = `${s.fontWeight} ${s.fontSize} ${s.fontFamily}`;
        c.fillStyle = s.color;
        c.fillText(el.value || el.placeholder, x, y + parseFloat(s.paddingTop) + parseFloat(s.fontSize));
        return;
      }
    }
    for (const n of el.childNodes) {
      if (n instanceof SVGSVGElement) {
        const o = getComputedStyle(n);
        if (o.display !== 'none') drawing(n);
      } else if (n instanceof HTMLElement) walk(n);
      else if (n instanceof Text && s.visibility !== 'hidden' && n.data.trim()) words(n, s);
    }
  };
  page();
  c.fillStyle = getComputedStyle(frame).backgroundColor;
  c.fillRect(0, 0, w * cell, h * cell);
  walk(root);
  return canvas;
}
