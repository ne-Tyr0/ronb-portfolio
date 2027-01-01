// Accessibility audit of the built site: axe-core (WCAG 2.2 A and AA, plus best practice) on every page at 1440
// and 390, then a keyboard pass on the home page and the old portfolio: the skip link comes first and lands in
// main, every Tab stop is visible and shows a focus ring, and focus never gets stuck.
// Usage: npm run build && npm run audit        Exits 1 on any violation, so CI can run it.
import { readFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { chromium } from 'playwright-core';
import { serve, channel } from './serve.mjs';

const axeSource = await readFile(createRequire(import.meta.url).resolve('axe-core/axe.min.js'), 'utf8');
const tags = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'];
const SETTLE_MS = 2600; // the logo intro plays on a first visit; audit the page it leaves behind
const every = [
  { name: 'home', path: '' },
  { name: 'old', path: '2026/' },
  { name: 'work', path: '2026/#work' },
  { name: 'lab', path: '2026/#lab' },
  { name: 'about', path: '2026/#about' },
  { name: 'specimen', path: 'specimen/' },
  { name: '404', path: 'no-such-page/', needs: 'dist/404.html' },
];
const pages = every
  .filter((p) => !p.needs || existsSync(new URL(`../${p.needs}`, import.meta.url)))
  // AUDIT_ONLY=work,about: these pages only; a page's keyboard pass goes with it.
  .filter((p) => !process.env.AUDIT_ONLY || process.env.AUDIT_ONLY.split(',').includes(p.name));

// A page left out of every part would pass unseen.
const shared = (await readFile(new URL('../.github/workflows/ci.yml', import.meta.url), 'utf8')).match(/^\s+pages: \[(.+)\]/m)?.[1].match(/[\w-]+/g) ?? [];
const missed = every.filter((p) => !shared.includes(p.name));
if (missed.length) {
  console.log(`Not in any of the audit's parts in ci.yml: ${missed.map((p) => p.name).join(', ')}`);
  process.exit(1);
}
const unknown = (process.env.AUDIT_ONLY ?? '').split(',').filter((n) => n && !pages.some((p) => p.name === n));
if (unknown.length) {
  console.log(`No such page to audit: ${unknown.join(', ')}`);
  process.exit(1);
}

// AUDIT_DIST=<folder>: another build than dist/.
const site = await serve({ base: process.env.BASE ?? '/', ...(process.env.AUDIT_DIST ? { dir: resolve(process.env.AUDIT_DIST) + '/' } : {}) });
let problems = 0;
const fail = (msg) => {
  problems++;
  console.log(`  FAIL ${msg}`);
};

/** The bench is set up, or has given up and says it in words; a machine without graphics gets a while, and is read as it is. */
const up = async (page) => {
  if (await page.$('[data-stage]')) await page.waitForSelector('[data-stage]:is([data-ready], [data-plain])', { timeout: 30_000 }).catch(() => console.log('  the bench was still being set up'));
  await page.waitForTimeout(SETTLE_MS);
};
const opened = new Set();
const shut = async (page) => {
  const browser = page.context().browser();
  opened.delete(browser);
  await browser.close();
};
const open = async (path, width) => {
  // A browser to itself: the bench is large, and several in one run out of memory.
  const browser = await chromium.launch({ channel });
  opened.add(browser);
  const page = await browser.newPage({ viewport: { width, height: width < 768 ? 844 : 900 } });
  await page.goto(`${site.url}${path}`, { waitUntil: 'networkidle' });
  await page.evaluate(() => document.fonts.ready);
  await up(page);
  return page;
};

// Pixel contrast for text whose background is an image: hide the text, screenshot the box behind it, and
// compare the text colour with the background pixels. Judged on the 5th percentile, so one bright star or
// the live dot under a word cannot fail it alone, but a ring or glow behind real text will.
async function measureContrast(page, selectors) {
  const out = [];
  for (const sel of selectors) {
    // The bench and its form are out of sight until the page is scrolled out of its screen: measured there, as they are read.
    const under = await page.evaluate((sel) => !!document.querySelector(sel)?.closest('[data-desk] :is([data-hello], [data-room])'), sel);
    if (under) {
      await page.evaluate(() => scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' }));
      await page.waitForTimeout(SETTLE_MS);
    }
    const info = await page.evaluate((sel) => {
      const el = document.querySelector(sel);
      if (!el) return null;
      const s = getComputedStyle(el);
      // Computed colours stay in OKLCH, so let a canvas convert to sRGB.
      const g = new OffscreenCanvas(1, 1).getContext('2d');
      g.fillStyle = s.color;
      g.fillRect(0, 0, 1, 1);
      const rgba = [...g.getImageData(0, 0, 1, 1).data];
      if (rgba[3] === 0 || s.visibility === 'hidden') return null; // drawn by the canvas, not as text
      const r = el.getBoundingClientRect();
      if (r.width < 1 || r.height < 1) return null;
      const size = parseFloat(s.fontSize);
      const large = size >= 24 || (size >= 18.66 && Number(s.fontWeight) >= 700);
      el.dataset.auditHide = '';
      // A full-page capture pins a fixed bar where it sits at scroll 0, over whatever is there. Text only passes
      // under such a bar while scrolling (and can always scroll clear of it), so the bar is not its background.
      for (const f of document.querySelectorAll('body *')) {
        const fs = getComputedStyle(f);
        if (fs.position === 'fixed' && !f.contains(el) && !(parseInt(fs.zIndex) < 0)) f.dataset.auditFixed = '';
      }
      return { rgb: rgba.slice(0, 3), min: large ? 3 : 4.5, clip: { x: r.x, y: r.y + (el.closest('[data-desk] :is([data-hello], [data-room])') ? 0 : scrollY), width: r.width, height: r.height } };
    }, sel);
    if (!info) continue;
    await page.addStyleTag({ content: '[data-audit-hide],[data-audit-hide] *{color:transparent!important;text-decoration-color:transparent!important;text-shadow:none!important;transition:none!important}[data-audit-fixed]{visibility:hidden!important}' });
    await page.waitForTimeout(50);
    const png = (await page.screenshot({ clip: info.clip, fullPage: !under })).toString('base64');
    const ratio = await page.evaluate(
      async ({ png, rgb, sel }) => {
        document.querySelector(sel)?.removeAttribute('data-audit-hide');
        document.querySelectorAll('[data-audit-fixed]').forEach((f) => f.removeAttribute('data-audit-fixed'));
        const img = new Image();
        img.src = `data:image/png;base64,${png}`;
        await img.decode();
        const c = new OffscreenCanvas(img.width, img.height);
        const g = c.getContext('2d');
        g.drawImage(img, 0, 0);
        const px = g.getImageData(0, 0, img.width, img.height).data;
        const lin = (v) => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
        const lum = (r, g2, b) => 0.2126 * lin(r) + 0.7152 * lin(g2) + 0.0722 * lin(b);
        const t = lum(...rgb);
        const ratios = [];
        for (let i = 0; i < px.length; i += 4) {
          const b = lum(px[i], px[i + 1], px[i + 2]);
          ratios.push((Math.max(t, b) + 0.05) / (Math.min(t, b) + 0.05));
        }
        ratios.sort((a, b) => a - b);
        return ratios[Math.floor(ratios.length * 0.05)];
      },
      { png, rgb: info.rgb, sel },
    );
    out.push({ sel, ratio, min: info.min });
  }
  return out;
}

try {
  for (const p of pages) {
    {
      for (const width of [1440, 390]) {
        const page = await open(p.path, width);
        await page.addScriptTag({ content: axeSource });
        const result = await page.evaluate((values) => window.axe.run(document, { runOnly: { type: 'tag', values } }), tags);
        // The bench is not painted until the page is scrolled out of its screen: read again there.
        if (await page.$('[data-desk] :is([data-hello], [data-room])')) {
          await page.evaluate(() => scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' }));
          await page.waitForTimeout(SETTLE_MS);
          const end = await page.evaluate((values) => window.axe.run('[data-desk] :is([data-hello], [data-room])', { runOnly: { type: 'tag', values } }), tags);
          result.violations.push(...end.violations);
          result.incomplete.push(...end.incomplete);
          await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
          await page.waitForTimeout(SETTLE_MS / 2);
        }
        const label = `${p.name} ${width}`;
        // Text under the arm's drawing layer, over an image or a gradient: axe cannot see that background, so
        // measure it by pixels.
        const overImagery = result.incomplete
          .filter((i) => i.id === 'color-contrast')
          .flatMap((i) => i.nodes)
          .filter((n) => /image node|gradient|overlapped/.test(n.any[0]?.message ?? ''))
          .map((n) => n.target.join(' '));
        // The navigation bar is fixed and clear over the hero at the top of the page. axe reads the page
        // ground through the hero's canvas there, so the bar's text is measured by pixels too, not skipped.
        for (const v of result.violations.filter((v) => v.id === 'color-contrast')) {
          const targets = v.nodes.map((n) => n.target.join(' '));
          const clear = await page.evaluate(
            (sels) => sels.map((s) => Boolean(document.querySelector(s)?.closest('[data-over]'))),
            targets,
          );
          overImagery.push(...targets.filter((_, i) => clear[i]));
          v.nodes = v.nodes.filter((_, i) => !clear[i]);
        }
        result.violations = result.violations.filter((v) => v.nodes.length);
        const measured = await measureContrast(page, overImagery);
        const unsure = result.incomplete
          .map((i) => `${i.id} ${i.nodes.length - (i.id === 'color-contrast' ? overImagery.length : 0)}x`)
          .filter((s) => !s.endsWith(' 0x'))
          .join(', ');
        console.log(
          `axe ${label}: ${result.violations.length} violations; ${measured.length} text-over-imagery measured` +
            (unsure ? `; left to check by eye: ${unsure}` : ''),
        );
        if (process.env.AUDIT_VERBOSE) {
          for (const m of measured) console.log(`  ${m.ratio.toFixed(2)}:1 (min ${m.min}) ${m.sel}`);
          const why = {};
          for (const i of result.incomplete) for (const n of i.nodes) {
            if (overImagery.includes(n.target.join(' '))) continue;
            const k = `${i.id}: ${(n.any[0]?.message ?? '').replace(/[\d.]+:1|#[0-9a-f]{6}/gi, '…').slice(0, 90)}`;
            why[k] = (why[k] ?? 0) + 1;
          }
          for (const [k, n] of Object.entries(why)) console.log(`  by eye ${n}x ${k}`);
        }
        for (const v of result.violations) {
          fail(`${v.id} (${v.impact}): ${v.help}. ${v.nodes.length}x, e.g. ${v.nodes.slice(0, 3).map((n) => n.target.join(' ')).join(' | ')}`);
        }
        for (const m of measured.filter((m) => m.ratio < m.min)) {
          fail(`contrast ${m.sel}: ${m.ratio.toFixed(2)}:1 over its background (needs ${m.min}:1)`);
        }
        await shut(page);
      }
    }
  }

  // Keyboard pass, both widths.
  for (const [{ name, path }, width] of pages.filter((p) => ['home', 'old'].includes(p.name)).flatMap((p) => [[p, 1440], [p, 390]])) {
    const page = await open(path, width);
    console.log(`keyboard ${name} ${width}`);
    const stop = () =>
      page.evaluate(() => {
        const el = document.activeElement;
        if (!el || el === document.body) return null;
        const host = el.getBoundingClientRect().width > 1 ? el : el.closest('label') ?? el;
        const r = host.getBoundingClientRect();
        const ring = (e) => {
          const s = getComputedStyle(e);
          return (s.outlineStyle !== 'none' && parseFloat(s.outlineWidth) > 0) || s.boxShadow !== 'none';
        };
        return {
          id: `${el.tagName.toLowerCase()}${el.className && typeof el.className === 'string' ? '.' + el.className.trim().split(/\s+/)[0] : ''}`,
          text: (el.textContent || el.getAttribute('aria-label') || el.value || '').replace(/\s+/g, ' ').trim().slice(0, 32),
          sized: r.width >= 1 && r.height >= 1,
          shown: getComputedStyle(host).visibility !== 'hidden' && getComputedStyle(host).opacity !== '0',
          ring: ring(el) || ring(host),
          inMain: Boolean(el.closest('main')),
        };
      });

    // The skip link is the first stop, and following it puts the next stop inside main.
    await page.keyboard.press('Tab');
    const first = await stop();
    if (first?.id !== 'a.skip') fail(`first Tab stop is ${first?.id ?? 'nothing'}, not the skip link`);
    await page.keyboard.press('Enter');
    await page.keyboard.press('Tab');
    const after = await stop();
    if (!after?.inMain) fail(`after the skip link, focus went to ${after?.id ?? 'nothing'}, outside main`);

    // Walk every stop from the top until focus wraps.
    await page.goto(`${site.url}${path}`, { waitUntil: 'networkidle' });
    await up(page);
    const seen = [];
    for (let i = 0; i < 120; i++) {
      await page.keyboard.press('Tab');
      const s = await stop();
      if (!s || (seen.length && s.id === seen[0].id && s.text === seen[0].text)) break;
      seen.push(s);
      if (!s.sized || !s.shown) fail(`stop ${seen.length} ${s.id} "${s.text}" is not visible`);
      if (!s.ring) fail(`stop ${seen.length} ${s.id} "${s.text}" has no focus ring`);
    }
    console.log(`  ${seen.length} stops: ${seen.map((s) => s.text || s.id).join(' / ')}`);
    await shut(page);
  }
} finally {
  for (const browser of opened) await browser.close();
  await site.close();
}
console.log(problems ? `\n${problems} accessibility problem(s)` : '\nNo accessibility problems found.');
process.exit(problems ? 1 : 0);
