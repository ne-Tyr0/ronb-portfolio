// Filmstrip of the mode switch: clicks the switch and screenshots the hero as fast as the browser allows,
// so the morph can be judged frame by frame. Frames land in design/shots/film/ named by width, direction
// and milliseconds since the click. Usage: npm run build && node scripts/film.mjs [width ...]
import { spawn } from 'node:child_process';
import { mkdirSync, rmSync } from 'node:fs';
import { chromium } from 'playwright-core';

const PORT = 4330;
const widths = process.argv.slice(2).length ? process.argv.slice(2).map(Number) : [1440, 390];
const WINDOW_MS = 2100; // a little past the morph (1500ms) and the colour cross-over (900ms)
const out = new URL('../design/shots/film/', import.meta.url);
rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
const file = (name) => new URL(name, out).pathname.replace(/^\/([A-Za-z]:)/, '$1');

const server = spawn('npx', ['astro', 'preview', '--port', String(PORT)], { shell: true, stdio: 'ignore' });
const base = `http://localhost:${PORT}`;
for (let i = 0; i < 120; i++) {
  try {
    if ((await fetch(base)).ok) break;
  } catch {}
  await new Promise((r) => setTimeout(r, 500));
}

const browser = await chromium.launch({ channel: 'msedge' });
try {
  for (const w of widths) {
    const page = await browser.newPage({ viewport: { width: w, height: w < 768 ? 844 : 900 }, deviceScaleFactor: 1 });
    await page.goto(`${base}/?mode=night`, { waitUntil: 'networkidle' });
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(2600);
    for (const [dir, to] of [['n2d', 'day'], ['d2n', 'night']]) {
      await page.click(`.modes .mode[data-m="${to}"]`);
      const t0 = Date.now();
      let i = 0;
      while (Date.now() - t0 < WINDOW_MS) {
        const ms = Date.now() - t0;
        await page.screenshot({ path: file(`${w}-${dir}-${String(i++).padStart(2, '0')}-${ms}.jpg`), type: 'jpeg', quality: 80 });
      }
      await page.waitForTimeout(1500);
    }
    await page.close();
    console.log('film', w);
  }
} finally {
  await browser.close();
  server.kill();
  if (process.platform === 'win32') spawn('taskkill', ['/pid', String(server.pid), '/t', '/f'], { stdio: 'ignore' });
}
