// The phone's wallpaper on the bench (src/scripts/bench3d/handset.ts): the idea of the owner's own, drawn anew, until they make the
// next one (DESIGN.md "Bench: an iPhone 13 mini"). In two layers, so the clock can stand between them: the sky with the building,
// and the tree before it.   node scripts/wallpaper.mjs   To put another in its place, replace the two pictures it writes.
import { readFileSync, statSync } from 'node:fs';
import sharp from 'sharp';

const [W, H] = [1080, 2340];
const mark = [...readFileSync('src/assets/ta-mark.svg', 'utf8').matchAll(/\sd="([^"]+)"/g)].map((m) => m[1]);
const rng = (s) => () => (s = (s * 16807) % 2147483647) / 2147483647;
const mix = (a, b, t) => a + (b - a) * t;
const cl = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);
const soft = (a, b, x) => { const t = cl((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const tab = Float32Array.from({ length: 65536 }, rng(77));
const noise = (x, y) => {
  const i = Math.floor(x), j = Math.floor(y);
  let u = x - i, v = y - j;
  u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v);
  const p = (j & 255) << 8, q = ((j + 1) & 255) << 8, a = i & 255, b = (i + 1) & 255;
  const top = tab[p | a] + (tab[p | b] - tab[p | a]) * u;
  return top + (tab[q | a] + (tab[q | b] - tab[q | a]) * u - top) * v;
};
const fbm = (x, y, n) => {
  let s = 0, a = 0.5, t = 0;
  for (let k = 0; k < n; k++) { s += noise(x, y) * a; t += a; a *= 0.52; const z = x * 1.62 + y * 1.18 + 7.3; y = y * 1.62 - x * 1.18 + 3.1; x = z; }
  return s / t;
};

// ---- The sky, at half the size, as clouds are soft: late light from the upper left, broken cloud, clear blue to the right.
const [w2, h2] = [W / 2, 640];
const deep = new Float32Array(w2 * h2);
for (let y = 0; y < h2; y++)
  for (let x = 0; x < w2; x++) {
    const u = x / 210, v = y / 165;
    const d = fbm(u + fbm(u + 3, v + 9, 3) * 0.7, v + fbm(u + 21, v + 2, 3) * 0.6, 7);
    deep[y * w2 + x] = d + 0.15 * (1 - x / w2) - 0.07 * (x / w2) + 0.05 * Math.cos(y / 130);
  }
const cloud = (x, y) => {
  x = Math.max(0, Math.min(w2 - 1.01, x / 2)); y = Math.max(0, Math.min(h2 - 1.01, y / 2));
  const i = Math.floor(x), j = Math.floor(y), k = j * w2 + i;
  return mix(mix(deep[k], deep[k + 1], x - i), mix(deep[k + w2], deep[k + w2 + 1], x - i), y - j);
};
// The building: its near edge, and its two faces.
const [TX, TY] = [470, 1092];
const edge = (y) => TX + (y - TY) * 0.128;
const top = (x) => (x > TX ? TY + (x - TX) * 0.165 : TY + (TX - x) * 0.3);
const left = (y) => 335 + (y - TY) * 0.105;
const raw = Buffer.alloc(W * H * 3);
for (let y = 0; y < H; y++)
  for (let x = 0; x < W; x++) {
    let r, g, b;
    const v = y - top(x);
    if (v > 0 && x > left(y)) {
      const n = noise(x / 2.2, y / 2.2) - 0.5;
      const e = x - edge(y);
      if (e > -1.6 && e < 2.2) [r, g, b] = [146, 143, 133];
      else if (e > 0) {
        const m = 1 - Math.abs(fbm(x / 95 + 4, y / 130 + fbm(x / 80, y / 80, 3) * 2.4, 5) * 2 - 1);
        const u = e / 168;
        const slab = tab[(Math.floor(u) * 31 + Math.floor((v - 66) / 196) * 57 + 900) & 65535];
        let l = 0.4 + 0.13 * m ** 3 + n * 0.05 + (slab - 0.5) * 0.055 - (v / 1300) * 0.13 + 0.05 * soft(700, 0, x - TX);
        if (v < 66) l += 0.09;
        // The joints between the slabs, dark with a lit lip.
        const du = (u - Math.floor(u)) * 168, dv = v < 66 ? 66 - v : (v - 66) % 196;
        if (du < 2.4 || dv < 2.6) l *= 0.52; else if (du < 4.4 || dv < 4.8) l *= 1.16;
        if (v < 5) l = 0.8;
        [r, g, b] = [l * 262, l * 254, l * 238];
      } else if (v < 4) [r, g, b] = [150, 150, 142];
      else {
        const l = (0.085 + 0.03 * fbm(x / 60, y / 210, 4) + n * 0.018 + (v < 66 ? 0.13 : 0) + 0.05 * soft(900, 0, v)) * (v > 66 && (v - 66) % 196 < 2.6 ? 0.55 : 1);
        [r, g, b] = [l * 205, l * 262, l * 270];
      }
    } else {
      const d = cloud(x, y), k = soft(0.47, 0.7, d) * 0.94, lit = cl(0.62 + (d - cloud(x - 34, y - 42)) * 5.2);
      const p = x / W, s = (y / H) * 1.6, warm = soft(1.15, 0.1, p + (y / H) * 0.55);
      const f = 0.58 + 0.16 * soft(0, 1000, y), z = (noise(x / 1.4, y / 1.4) - 0.5) * 5;
      r = (mix(mix(mix(128, 72, p), mix(108, 62, p), s), mix(mix(112, 150, warm), mix(196, 246, warm), lit), k) + z) * f;
      g = (mix(mix(mix(150, 122, p), mix(146, 116, p), s), mix(mix(130, 148, warm), mix(200, 232, warm), lit), k) + z) * f;
      b = (mix(mix(mix(158, 158, p), mix(170, 160, p), s), mix(mix(142, 138, warm), mix(200, 201, warm), lit), k) + z) * f;
    }
    const i = (y * W + x) * 3;
    raw[i] = Math.max(0, Math.min(255, r)); raw[i + 1] = Math.max(0, Math.min(255, g)); raw[i + 2] = Math.max(0, Math.min(255, b));
  }

let defs = '<filter id="b7" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="7"/></filter><filter id="b4" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="4"/></filter>';

// ---- The owner's mark in cut letters on the stone: their shadow, their depth, their face.
const sign = (dx, dy, ink, more = '') => `<g transform="matrix(1 0.165 0.128 1 ${775 + dx} ${1152 + dy}) scale(0.35)" fill="${ink}" ${more}>${mark.map((d) => `<path fill-rule="evenodd" d="${d}"/>`).join('')}</g>`;
let art = `<g filter="url(#b7)">${sign(17, 24, '#141412', 'opacity="0.75"')}</g>`;
for (let i = 9; i > 0; i--) art += sign(-i * 0.75, i * 0.5, i > 7 ? '#5d5a50' : '#8b8678');
art += sign(0, 0, '#efe9da');

// ---- On the ledge: Cael with the paper, and a small robot of the workshop taking a picture.
let n = 0;
const s = (x, y, k, draw) => { art += `<g transform="translate(${x} ${y}) scale(${k})">`; draw(); art += '</g>'; };
const part = (ink, d, line) => { art += `<path fill="${ink}" d="${d}"${line ? ` stroke="${line}"` : ''}/>`; };
const limb = (pts, wide, ink) => { art += `<path fill="none" stroke="${ink}" stroke-width="${wide}" stroke-linecap="round" stroke-linejoin="round" d="M${pts.map((p) => p.join(' ')).join('L')}"/>`; };
const shell = (x0, x1) => { defs += `<linearGradient id="g${++n}" gradientUnits="userSpaceOnUse" x1="${x0}" x2="${x1}" y1="0" y2="0"><stop stop-color="#fffaf0"/><stop offset="0.55" stop-color="#d9dad8"/><stop offset="1" stop-color="#8d959b"/></linearGradient>`; return `url(#g${n})`; };
// Shadows on the ledge.
art += '<g filter="url(#b4)" opacity="0.6">';
s(668, 1128, 1, () => part('#0a0c0c', 'M-42 2C-20 -8 40 2 62 14L60 22L-40 8Z'));
s(522, 1106, 1, () => part('#0a0c0c', 'M-24 0L34 8L34 16L-22 8Z'));
art += '</g>';
s(660, 1120, 1.18, () => {
  limb([[-4, -3], [-30, 1], [-35, 33]], 12, '#343a3f');
  limb([[-31, 2], [-35, 31]], 10.5, '#dcdcd8');
  limb([[8, -1], [26, 5], [23, 40]], 13, '#343a3f');
  limb([[25.5, 7], [23, 38]], 11, shell(16, 34));
  part('#2c3236', 'M-43 30h15v7h-17q-2 -5 2 -7Z'); part('#2c3236', 'M14 38h15v7h-19q-1 -5 4 -7Z');
  part(shell(-20, 22), 'M-17 -50Q0 -58 17 -50Q22 -28 13 1L-12 -2Q-22 -28 -17 -50Z');
  part('#1a1e21', 'M-9 -42Q0 -45 9 -42L7 -27L-7 -28Z');
  part('#3a4045', 'M-5 -62h10v8h-10Z');
  part(shell(-20, 20), 'M-19 -78Q-19 -97 0 -97Q19 -97 19 -78Q18 -61 0 -60Q-18 -61 -19 -78Z');
  part('#0c0f12', 'M-17.5 -80Q-15 -87 -2 -87Q11 -87 12 -80Q11 -69 -3 -69Q-15 -69 -17.5 -80Z');
  part('#f4f7fa', 'M-9 -79h9v2.4h-9Z');
  limb([[16, -44], [25, -27], [6, -18]], 9, '#4a5157'); limb([[17, -44], [24, -30]], 10, shell(12, 30));
  limb([[-16, -44], [-27, -28], [-30, -20]], 9, '#e8e8e4');
  part('#e9e3d0', 'M-39 -41L-11 -37L-10 -7L-37 -11Z', '#8f8a7a'); part('#cfc8b3', 'M-11 -37L14 -41L15 -11L-10 -7Z', '#8f8a7a');
  const row = (x, y, w, h) => part('#4b473e', `M${x} ${y}h${w}v${h}h${-w}Z`);
  row(-35, -36, 20, 4);
  for (let i = 0; i < 5; i++) { row(-35, -29 + i * 3.6, 10, 1.3); row(-22, -28 + i * 3.6, 8, 1.3); row(-7, -31 + i * 4.2, 18, 1.3); }
});
s(520, 1077, 1.12, () => {
  limb([[-6, -2], [-11, 22]], 6, '#30363b'); limb([[7, 0], [6, 25]], 6, '#30363b');
  part('#23282c', 'M-18 20h11v6h-11Z'); part('#23282c', 'M0 24h11v6h-11Z');
  part('#2f63c4', 'M-13 -29Q-13 -33 -9 -33H10Q14 -33 14 -29V0Q0 4 -13 -2Z'); part('#6f9cf0', 'M-13 -29Q-13 -33 -9 -33H-5V0L-13 -2Z');
  part('#e9e6dc', 'M-5 -24H8V-13H-5Z');
  limb([[-13, -26], [-25, -38], [-23, -52]], 5, '#c9ccca');
  part('#14181b', 'M-31 -66L-17 -63L-18 -53L-32 -56Z', '#59636b');
  limb([[13, -25], [20, -13], [13, -7]], 5, '#8d9498');
  part(shell(-18, 18), 'M-16 -53Q-16 -58 -11 -58H11Q16 -58 16 -53V-39Q16 -35 12 -35H-12Q-16 -35 -16 -39Z');
  part('#0c0f12', 'M-13 -53H8Q11 -53 11 -50V-43Q11 -40 8 -40H-13Z');
  part('#9fe3ff', 'M-9 -49h4v5h-4ZM1 -49h4v5h-4Z');
  limb([[4, -58], [5, -67]], 1.8, '#454c51'); part('#e0453a', 'M2 -70a3.4 3.4 0 1 0 6.8 0a3.4 3.4 0 1 0 -6.8 0Z');
});

// ---- The tree before it all: boughs, then leaves, the lit ones last.
let tree = '';
const r = rng(4021);
const boughs = [[58, 905, 118], [165, 862, 96], [262, 948, 92], [130, 1040, 170], [300, 1120, 112], [70, 1200, 190], [250, 1250, 150], [366, 1290, 74], [150, 1400, 190], [318, 1440, 122], [60, 1560, 190], [250, 1640, 160], [384, 1660, 66], [110, 1810, 200], [320, 1850, 118], [60, 2010, 190], [230, 2050, 150], [120, 2230, 200], [330, 2250, 120], [400, 2060, 56]];
const bough = (x0, y0, x1, y1, w) => { tree += `<path fill="none" stroke="#1d1a14" stroke-linecap="round" stroke-width="${w}" d="M${x0} ${y0}Q${mix(x0, x1, 0.4).toFixed(1)} ${mix(y0, y1, 0.75).toFixed(1)} ${x1.toFixed(1)} ${y1.toFixed(1)}"/>`; };
for (const [x, y, q] of boughs) { bough(-30, y + 260, x, y, 11); for (let k = 0; k < 9; k++) { const t = r() * 6.3; bough(x, y, x + Math.cos(t) * q * 0.95, y + Math.sin(t) * q * 0.85, 2.6); } }
const leaves = [];
for (const [x, y, q] of boughs)
  // Sprays of leaves about a twig, not one round cloud.
  for (let n = 0; n < q * 0.95; n++) {
    const [t, d] = [r() * 6.283, Math.sqrt(r())];
    const [cx, cy, lay] = [x + Math.cos(t) * d * q, y + Math.sin(t) * d * q * 0.86, r()];
    const way = r() * 6.283;
    for (let k = 0; k < 13; k++) {
      const [lx, ly] = [cx + (r() - 0.5) * 40, cy + (r() - 0.5) * 30];
      const light = cl(0.5 + (-(lx - x) * 0.45 - (ly - y) * 0.95) / q * 0.5 + (lay - 0.5) * 0.7 + (r() - 0.5) * 0.26);
      leaves.push([lx, ly, way + (r() - 0.5) * 2, 7 + r() * 8, light, lay]);
    }
  }
leaves.sort((p, q) => p[5] - q[5]);
const ramp = [[11, 18, 13], [21, 33, 18], [42, 58, 25], [76, 90, 36], [138, 138, 70]];
for (const [x, y, t, l, light] of leaves) {
  const f = light * 3.999;
  const [p, q] = [ramp[Math.floor(f)], ramp[Math.floor(f) + 1]];
  const ink = p.map((v, i) => Math.round(mix(v, q[i], f % 1))).join(',');
  const [c, z] = [Math.cos(t) * l, Math.sin(t) * l];
  const o = (k) => `${(x - z * k).toFixed(1)} ${(y + c * k).toFixed(1)}`;
  const [from, to] = [`${(x - c).toFixed(1)} ${(y - z).toFixed(1)}`, `${(x + c).toFixed(1)} ${(y + z).toFixed(1)}`];
  tree += `<path fill="rgb(${ink})" d="M${from}Q${o(0.42)} ${to}Q${o(-0.42)} ${from}Z"/>`;
}

const sheet = (inside) => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><defs>${defs}</defs>${inside}</svg>`);
const save = async (name, p) => {
  const to = `src/assets/bench/${name}.webp`;
  await p.toFile(to);
  console.log(to, Math.round(statSync(to).size / 1024), 'KB');
};
const back = await sharp(raw, { raw: { width: W, height: H, channels: 3 } }).composite([{ input: sheet(art) }]).png({ compressionLevel: 1 }).toBuffer();
await save('wall-back', sharp(back).resize(900).webp({ quality: 74 }));
// The tree is only on the left.
const cut = await sharp(sheet(tree), { unlimited: true }).extract({ left: 0, top: 720, width: 540, height: 1620 }).png({ compressionLevel: 1 }).toBuffer();
await save('wall-front', sharp(cut).resize(450).webp({ quality: 70, alphaQuality: 70 }));
