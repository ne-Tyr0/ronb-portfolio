// Traces the bench's ink drawing off the bench itself, one picture for each shape of screen (src/scripts/bench3d/stills.js),
// for the page to show while the bench is being built. Run it after anything on the bench moves, or the camera does:
//   npm run build && node scripts/ink-stills.mjs && npm run build
import { chromium } from 'playwright-core';
import sharp from 'sharp';
import { statSync } from 'node:fs';
import { freemem } from 'node:os';
import { STILLS } from '../src/scripts/bench3d/stills.js';
import { channel, serve } from './serve.mjs';

const { url, close } = await serve();
// Only some of them, by name:   node scripts/ink-stills.mjs phone tablet
const some = process.argv.slice(2);
const todo = STILLS.filter((s) => !some.length || some.includes(s.name));
const one = async (s) => {
  // A browser each: they are large, and in one, one after another, a small computer runs out of memory.
  const b = await chromium.launch({ channel, args: ['--ignore-gpu-blocklist'] });
  const p = await b.newPage({ viewport: s.which === 'wide' ? { width: 1200, height: 800 } : { width: 600, height: 900 } });
  await p.goto(`${url.replace(/\/$/, '')}/drafts/bench/?rec=ink`);
  await p.waitForFunction(() => window.__bench, null, { timeout: 100_000 });
  const png = Buffer.from((await p.evaluate((s) => window.__bench.trace(s), s)).split(',')[1], 'base64');
  await b.close();
  const { data, info } = await sharp(png).extractChannel(0).raw().toBuffer({ resolveWithObject: true });
  // All one ink, more or less of it: 32 steps are as good as 256 to the eye, and pack far smaller.
  const out = Buffer.alloc(info.width * info.height * 4, 0xe9);
  for (let i = 0; i < data.length; i++) out[i * 4 + 3] = Math.round(Math.round((data[i] / 255) * 31) * (255 / 31));
  const file = `src/assets/bench/ink-${s.name}.webp`;
  await sharp(out, { raw: { width: info.width, height: info.height, channels: 4 } }).webp({ quality: 1, alphaQuality: 20, effort: 6 }).toFile(file);
  console.log(`${file} ${info.width}x${info.height}, ${(statSync(file).size / 1024).toFixed(0)} KB`);
};
// Two at once, where there is memory for it.
await Promise.all(Array.from({ length: freemem() > 3e9 ? 2 : 1 }, async () => { while (todo.length) await one(todo.shift()); }));
await close();
