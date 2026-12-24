// Read design tokens from tokens.css in scripts, so script-driven motion and CSS share one source.
export const token = (name: string): string =>
  getComputedStyle(document.documentElement).getPropertyValue(name).trim();

/** A phone held upright, as the stylesheets have it (tokens.css, Breakpoints). */
export const phone = matchMedia('(width < 35rem), (width < 48rem) and (height >= 32rem)');

/** A duration token in milliseconds ('250ms' or '0.25s'). */
export const time = (name: string): number => {
  const v = token(name), n = parseFloat(v) || 0;
  return v.endsWith('ms') ? n : n * 1000;
};

/** A length token in CSS px ('6px' or '0.375rem'). */
export const px = (name: string): number => {
  const v = token(name), n = parseFloat(v) || 0;
  return v.endsWith('rem') ? n * (parseFloat(getComputedStyle(document.documentElement).fontSize) || 16) : n;
};

/** CSS cubic-bezier as a function of progress, solved by bisection (x is monotonic for valid curves). */
function cubicBezier(x1: number, y1: number, x2: number, y2: number): (x: number) => number {
  const bx = (t: number) => 3 * x1 * t * (1 - t) ** 2 + 3 * x2 * t * t * (1 - t) + t ** 3;
  const by = (t: number) => 3 * y1 * t * (1 - t) ** 2 + 3 * y2 * t * t * (1 - t) + t ** 3;
  return (x) => {
    if (x <= 0) return 0;
    if (x >= 1) return 1;
    let lo = 0, hi = 1, t = x;
    for (let i = 0; i < 24; i++) {
      t = (lo + hi) / 2;
      if (bx(t) < x) lo = t;
      else hi = t;
    }
    return by(t);
  };
}

/** An easing token (cubic-bezier) as a function of progress. */
export const easing = (name: string): ((x: number) => number) => {
  const n = token(name).match(/cubic-bezier\(([^)]+)\)/)?.[1]?.split(',').map(Number) ?? [];
  const [a = 0, b = 0, c = 1, d = 1] = n;
  return cubicBezier(a, b, c, d);
};
