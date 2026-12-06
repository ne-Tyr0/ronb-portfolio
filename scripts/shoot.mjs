// Checkpoint screenshots at 1440, 768 and 390px using the system Edge (no browser download).
// Usage: npm run build && npm run shoot -- [page[:mode] ...]
//   page names, not paths (home, specimen); mode is night or day, or night-still / day-still for the
//   on-demand render that Save-Data and reduced motion get. Default: home in both modes, plus the specimen.
// Names avoid Git Bash rewriting a bare "/" argument into a Windows path, and "?" or "&" needing quotes.
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright-core';

const PORT = 4329;
const pages = process.argv.slice(2).length
  ? process.argv.slice(2)
  : ['home:night', 'home:day', 'specimen:night'];
const SETTLE_MS = 2600; // effects start after idle, and the Day print takes 1.8s to develop
const widths = [1440, 768, 390];
const out = new URL('../design/shots/', import.meta.url);
mkdirSync(out, { recursive: true });

const server = spawn('npx', ['astro', 'preview', '--port', String(PORT)], { shell: true, stdio: 'ignore' });
const base = `http://localhost:${PORT}`;
for (let i = 0; i < 60; i++) {
  try {
    if ((await fetch(base)).ok) break;
  } catch {}
  await new Promise((r) => setTimeout(r, 500));
}

const browser = await chromium.launch({ channel: 'msedge' });
try {
  for (const arg of pages) {
    const [slug = 'home', variant = ''] = arg.split(':');
    const query = new URLSearchParams();
    const [mode, motion] = variant.split('-');
    if (mode) query.set('mode', mode);
    if (motion) query.set('motion', motion);
    const route = (slug === 'home' ? '/' : `/${slug}`) + (query.size ? `?${query}` : '');
    for (const w of widths) {
      const page = await browser.newPage({ viewport: { width: w, height: w === 390 ? 844 : 900 }, deviceScaleFactor: 1 });
      await page.goto(base + route, { waitUntil: 'networkidle' });
      await page.evaluate(() => document.fonts.ready);
      await page.waitForTimeout(SETTLE_MS);
      const name = [slug, variant, w].filter(Boolean).join('-');
      await page.screenshot({ path: new URL(`${name}.png`, out).pathname.replace(/^\/([A-Za-z]:)/, '$1'), fullPage: true });
      // Horizontal overflow check: list the outermost elements that stick out past the viewport.
      // Content inside a scroll container (overflow auto/scroll) is fine; clipped content is still reported,
      // except elements marked data-bleed (meant to run off the edge, like the hazard tape). The page's own
      // scroll width is checked too, so a bleed that leaks into real sideways scrolling still fails.
      const over = await page.evaluate((vw) => {
        const scrolls = (el) => {
          for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) {
            if (/auto|scroll/.test(getComputedStyle(p).overflowX)) return true;
          }
          return false;
        };
        const hits = [...document.querySelectorAll('body *')].filter(
          (el) => el.getBoundingClientRect().right > vw + 0.5 && !scrolls(el) && !el.closest('[data-bleed]'),
        );
        const page = document.documentElement;
        if (page.scrollWidth > page.clientWidth) hits.unshift(Object.assign(document.createElement('page'), { className: `scrollWidth-${page.scrollWidth}` }));
        return hits
          .filter((el) => !hits.includes(el.parentElement))
          .map((el) => `${el.tagName.toLowerCase()}${el.className ? '.' + String(el.className).trim().split(/\s+/)[0] : ''} (${Math.round(el.getBoundingClientRect().right)}px)`);
      }, w);
      await page.close();
      console.log('shot', name, over.length ? `OVERFLOW: ${over.slice(0, 6).join(', ')}` : 'no overflow');
    }
  }
} finally {
  await browser.close();
  server.kill();
  if (process.platform === 'win32') spawn('taskkill', ['/pid', String(server.pid), '/t', '/f'], { stdio: 'ignore' });
}
