// One command from finished work to a checked commit, and to the live site when asked. It says one line a step; what a
// failed step printed is shown at its end only, and is whole in the log it names.
//   npm run ship -- --dry                       the checks, nothing else
//   npm run ship -- "Title" "Body" "Trailer"    the checks, then a commit of everything changed (a paragraph each)
//   npm run ship -- --push ["Title" ...]        and then the slow checks, the push to main, the deploy, a look at the live pages
//   --at "2027-01-02 00:01"                     with --push: everything is made ready now and pushed at that time
// Pushing needs the owner's yes, each time. Words that must never be in this public repository are listed, one a line, in
// private-words in the shared .git folder, where git cannot commit them; without that list nothing is shipped.
import { execFileSync, spawn } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { freemem, tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const LIVE = 'https://ne-tyr0.github.io/ronb-portfolio/';
const PAGES = ['', '#work', '#lab', 'drafts/bench/'];
const WHO = { name: 'ne-Tyr0', email: '259559367+ne-Tyr0@users.noreply.github.com' };
const LOGS = join(tmpdir(), 'ship');
const LATE = 25 * 60_000;

const args = process.argv.slice(2);
const take = (flag, value = false) => {
  const i = args.indexOf(flag);
  return i < 0 ? undefined : args.splice(i, value ? 2 : 1)[value ? 1 : 0];
};
const dry = !!take('--dry');
const push = !!take('--push');
const at = take('--at', true);
const words = args;

const stop = (why) => {
  console.log(`STOP  ${why}`);
  process.exit(1);
};
const git = (...a) => execFileSync('git', a, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 1 << 28 }).trim();
const lines = (s) => s.split('\n').filter(Boolean);
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

mkdirSync(LOGS, { recursive: true });
/** Runs one command quietly. */
const run = (name, command, env = {}) =>
  new Promise((done) => {
    const from = Date.now();
    let out = '';
    const p = spawn(command, { shell: true, env: { ...process.env, ...env } });
    p.stdout.on('data', (d) => (out += d));
    p.stderr.on('data', (d) => (out += d));
    p.on('close', (code) => {
      const log = join(LOGS, `${name.replace(/\W+/g, '-')}.log`);
      writeFileSync(log, out);
      console.log(`${code ? 'FAIL' : 'ok  '}  ${name}, ${Math.round((Date.now() - from) / 1000)} s`);
      if (code) console.log(`${lines(out).slice(-25).join('\n')}\n(all of it: ${log})`);
      done(!code);
    });
  });
const all = async (...jobs) => {
  if ((await Promise.all(jobs)).includes(false)) stop('a check failed; nothing was committed or pushed after it');
};

// ---- What would go out.
const goal = at === undefined ? 0 : new Date(at.replace(' ', 'T')).getTime();
if (at !== undefined && !push) stop('--at is for --push');
if (Number.isNaN(goal) || (goal && goal < Date.now())) stop(`--at "${at}" is not a time to come`);
const changed = [...new Set([...lines(git('diff', '--name-only', 'HEAD')), ...lines(git('ls-files', '-o', '--exclude-standard'))])];
if (changed.length && !dry && !words.length) stop(`${changed.length} changed files and no message for the commit`);
if (!changed.length && words.length) stop('a message, but nothing has changed');
if (!changed.length && !push && !dry) stop('nothing has changed');
git('fetch', '-q', 'origin');
const base = git('merge-base', 'HEAD', 'origin/main');
const ahead = [...new Set([...lines(git('diff', '--name-only', base)), ...changed])];
if (!ahead.length) stop('main already has all of this');

// ---- What must not go out: private words, in names, lines or messages; keys; very large files.
const list = resolve(git('rev-parse', '--git-common-dir'), 'private-words');
if (!existsSync(list)) stop(`no list of private words at ${list}`);
const secret = lines(readFileSync(list, 'utf8').replace(/\r/g, '')).map((w) => w.trim().toLowerCase()).filter((w) => w && !w.startsWith('#'));
if (!secret.length) stop(`the list of private words at ${list} is empty`);
const found = (text) => secret.some((w) => text.toLowerCase().includes(w));
const added = lines(git('diff', '-U0', base)).filter((l) => l.startsWith('+'));
const said = lines(git('log', '--format=%B', `${base}..HEAD`));
const fresh = lines(git('ls-files', '-o', '--exclude-standard'));
let bad = [...added, ...said, ...words].filter(found).length;
for (const f of fresh) if (found(readFileSync(f).toString('latin1'))) bad += 1;
bad += ahead.filter(found).length;
// Where, but not which: this may be read out somewhere.
if (bad) stop(`${bad} private words in what would go out (list: ${list})`);
const odd = ahead.filter((f) => existsSync(f) && (/(^|\/)\.env|\.(pem|key|p12)$|credentials/i.test(f) || statSync(f).size > 8e6));
if (odd.length) stop(`keys or very large files: ${odd.join(', ')}`);
console.log(`ok    ${ahead.length} files to go out, no private words`);

// ---- The checks. What does not depend on another runs beside it; what measures speed runs alone.
await all(run('types', 'npm run check'), run('contrast', 'npm run contrast'));
if (ahead.some((f) => /^engine\/|bench3d|^scripts\/(engine|cael|beads|phase)-check/.test(f)))
  await all(
    run('engine', 'node scripts/engine-check.mjs && node scripts/cael-check.mjs && node scripts/beads-check.mjs'),
    run('phasing, wide', 'node scripts/phase-check.mjs -w'),
    run('phasing, tall', 'node scripts/phase-check.mjs -t'),
  );
await all(run('build', 'npm run build'));
if (dry) process.exit(0);

// ---- The commit.
if (changed.length) {
  git('add', '-A');
  git('-c', `user.name=${WHO.name}`, '-c', `user.email=${WHO.email}`, 'commit', '-q', ...words.flatMap((w) => ['-m', w]));
}
const sha = git('rev-parse', 'HEAD');
console.log(`ok    ${changed.length ? 'committed' : 'already committed'} ${git('log', '-1', '--format=%h %s')}`);
if (!push) process.exit(0);

// ---- The slow checks, on a copy of what was just built: the next change can be worked on meanwhile. A commit that fails
// them is not pushed; the fix goes on top of it.
const copy = join(LOGS, `dist-${sha.slice(0, 7)}`);
rmSync(copy, { recursive: true, force: true });
cpSync('dist', copy, { recursive: true });
process.on('exit', () => rmSync(copy, { recursive: true, force: true }));
console.log('      from here on the files may be changed again');
const built = { AUDIT_DIST: copy, PERF_DIST: copy };
// In two halves beside one another, where there is memory for two browsers.
if (freemem() > 2.5e9) await all(run('audit, first half', 'npm run audit', { ...built, AUDIT_ONLY: 'home,work' }), run('audit, second half', 'npm run audit', { ...built, AUDIT_ONLY: 'lab,about,specimen,404' }));
else await all(run('audit', 'npm run audit', built));
await all(run('speed', 'npm run perf', { ...built, CI: 'true' }));

// ---- The push, the deploy, the live pages.
if (goal) {
  console.log(`      waiting for ${at}; the computer must stay on and awake`);
  while (Date.now() < goal) await wait(Math.min(20_000, goal - Date.now()));
  if (Date.now() - goal > LATE) stop('woke more than 25 minutes late, so not pushed');
}
git('fetch', '-q', 'origin');
try {
  git('merge-base', '--is-ancestor', 'origin/main', sha);
} catch {
  stop('main has moved on: bring it in first');
}
const mails = new Set(lines(git('log', '--format=%ae%n%ce', `origin/main..${sha}`)));
if ([...mails].some((m) => m !== WHO.email)) stop('a commit carries another email address');
if (git('rev-parse', 'origin/main') === sha) stop('main already has this commit');
if (!(await run('push', `git push origin ${sha}:refs/heads/main`))) stop('not pushed');

const gh = (...a) => execFileSync('gh', a, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
const quiet = (f) => {
  try {
    return f();
  } catch {
    return ''; // the network, for a moment: asked again
  }
};
let id = '';
let end = '';
for (let i = 0; i < 100 && !end; i += 1) {
  id ||= quiet(() => gh('run', 'list', '--commit', sha, '--json', 'databaseId', '-q', '.[0].databaseId'));
  const [status, result] = id ? quiet(() => gh('run', 'view', id, '--json', 'status,conclusion', '-q', '.status+" "+.conclusion')).split(' ') : [];
  if (status === 'completed') end = result;
  else await wait(10_000);
}
// GitHub keeps only the newest of the pushes that wait their turn: this one goes live with the one after it.
if (end === 'cancelled') {
  git('fetch', '-q', 'origin');
  if (git('rev-parse', 'origin/main') !== sha) {
    console.log(`DONE  ${sha.slice(0, 7)} is on main; a later push takes it live`);
    process.exit(0);
  }
}
if (end !== 'success') stop(`pushed, but the deploy says "${end || 'nothing yet'}": gh run view ${id} --log-failed`);
console.log('ok    deployed');

const { chromium } = await import('playwright-core');
const { channel } = await import('./serve.mjs');
const browser = await chromium.launch({ channel });
let broken = 0;
for (const at of PAGES) {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const wrong = [];
  page.on('pageerror', (e) => wrong.push(e.message));
  page.on('response', (r) => r.status() >= 400 && wrong.push(`${r.status()} ${r.url()}`));
  const [path, hash = ''] = at.split('#');
  await page.goto(`${LIVE}${path}?fresh=${sha.slice(0, 7)}${hash && `#${hash}`}`, { timeout: 60_000 }).catch((e) => wrong.push(e.message));
  await page.waitForTimeout(5000);
  console.log(`${wrong.length ? 'FAIL' : 'ok  '}  live /${at}${wrong.length ? `: ${wrong.slice(0, 3).join(' | ')}` : ''}`);
  broken += wrong.length;
  await page.close();
}
await browser.close();
if (broken) stop('it is live, with errors');
console.log(`DONE  ${sha.slice(0, 7)} is live at ${LIVE}`);
