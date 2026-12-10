// Reads oklch() colour tokens from src/styles/tokens.css and checks WCAG 2 contrast for the pairs the design uses.
// Exits non-zero if any pair fails, so it can run in CI.
import { readFileSync } from 'node:fs';
import { parsePrimitives, contrast, hex, inGamut } from '../src/lib/oklch.mjs';

const css = readFileSync(new URL('../src/styles/tokens.css', import.meta.url), 'utf8');
const tokens = parsePrimitives(css);
const ratio = (a, b) => contrast(tokens[a], tokens[b]);

// [foreground, background, minimum, why]. Every pairing each mode actually uses.
const pairs = [
  ['night-text', 'night-ground', 4.5, 'night sky: text'],
  ['night-muted', 'night-ground', 4.5, 'night sky: labels'],
  ['night-signal', 'night-ground', 4.5, 'night sky: live (tracking label)'],
  ['night-text', 'night-console', 4.5, 'night sky: text where it dusks into the console'],
  ['night-muted', 'night-console', 4.5, 'night sky: labels where it dusks into the console'],
  ['night-phosphor', 'night-console', 4.5, 'night: text'],
  ['night-label', 'night-console', 4.5, 'night: labels'],
  ['night-phosphor', 'night-panel', 4.5, 'night: text on panels'],
  ['night-label', 'night-panel', 4.5, 'night: labels on panels'],
  ['night-phosphor', 'night-bar', 4.5, 'night: text on the strip'],
  ['night-label', 'night-bar', 4.5, 'night: labels on the strip'],
  ['night-signal', 'night-console', 4.5, 'night: live (status, lamps)'],
  ['night-signal', 'night-panel', 4.5, 'night: live on panels'],
  ['night-signal', 'night-bar', 4.5, 'night: live on the strip (clock, prompt)'],
  ['night-ground', 'night-signal', 4.5, 'night: text on accent'],
  ['night-console', 'night-phosphor', 4.5, 'night: text on the hazard tape'],
  ['night-rule-strong', 'night-console', 3, 'night: borders (non-text)'],
  ['night-rule-strong', 'night-panel', 3, 'night: borders on panels (non-text)'],
  ['day-on-print', 'day-print', 4.5, 'day hero: text on print'],
  ['day-print-muted', 'day-print', 4.5, 'day hero: labels on print'],
  ['day-ink', 'day-paper', 4.5, 'day: text on paper'],
  ['day-muted', 'day-paper', 4.5, 'day: labels on paper'],
  ['day-ink', 'day-surface', 4.5, 'day: text on surface'],
  ['day-muted', 'day-surface', 4.5, 'day: labels on surface'],
  ['day-paper', 'day-ink', 4.5, 'day: text on accent'],
  ['day-rule-strong', 'day-paper', 3, 'day: borders (non-text)'],
];
let failed = 0;
for (const name of Object.keys(tokens)) {
  console.log(`${name.padEnd(16)} ${hex(tokens[name])}${inGamut(tokens[name]) ? '' : '  (outside sRGB, clipped)'}`);
}
console.log('');
for (const [fg, bg, min, why] of pairs) {
  const r = ratio(fg, bg);
  const ok = r >= min;
  if (!ok) failed++;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${r.toFixed(2).padStart(5)}:1  ${fg} on ${bg}  (${why}, needs ${min})`);
}
process.exit(failed ? 1 : 0);
