// Pictures of the bench as it is now, all on one sheet, for looking at while something on it is being made.
//   node scripts/bench-look.mjs out.png [WxH] shot ...      (after npm run build)
// A shot is a thing to open or pick (laptop, console, phone ...), or "home", or a view: @x,y,z,d,down,side, or ~thing to point at it, ~ to point at nothing, or +2 for two posts on, or !flip() for the bench's own `flip`. After a colon, how
// many seconds to wait. LIVE=1 looks at it under the live site's own address, for what may only be shown there (the blog in the
// laptop); ADDR=http://localhost:4399 at a dev server that is already up, so no build is needed; DO is run in the page before the last picture.  "laptop:5" is the laptop, five seconds on.
import { chromium } from 'playwright-core';
import sharp from 'sharp';
import { channel, serve } from './serve.mjs';

const [out, ...rest] = process.argv.slice(2);
const [w, h] = /^\d+x\d+$/.test(rest[0]) ? rest.shift().split('x').map(Number) : [1280, 800];
const local = process.env.ADDR ? { url: process.env.ADDR, close: async () => {} } : await serve();
const { close } = local;
const live = 'https://ne-tyr0.github.io';
const url = process.env.LIVE ? `${live}/` : local.url;
const b = await chromium.launch({ channel, args: ['--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: w, height: h } });
if (process.env.LIVE) await p.route(`${live}/**`, async (r) => {
  const { pathname, search } = new URL(r.request().url());
  const response = await r.fetch({ url: `${local.url.replace(/\/$/, '')}${pathname}${search}` });
  // What is not of this site, Ronsole's say, is the live one.
  await (response.status() === 404 ? r.continue() : r.fulfill({ response }));
});
const bad = [];
p.on('pageerror', (e) => bad.push(e.message));
p.on('console', (m) => m.type() === 'error' && bad.push(m.text()));
await p.goto(`${url.replace(/\/$/, '')}/drafts/bench/?rec${process.env.Q ? `&${process.env.Q}` : ''}`);
await Promise.race([p.waitForFunction(() => window.__bench, null, { timeout: 80_000 }).catch(() => { console.log('it never got up:', ...bad); process.exit(1); }), p.waitForEvent('pageerror', { timeout: 0 }).then((e) => { console.log(e.stack.slice(0, 600)); process.exit(1); })]);
await p.waitForTimeout(6500);
const all = [];
for (const shot of rest) {
  const [what, wait = '3.5'] = shot.split(':');
  if (what[0] === '~') await p.mouse.move(...(what[1] ? await p.evaluate((k) => window.__bench.at(k), what.slice(1)) : [2, 2]), { steps: 4 });
  else await p.evaluate((what) => {
    const t = window.__bench;
    if (what[0] === '!') return void new Function('b', `b.${what.slice(1)}`)(t.api);
    if (what[0] === '+') { for (let i = 0; i < Number(what); i++) t.api.next(1); return; }
    if (what[0] !== '@') return what === 'home' ? t.api.home() : t.api.pick(what);
    const [x, y, z, d, down, side] = what.slice(1).split(',').map(Number);
    t.orbit.minDistance = 1;
    t.put({ at: [x, y, z], d, down, side });
  }, what);
  await p.waitForTimeout(Number(wait) * 1000);
  if (process.env.DO && all.length === rest.length - 1) {
    await p.evaluate(process.env.DO);
    await p.waitForTimeout(4000);
  }
  if (process.env.SAY) console.log(shot, await p.evaluate(process.env.SAY));
  all.push(await p.screenshot());
}
await b.close();
await close();
const across = Math.min(all.length, w > h ? 2 : 4);
await sharp({ create: { width: across * w, height: Math.ceil(all.length / across) * h, channels: 3, background: '#000' } })
  .composite(all.map((input, i) => ({ input, left: (i % across) * w, top: Math.floor(i / across) * h }))).png().toFile(out);
if (bad.length) console.log([...new Set(bad)].slice(0, 6).join('\n'));
console.log(`${all.length} pictures: ${out}`);
