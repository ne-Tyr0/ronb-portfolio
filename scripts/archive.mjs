// Reads the owner's blog and keeps its newest posts in src/data/archive.json:   npm run archive
// A paragraph with one of the private words in it (ship.mjs) is left out, and so is a post with one in its title: the whole of
// it is on the blog, one click away. A post's pictures come with it, made no larger than they are shown, into
// src/assets/archive. No word in a picture is read here: look at each new one before it goes out.
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import sharp from 'sharp';

const SITE = 'https://ron-archive.vercel.app/';
const FILE = 'src/data/archive.json';
const PICS = 'src/assets/archive';
/** A picture's longest side, in pixels. */
const LARGE = 1100;
/** So many of the newest; and so many of each kind at least, and of those with pictures, if the blog has them. */
const [MOST, EACH] = [6, 3];
const list = resolve(execFileSync('git', ['rev-parse', '--git-common-dir'], { encoding: 'utf8' }).trim(), 'private-words');
if (!existsSync(list)) {
  console.log(`STOP  no list of private words at ${list}`);
  process.exit(1);
}
const secret = readFileSync(list, 'utf8').split(/\r?\n/).map((w) => w.trim().toLowerCase()).filter((w) => w && !w.startsWith('#'));
const found = (text) => secret.some((w) => text.toLowerCase().includes(w));

const SIGNS = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };
const plain = (s) => s.replace(/&(?:#x([\da-f]+)|#(\d+)|(\w+));/gi, (all, x, d, n) => (x ? String.fromCodePoint(parseInt(x, 16)) : d ? String.fromCodePoint(Number(d)) : (SIGNS[n] ?? all)));
const between = (s, tag) => plain(s.match(new RegExp(`<${tag}[^>]*>([\\s\\S]*?)</${tag}>`))?.[1] ?? '');
const get = async (to) => {
  const r = await fetch(SITE + to, { signal: AbortSignal.timeout(8000) });
  if (!r.ok) throw new Error(`${SITE}${to}: ${r.status}`);
  return r.text();
};
// The feed has the words; who wrote each, its day and its pictures are only on the page itself.
const [feed, page] = await Promise.all([get('rss.xml'), get('')]);
const all = [];
let left = 0;
for (const [, item] of feed.matchAll(/<item>([\s\S]*?)<\/item>/g)) {
  const href = between(item, 'link').trim();
  const id = href.split('/').pop();
  const [, sort = '', name = ''] = between(item, 'title').match(/^(\w+):\s*([\s\S]*)$/) ?? [];
  const kind = sort.toLowerCase();
  if (!href.startsWith(`${SITE}p/`) || !['yap', 'progress', 'fail'].includes(kind)) continue;
  const whole = between(item, 'description').split(/<\/(?:p|li|h\d|blockquote)>|<br\s*\/?>/).map((p) => plain(p.replace(/<[^>]+>/g, '')).replace(/\s+/g, ' ').trim()).filter(Boolean);
  const text = whole.filter((p) => !found(p));
  const title = name.replace(/\s+/g, ' ').trim();
  const at = page.indexOf(`data-post="${id}"`);
  const own = at < 0 ? '' : page.slice(at).split('</article>')[0];
  const there = own.split('</header>')[0];
  const by = there.match(/class="name"[^>]*>\s*(\w+)/)?.[1] ?? '';
  const [, d, m, y] = there.match(/title="(\d+) (\w{3})\w* (\d{4})/) ?? between(item, 'pubDate').match(/(\d+) (\w{3}) (\d{4})/) ?? [];
  if (!text.length || !d || found(title)) {
    left += 1;
    continue;
  }
  left += whole.length - text.length;
  const pics = [...own.slice(there.length).matchAll(/<img\b[^>]*>/g)].map(([tag]) => {
    const has = (name) => plain(tag.match(new RegExp(`\\s${name}="([^"]*)"`))?.[1] ?? '');
    return { from: has('src'), alt: has('alt') === 'Picture without a description' ? '' : has('alt') };
  }).filter((p) => /^https:\/\/[\w.-]+\/posts\/\w+\.webp$/.test(p.from) && !found(p.alt));
  all.push({ id, kind, by, title: whole.join(' ').startsWith(title.replace(/(?:\.\.\.|…)$/, '').trim()) ? '' : title, text, day: `${Number(d)} ${m} ${y}`, href, ...(pics.length && { pics }) });
}
const early = (p, like) => like(p) && all.filter(like).indexOf(p) < EACH;
const posts = all.filter((p, i) => i < MOST || early(p, (q) => q.kind === p.kind) || early(p, (q) => q.pics));
if (!posts.length) throw new Error('no posts in the feed');
mkdirSync(PICS, { recursive: true });
const files = new Set();
await Promise.all(posts.flatMap((p) => p.pics ?? []).map(async (pic) => {
  const r = await fetch(pic.from, { signal: AbortSignal.timeout(20_000) });
  if (!r.ok) throw new Error(`${pic.from}: ${r.status}`);
  const whole = sharp(Buffer.from(await r.arrayBuffer()));
  const cut = !(await whole.stats()).isOpaque;
  // One cut out of its background: only as large as what is in it.
  const { data, info } = await (cut ? whole.trim() : whole).resize({ width: LARGE, height: LARGE, fit: 'inside', withoutEnlargement: true }).webp({ quality: 86 }).toBuffer({ resolveWithObject: true });
  pic.file = pic.from.split('/').pop();
  files.add(pic.file);
  writeFileSync(`${PICS}/${pic.file}`, data);
  Object.assign(pic, { w: info.width, h: info.height, ...(cut && { cut }) });
  delete pic.from;
}));
for (const f of readdirSync(PICS)) if (f.endsWith('.webp') && !files.has(f)) rmSync(`${PICS}/${f}`);
writeFileSync(FILE, `${JSON.stringify(posts, null, 1)}\n`);
console.log(`${posts.length} posts and ${files.size} pictures kept in ${FILE} and ${PICS}, ${left} paragraphs or posts left out`);
