// A 5×7 dot-matrix display, like a scientific calculator's (DESIGN.md "Redesign brief"): each glyph is seven rows of
// five dots. The name is built into the page at build time as two SVG paths, the lit dots and the faint unlit ones
// (the gap between dots is their stroke, --ws-lcd-gap); the live readouts paint the same glyphs onto a canvas.
const G: Record<string, readonly number[]> = {
  ' ': [0, 0, 0, 0, 0, 0, 0],
  A: [0b01110, 0b10001, 0b10001, 0b11111, 0b10001, 0b10001, 0b10001],
  B: [0b11110, 0b10001, 0b10001, 0b11110, 0b10001, 0b10001, 0b11110],
  C: [0b01110, 0b10001, 0b10000, 0b10000, 0b10000, 0b10001, 0b01110],
  D: [0b11110, 0b10001, 0b10001, 0b10001, 0b10001, 0b10001, 0b11110],
  E: [0b11111, 0b10000, 0b10000, 0b11110, 0b10000, 0b10000, 0b11111],
  F: [0b11111, 0b10000, 0b10000, 0b11110, 0b10000, 0b10000, 0b10000],
  G: [0b01110, 0b10001, 0b10000, 0b10111, 0b10001, 0b10001, 0b01111],
  H: [0b10001, 0b10001, 0b10001, 0b11111, 0b10001, 0b10001, 0b10001],
  I: [0b01110, 0b00100, 0b00100, 0b00100, 0b00100, 0b00100, 0b01110],
  J: [0b00111, 0b00010, 0b00010, 0b00010, 0b00010, 0b10010, 0b01100],
  K: [0b10001, 0b10010, 0b10100, 0b11000, 0b10100, 0b10010, 0b10001],
  L: [0b10000, 0b10000, 0b10000, 0b10000, 0b10000, 0b10000, 0b11111],
  M: [0b10001, 0b11011, 0b10101, 0b10101, 0b10001, 0b10001, 0b10001],
  N: [0b10001, 0b10001, 0b11001, 0b10101, 0b10011, 0b10001, 0b10001],
  O: [0b01110, 0b10001, 0b10001, 0b10001, 0b10001, 0b10001, 0b01110],
  P: [0b11110, 0b10001, 0b10001, 0b11110, 0b10000, 0b10000, 0b10000],
  Q: [0b01110, 0b10001, 0b10001, 0b10001, 0b10101, 0b10010, 0b01101],
  R: [0b11110, 0b10001, 0b10001, 0b11110, 0b10100, 0b10010, 0b10001],
  S: [0b01111, 0b10000, 0b10000, 0b01110, 0b00001, 0b00001, 0b11110],
  T: [0b11111, 0b00100, 0b00100, 0b00100, 0b00100, 0b00100, 0b00100],
  U: [0b10001, 0b10001, 0b10001, 0b10001, 0b10001, 0b10001, 0b01110],
  V: [0b10001, 0b10001, 0b10001, 0b10001, 0b10001, 0b01010, 0b00100],
  W: [0b10001, 0b10001, 0b10001, 0b10101, 0b10101, 0b10101, 0b01010],
  X: [0b10001, 0b10001, 0b01010, 0b00100, 0b01010, 0b10001, 0b10001],
  Y: [0b10001, 0b10001, 0b01010, 0b00100, 0b00100, 0b00100, 0b00100],
  Z: [0b11111, 0b00001, 0b00010, 0b00100, 0b01000, 0b10000, 0b11111],
  '0': [0b01110, 0b10001, 0b10011, 0b10101, 0b11001, 0b10001, 0b01110],
  '1': [0b00100, 0b01100, 0b00100, 0b00100, 0b00100, 0b00100, 0b01110],
  '2': [0b01110, 0b10001, 0b00001, 0b00010, 0b00100, 0b01000, 0b11111],
  '3': [0b11111, 0b00010, 0b00100, 0b00010, 0b00001, 0b10001, 0b01110],
  '4': [0b00010, 0b00110, 0b01010, 0b10010, 0b11111, 0b00010, 0b00010],
  '5': [0b11111, 0b10000, 0b11110, 0b00001, 0b00001, 0b10001, 0b01110],
  '6': [0b00110, 0b01000, 0b10000, 0b11110, 0b10001, 0b10001, 0b01110],
  '7': [0b11111, 0b00001, 0b00010, 0b00100, 0b01000, 0b01000, 0b01000],
  '8': [0b01110, 0b10001, 0b10001, 0b01110, 0b10001, 0b10001, 0b01110],
  '9': [0b01110, 0b10001, 0b10001, 0b01111, 0b00001, 0b00010, 0b01100],
  '.': [0, 0, 0, 0, 0, 0b01100, 0b01100],
  '-': [0, 0, 0, 0b11111, 0, 0, 0],
  '+': [0, 0b00100, 0b00100, 0b11111, 0b00100, 0b00100, 0],
  ':': [0, 0b01100, 0b01100, 0, 0b01100, 0b01100, 0],
  '/': [0, 0b00001, 0b00010, 0b00100, 0b01000, 0b10000, 0],
};

const lit = (ch: string, x: number, y: number): boolean => (((G[ch] ?? G[' '])[y] >> (4 - x)) & 1) === 1;

/** Text as dot-matrix paths, one dot per unit; lines split on '|'. */
export function matrix(text: string): { w: number; h: number; on: string; off: string } {
  const lines = text.split('|');
  let on = '';
  let off = '';
  lines.forEach((line, li) => {
    [...line].forEach((ch, ci) => {
      for (let y = 0; y < 7; y++) {
        for (let x = 0; x < 5; x++) {
          const d = `M${ci * 6 + x} ${li * 8 + y}h1v1h-1z`;
          if (lit(ch, x, y)) on += d;
          else off += d;
        }
      }
    });
  });
  return { w: Math.max(...lines.map((l) => l.length)) * 6 - 1, h: lines.length * 8 - 1, on, off };
}

/** Paint text onto a canvas: `pitch` device px per dot, `gap` the share of it left dark between dots. */
export function paint(ctx: CanvasRenderingContext2D, text: string, pitch: number, gap: number, on: string, off: string): void {
  const lines = text.split('|');
  const dot = Math.max(1, Math.round(pitch * (1 - gap)));
  ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  for (const state of [false, true]) {
    ctx.fillStyle = state ? on : off;
    ctx.beginPath();
    lines.forEach((line, li) => {
      [...line].forEach((ch, ci) => {
        for (let y = 0; y < 7; y++) {
          for (let x = 0; x < 5; x++) {
            if (lit(ch, x, y) === state) ctx.rect((ci * 6 + x) * pitch, (li * 8 + y) * pitch, dot, dot);
          }
        }
      });
    });
    ctx.fill();
  }
}
