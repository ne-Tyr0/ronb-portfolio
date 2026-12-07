// Hero benchmark on this machine's GPU, at 1x and 2x pixel density. The yardstick for changes to the scene:
// a change must match or beat the numbers recorded in DESIGN.md. Not a CI check (shared runners have no GPU).
//   GPU ms     the scene's own frame, Night, mid-morph and Day: its draw repeated and timed with a readback
//   main ms    main-thread time per frame spent in animation callbacks (median), idle Night and Day
//   idle fps   frame rate and worst frame, idle Night and Day
//   switch     frame rate and worst frame while the morph runs, each way (median of BENCH_RUNS), and the
//              main thread's style recalculation and total task time for one switch
//   density    canvas pixels per CSS pixel once the scene has adapted to this GPU; every other row is
//              measured after that, at the density the scene settled on
// Frame rates need a visible, headed browser; its window opens off screen. BENCH_HEADLESS=1 to skip that.
// Usage: npm run build && npm run bench. BENCH_DIST=<folder> benches another build, for an A/B.
import { resolve } from 'node:path';
import { chromium } from 'playwright-core';
import { serve, channel } from './serve.mjs';

const RUNS = Number(process.env.BENCH_RUNS ?? 3);
const SETTLE_MS = 3500;
const MORPH_MS = 1600; // --dur-morph plus a frame or two

// Installed before page scripts: times every animation callback and lets the bench hold the scene's loop.
const instrument = () => {
  const raw = window.requestAnimationFrame.bind(window);
  const held = [];
  const b = (window.__bench = { cost: [], hold: false, held });
  window.requestAnimationFrame = (cb) => {
    if (b.hold) return held.push(cb), -1;
    return raw((t) => {
      const s = performance.now();
      cb(t);
      b.cost.push(performance.now() - s);
    });
  };
  b.release = () => {
    b.hold = false;
    for (const cb of held.splice(0)) window.requestAnimationFrame(cb);
  };
};

const median = (a) => [...a].sort((x, y) => x - y)[a.length >> 1] ?? 0;

// The scene may step its density down in its first seconds; wait until it has held one value for 6 s.
const settledDensity = async (page) => {
  const read = () => page.evaluate(() => {
    const c = document.querySelector('.hero canvas');
    return c ? Math.round((c.width / c.clientWidth) * 100) / 100 : NaN;
  });
  let d = await read(), since = Date.now();
  for (const end = Date.now() + 30000; Date.now() < end && Date.now() - since < 6000; ) {
    await page.waitForTimeout(500);
    const now = await read();
    if (now !== d) (d = now), (since = Date.now());
  }
  return d;
};

const frames = (page, ms) =>
  page.evaluate(
    (ms) =>
      new Promise((done) => {
        // The bench's own loop goes through the browser's rAF directly, so it is never held or timed.
        const raf = Object.getPrototypeOf(window).requestAnimationFrame?.bind(window) ?? requestAnimationFrame;
        const t = [];
        const tick = (now) => {
          t.push(now);
          if (now - t[0] < ms) raf(tick);
          else {
            const gaps = t.slice(1).map((v, i) => v - t[i]);
            done({ fps: (gaps.length * 1000) / (t.at(-1) - t[0]), worst: Math.max(...gaps) });
          }
        };
        raf(tick);
      }),
    ms,
  );

// Holds the scene's loop, then draws its current frame repeatedly with whatever program, textures and
// uniforms it left bound, and waits for the GPU with a readback.
const gpuMs = (page) =>
  page.evaluate(async () => {
    const c = document.querySelector('.hero canvas');
    if (!c) return NaN;
    const gl = c.getContext('webgl2') ?? c.getContext('webgl');
    window.__bench.hold = true;
    await new Promise((r) => setTimeout(r, 120));
    const px = new Uint8Array(4);
    const sync = () => gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
    const run = (n) => {
      sync();
      const s = performance.now();
      for (let i = 0; i < n; i++) gl.drawArrays(gl.TRIANGLES, 0, 3);
      sync();
      return (performance.now() - s) / n;
    };
    run(5);
    const out = [run(30), run(30), run(30)].sort((a, b) => a - b)[1];
    window.__bench.release();
    return out;
  });

const mainMs = async (page, ms) => {
  await page.evaluate(() => (window.__bench.cost.length = 0));
  const f = await frames(page, ms);
  return { ...f, main: median(await page.evaluate(() => window.__bench.cost)) };
};

async function switchTo(page, cdp, mode) {
  const metric = async () => Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map((m) => [m.name, m.value]));
  const before = await metric();
  const f = frames(page, MORPH_MS);
  await page.locator(`label[data-m="${mode}"]`).first().click();
  const r = await f;
  const after = await metric();
  await page.waitForTimeout(1200);
  return { ...r, style: (after.RecalcStyleDuration - before.RecalcStyleDuration) * 1000, task: (after.TaskDuration - before.TaskDuration) * 1000 };
}

const site = await serve({ base: process.env.BASE ?? '/', ...(process.env.BENCH_DIST ? { dir: resolve(process.env.BENCH_DIST) + '/' } : {}) });
const browser = await chromium.launch({
  channel,
  headless: Boolean(process.env.BENCH_HEADLESS),
  args: ['--window-position=-2400,0', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows', '--disable-background-timer-throttling'],
});
const results = {};
let gpuName = '';
try {
  for (const dpr of [1, 2]) {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: dpr });
    const page = await context.newPage();
    await page.addInitScript(instrument);
    const cdp = await context.newCDPSession(page);
    await cdp.send('Performance.enable');
    await page.goto(`${site.url}?mode=night`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(SETTLE_MS);
    const density = await settledDensity(page);
    gpuName ||= await page.evaluate(() => {
      const g = document.createElement('canvas').getContext('webgl');
      const i = g?.getExtension('WEBGL_debug_renderer_info');
      return g ? String(g.getParameter(i ? i.UNMASKED_RENDERER_WEBGL : g.RENDERER)) : 'no WebGL';
    });
    const r = (results[dpr] = { toDay: [], toNight: [], density, densityEnd: density });
    r.idleNight = await mainMs(page, 2500);
    r.gpuNight = await gpuMs(page);
    for (let i = 0; i < RUNS; i++) {
      r.toDay.push(await switchTo(page, cdp, 'day'));
      if (i === 0) {
        r.idleDay = await mainMs(page, 2500);
        r.gpuDay = await gpuMs(page);
      }
      r.toNight.push(await switchTo(page, cdp, 'night'));
    }
    // Day costs more than Night, so the scene may have stepped again during the runs.
    r.densityEnd = await page.evaluate(() => {
      const c = document.querySelector('.hero canvas');
      return c ? Math.round((c.width / c.clientWidth) * 100) / 100 : NaN;
    });
    // Mid-morph: start a switch, hold the loop halfway, time that frame.
    await page.locator('label[data-m="day"]').first().click();
    await page.waitForTimeout(700);
    r.gpuMorph = await gpuMs(page);
    await context.close();
  }
} finally {
  await browser.close();
  await site.close();
}

const f1 = (n) => (Number.isFinite(n) ? n.toFixed(1) : 'n/a');
const sw = (runs, key) => median(runs.map((x) => x[key]));
const row = (label, fn) => `| ${label} | ${fn(results[1])} | ${fn(results[2])} |`;
console.log(`GPU: ${gpuName}\n`);
console.log('| Hero, 1440 x 900 | 1x | 2x |\n| --- | --- | --- |');
console.log(row('Render density after adapting', (r) => (r.densityEnd === r.density ? `${r.density}x` : `${r.density}x, then ${r.densityEnd}x in Day`)));
console.log(row('GPU ms per frame, Night', (r) => f1(r.gpuNight)));
console.log(row('GPU ms per frame, mid-morph', (r) => f1(r.gpuMorph)));
console.log(row('GPU ms per frame, Day', (r) => f1(r.gpuDay)));
console.log(row('Main-thread ms per frame, Night', (r) => f1(r.idleNight.main)));
console.log(row('Main-thread ms per frame, Day', (r) => f1(r.idleDay.main)));
console.log(row('Idle fps (worst frame ms), Night', (r) => `${f1(r.idleNight.fps)} (${f1(r.idleNight.worst)})`));
console.log(row('Idle fps (worst frame ms), Day', (r) => `${f1(r.idleDay.fps)} (${f1(r.idleDay.worst)})`));
console.log(row('Switch fps (worst ms), to Day', (r) => `${f1(sw(r.toDay, 'fps'))} (${f1(sw(r.toDay, 'worst'))})`));
console.log(row('Switch fps (worst ms), to Night', (r) => `${f1(sw(r.toNight, 'fps'))} (${f1(sw(r.toNight, 'worst'))})`));
console.log(row('Style recalc ms per switch', (r) => f1(sw([...r.toDay, ...r.toNight], 'style'))));
console.log(row('Main-thread task ms per switch', (r) => f1(sw([...r.toDay, ...r.toNight], 'task'))));
