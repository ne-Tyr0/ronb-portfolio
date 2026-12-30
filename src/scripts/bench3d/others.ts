// Other things that could lie on the bench instead of what does (choices.ts): each made to lie, open and be read as what it
// stands in for. The facts on them are the same ones.
import { CylinderGeometry, Group, MeshStandardMaterial } from 'three';
import { PLATE } from './layout.js';
import { box, css, picture, plate, put, rng, slab, stuff } from './make';
import { mono, sans } from './print';

type C = CanvasRenderingContext2D;
/** The largest this can be set and still fit so wide. */
const fit = (c: C, say: string, wide: number, most: number, font: (n: number, w: number) => string, weight: number): number => {
  c.font = font(most, weight);
  const n = Math.min(most, (most * wide) / c.measureText(say).width);
  c.font = font(n, weight);
  return n;
};

/** Instead of the pass on its sling: a name milled into black metal, screwed to a steel back. */
export function buildPlate(mission: string): Group {
  const g = new Group();
  const [W, T, H] = PLATE as [number, number, number];
  g.add(put(slab(box(W, H, 0.05), T * 0.6, 0.02), stuff('--b3-steel', 0.34, 0.9)));
  const [w, h, X] = [W - 0.07, H - 0.07, 1680];
  const face = picture(X, Math.round((X * h) / w), (c, cw, ch) => {
    c.fillStyle = css('--b3-black');
    c.fillRect(0, 0, cw, ch);
    // Brushed one way, before it was blackened.
    const r = rng(31);
    for (let i = 0; i < 900; i++) {
      c.fillStyle = r() > 0.5 ? `rgb(255 255 255 / ${r() * 0.035})` : `rgb(0 0 0 / ${r() * 0.12})`;
      c.fillRect(r() * cw - 200, r() * ch, 200 + r() * 900, 1 + r() * 1.6);
    }
    // Cut through the black to the bright metal: the far edge of each cut in its own shade.
    const cutIn = (draw: () => void): void => {
      for (const [y, ink] of [[-2.5, 'rgb(0 0 0 / 0.85)'], [2, 'rgb(255 255 255 / 0.22)'], [0, css('--b3-paint')]] as const) {
        c.save();
        c.translate(0, y);
        c.fillStyle = c.strokeStyle = ink;
        draw();
        c.restore();
      }
    };
    c.lineWidth = 5;
    cutIn(() => { c.beginPath(); c.roundRect(46, 46, cw - 92, ch - 92, 26); c.stroke(); });
    const left = 168;
    c.letterSpacing = '-6px';
    fit(c, 'Ron Araneta', cw - left * 2, 280, sans, 700);
    cutIn(() => c.fillText('Ron Araneta', left - 8, ch * 0.5));
    c.letterSpacing = '0px';
    cutIn(() => c.fillRect(left, ch * 0.6, cw - left * 2, 5));
    c.font = mono(58, 700);
    cutIn(() => c.fillText('BUILDER', left, ch * 0.73));
    fit(c, mission, cw - left * 2, 58, sans, 600);
    cutIn(() => c.fillText(mission, left, ch * 0.84));
  });
  g.add(put(slab(box(w, h, 0.035), T * 0.4, 0.014), stuff('--b3-black', 0.4, 0.4), 0, T * 0.6));
  const top = put(plate(box(w - 0.03, h - 0.03, 0.02), w, h), new MeshStandardMaterial({ map: face, roughness: 0.42, metalness: 0.25 }), 0, T + 0.0015);
  top.castShadow = false;
  g.add(top);
  for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) {
    const [u, v] = [x * (w / 2 - 0.125), z * (h / 2 - 0.125)];
    g.add(put(new CylinderGeometry(0.048, 0.056, 0.024, 28), stuff('--b3-steel', 0.28, 0.95), u, T + 0.012, v));
    g.add(put(new CylinderGeometry(0.025, 0.025, 0.004, 6), stuff('--b3-dark', 0.8), u, T + 0.0235, v));
  }
  return g;
}
