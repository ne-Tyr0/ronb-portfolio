// Reads oklch() colour tokens from src/styles/tokens.css and checks WCAG 2 contrast for the pairs the design uses.
// Exits non-zero if any pair fails, so it can run in CI.
import { readFileSync } from 'node:fs';
import { parsePrimitives, contrast, hex, inGamut } from '../src/lib/oklch.mjs';

const css = readFileSync(new URL('../src/styles/tokens.css', import.meta.url), 'utf8');
const tokens = parsePrimitives(css);
// The nav strip's red lamp, the crash screen's blue and the bench draft's colours, which are not mono-* primitives.
for (const m of css.matchAll(/--((?:signal|crash|b3)[\w-]*):\s*oklch\(([\d.]+)\s+([\d.]+)\s+([\d.]+)\)/g)) {
  tokens[m[1]] = { L: +m[2], C: +m[3], H: +m[4] };
}
const ratio = (a, b) => contrast(tokens[a], tokens[b]);

// [foreground, background, minimum, why]. Every pairing the page uses.
const pairs = [
  ['mono-text', 'mono-ground', 4.5, 'text'],
  ['mono-muted', 'mono-ground', 4.5, 'secondary text and labels'],
  ['mono-text', 'mono-raised', 4.5, 'text on panels and the kill prompt'],
  ['mono-muted', 'mono-raised', 4.5, 'secondary text on panels and the kill prompt'],
  ['mono-ground', 'mono-text', 4.5, 'text on a filled button, selected text'],
  ['mono-strong', 'mono-ground', 3, 'field borders, unlit dots (non-text)'],
  ['mono-strong', 'mono-raised', 3, 'field borders on panels; a dim dot against an unlit one on the crash game (non-text)'],
  ['signal', 'signal-off', 3, 'the kill lamp lit, against it unlit (non-text)'],
  ['mono-text', 'mono-rule', 3, 'a section lamp lit, against it unlit (non-text)'],
  ['mono-text', 'crash-blue', 4.5, 'text on the crash screen and the band of the kill prompt'],
  ['b3-black', 'b3-leaf', 4.5, 'words on the bench draft\'s paper'],
  ['b3-black', 'b3-paint', 4.5, 'words on the bench draft\'s pass'],
  ['b3-black', 'b3-tag', 4.5, 'a machine\'s small notes in the bench draft'],
  ['crash-soft', 'crash-blue', 4.5, 'secondary text on the crash screen and the band of the kill prompt'],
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
