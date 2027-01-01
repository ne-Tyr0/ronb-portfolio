// Performance budgets on the two built front pages, the bench and the old portfolio (2026/):
//   phone, throttled like Lighthouse mobile (4x CPU, 150ms RTT, 1.6 Mbps): LCP <= 2.5s, CLS <= 0.1, the slowest
//   response to a tap on the old hero (an INP proxy) <= 200ms, landing JS <= 170 KB gzipped there and 280 KB for the
//   bench, which draws in 3D (its drawing and words are up before any of it is in);
//   desktop 1440, unthrottled: LCP, CLS, and the frame rate while the arm follows the pointer (reported, not a gate).
//   Then reduced motion: still mode, nothing animating, screenshotted to design/shots for a look.
// Usage: npm run build && npm run perf         Exits 1 if a budget is missed (timing only warns when CI is set).
//        PERF_DIST=<folder> npm run perf   measures another build instead of dist/, for an A/B.
import { gzipSync } from 'node:zlib';
import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { chromium } from 'playwright-core';
import { serve, channel } from './serve.mjs';

const budget = { lcp: 2500, cls: 0.1, inp: 200 };
const fronts = [
  { name: 'bench', path: '', jsKb: 280 },
  { name: 'old portfolio', path: '2026/', jsKb: 170, arm: true },
];
const SETTLE_MS = 6000; // the logo intro plays on a first visit, and runs slow on a 4x-slowed CPU
const shots = new URL('../design/shots/', import.meta.url);
mkdirSync(shots, { recursive: true });
const shotPath = (name) => new URL(`${name}.png`, shots).pathname.replace(/^\/([A-Za-z]:)/, '$1');

const site = await serve({ base: process.env.BASE ?? '/', ...(process.env.PERF_DIST ? { dir: resolve(process.env.PERF_DIST) + '/' } : {}) });
let missed = 0;
// Timing budgets are soft in CI (a shared runner's speed varies); everything else always gates.
const check = (ok, msg, timing = false) => {
  const soft = timing && process.env.CI;
  if (!ok && !soft) missed++;
  console.log(`  ${ok ? 'ok  ' : soft ? 'warn' : 'MISS'} ${msg}`);
};

// Installed before any page script: the largest paint, layout shifts, and slow input events.
const observe = () => {
  const p = (window.__perf = { lcp: 0, lcpEl: '', cls: 0, shifts: [], events: [] });
  const name = (n) => (n ? `${n.nodeName.toLowerCase()}${n.getAttribute?.('class') ? '.' + n.getAttribute('class').split(' ')[0] : ''}` : '?');
  new PerformanceObserver((l) => {
    for (const e of l.getEntries()) {
      p.lcp = e.startTime;
      p.lcpEl = e.element ? name(e.element) : e.url;
    }
  }).observe({ type: 'largest-contentful-paint', buffered: true });
  new PerformanceObserver((l) => {
    for (const e of l.getEntries()) {
      if (e.hadRecentInput) continue;
      p.cls += e.value; // the plain sum: never below the session-window CLS, so passing it passes CLS
      p.shifts.push(`${e.value.toFixed(3)} ${(e.sources ?? []).map((s) => name(s.node)).join(' ')}`);
    }
  }).observe({ type: 'layout-shift', buffered: true });
  new PerformanceObserver((l) => {
    for (const e of l.getEntries()) p.events.push({ name: e.name, d: e.duration });
  }).observe({ type: 'event', buffered: true, durationThreshold: 16 });
};

async function run({ browser, phone, path }) {
  const context = await browser.newContext({
    viewport: phone ? { width: 390, height: 844 } : { width: 1440, height: 900 },
    deviceScaleFactor: phone ? 2 : 1,
    isMobile: phone,
    hasTouch: phone,
  });
  const page = await context.newPage();
  await page.addInitScript(observe);
  if (phone) {
    const cdp = await context.newCDPSession(page);
    await cdp.send('Network.enable');
    await cdp.send('Network.emulateNetworkConditions', {
      offline: false,
      latency: 150,
      downloadThroughput: (1638.4 * 1024) / 8,
      uploadThroughput: (750 * 1024) / 8,
    });
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  }
  const js = [];
  page.on('response', async (r) => {
    if (r.request().resourceType() !== 'script') return;
    try {
      js.push({ url: r.url(), gz: gzipSync(await r.body()).length });
    } catch {}
  });
  await page.goto(site.url + path, { waitUntil: 'load' });
  await page.waitForTimeout(SETTLE_MS);
  const loaded = await page.evaluate(() => ({ ...window.__perf }));
  return { context, page, loaded, js };
}

const browser = await chromium.launch({ channel });
try {
  for (const { name, path, jsKb, arm } of fronts) {
    console.log(`${name}: phone, throttled`);
    const { context, page, loaded, js } = await run({ browser, phone: true, path });
    const kb = js.reduce((s, f) => s + f.gz, 0) / 1024;
    check(loaded.lcp <= budget.lcp, `LCP ${Math.round(loaded.lcp)}ms (${loaded.lcpEl})`, true);
    check(loaded.cls <= budget.cls, `CLS ${loaded.cls.toFixed(3)}${loaded.shifts.length ? ': ' + loaded.shifts.join(', ') : ''}`);
    check(kb <= jsKb, `JS ${kb.toFixed(1)} KB gzipped in ${js.length} file(s)`);
    if (arm) {
      // A tap on the arm's sheet: the claw goes there and grips. The slowest event is the latency a person feels.
      const sheet = await page.locator('[data-arm-sheet]').boundingBox();
      if (sheet) await page.touchscreen.tap(sheet.x + sheet.width * 0.6, sheet.y + sheet.height * 0.5);
      await page.waitForTimeout(1500);
      const events = await page.evaluate(() => window.__perf.events);
      const inp = Math.max(0, ...events.filter((e) => /pointer|click|key/.test(e.name)).map((e) => e.d));
      check(inp <= budget.inp, `tap on the arm: ${Math.round(inp)}ms to next paint`, true);
    }
    await context.close();

    console.log(`${name}: desktop`);
    const d = await run({ browser, phone: false, path });
    check(d.loaded.lcp <= budget.lcp, `LCP ${Math.round(d.loaded.lcp)}ms (${d.loaded.lcpEl})`, true);
    check(d.loaded.cls <= budget.cls, `CLS ${d.loaded.cls.toFixed(3)}`);
    if (arm) {
      // The pointer sweeps across the sheet for three seconds, so the arm follows it the whole time.
      const sweep = (async () => {
        for (let i = 0; i < 36; i++) await d.page.mouse.move(500 + (i % 12) * 60, 250 + (i % 5) * 60, { steps: 4 });
      })();
      const fps = await d.page.evaluate(
        () =>
          new Promise((resolve) => {
            const t = [];
            const tick = (now) => {
              t.push(now);
              if (now - t[0] < 3000) requestAnimationFrame(tick);
              else {
                const gaps = t.slice(1).map((v, i) => v - t[i]).sort((a, b) => a - b);
                resolve({ avg: (gaps.length * 1000) / (t.at(-1) - t[0]), p95: gaps[Math.floor(gaps.length * 0.95)] });
              }
            };
            requestAnimationFrame(tick);
          }),
      );
      await sweep;
      console.log(`  info frame rate ${fps.avg.toFixed(0)} fps, 95th percentile frame ${fps.p95.toFixed(1)}ms (the arm following the pointer)`);
    } else {
      const ready = await d.page.waitForSelector('[data-stage][data-ready]', { timeout: 30_000 }).then(() => d.page.evaluate(() => Math.round(performance.getEntriesByName('bench first picture')[0]?.startTime ?? 0)), () => 0);
      console.log(`  info ${ready ? `the bench is set up after ${ready}ms` : 'the bench was not set up in time'}`);
    }
    await d.context.close();
  }
} finally {
  await browser.close();
}

const still = await chromium.launch({ channel });
try {
  for (const { name, path, arm } of fronts) {
    console.log(`${name}: reduced motion`);
    const context = await still.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(site.url + path, { waitUntil: 'networkidle' });
    await page.waitForTimeout(2600);
    const s = await page.evaluate(() => ({
      motion: document.documentElement.dataset.motion,
      running: document.getAnimations().filter((a) => a.playState === 'running').map((a) => a.animationName ?? a.constructor.name),
    }));
    check(!errors.length, `no errors${errors.length ? ': ' + errors.join(' | ') : ''}`);
    check(s.motion === 'still', `data-motion is ${s.motion ?? 'unset'}`);
    check(!s.running.length, `nothing animating${s.running.length ? ': ' + s.running.join(', ') : ''}`);
    await page.screenshot({ path: shotPath(arm ? 'fallback-reduced' : 'fallback-reduced-bench') });
    await context.close();
  }
} finally {
  await still.close();
  await site.close();
}
console.log(missed ? `\n${missed} budget(s) missed` : '\nAll budgets met.');
process.exit(missed ? 1 : 0);
