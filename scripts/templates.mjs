// A template for each print on the bench that can be the owner's own: design/templates/png (to lay under a drawing in Canva,
// Figma or a drawing app) and design/templates/pdf (A4, to draw on by hand), and the list of them in its README.
//   node scripts/templates.mjs [part of a name]
// Sizes are what the code draws now ("base"), given larger ("by") where that is small. Guides are light blue, so that they can be
// taken out of a photograph of a sheet. Change a print's size in the code, and change it here. design/templates/now is what was on
// each thing on 2026-12-30, before anything of the owner's: taken once from the page, shown on a sheet's second page and in the list.
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { chromium } from 'playwright-core';
import { channel } from './serve.mjs';
import { LAYOUTS, MATS, THINGS } from '../src/scripts/bench3d/layout.js';

const OUT = 'design/templates';
const CM = 5; // one unit of the bench
const only = process.argv[2];

/** What lies on the mat, drawn on it: [x, y, w, h, words, turn] in the print's own dots. */
const lying = (which, W, H) => {
  const [m, l] = [MATS[which], LAYOUTS[which]];
  const at = (x, z, w, d, name, turn = 0) => [((x - w / 2 - m.x) / m.w + 0.5) * W, ((z - d / 2 - m.z) / m.h + 0.5) * H, (w / m.w) * W, (d / m.h) * H, name, -turn];
  return [
    ...l.stay.filter((s) => s.kind !== 'phone').map((s) => at(s.x, s.z, THINGS[s.kind].size[0], THINGS[s.kind].size[2], s.kind === 'card' ? 'pass' : s.kind, s.turn)),
    ...l.loose.map((s) => at(s.x, s.z, s.kind === 'jar' ? 0.75 : 2.1, s.kind === 'jar' ? 0.75 : 2.1, s.kind)),
    ...l.keeps.map((s) => at(s.x, s.z, 2.1, 3, s.kind, s.turn)),
    at(l.kit.box[0], l.kit.box[1], 3.4, 2.4, 'ESP32 box', l.kit.box[2]),
    at(l.kit.board[0], l.kit.board[1], 1.6, 0.9, 'board', l.kit.board[2]),
  ];
};
const photo = [52, 146, 330, 410, 'your picture (template 04)'];
const paper = (n, name, also) => ({ id: `${n}-paper-${name.toLowerCase().replaceAll(' ', '-')}`, name: `Paper: ${name}`, base: [1120, 1449], by: 2, unit: [2.55, 3.3], code: 'folder.ts, sheets',
  zones: [[716, 0, 404, 206, 'all that shows while the folder is shut: put the title here']], note: also });

/** name, base size in dots, by how much larger the template is, real size in units, where it is drawn, what covers it. */
const items = [
  { id: '01-sling', name: 'ID sling', base: [944, 64], by: 4, unit: [2.8, 0.19], code: 'sling.ts', note: 'One stretch of the strap. It repeats three times round the loop, so the left end must run on into the right end. The strap is under 1 cm wide: large plain letters only.' },
  { id: '02-pass-front', name: 'ID card, front', base: [1000, 1371], by: 2, unit: [1.43, 1.96], code: 'things.ts, card', zones: [photo], note: 'The hole for the clip is in the plastic above the card, so nothing is cut out of it.' },
  { id: '03-pass-back', name: 'ID card, back', base: [1000, 1371], by: 2, unit: [1.43, 1.96], code: 'not made yet', note: 'Not seen today. When yours arrives I make the card turn over.' },
  { id: '04-avatar', name: 'ID picture (drawing or avatar)', base: [330, 410], by: 4, unit: [0.472, 0.586], code: 'things.ts, card; folder.ts, file', note: 'Used on the ID card and on the personal file. Head and shoulders, the face in the upper half. Fill the whole box with a background.' },
  { id: '05-nameplate', name: 'Desk nameplate', base: [1680, 786], by: 2, unit: [2.33, 1.09], code: 'others.ts, plate', zones: [[0, 0, 130, 130, 'screw'], [1550, 0, 130, 130, 'screw'], [0, 656, 130, 130, 'screw'], [1550, 656, 130, 130, 'screw']], note: 'It is engraved: draw in one colour only, black on white. I turn it into cut white lines on the black plate. Nothing thinner than 6 dots.' },
  { id: '06-folder-cover', name: 'Portfolio folder, front', base: [1792, 1024], by: 2, unit: [5.6, 3.2], code: 'folder.ts, cover', zones: [[397, 103, 326, 179, 'the RON tag (12) is sewn on here'], [1232, 13, 416, 294, 'the START HERE slip (11) is clipped here']], note: 'Keep the title in the lower half. The two small things can also move or go.' },
  { id: '07-folder-inside', name: 'Portfolio folder, inside', base: [1792, 1184], by: 2, unit: [5.6, 3.7], code: 'folder.ts, inner', note: 'Plain card today. The same picture is used for both inner sides, and the papers cover most of it. A quiet pattern or notes in the margins work best.' },
  { id: '08-folder-back', name: 'Portfolio folder, back', base: [1792, 1184], by: 2, unit: [5.6, 3.7], code: 'not made yet', note: 'Never seen today: it lies face down. Only worth making if you want the folder to turn over.' },
  { id: '09-drawing-set', name: 'Drawing set, front (the other portfolio)', base: [1792, 1024], by: 2, unit: [5.6, 3.2], code: 'others.ts, title', note: 'Nothing is pinned on this one: all of it shows.' },
  paper('10a', 'Personal file', 'Your picture (04) can be part of this drawing or be put in by me.'),
  paper('10b', 'Projects', 'Room for two projects. The words are in words.md: change them there if you only want a new background.'),
  paper('10c', 'Skills', ''),
  paper('10d', 'Learning', ''),
  { id: '11-start-here', name: 'START HERE slip', base: [520, 368], by: 3, unit: [1.3, 0.92], code: 'folder.ts, slip', zones: [[190, 0, 140, 130, 'paper clip']], note: 'Good first one to write by hand.' },
  { id: '12-folder-tag', name: 'RON tag on the folder', base: [520, 286], by: 3, unit: [1.02, 0.56], code: 'folder.ts, tag', note: 'It is sewn cloth, with stitches near the edge: leave the outer 24 dots plain.' },
  { id: '13-tools-list', name: 'Tools list', base: [900, 1800], by: 2, unit: [1.95, 3.9], code: 'handset.ts, list', zones: [[172, 362, 593, 1214, 'the phone lies here until it is picked up']], note: 'Only the edge shows at first; all of it shows once the phone moves off.' },
  { id: '14-pinout', name: 'Pinout chart (the other tools)', base: [1000, 2000], by: 2, unit: [1.95, 3.9], code: 'others.ts, chart', zones: [[191, 402, 659, 1349, 'the phone lies here until it is picked up'], [408, 410, 184, 1230, 'the board is drawn here now']], note: 'Tools go left and right of the board, one to a pin.' },
  { id: '15-phone-wallpaper', name: 'Phone wallpaper', base: [1080, 2340], by: 1, unit: [1.152, 2.497], code: 'assets/bench/wall-back.webp', zones: [[314, 0, 452, 96, 'notch'], [200, 143, 680, 127, 'date'], [130, 330, 820, 520, 'clock'], ...[0, 1, 2, 3].map((i) => [36, 1338 + i * 204, 1008, 190, 'link']), [78, 2160, 132, 132, 'torch'], [870, 2160, 132, 132, 'camera']], note: 'The free part is between the clock and the links. The links are see-through white, so dark or strong colours still show behind them.' },
  { id: '16-phone-wallpaper-front', name: 'Phone wallpaper, what stands in front of the clock', base: [1080, 2340], by: 1, unit: [1.152, 2.497], code: 'assets/bench/wall-front.webp', zones: [[130, 330, 820, 520, 'clock'], [0, 720, 1080, 1620, 'what is drawn in this box may stand in front of the clock']], note: 'Optional. A see-through PNG of one part of the wallpaper (a head, a peak), in the same place as on 15.' },
  { id: '17-phone-icons', name: 'Phone icon', base: [512, 512], by: 1, unit: [0.129, 0.129], round: 0.24, code: 'handset.ts, signs', note: 'One each for GitHub, Instagram, LinkedIn and Say hello: make four. Fill the square, the corners are cut for you. For the three companies, keep their own mark.' },
  { id: '18-laptop-wallpaper', name: 'Laptop wallpaper', base: [1280, 800], by: 2, unit: [6.89, 4.31], code: 'desktop.ts, wall', zones: [[10, 14, 84, 360, 'icons'], [0, 752, 1280, 48, 'taskbar']], note: 'A photo or a drawing. Windows open in the middle.' },
  { id: '19-laptop-icons', name: 'Laptop icon', base: [512, 512], by: 1, unit: [0.25, 0.25], round: 0.22, code: 'Desktop.astro', note: 'One each for Ronsole, ORBIT, Abante Minds and Ron Archive: make four. They are shown as small as 16 dots, so one simple shape each.' },
  { id: '20-lid-stickers', name: 'Laptop lid, all the stickers together', base: [2048, 1411], by: 2, unit: [7.17, 4.94], code: 'laptop.ts, stickers', zones: [[1538, 1190, 510, 221, 'the folder lies over this corner']], note: 'See-through PNG, stickers only: the dark lid shows between them. Use this to place them; send single stickers on 21 if you would rather have me place them.' },
  { id: '21-sticker', name: 'One sticker', base: [1024, 1024], by: 1, unit: [1.4, 1.4], code: 'laptop.ts, stickers; things.ts', note: 'Any shape, see-through around it. Leave out the white border, I add it. For the laptop or the handheld. Use it as often as you like.' },
  { id: '22-journal-cover', name: 'Journal cover', base: [900, 1295], by: 2, unit: [2.05, 2.95], code: 'journal.ts, cover', zones: [[182, 169, 509, 316, 'label (23)'], [600, 540, 300, 170, 'strap, about here'], [200, 760, 500, 170, 'stamp stands about here']], note: 'Brown leather today. The spine is at the left. The pages come from your blog by themselves.' },
  { id: '23-journal-label', name: 'Journal label', base: [1160, 720], by: 1, unit: [1.16, 0.72], code: 'journal.ts, label', note: '' },
  { id: '24-jar-label', name: 'Bead jar label', base: [760, 286], by: 2, unit: [0.7176, 0.27], code: 'jars.ts', note: 'Two of them, 2025 and 2026. It goes round the jar: keep the words in the middle half.' },
  { id: '25-cartridge', name: 'Handheld, cartridge label', base: [560, 160], by: 2, unit: [0.7, 0.2], code: 'things.ts', note: 'White on purple today.' },
  { id: '26-dial', name: 'Handheld, cap of the dial', base: [320, 320], by: 3, unit: [0.47, 0.47], circle: true, code: 'things.ts', note: 'It turns, so it should look right at any angle.' },
  { id: '27-makers-plate', name: "Handheld, maker's name", base: [480, 96], by: 2, unit: [0.6, 0.12], code: 'things.ts', note: 'One colour, see-through around it.' },
  { id: '28-coaster', name: 'Coaster', base: [640, 640], by: 2, unit: [2.1, 2.1], circle: true, code: 'desk.ts, matcha', zones: [[90, 90, 460, 460, 'under the glass', 0, 'circle']], note: 'Plain wood today: only the rim shows round the glass.' },
  { id: '29-esp32-box', name: 'ESP32 box, lid', base: [1024, 723], by: 2, unit: [3.4, 2.4], code: 'clock.ts', zones: [[600, 60, 330, 330, 'the cube stands about here']], note: '' },
  { id: '30-small-screen', name: 'Clock, small screen', base: [1280, 640], by: 1, unit: [0.44, 0.22], grid: [128, 64], code: 'clock.ts', note: 'The real screen has 128 by 64 dots, on or off, no greys: one square here is one dot. Draw a picture or a layout; the time itself stays live. Say what ORBITALIS should read.' },
  { id: '31-mat-wide', name: 'Desk mat, on a computer', base: [3072, 2171], by: 1, unit: [15, 10.6], code: 'room.ts', zones: lying('wide', 3072, 2171), quiet: true, note: 'The shapes are what lies on it. It is by far the largest thing on the page: keep it calm.' },
  { id: '32-mat-tall', name: 'Desk mat, on a phone', base: [2048, 3517], by: 1, unit: [9.9, 17], code: 'room.ts', zones: lying('tall', 2048, 3517), quiet: true, note: 'The same mat for upright screens. I can cut this from 31 if the pattern is the same all over.' },
  { id: '33-mark', name: 'Your mark (favicon, header, sticker)', base: [1024, 1024], by: 1, unit: null, code: 'assets/ron-mark.svg, public/favicon.svg', note: 'One colour, one shape, best as an SVG. It must still read at 16 dots.' },
  { id: '34-share-picture', name: 'Picture shown when the link is shared', base: [1200, 630], by: 1, unit: null, code: 'public/og.jpg', zones: [[0, 0, 1200, 60, 'some apps cut this off'], [0, 570, 1200, 60, 'some apps cut this off']], note: '' },
];

for (const { id, base, unit } of items) if (unit && Math.abs(base[0] / base[1] / (unit[0] / unit[1]) - 1) > 0.02) console.log(`${id}: its dots and its size have different shapes`);

// ---- Drawing them.
const LINE = '#58b0e3', WORD = '#2f86bd', FILL = '#e4f3fc';
const face = (family, file) => `@font-face{font-family:${family};font-weight:300 700;src:url(data:font/woff2;base64,${readFileSync(`node_modules/${file}`).toString('base64')})}`;
const css = `${face('G', '@fontsource-variable/space-grotesk/files/space-grotesk-latin-wght-normal.woff2')}${face('M', '@fontsource/space-mono/files/space-mono-latin-400-normal.woff2')}
*{box-sizing:border-box;margin:0}body{font:400 9.5pt/1.4 G;color:#1b1b1b;background:#fff}svg{display:block}`;
const esc = (s) => String(s).replaceAll('&', '&amp;').replaceAll('<', '&lt;');
/** Words broken to fit a box, in its middle. */
const words = (s, x, y, w, h, size) => {
  size = Math.min(size, h / 2.2, w / 3.6);
  const fits = Math.max(4, Math.floor(w / (size * 0.56)));
  const lines = s.split(' ').reduce((all, t) => ((all.at(-1) + ' ' + t).trim().length <= fits ? all.push((all.pop() + ' ' + t).trim()) : all.push(t), all), ['']).filter(Boolean);
  while (lines.length * size * 1.2 > h && size > 4) size *= 0.9;
  return lines.map((l, i) => `<text x="${x + w / 2}" y="${y + h / 2 + (i - (lines.length - 1) / 2) * size * 1.2 + size * 0.35}" font-size="${size}">${esc(l)}</text>`).join('');
};
function art(t, sheet) {
  const [W, H] = t.base;
  const f = Math.min(Math.sqrt(W * H) / 42, H / 4);
  const s = Math.max(1, f / 14);
  const safe = Math.min(W, H) * 0.045;
  const edge = (i, more) => t.circle ? `<circle cx="${W / 2}" cy="${H / 2}" r="${W / 2 - i}" ${more}/>` : `<rect x="${i}" y="${i}" width="${W - 2 * i}" height="${H - 2 * i}" rx="${t.round ? t.round * W - i : 0}" ${more}/>`;
  const zones = (t.zones ?? []).map(([x, y, w, h, name, turn = 0, circle]) => `<g transform="rotate(${turn} ${x + w / 2} ${y + h / 2})">${circle ? `<circle cx="${x + w / 2}" cy="${y + h / 2}" r="${w / 2}" fill="url(#h)" stroke="${LINE}" stroke-width="${s}"/>` : `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="url(#h)" stroke="${LINE}" stroke-width="${s}"/>`}${words(name, x, y, w, h, f * 0.8)}</g>`).join('');
  let grid = '';
  if (t.grid) for (let i = 0; i <= t.grid[0]; i++) { const q = (i * W) / t.grid[0]; grid += `<path d="M${q} 0V${H}${i <= t.grid[1] ? `M0 ${q}H${W}` : ''}" stroke="${LINE}" stroke-width="${i % 8 ? 0.4 : 1.2}"/>`; }
  // On a sheet the name is beside the drawing; on a picture it can only be in it.
  const name = sheet || t.quiet ? '' : `${t.name}, ${W * t.by} x ${H * t.by}`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="100%" height="100%" font-family="G" text-anchor="middle" fill="${WORD}">
<defs><pattern id="h" width="${f}" height="${f}" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="${f}" height="${f}" fill="${FILL}"/><rect width="${f * 0.12}" height="${f}" fill="#c6e5f7"/></pattern></defs>
${grid}${zones}${edge(s, `fill="none" stroke="${LINE}" stroke-width="${2 * s}"`)}${edge(safe, `fill="none" stroke="${LINE}" stroke-width="${s}" stroke-dasharray="${6 * s} ${5 * s}"`)}
${name ? words(name, W * 0.1, H - Math.max(safe * 2, f * 2.4) - f, W * 0.8, f * 2.6, f * 0.8) : ''}</svg>`;
}
const cm = (u) => (u * CM).toFixed(1).replace('.0', '');
const real = (t) => (t.unit ? `${cm(t.unit[0])} x ${cm(t.unit[1])} cm` : '');
/** Black corners just outside the drawing: by them a photograph of the sheet is made straight. */
const corners = (x, y, w, h) => [[x - 6, y - 6], [x + w + 1, y - 6], [x - 6, y + h + 1], [x + w + 1, y + h + 1]].map(([l, t]) => `<i style="position:absolute;left:${l}mm;top:${t}mm;width:5mm;height:5mm;background:#000"></i>`).join('');
const page = (PW, PH, title, right, body, foot) => `<section style="position:relative;width:${PW}mm;height:${PH}mm;overflow:hidden;break-after:page">
<header style="position:absolute;left:12mm;right:12mm;top:9mm;display:flex;justify-content:space-between;align-items:baseline"><b style="font:600 15pt G">${esc(title)}</b><span style="font:400 8pt M">${esc(right)}</span></header>
${body}<footer style="position:absolute;left:12mm;right:12mm;bottom:8mm;font-size:8.5pt">${foot}</footer></section>`;
const HOW = 'Photograph the sheet from straight above in daylight, with all four black corners in the picture. The blue lines are taken out, so do not draw in light blue.';
function sheet(t) {
  const [W, H] = t.base;
  const [PW, PH] = W > H ? [297, 210] : [210, 297];
  const [room, tall] = [PW - 40, PH - 74];
  const k = Math.min(room / W, tall / H);
  const [w, h] = [W * k, H * k];
  const [x, y] = [(PW - w) / 2, 28 + (tall - h) / 2];
  const times = t.unit ? w / (t.unit[0] * CM * 10) : 0;
  const right = [real(t) && `real ${real(t)}`, times && `drawn ${times.toFixed(1)} times that`].filter(Boolean).join(', ');
  return page(PW, PH, `${t.id.split('-')[0]}  ${t.name}`, right, `<div style="position:absolute;left:${x}mm;top:${y}mm;width:${w}mm;height:${h}mm">${art(t, true)}</div>${corners(x, y, w, h)}`,
    `${esc(t.note)} Keep words inside the dashed line; colour may run over the outer one. ${t.zones ? 'Hatched: covered, or used by something. ' : ''}${HOW}`);
}

/** What is on it now: its pictures, by the template's name, and after two dashes which one of several. */
const had = readdirSync(`${OUT}/now`);
const now = (t) => had.filter((f) => f.startsWith(`${t.id}.`) || f.startsWith(`${t.id}--`));
function before(t) {
  const all = now(t);
  if (!all.length) return '';
  const [W, H] = t.base;
  const [PW, PH] = W > H ? [297, 210] : [210, 297];
  const cols = all.length < 2 ? 1 : W > H * 1.8 ? 1 : 2;
  const rows = Math.ceil(all.length / cols);
  const [w, h] = [(PW - 24 - (cols - 1) * 8) / cols, (PH - 60 - (rows - 1) * 8) / rows];
  const pics = all.map((f) => {
    const which = f.match(/--(.+)\./)?.[1].replaceAll('-', ' ');
    // On grey where it is see-through: some of it is white.
    return `<figure style="height:${h}mm;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2mm;min-height:0"><img src="data:image/${f.endsWith('png') ? 'png' : 'jpeg'};base64,${readFileSync(`${OUT}/now/${f}`).toString('base64')}" style="max-width:${w}mm;max-height:${h - 7}mm;min-height:0;${f.endsWith('png') ? 'background:#9a9a9a;' : ''}">${which ? `<figcaption>${esc(which)}</figcaption>` : ''}</figure>`;
  }).join('');
  return page(PW, PH, `${t.id.split('-')[0]}  On it now`, 'for looking at, no need to print', `<div style="position:absolute;left:12mm;top:24mm;width:${PW - 24}mm;display:grid;grid-template-columns:repeat(${cols},1fr);gap:8mm">${pics}</div>`, `What stands there until yours takes its place. ${all.some((f) => f.endsWith('png')) ? 'Grey is see-through. ' : ''}`);
}

// ---- The letters for a typeface from the owner's hand.
const set = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789.,!?\'":;-()/&@#+=%*_ÑñÉé', ...'aeiounrstlhd'];
function letters() {
  const [cols, rows, cw, ch] = [7, 7, 25, 32];
  const [x0, y0] = [(210 - cols * cw) / 2, 30];
  const all = [0, 1].map((n) => {
    let s = '';
    for (let i = 0; i < cols * rows; i++) {
      const k = n * cols * rows + i;
      const [x, y] = [(i % cols) * cw, Math.floor(i / cols) * ch];
      // Tall letters reach the top line, small ones the dashed one; all stand on the thick one.
      s += `<rect x="${x}" y="${y}" width="${cw}" height="${ch}" fill="none" stroke="${LINE}" stroke-width=".25"/><path d="M${x} ${y + 8}h${cw}M${x} ${y + 29.5}h${cw}" stroke="${LINE}" stroke-width=".12"/><path d="M${x} ${y + 13.5}h${cw}" stroke="${LINE}" stroke-width=".15" stroke-dasharray="1 1"/><path d="M${x} ${y + 24}h${cw}" stroke="${LINE}" stroke-width=".4"/>
<text x="${x + 1.5}" y="${y + 5}" font-size="4.4" fill="${WORD}">${esc(set[k])}</text>${k >= set.length - 12 ? `<text x="${x + 5}" y="${y + 4.8}" font-size="2.4" fill="${WORD}">again</text>` : ''}`;
    }
    const [w, h] = [cols * cw, rows * ch];
    return page(210, 297, 'Your letters', `sheet ${n + 1} of 3`, `<svg style="position:absolute;left:${x0}mm;top:${y0}mm" width="${w}mm" height="${h}mm" viewBox="0 0 ${w} ${h}" font-family="G">${s}</svg>${corners(x0, y0, w, h)}`,
      `One letter to a box, in black, with the pen you like best. Stand them on the thick line; capitals reach the top line, small letters the dashed one, tails hang below. "Again" is a second version, so that a word does not repeat itself. ${HOW}`);
  });
  const things = [['Your name, as you sign', 2, 1.1], ['Ron Araneta', 1, 0.8], ['Portfolio', 1, 0.8], ['Tools', 1, 0.8], ['Start here', 1, 0.8], ['An arrow', 1, 0.8], ['An underline', 1, 0.8], ['A ring round a word', 1, 0.8], ['A tick and a cross', 1, 0.8], ['Anything else', 2, 1.2]];
  let [s, x, y] = ['', 0, 0];
  for (const [name, wide, high] of things) {
    const [w, h] = [wide * 87.5, high * 38];
    s += `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="none" stroke="${LINE}" stroke-width=".25"/><text x="${x + 2}" y="${y + 5}" font-size="3.4" fill="${WORD}">${name}</text>`;
    x += w;
    if (x >= 174) [x, y] = [0, y + h];
  }
  return [...all, page(210, 297, 'Words and marks', 'sheet 3 of 3', `<svg style="position:absolute;left:${x0}mm;top:${y0}mm" width="175mm" height="${y}mm" viewBox="0 0 175 ${y}" font-family="G">${s}</svg>${corners(x0, y0, 175, y)}`,
    `These are used as you draw them, not as a typeface. Do not sign the way you sign papers that matter: the site is public. ${HOW}`)];
}

// ---- Out.
for (const d of ['png', 'pdf', 'filled']) mkdirSync(`${OUT}/${d}`, { recursive: true });
const b = await chromium.launch({ channel });
const p = await b.newPage();
const html = (body, more = '') => `<!doctype html><meta charset="utf-8"><style>${css}${more}</style>${body}`;
const print = async (name, body, w, h) => { await p.setContent(html(body, `@page{size:${w}mm ${h}mm;margin:0}`)); await p.evaluate(() => document.fonts.ready); await p.pdf({ path: `${OUT}/pdf/${name}.pdf`, width: `${w}mm`, height: `${h}mm`, printBackground: true }); };
for (const t of items.filter((t) => !only || t.id.includes(only))) {
  const [w, h] = [t.base[0] * t.by, t.base[1] * t.by];
  await p.setViewportSize({ width: w, height: h });
  await p.setContent(html(art(t), 'html,body{width:100%;height:100%;overflow:hidden}'));
  await p.evaluate(() => document.fonts.ready);
  await p.screenshot({ path: `${OUT}/png/${t.id}.png` });
  await print(t.id, sheet(t) + before(t), ...(w > h ? [297, 210] : [210, 297]));
}
if (!only || 'letters'.includes(only)) {
  const all = letters();
  await print('00-letters', all.join(''), 210, 297);
  // The same three for a tablet, 300 dots to the inch.
  await p.close();
  const q = await b.newPage({ viewport: { width: 794, height: 1123 }, deviceScaleFactor: 3.125 });
  for (const [i, one] of all.entries()) { await q.setContent(html(one)); await q.evaluate(() => document.fonts.ready); await q.screenshot({ path: `${OUT}/png/00-letters-${i + 1}.png` }); }
}
await b.close();
if (!only) {
  const row = (t) => `| ${t.id.split('-')[0]} | ${t.name} | ${t.base[0] * t.by} x ${t.base[1] * t.by} | ${real(t) || 'any'} | ${now(t).map((f) => `<a href="now/${f}"><img src="now/${f}" alt="${f.replace(/\..+/, '')}" height="64"></a>`).join(' ') || 'nothing yet'} | [picture](png/${t.id}.png), [sheet](pdf/${t.id}.pdf) | ${t.code} |`;
  const text = readFileSync(`${OUT}/README.md`, 'utf8');
  writeFileSync(`${OUT}/README.md`, text.replace(/(<!-- list -->)[\s\S]*(<!-- \/list -->)/, `$1\n| No. | What | Size in dots | On the desk | On it now | Template | Drawn in |\n|---|---|---|---|---|---|---|\n${items.map(row).join('\n')}\n$2`));
}
console.log(`${items.length} templates and the letters in ${OUT}`);
