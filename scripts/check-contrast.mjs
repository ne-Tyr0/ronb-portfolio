// Reads oklch() colour tokens from src/styles/tokens.css and checks WCAG 2 contrast for the pairs the design uses.
// Exits non-zero if any pair fails, so it can run in CI.
import { readFileSync } from 'node:fs';
import { parsePrimitives, contrast, hex, inGamut } from '../src/lib/oklch.mjs';

const css = readFileSync(new URL('../src/styles/tokens.css', import.meta.url), 'utf8');
const tokens = parsePrimitives(css);
// The nav console's paint and legends, which are not mono-* primitives.
for (const m of css.matchAll(/--((?:paint|legend|signal|lamp|glass)[\w-]*):\s*oklch\(([\d.]+)\s+([\d.]+)\s+([\d.]+)\)/g)) {
  tokens[m[1]] = { L: +m[2], C: +m[3], H: +m[4] };
}
const ratio = (a, b) => contrast(tokens[a], tokens[b]);

// [foreground, background, minimum, why]. Every pairing the page uses.
const pairs = [
  ['mono-text', 'mono-ground', 4.5, 'text'],
  ['mono-muted', 'mono-ground', 4.5, 'secondary text and labels'],
  ['mono-text', 'mono-raised', 4.5, 'text on the footer and panels'],
  ['mono-muted', 'mono-raised', 4.5, 'secondary text on the footer and panels'],
  ['mono-ground', 'mono-text', 4.5, 'text on a filled button, selected text'],
  ['mono-strong', 'mono-ground', 3, 'field borders, unlit dots (non-text)'],
  ['mono-strong', 'mono-raised', 3, 'field borders on the footer (non-text)'],
  ['legend', 'paint-hi', 4.5, 'nav console legends, at the lightest of the paint'],
  ['legend', 'paint-lo', 4.5, 'nav console legends, at the foot of the paint'],
  ['legend-dim', 'paint-hi', 4.5, 'the console index numbers'],
  ['signal', 'signal-off', 3, 'the kill lamp lit, against it unlit (non-text)'],
  ['lamp', 'glass', 3, 'a section lamp lit, against it unlit (non-text)'],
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
