// The tools on paper: the list that lay under the phone (out of handset.ts), and the pinout chart (out of others.ts, whose `fit`
// it uses). Both as they were in commit 41e138a.

/** What the owner works with, on a slip of grid paper. */
export function buildTools(all: readonly (readonly [string, readonly string[]])[]): Group {
  const root = new Group();
  const [W, T, H] = THINGS.tools.size as [number, number, number];
  const edge = box(W, H, 0.02);
  const tone = 0.86;
  const face = new MeshStandardMaterial({ roughness: 0.92, side: DoubleSide, map: picture(900, 1800, (c, w, h) => {
    c.fillStyle = css('--print-paper');
    c.fillRect(0, 0, w, h);
    c.strokeStyle = css('--print-ground', 0.13);
    c.lineWidth = 2;
    c.beginPath();
    for (let x = 0; x <= w; x += 45) { c.moveTo(x, 0); c.lineTo(x, h); }
    for (let y = 0; y <= h; y += 45) { c.moveTo(0, y); c.lineTo(w, y); }
    c.stroke();
    c.fillStyle = css('--print-ground');
    c.font = sans(142, 700);
    c.letterSpacing = '-5px';
    c.fillText('Tools', 66, 184);
    c.letterSpacing = '0px';
    c.fillRect(66, 222, w - 132, 7);
    let y = 306;
    for (const [name, list] of all) {
      c.fillStyle = css('--print-ground', 0.8);
      c.font = mono(38, 700);
      c.fillText(name, 66, y);
      c.fillStyle = css('--print-ground');
      c.font = sans(74, 600);
      for (const one of list) c.fillText(one, 66, (y += 90));
      y += 112;
    }
  }) });
  face.color.setScalar(tone);
  const o = put(plate(edge, W, H), face, 0, T);
  root.add(o);
  return root;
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
