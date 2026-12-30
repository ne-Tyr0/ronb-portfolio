// Other things that could lie on the bench instead of what does (choices.ts): each made to lie, open and be read as what it
// stands in for. The facts on them are the same ones.
import { CylinderGeometry, DoubleSide, Group, MeshStandardMaterial } from 'three';
import { PLATE, THINGS } from './layout.js';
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

/** Instead of the list: the same tools as the pins of one chip, as the chart that comes with a board shows its own. */
export function buildChart(all: readonly (readonly [string, readonly string[]])[]): Group {
  const root = new Group();
  const [W, T, H] = THINGS.tools.size as [number, number, number];
  // Which side each group is on, and its colour; what is only next is an open pin.
  const looks: Record<string, [side: -1 | 1, ink: string, open?: true]> = { LANGUAGES: [-1, '--print-raised'], 'BUILT WITH': [1, '--b3-wire-green'], NEXT: [1, '--print-ground', true] };
  const pins = all.flatMap(([group, list]) => list.map((name) => ({ name, group, look: looks[group] ?? ([1, '--print-ground'] as [1, string]) })));
  const face = new MeshStandardMaterial({ roughness: 0.92, side: DoubleSide, map: picture(1000, 2000, (c, w, h) => {
    const ink = (a = 1): string => css('--print-ground', a);
    c.fillStyle = css('--print-paper');
    c.fillRect(0, 0, w, h);
    c.fillStyle = ink();
    c.letterSpacing = '-6px';
    c.font = sans(168, 700);
    c.fillText('Pinout', 60, 204);
    c.letterSpacing = '0px';
    c.font = mono(38, 700);
    c.fillText('WHAT RON WORKS WITH', 66, 276);
    c.fillRect(66, 318, w - 132, 7);
    // The chip, and as many legs down each side as the fuller side needs.
    const sides = ([-1, 1] as const).map((s) => pins.filter((p) => p.look[0] === s));
    const rows = Math.max(...sides.map((s) => s.length));
    const [top, foot, mid, half] = [410, 1640, w / 2, 92];
    const step = (foot - top) / rows;
    // The board they are the pins of: its socket at the top, two buttons and a chip, the radio under its can.
    const [paper, metal] = [css('--print-paper'), css('--b3-grey')];
    const part = (x: number, y: number, wide: number, high: number, round: number, fill: string): void => {
      c.fillStyle = fill;
      c.beginPath();
      c.roundRect(x, y, wide, high, round);
      c.fill();
    };
    part(mid - 44, top - 34, 88, 70, 10, metal);
    part(mid - half, top, half * 2, foot - top, 22, ink());
    part(mid - 44, top, 88, 40, 8, metal);
    for (const s of [-1, 1]) {
      part(mid + s * 48 - 17, top + 66, 34, 34, 6, metal);
      part(mid + s * 48 - 8, top + 75, 16, 16, 8, ink());
    }
    part(mid - 26, top + 150, 52, 52, 6, metal);
    c.save();
    c.translate(mid, (top + foot) / 2 - 60);
    c.rotate(-Math.PI / 2);
    c.fillStyle = paper;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.letterSpacing = '14px';
    c.font = sans(96, 700);
    c.fillText('RON', 0, 6);
    c.restore();
    part(mid - 62, foot - 330, 124, 200, 10, metal);
    // The wire that talks, drawn on its end.
    c.strokeStyle = metal;
    c.lineWidth = 9;
    c.beginPath();
    c.moveTo(mid - 58, foot - 112);
    for (let n = 0; n < 6; n++) {
      const x = mid - 58 + n * 23.2;
      c.lineTo(x, n % 2 ? foot - 112 : foot - 40);
      c.lineTo(x + 23.2 * (n < 5 ? 1 : 0), n % 2 ? foot - 112 : foot - 40);
    }
    c.stroke();
    sides.forEach((list, k) => {
      const s = k ? 1 : -1;
      for (let i = 0; i < rows; i++) {
        const y = top + step * (i + 0.5);
        const p = list[i];
        // A pad on the board's edge, and a line from it to its name.
        const pad = mid + s * (half - 18);
        if (p) {
          c.strokeStyle = css(p.look[1]);
          c.lineWidth = 7;
          c.beginPath();
          c.moveTo(pad, y);
          c.lineTo(mid + s * (half + 60), y);
          c.stroke();
        }
        c.fillStyle = css('--b3-pin');
        c.beginPath();
        c.arc(pad, y, 13, 0, 7);
        c.fill();
        c.fillStyle = ink();
        c.beginPath();
        c.arc(pad, y, 5, 0, 7);
        c.fill();
        if (!p) continue;
        const [a, b] = s > 0 ? [mid + half + 58, w - 40] : [40, mid - half - 58];
        c.strokeStyle = c.fillStyle = css(p.look[1]);
        c.lineWidth = 6;
        c.setLineDash(p.look[2] ? [16, 11] : []);
        c.beginPath();
        c.roundRect(a, y - 58, b - a, 116, 14);
        if (p.look[2]) c.stroke();
        else c.fill();
        c.setLineDash([]);
        c.fillStyle = p.look[2] ? ink() : css('--print-paper');
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        fit(c, p.name, b - a - 44, 62, sans, 700);
        c.fillText(p.name, (a + b) / 2, y + 4);
        c.textBaseline = 'alphabetic';
        c.textAlign = 'left';
      }
    });
    // What the colours say.
    c.fillStyle = ink();
    c.fillRect(66, 1722, w - 132, 7);
    let x = 66;
    for (const [group] of all.toSorted((a, b) => (looks[a[0]]?.[0] ?? 1) - (looks[b[0]]?.[0] ?? 1))) {
      const look = looks[group] ?? [1, '--print-ground'];
      c.strokeStyle = c.fillStyle = css(look[1] as string);
      c.beginPath();
      c.roundRect(x, 1786, 44, 44, 8);
      if (look[2]) { c.setLineDash([10, 7]); c.stroke(); c.setLineDash([]); } else c.fill();
      c.fillStyle = ink();
      c.font = mono(34, 700);
      c.fillText(group, x + 60, 1820);
      x += 60 + c.measureText(group).width + 52;
    }
  }) });
  face.color.setScalar(0.86);
  root.add(put(plate(box(W, H, 0.02), W, H), face, 0, T));
  return root;
}
