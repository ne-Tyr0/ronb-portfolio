// Reads oklch() colour tokens from src/styles/tokens.css and checks WCAG 2 contrast for the pairs the design uses.
// Exits non-zero if any pair fails, so it can run in CI.
import { readFileSync } from 'node:fs';
import { parsePrimitives, contrast, hex, inGamut } from '../src/lib/oklch.mjs';

const css = readFileSync(new URL('../src/styles/tokens.css', import.meta.url), 'utf8');
const tokens = parsePrimitives(css);
const ratio = (a, b) => contrast(tokens[a], tokens[b]);

// [foreground, background, minimum, why]. Every pairing each mode actually uses.
const pairs = [
  ['night-text', 'night-ground', 4.5, 'night: text'],
  ['night-muted', 'night-ground', 4.5, 'night: labels'],
  ['night-text', 'night-surface', 4.5, 'night: text on surface'],
  ['night-muted', 'night-surface', 4.5, 'night: labels on surface'],
  ['night-ground', 'night-accent', 4.5, 'night: text on accent'],
  ['night-rule-strong', 'night-ground', 3, 'night: borders (non-text)'],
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
