// Films the tour the Lab's console plays (DESIGN.md "A console for Ronsole"): Ronsole's own home page, its cartridges
// pointed at and its lamp switched, with no gameplay. Run it again when Ronsole changes. Writes public/film/ronsole.mp4, and its first frame for reduced motion.
// With --window it films the same page as the laptop on the bench shows it (DESIGN.md "Windows, and a real recording"): the
// whole of it, as wide as that window, with a pointer to see. Writes public/film/ronsole-site.mp4 and its first frame.
// Usage: node scripts/ronsole-tour.mjs [--window]
import { writeFileSync } from 'node:fs';
import { chromium } from 'playwright-core';
import { channel } from './serve.mjs';

const SITE = 'https://ne-tyr0.github.io/ronsole/';
const out = new URL('../public/film/', import.meta.url);
const whole = process.argv.includes('--window');
/** The page's size, and the film's. */
const [[PW, PH], [W, H]] = whole ? [[1360, 666], [1280, 626]] : [[800, 600], [640, 480]];
const b = await chromium.launch({ channel });
const p = await b.newPage({ viewport: { width: PW, height: PH }, colorScheme: 'dark' });
// The cartridges play gameplay on their labels when pointed at: not here.
await p.route('**/*.webm', (r) => r.abort());
await p.goto(SITE, { waitUntil: 'load' });
await p.addStyleTag({ content: 'html { scrollbar-width: none }' });
await p.waitForTimeout(1500);
// Nothing else shows where the pointer is in a film.
if (whole) await p.evaluate(() => {
  const o = document.createElement('div');
  o.style.cssText = 'position:fixed;left:0;top:0;z-index:99;pointer-events:none;will-change:transform';
  o.innerHTML = '<svg width="24" height="32" viewBox="0 0 24 32"><path d="M2 1.5v23l5.6-5.2 3.8 8.9 4.2-1.8-3.8-8.7 7.7-.6z" fill="#fff" stroke="#111" stroke-width="1.6" stroke-linejoin="round"/></svg>';
  document.body.append(o);
  addEventListener('mousemove', (e) => (o.style.transform = `translate(${e.clientX - 2}px, ${e.clientY - 1}px)`), true);
});

const cdp = await p.context().newCDPSession(p);
const frames = [];
cdp.on('Page.screencastFrame', (f) => {
  const t = f.metadata.timestamp * 1000;
  if (!frames.length || t - frames.at(-1).t > 30) frames.push({ t, d: f.data });
  void cdp.send('Page.screencastFrameAck', { sessionId: f.sessionId });
});
/** The pointer goes there at an even, unhurried pace. */
let at = [PW / 2, PH - 8];
const go = async (x, y, ms = 420) => {
  const [a, b] = at;
  const n = Math.round(ms / 16);
  for (let i = 1; i <= n; i++) {
    const k = i / n;
    const e = k < 0.5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2;
    await p.mouse.move(a + (x - a) * e, b + (y - b) * e);
    await p.waitForTimeout(16);
  }
  at = [x, y];
};
const mid = async (l) => {
  const r = await l.boundingBox();
  return [r.x + r.width / 2, r.y + r.height / 2];
};
// Where the camera looks: from when, at what, how close. The console's screen is small, so it goes in on each cartridge.
const looks = [{ t: 0, x: PW / 2, y: PH / 2, z: 1 }];
const look = (x, y, z) => whole || looks.push({ t: Date.now(), x, y, z });
const wide = () => look(PW / 2, PH / 2, 1);
const carts = p.locator('.game .cart');
const lamp = p.locator('button.lights');

await p.mouse.move(...at);
await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 92, everyNthFrame: 1 });
await p.waitForTimeout(500);
// Each cartridge comes alive in turn.
for (let i = 0; i < (await carts.count()); i++) {
  const [x, y] = await mid(carts.nth(i));
  look(x, y + 24, 1.9);
  await go(x, y);
  await p.waitForTimeout(900);
}
// The lamp's cord: lights on, two cartridges by day, lights off again.
wide();
await go(...(await mid(lamp)), 600);
await p.mouse.down();
await p.mouse.up();
await p.waitForTimeout(700);
for (const i of [2, 0]) {
  const [x, y] = await mid(carts.nth(i));
  look(x, y + 24, 1.9);
  await go(x, y, 500);
  await p.waitForTimeout(700);
}
wide();
await go(...(await mid(lamp)), 700);
await p.mouse.down();
await p.mouse.up();
await p.waitForTimeout(500);
await go(PW / 2, PH - 8, 500);
await p.waitForTimeout(500);
await cdp.send('Page.stopScreencast');
await p.close();

// Packed by the browser itself, at the pace it was filmed.
const q = await b.newPage();
await q.evaluate(() => void (window.film = []));
for (let i = 0; i < frames.length; i += 40)
  await q.evaluate(async (some) => {
    for (const f of some) window.film.push({ t: f.t, b: await (await fetch(`data:image/jpeg;base64,${f.d}`)).blob() });
  }, frames.slice(i, i + 40));
const made = await q.evaluate(async ([looks, PW, PH, W, H, rate]) => {
  const c = Object.assign(document.createElement('canvas'), { width: W, height: H });
  const g = c.getContext('2d');
  g.imageSmoothingQuality = 'high';
  /** What the camera has in view then, in the frame's px: eased from the look before, and never past an edge. */
  let from0 = looks[0];
  let now = looks[0];
  let n = 0;
  const eye = (t, wide) => {
    while (looks[n + 1] && looks[n + 1].t <= t) {
      from0 = now;
      n++;
    }
    const k = n ? Math.min(1, (t - looks[n].t) / 750) : 1;
    const e = k < 0.5 ? 4 * k ** 3 : 1 - (-2 * k + 2) ** 3 / 2;
    now = Object.fromEntries(['x', 'y', 'z'].map((a) => [a, from0[a] + (looks[n][a] - from0[a]) * e]));
    const s = wide / PW;
    const [w, h] = [PW / now.z, PH / now.z];
    return { x: Math.max(0, Math.min(PW - w, now.x - w / 2)) * s, y: Math.max(0, Math.min(PH - h, now.y - h / 2)) * s, w: w * s };
  };
  // A few frames ahead are opened, and let go once shown: all of them at once are too much for a small computer.
  const open = (i) => (window.film[i] ? (window.film[i].i ??= createImageBitmap(window.film[i].b)) : undefined);
  const draw = async (i) => {
    for (let k = 1; k <= 8; k++) void open(i + k);
    const m = await open(i);
    const c = eye(window.film[i].t, m.width);
    g.drawImage(m, c.x, c.y, c.w, (c.w * PH) / PW, 0, 0, W, H);
    if (i) m.close();
  };
  const text = async (blob) => new Uint8Array(await blob.arrayBuffer()).reduce((s, v) => s + String.fromCharCode(v), '');
  await draw(0);
  const still = await new Promise((done) => c.toBlob(done, 'image/webp', 0.8));
  const m = new MediaRecorder(c.captureStream(30), { mimeType: 'video/mp4;codecs=avc1.4D401F', videoBitsPerSecond: rate });
  const bits = [];
  m.ondataavailable = (e) => bits.push(e.data);
  const from = window.film[0].t;
  const end = window.film.at(-1).t - from;
  let k = 0;
  m.start();
  const t0 = performance.now();
  await new Promise((done) => {
    let shown = 0;
    const step = async () => {
      const t = performance.now() - t0;
      while (k < window.film.length - 1 && window.film[k + 1].t - from <= t) k++;
      if (k !== shown) await draw((shown = k));
      if (t < end) requestAnimationFrame(step);
      else done();
    };
    step();
  });
  m.stop();
  await new Promise((done) => (m.onstop = done));
  return { film: btoa(await text(new Blob(bits))), still: btoa(await text(still)) };
}, [looks, PW, PH, W, H, whole ? 1100000 : 800000]);
await b.close();
for (const [name, data] of [[`${whole ? 'ronsole-site' : 'ronsole'}.mp4`, made.film], [`${whole ? 'ronsole-site' : 'ronsole'}.webp`, made.still]]) {
  const file = Buffer.from(data, 'base64');
  writeFileSync(new URL(name, out), file);
  console.log(name, `${Math.round(file.length / 1024)} KB`);
}
