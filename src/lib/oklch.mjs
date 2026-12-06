// OKLCH maths shared by the contrast check (scripts/check-contrast.mjs) and the specimen page.
// Both read src/styles/tokens.css, so the numbers they show can never drift from the tokens.

/** @typedef {{ L: number, C: number, H: number }} Oklch */

/**
 * Primitive colour tokens: { 'night-ground': { L, C, H }, ... }
 * @param {string} css
 * @returns {Record<string, Oklch>}
 */
export function parsePrimitives(css) {
  /** @type {Record<string, Oklch>} */
  const out = {};
  for (const m of css.matchAll(/--((?:night|day)-[\w-]+):\s*oklch\(([\d.]+)\s+([\d.]+)\s+([\d.]+)\)/g)) {
    out[m[1]] = { L: +m[2], C: +m[3], H: +m[4] };
  }
  return out;
}

/**
 * Semantic roles per mode: { night: { ground: 'night-ground', ... }, day: {...} }
 * @param {string} css
 * @returns {Record<string, Record<string, string>>}
 */
export function parseRoles(css) {
  /** @type {Record<string, Record<string, string>>} */
  const out = {};
  for (const block of css.matchAll(/\[data-mode='(night|day)'\]\s*\{([^}]*)\}/g)) {
    /** @type {Record<string, string>} */
    const roles = {};
    for (const m of (block[2] ?? '').matchAll(/--c-([\w-]+):\s*var\(--([\w-]+)\)/g)) roles[m[1]] = m[2];
    out[block[1]] = roles;
  }
  return out;
}

/** @param {Oklch} t @returns {[number, number, number]} */
export function toLinearSrgb({ L, C, H }) {
  const h = (H * Math.PI) / 180;
  const a = C * Math.cos(h);
  const b = C * Math.sin(h);
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ];
}

/** @param {number} v */
const clamp = (v) => Math.min(1, Math.max(0, v));

/** @param {Oklch} t */
export const inGamut = (t) => toLinearSrgb(t).every((v) => v >= -0.001 && v <= 1.001);

/** @param {Oklch} t */
export function luminance(t) {
  const [r, g, b] = toLinearSrgb(t).map(clamp);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** @param {Oklch} t */
export function hex(t) {
  return (
    '#' +
    toLinearSrgb(t)
      .map((v) => {
        const c = clamp(v);
        const s = c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055;
        return Math.round(s * 255).toString(16).padStart(2, '0');
      })
      .join('')
  );
}

/** WCAG 2 contrast ratio between two colours. @param {Oklch} a @param {Oklch} b */
export function contrast(a, b) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}
