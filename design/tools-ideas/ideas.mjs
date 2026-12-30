// Six ways to show the tools on the desk, drawn from above, to pick from. node design/tools-ideas/ideas.mjs
import { readFileSync } from 'node:fs';
import { chromium } from 'playwright-core';
import { channel } from '../../scripts/serve.mjs';
const font = (n, f) => `@font-face{font-family:${n};font-weight:300 700;src:url(data:font/woff2;base64,${readFileSync(`node_modules/${f}`).toString('base64')})}`;
const css = font('G', '@fontsource-variable/space-grotesk/files/space-grotesk-latin-wght-normal.woff2') + font('M', '@fontsource/space-mono/files/space-mono-latin-700-normal.woff2') + `
*{box-sizing:border-box;margin:0}body{width:1800px;background:#0e0f11;color:#ecebe6;font:400 19px/1.4 G;padding:44px}
h1{font:600 40px/1.1 G;margin-bottom:28px}main{display:grid;grid-template-columns:repeat(3,1fr);gap:36px 28px}
svg{display:block;width:100%;border-radius:6px}h2{font:600 25px/1.2 G;margin:16px 0 6px}p{color:#b9b8b3}b{color:#ecebe6;font-weight:600}`;
const NAVY = '#12305c', INK = '#1b1c1f', PAPER = '#ecebe6', GREEN = '#22724a', GREY = '#8d9096';
const built = ['Claude Code', 'Astro', 'React'], langs = ['Python', 'HTML and CSS', 'JavaScript', 'C++', 'Java'], next = 'Pygame';
const all = [...built, ...langs, next];
const t = (s, x, y, size = 14, fill = PAPER, more = '') => `<text x="${x}" y="${y}" font-size="${size}" fill="${fill}" text-anchor="middle" font-family="G" font-weight="600" ${more}>${s}</text>`;
const lines = (s, x, y, size, fill, wide = 9) => { const w = s.length > wide ? s.split(/ (?=and|Code)/) : [s]; return w.map((l, i) => t(l, x, y + (i - (w.length - 1) / 2) * size * 1.12 + size * 0.35, size, fill)).join(''); };
const box = (x, y, w, h, r, fill, more = '') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}" ${more}/>`;
const defs = `<defs><filter id="sh" x="-30%" y="-30%" width="170%" height="180%"><feDropShadow dx="5" dy="9" stdDeviation="7" flood-opacity=".5"/></filter><filter id="s2" x="-30%" y="-30%" width="170%" height="180%"><feDropShadow dx="2" dy="4" stdDeviation="2.5" flood-opacity=".5"/></filter>
<filter id="cloth"><feTurbulence type="fractalNoise" baseFrequency=".9 .5" numOctaves="2"/><feColorMatrix values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 .5 -.14"/><feComposite in2="SourceGraphic" operator="in"/><feBlend in2="SourceGraphic" mode="multiply"/></filter>
<radialGradient id="mat" cx=".3" cy=".15" r="1.1"><stop offset="0" stop-color="#1d4277"/><stop offset="1" stop-color="#0d2143"/></radialGradient>
<linearGradient id="top" x2=".25" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".22"/><stop offset=".5" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".22"/></linearGradient>
<linearGradient id="metal" x2="1"><stop offset="0" stop-color="#6d7076"/><stop offset=".35" stop-color="#e6e7e8"/><stop offset="1" stop-color="#777a80"/></linearGradient>
<linearGradient id="glass" x2=".6" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".5"/><stop offset=".45" stop-color="#cfe2f2" stop-opacity=".16"/><stop offset="1" stop-color="#cfe2f2" stop-opacity=".28"/></linearGradient></defs>`;
const scene = (s) => { let g = ''; for (let i = 24; i < 560; i += 32) g += `<path d="M${i} 0V400M0 ${i}H560" stroke="#fff" stroke-opacity=".05"/>`; return `<svg viewBox="0 0 560 400">${defs}<rect width="560" height="400" fill="url(#mat)"/>${g}${s}</svg>`; };

// ---- 1. Keys, and the clock's own small screen answers.
const oled = (a, b, c) => `<g filter="url(#sh)">${box(396, 118, 132, 132, 6, '#143a78')}${[0, 1, 2, 3].map((i) => `<circle cx="${441 + i * 14}" cy="127" r="3.6" fill="#d9c069"/>`).join('')}${box(404, 142, 116, 74, 3, '#050505')}</g><g font-family="M" font-weight="700" fill="#e9f3ff"><text x="411" y="160" font-size="13">${a}</text><path d="M408 166H516" stroke="#e9f3ff" stroke-width="1.5"/><text x="411" y="184" font-size="13">${b}</text><text x="411" y="203" font-size="13">${c}</text></g>`;
const key = (s, x, y, down) => {
  const c = s === next ? null : built.includes(s) ? GREEN : s === 'JavaScript' ? NAVY : PAPER;
  const w = 100, h = 92, d = down ? 3 : 0;
  if (!c) return `<g>${box(x, y, w, h, 12, '#0b0c0e')}${box(x + 34, y + 30, 32, 32, 4, '#26282c')}<path d="M${x + 50} ${y + 37}v18M${x + 41} ${y + 46}h18" stroke="#8f3b46" stroke-width="7"/>${t(next, x + 50, y + 83, 13, '#a7a9ad')}</g>`;
  return `<g filter="url(#${down ? 's2' : 'sh'})">${box(x, y + d, w, h, 12, c)}${box(x, y + d, w, h, 12, '#000', 'opacity=".28"')}${box(x + 9, y + 4 + d, w - 18, h - 20, 10, c)}${box(x + 9, y + 4 + d, w - 18, h - 20, 10, 'url(#top)')}</g>${lines(s, x + 50, y + 40 + d, 15, c === PAPER ? NAVY : PAPER)}`;
};
const keys = scene(`<g filter="url(#sh)">${box(24, 40, 346, 322, 16, '#26282c')}${box(34, 50, 326, 302, 10, '#131416')}</g>${all.map((s, i) => key(s, 43 + (i % 3) * 105, 57 + Math.floor(i / 3) * 98, s === 'JavaScript')).join('')}
<path d="M370 210C386 210 380 184 397 184" fill="none" stroke="#0b0b0c" stroke-width="6"/>${oled('JAVASCRIPT', 'RONSOLE', 'ABANTE MINDS')}`);

// ---- 2. Cut tape: parts in pockets under a film, the last still sealed.
const tape = (() => {
  const row = (list, y, from) => { let s = `<g filter="url(#sh)">${box(from, y, list.length * 116 + 20, 112, 3, '#d9d6cc')}</g>`; for (let i = 0; i * 29 < list.length * 116; i++) s += `<circle cx="${from + 24 + i * 29}" cy="${y + 14}" r="6.5" fill="#16345f"/>`;
    list.forEach((n, i) => { const x = from + 14 + i * 116; const chip = n !== next; s += box(x, y + 30, 104, 70, 5, '#a9a69c') + box(x + 3, y + 33, 98, 65, 4, '#bdbab0');
      if (chip) { for (let k = 0; k < 6; k++) s += box(x + 18 + k * 12, y + 35, 6, 60, 1, 'url(#metal)'); s += `<g filter="url(#s2)">${box(x + 9, y + 43, 86, 44, 3, INK)}</g><circle cx="${x + 16}" cy="${y + 50}" r="2.6" fill="#55585e"/>${lines(n, x + 52, y + 65, 13.5, PAPER, 11)}`; } else s += t(next, x + 52, y + 71, 15, '#55565a'); });
    return s; };
  return scene(`${row(langs.slice(0, 4), 26, 34)}${row([langs[4], ...built], 146, 34)}${row([next], 266, 34)}<g>${box(38, 288, 128, 88, 2, 'url(#glass)', 'stroke="#fff" stroke-opacity=".5"')}<path d="M60 370L112 292M84 374L132 300" stroke="#fff" stroke-opacity=".35" stroke-width="5"/></g>
  <g filter="url(#s2)">${box(206, 292, 200, 66, 2, PAPER)}</g><text x="218" y="315" font-family="M" font-weight="700" font-size="12" fill="${NAVY}">NEXT</text><text x="218" y="341" font-family="G" font-weight="600" font-size="19" fill="${NAVY}">Not opened yet</text>`);
})();

// ---- 3. A tool roll, with one pocket empty.
const roll = (() => {
  let s = `<g filter="url(#sh)"><rect x="22" y="70" width="516" height="290" rx="8" fill="#a99a7d" filter="url(#cloth)"/></g>`;
  const kinds = ['pen', 'driver', 'knife', 'pen', 'file', 'driver', 'pen', 'file'];
  [...built, ...langs].forEach((n, i) => { const x = 54 + i * 56; const k = kinds[i]; const c = built.includes(n) ? GREEN : [NAVY, '#202226'][i % 2];
    s += `<g filter="url(#s2)">${k === 'pen' ? `<path d="M${x - 9} 78L${x} 50L${x + 9} 78Z" fill="#cbb98f"/><path d="M${x - 3.5} 61L${x} 50L${x + 3.5} 61Z" fill="${INK}"/>${box(x - 9, 77, 18, 150, 2, c)}` : k === 'driver' ? `${box(x - 3.5, 40, 7, 70, 1, 'url(#metal)')}${box(x - 13, 104, 26, 120, 9, c)}` : k === 'knife' ? `<path d="M${x - 8} 96V52L${x + 8} 72V96Z" fill="url(#metal)"/>${box(x - 11, 94, 22, 130, 5, c)}` : `${box(x - 8, 42, 16, 80, 2, '#8d9096')}${box(x - 11, 116, 22, 110, 8, c)}`}</g>`; });
  s += `<rect x="22" y="190" width="516" height="170" rx="6" fill="#94866a" filter="url(#cloth)"/><path d="M22 196H538" stroke="#e8dfc8" stroke-width="2" stroke-dasharray="7 5"/>`;
  for (let i = 0; i <= 9; i++) s += `<path d="M${26 + i * 56} 192V354" stroke="#e8dfc8" stroke-width="1.8" stroke-dasharray="7 5" opacity=".8"/>`;
  [...built, ...langs, next].forEach((n, i) => { const x = 54 + i * 56; s += `<g>${box(x - 14, 212, 28, 126, 2, n === next ? 'none' : PAPER, n === next ? 'stroke="#e8dfc8" stroke-dasharray="5 4" stroke-width="1.6"' : 'filter="url(#s2)"')}<text transform="translate(${x + 5} 275) rotate(-90)" text-anchor="middle" font-family="G" font-weight="600" font-size="15.5" fill="${n === next ? '#f3ecdb' : NAVY}">${n}</text></g>`; });
  return scene(s);
})();

// ---- 4. Small parts drawers, one pulled out.
const drawers = (() => {
  let s = `<g filter="url(#sh)">${box(38, 24, 484, 300, 10, '#22334f')}${box(38, 24, 484, 300, 10, 'url(#top)')}</g>`;
  all.forEach((n, i) => { const x = 50 + (i % 3) * 156, y = 36 + Math.floor(i / 3) * 95, out = n === 'Java' ? 34 : 0; const m = n === next;
    s += box(x, y, 148, 87, 4, '#0b1526');
    s += `<g filter="url(#${out ? 'sh' : 's2'})">${box(x + 3 - out / 8, y + 3 + out, 142 + out / 4, 81, 4, '#7f97b0')}${!m ? Array.from({ length: 9 }, (_, k) => box(x + 14 + (k * 37) % 118, y + 12 + out + (k * 23) % 26, 14, 7, 3, [GREEN, NAVY, '#d9c069', PAPER][k % 4])).join('') : ''}${box(x + 3 - out / 8, y + 3 + out, 142 + out / 4, 81, 4, 'url(#glass)', 'stroke="#fff" stroke-opacity=".4"')}</g>
    ${box(x + 16, y + 47 + out, 116, 27, 2, m ? 'none' : PAPER, m ? 'stroke="#ecebe6" stroke-dasharray="5 4"' : '')}${t(n, x + 74, y + 66 + out, 15, m ? PAPER : NAVY)}`; });
  return scene(s);
})();

// ---- 5. A fan of swatches on one rivet.
const fan = (() => {
  const c = [GREEN, '#2f855a', '#48a075', '#0d2549', NAVY, '#1f4a86', '#3c6aa8', '#6b90c2', null];
  let s = ''; all.forEach((n, i) => { const a = -68 + i * 17; s += `<g transform="rotate(${a} 280 372)"><g filter="url(#s2)">${box(247, 36, 66, 354, 7, PAPER)}${c[i] ? box(252, 41, 56, 214, 4, c[i]) : box(253, 42, 54, 212, 4, 'none', 'stroke="#8d9096" stroke-dasharray="6 5" stroke-width="1.6"')}</g><text transform="translate(${i < 4 ? 274 : 286} 148) rotate(${i < 4 ? 90 : -90})" text-anchor="middle" font-family="G" font-weight="600" font-size="20" fill="${c[i] ? PAPER : '#55565a'}">${n}</text></g>`; });
  return scene(`<g transform="translate(36 40) scale(.87)">${s}<circle cx="280" cy="372" r="11" fill="url(#metal)" filter="url(#s2)"/></g>`);
})();

// ---- 6. A breadboard: each project is wired to what it is made with.
const board = (() => {
  let s = `<g filter="url(#sh)">${box(22, 30, 516, 340, 8, '#e9e7df')}</g>`;
  for (let y = 0; y < 19; y++) for (let x = 0; x < 30; x++) if (y !== 9) s += `<rect x="${41 + x * 16.3}" y="${46 + y * 17}" width="5" height="5" fill="#8b8981"/>`;
  s += box(22, 193, 516, 16, 0, '#cfccc2');
  const tag = (n, x, y, w, col) => `<g filter="url(#s2)">${box(x, y, w, 40, 4, col ?? '#e9e7df', col ? '' : 'stroke="#55565a" stroke-dasharray="5 4" stroke-width="1.8"')}</g>${lines(n, x + w / 2, y + 20, 14, col ? PAPER : '#55565a', 11)}`;
  // who is made with what: src/data/missions.ts
  [['Claude Code', GREEN], ['JavaScript', NAVY], ['Astro', GREEN], ['React', GREEN]].forEach(([n, k], i) => { s += tag(n, 38 + i * 126, 52, 106, k); });
  [['HTML and CSS', NAVY], ['C++', NAVY], ['Java', NAVY], ['Python', NAVY], [next, null]].forEach(([n, k], i) => { s += tag(n, 36 + i * 100, 316, 88, k); });
  const wire = (x1, y1, x2, y2, col, more = '') => { const m = (y1 + y2) / 2, d = `M${x1} ${y1}C${x1} ${m} ${x2} ${m} ${x2} ${y2}`; return `<path d="${d}" fill="none" stroke="#000" stroke-opacity=".25" stroke-width="7" transform="translate(4 6)" ${more}/><path d="${d}" fill="none" stroke="${col}" stroke-width="7" stroke-linecap="round" ${more}/>`; };
  const [A, R, O] = ['#2457c9', '#7341d4', '#1b1c1f'];
  s += wire(76, 92, 80, 196, A) + wire(204, 92, 140, 196, A) + wire(106, 92, 226, 196, R) + wire(232, 92, 260, 196, R) + wire(343, 92, 294, 196, R) + wire(469, 92, 328, 196, R) + wire(380, 316, 430, 246, O) + wire(480, 316, 470, 246, O, 'stroke-dasharray="3 13"');
  [['Abante Minds', 40, A], ['Ronsole', 207, R], ['ORBIT', 374, O]].forEach(([n, x, c]) => { s += `<g filter="url(#sh)">${box(x, 192, 146, 56, 5, c)}</g>${t(n, x + 73, 227, 20)}`; });
  return scene(s);
})();

const cards = [
  ['1. Keys', keys, '<b>Press one and it clicks down; the clock’s small screen says what you made with it.</b> Pygame is a switch with no cap yet.'],
  ['2. Cut tape', tape, 'Each tool is a part in its pocket, the way the ESP32’s parts are sold. <b>Pull the tape through; Pygame is still sealed.</b>'],
  ['3. Tool roll', roll, 'Rolled up on the desk, <b>it rolls open when picked.</b> The last pocket is empty and marked Pygame.'],
  ['4. Parts drawers', drawers, '<b>Pull a drawer open</b> to see what came out of that tool. Pygame’s is empty.'],
  ['5. Swatches', fan, 'A closed deck that <b>fans open.</b> Green for what you build with, blue for languages, a blank for Pygame.'],
  ['6. Wired up', board, '<b>Each project is wired to what it is made with.</b> Pick a project and its wires stand out. The dotted wire is what comes next; the rest have no wire yet.'],
];
const b = await chromium.launch({ channel });
const p = await b.newPage({ viewport: { width: 1800, height: 1240 } });
await p.setContent(`<!doctype html><meta charset="utf-8"><style>${css}</style><h1>Six ways to show the tools</h1><main>${cards.map(([h, s, w]) => `<section>${s}<h2>${h}</h2><p>${w}</p></section>`).join('')}</main>`);
await p.evaluate(() => document.fonts.ready);
await p.screenshot({ path: process.argv[2] ?? 'design/tools-ideas/ideas.png', fullPage: true });
await b.close();
