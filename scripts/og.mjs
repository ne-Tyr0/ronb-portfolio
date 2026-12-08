// The share image (Open Graph, 1200x630): the Night hero itself, without the navigation and the hint, so a
// link preview shows the name in its lens. Regenerate when the hero changes: npm run build && npm run og
import { chromium } from 'playwright-core';
import { serve, channel } from './serve.mjs';

const site = await serve();
const browser = await chromium.launch({ channel });
try {
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
  await page.goto(`${site.url}?mode=night`, { waitUntil: 'networkidle' });
  await page.addStyleTag({ content: '[data-side], .aux, .hero .status { visibility: hidden !important; }' });
  await page.mouse.move(600, 330);
  await page.waitForTimeout(3500);
  await page.screenshot({ path: new URL('../public/og.jpg', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'), type: 'jpeg', quality: 86 });
} finally {
  await browser.close();
  await site.close();
}
console.log('wrote public/og.jpg');
