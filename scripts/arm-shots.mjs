// Stills of the robot arm in the home page's hero (src/components/Hero.astro): one scripted run of the arm and its SIM card, shot at
// each moment. Drives the page through its ?rec hooks (window.__arm), so every frame is deterministic. Uses the system
// Edge, no browser download.
// Usage: npm run build && node scripts/arm-shots.mjs [width] [height] [moment,...]
//   moments: park, track, grab, carry, drop, settle, push, reach. Default: all, at 1440 x 900.
// Writes design/shots/arm/<width>-<moment>.png, prints the card's state at each moment and any console errors.
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';
import { channel, serve } from './serve.mjs';

const width = Number(process.argv[2]) || 1440;
const height = Number(process.argv[3]) || 900;
const want = (process.argv[4] || 'park,track,grab,carry,drop,settle,push,reach').split(',');
const out = fileURLToPath(new URL('../design/shots/arm/', import.meta.url));
mkdirSync(out, { recursive: true });

const { url, close } = await serve();
const browser = await chromium.launch({ channel });
const errors = [];
try {
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1 });
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto(`${url}2026/?rec&motion=still`);
  await page.evaluate(() => document.fonts.ready);
  await page.waitForFunction(() => '__arm' in window);
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
  const arm = (fn, ...args) => page.evaluate(([f, a]) => window.__arm[f](...a), [fn, args]);
  const r1 = (v) => Math.round(v * 10) / 10;
  const say = (moment, s) =>
    console.log(
      `${moment.padEnd(7)} ${s.status.padEnd(8)} card ${r1(s.card.x)},${r1(s.card.y)} ${r1((s.card.a * 180) / Math.PI)}deg` +
        `${s.card.held ? ' held' : ''}  tcp ${r1(s.tcp.x)},${r1(s.tcp.y)}  q ${s.q.map((q) => r1((q * 180) / Math.PI)).join(' ')}`,
    );
  const shoot = async (moment, s) => {
    say(moment, s);
    if (want.includes(moment)) await page.screenshot({ path: `${out}${width}-${moment}.png` });
  };

  let s = await arm('tick', 200);
  const { u, bench } = s;
  console.log(`u ${r1(u)}  bench ${r1(bench)}  j0 ${r1(s.j0.x)},${r1(s.j0.y)}`);
  await shoot('park', s);
  await arm('aim', width * 0.62, height * 0.3);
  await shoot('track', await arm('tick', 2200));
  s = await arm('tick', 0);
  await arm('click', s.card.x, s.card.y);
  await shoot('grab', await arm('tick', 1600));
  await arm('aim', width * 0.45, height * 0.3);
  await shoot('carry', await arm('tick', 2000));
  await arm('click', width * 0.55, height * 0.32);
  await shoot('drop', await arm('tick', 1250));
  await shoot('settle', await arm('tick', 2500));
  // Sweep the claw low along the bench, through where the card lies, to shove it.
  s = await arm('tick', 0);
  await arm('aim', s.card.x - 1.6 * u, bench - 0.3 * u);
  await arm('tick', 1800);
  await arm('aim', s.card.x + 1.4 * u, bench - 0.3 * u);
  await shoot('push', await arm('tick', 700));
  say('pushed', await arm('tick', 2500));
  await arm('reach', 0);
  await shoot('reach', await arm('tick', 2200));
  // How long a frame takes to step and draw, on this machine's software canvas.
  await arm('aim', width * 0.3, height * 0.25);
  const ms = await page.evaluate(() => {
    const t = [];
    for (let i = 0; i < 40; i++) {
      const t0 = performance.now();
      window.__arm.tick(1000 / 60);
      t.push(performance.now() - t0);
    }
    t.sort((a, b) => a - b);
    return { median: t[20], worst: t[39] };
  });
  console.log(`frame step+draw: median ${r1(ms.median)}ms, worst ${r1(ms.worst)}ms`);
} finally {
  await browser.close();
  await close();
}
if (errors.length) console.log(`console errors:\n${[...new Set(errors)].join('\n')}`);
