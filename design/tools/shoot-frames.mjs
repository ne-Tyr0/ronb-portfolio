// Screenshots of the direction frames (design/frames) at 1440x900 and 390x844, first viewport only.
// Serves the folder with Python's http.server (masks and fonts need http, not file://). Reports console errors.
// Usage: node design/tools/shoot-frames.mjs [frame-file ...]
import { spawn } from 'node:child_process';
import { mkdirSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const root = fileURLToPath(new URL('../frames/', import.meta.url));
const out = fileURLToPath(new URL('../shots/frames/', import.meta.url));
mkdirSync(out, { recursive: true });
const files = process.argv.slice(2).length ? process.argv.slice(2) : readdirSync(root).filter((f) => /^frame-.*\.html$/.test(f));
const PORT = 4341, base = `http://127.0.0.1:${PORT}/`;

const server = spawn('python', ['-m', 'http.server', String(PORT), '--bind', '127.0.0.1', '--directory', root], { stdio: 'ignore' });
for (let i = 0; i < 40; i++) { try { if ((await fetch(base)).ok) break; } catch {} await new Promise((r) => setTimeout(r, 250)); }

const browser = await chromium.launch({ channel: 'msedge', args: ['--use-angle=d3d11', '--enable-gpu'] });
try {
  for (const f of files) {
    for (const [w, h] of [[1440, 900], [390, 844]]) {
      const page = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
      const errors = [];
      page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
      page.on('pageerror', (e) => errors.push(e.message));
      await page.goto(base + f, { waitUntil: 'networkidle' });
      await page.evaluate(() => document.fonts.ready);
      await page.waitForTimeout(2600);
      const name = f.replace(/\.html$/, '') + `-${w}.png`;
      await page.screenshot({ path: out + name });
      await page.close();
      console.log('shot', name, errors.length ? 'ERRORS: ' + errors.join(' | ') : 'clean');
    }
  }
} finally {
  await browser.close();
  server.kill();
}
