// Read colour tokens for canvas and WebGL. Canvas 2D accepts oklch(), so painting one pixel converts any token to sRGB.
const probe = document.createElement('canvas');
probe.width = probe.height = 1;
const pctx = probe.getContext('2d', { willReadFrequently: true });

import { token } from './tokens';
export { token };

/** What each value came to: reading a pixel back is slow, and a drawing asks for the same few hundreds of times. */
const known = new Map<string, readonly [number, number, number]>();

export function rgb(name: string): [number, number, number] {
  if (!pctx) return [1, 1, 1];
  const value = token(name);
  const had = known.get(value);
  if (had) return [...had];
  pctx.clearRect(0, 0, 1, 1);
  pctx.fillStyle = '#000';
  pctx.fillStyle = value;
  pctx.fillRect(0, 0, 1, 1);
  const d = pctx.getImageData(0, 0, 1, 1).data;
  const is = [(d[0] ?? 0) / 255, (d[1] ?? 0) / 255, (d[2] ?? 0) / 255] as const;
  known.set(value, is);
  return [...is];
}

/** The same token as an rgba() string, for canvas strokes and gradients with alpha. */
export function rgba(name: string, alpha: number): string {
  const [r, g, b] = rgb(name).map((v) => Math.round(v * 255));
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}
