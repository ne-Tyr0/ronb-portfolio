// Stills of the robot arm drafts (src/pages/drafts/arm.astro): one scripted run of the arm, and at each moment the
// same frame in all four looks, so the looks compare like for like. Drives the page through its ?rec hooks
// (window.__arm), so every frame is deterministic. Uses the system Edge, no browser download.
// Usage: npm run build && node scripts/arm-shots.mjs [width] [height] [moment,...]
//   moments: park, track, carry, reach, hand. Default: all, at 1440 x 900.
// Writes design/shots/arm/<width>-<moment>-<look>.png and prints any console errors.
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';
import { channel, serve } from './serve.mjs';

const width = Number(process.argv[2]) || 1440;
const height = Number(process.argv[3]) || 900;
const want = (process.argv[4] || 'park,track,carry,reach,hand').split(',');
const out = fileURLToPath(new URL('../design/shots/arm/', import.meta.url));
mkdirSync(out, { recursive: true });

const { url, close } = await serve();
const browser = await chromium.launch({ channel, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const errors = [];
try {
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1 });
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto(`${url}drafts/arm/?rec&look=a`);
  await page.evaluate(() => document.fonts.ready);
  await page.waitForFunction(() => '__arm' in window);
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
  const links = await page.$$eval('[data-reach]', (as) => as.map((a) => { const r = a.getBoundingClientRect(); return Math.round(r.left + r.width / 2); }));
  console.log('nav centres', links.join(' '));
  const arm = (fn, ...args) => page.evaluate(([f, a]) => window.__arm[f](...a), [fn, args]);
  const shoot = async (moment) => {
    if (!want.includes(moment)) return;
    for (const look of ['a', 'b', 'c', 'd']) {
      await arm('look', look);
      const t0 = Date.now();
      await page.screenshot({ path: `${out}${width}-${moment}-${look}.png` });
      console.log(`${moment} ${look} ${Date.now() - t0}ms`);
    }
    await arm('look', 'a');
  };

  let s = await arm('tick', 200);
  await shoot('park');
  await arm('aim', width * 0.6, height * 0.3);
  s = await arm('tick', 2200);
  console.log('track', s.status);
  await shoot('track');
  await arm('click', s.card.x, s.card.y);
  s = await arm('tick', 3500);
  console.log('grab', s.status, s.card.held);
  await arm('aim', width * 0.45, height * 0.36);
  s = await arm('tick', 2500);
  console.log('carry', s.status, s.card.held);
  await shoot('carry');
  await arm('reach', 0);
  s = await arm('tick', 2500);
  console.log('reach', s.status);
  await shoot('reach');
  await arm('reach', -1);
  await arm('click', width * 0.5, s.bench - s.u);
  s = await arm('tick', 3500);
  await arm('tool', 'hand');
  await arm('aim', width * 0.38, height * 0.45);
  s = await arm('tick', 2500);
  console.log('hand', s.status, s.card.held);
  await shoot('hand');
} finally {
  await browser.close();
  await close();
}
if (errors.length) console.log(`console errors:\n${[...new Set(errors)].join('\n')}`);
