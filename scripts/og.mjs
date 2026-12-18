// The share image (Open Graph, 1200x630): the hero itself, the arm reaching over the name, without the readout.
// Regenerate when the hero changes: npm run build && npm run og
import { chromium } from 'playwright-core';
import { serve, channel } from './serve.mjs';

const site = await serve();
const browser = await chromium.launch({ channel });
try {
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
  // Still (no intro) and ?rec (the arm's clock stopped): aim the claw over the name and run the arm to rest there.
  await page.goto(`${site.url}?rec&motion=still`, { waitUntil: 'networkidle' });
  await page.addStyleTag({ content: '[data-bar], [data-dbar], .hero .readout { visibility: hidden !important; }' });
  await page.waitForFunction(() => '__arm' in window);
  await page.evaluate(() => (window.__arm.aim(700, 250), window.__arm.tick(2500)));
  await page.screenshot({ path: new URL('../public/og.jpg', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'), type: 'jpeg', quality: 86 });
} finally {
  await browser.close();
  await site.close();
}
console.log('wrote public/og.jpg');
