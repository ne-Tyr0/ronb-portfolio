// The share image (Open Graph, 1200x630): the bench as it lies, with the headline, without the buttons.
// Regenerate when the bench changes: npm run build && npm run og
import { chromium } from 'playwright-core';
import { serve, channel } from './serve.mjs';

const site = await serve();
const browser = await chromium.launch({ channel, args: ['--ignore-gpu-blocklist'] });
try {
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
  await page.goto(`${site.url}?rec&motion=still`);
  await page.addStyleTag({ content: '.stage :is(.old, .again, .sound, .read, .lede .label) { visibility: hidden !important; }' });
  await page.waitForSelector('[data-stage][data-ready]', { timeout: 60_000 });
  await page.waitForTimeout(6000);
  await page.screenshot({ path: new URL('../public/og.jpg', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'), type: 'jpeg', quality: 86 });
} finally {
  await browser.close();
  await site.close();
}
console.log('wrote public/og.jpg');
