// Reads the owner's blog and keeps its newest posts in src/data/archive.json:   npm run archive
// A paragraph with one of the private words in it (ship.mjs) is left out, and so is a post with one in its title: the whole of
// it is on the blog, one click away.
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const SITE = 'https://ron-archive.vercel.app/';
const FILE = 'src/data/archive.json';
/** So many of the newest; and so many of each kind at least, if the blog has them. */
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
// The feed has the words; who wrote each and its day are only on the page itself.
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
  const there = at < 0 ? '' : page.slice(at, at + 9000).split('</header>')[0];
  const by = there.match(/class="name"[^>]*>\s*(\w+)/)?.[1] ?? '';
  const [, d, m, y] = there.match(/title="(\d+) (\w{3})\w* (\d{4})/) ?? between(item, 'pubDate').match(/(\d+) (\w{3}) (\d{4})/) ?? [];
  if (!text.length || !d || found(title)) {
    left += 1;
    continue;
  }
  left += whole.length - text.length;
  all.push({ id, kind, by, title: whole.join(' ').startsWith(title.replace(/(?:\.\.\.|…)$/, '').trim()) ? '' : title, text, day: `${Number(d)} ${m} ${y}`, href });
}
const posts = all.filter((p, i) => i < MOST || all.filter((q) => q.kind === p.kind).indexOf(p) < EACH);
if (!posts.length) throw new Error('no posts in the feed');
writeFileSync(FILE, `${JSON.stringify(posts, null, 1)}\n`);
console.log(`${posts.length} posts kept in ${FILE}, ${left} paragraphs or posts left out`);
