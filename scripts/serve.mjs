// A tiny static server for dist/, used by the audit and performance scripts instead of `astro preview`:
// no child process to leave listening, and it can serve under a base path the way GitHub Pages would.
// Unknown paths get dist/404.html with a 404 status, as every free static host does.
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';

const types = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
  '.avif': 'image/avif',
  '.woff2': 'font/woff2',
  '.wasm': 'application/wasm',
  '.txt': 'text/plain; charset=utf-8',
  '.xml': 'application/xml',
  '.ico': 'image/x-icon',
};

/** What GitHub Pages sends compressed, so that what is measured here is what a visitor gets. */
const PACKED = new Set(['.html', '.css', '.js', '.mjs', '.json', '.svg', '.wasm', '.txt', '.xml']);

/** Serve `dir` at http://localhost:port{base}. Resolves to { url, close }. */
export async function serve({ dir = fileURLToPath(new URL('../dist/', import.meta.url)), base = '/', port = 0 } = {}) {
  const prefix = base.endsWith('/') ? base : `${base}/`;
  const file = async (path) => {
    const full = normalize(join(dir, path));
    if (!full.startsWith(normalize(dir))) return null;
    try {
      const s = await stat(full);
      return s.isDirectory() ? file(join(path, 'index.html')) : { full, body: await readFile(full) };
    } catch {
      return null;
    }
  };
  const server = createServer(async (req, res) => {
    const path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (path === prefix.slice(0, -1)) {
      res.writeHead(301, { location: prefix }).end();
      return;
    }
    const hit = path.startsWith(prefix) ? await file(path.slice(prefix.length)) : null;
    const found = hit ?? (await file('404.html'));
    if (!found) {
      res.writeHead(404).end('Not found');
      return;
    }
    const packed = PACKED.has(extname(found.full)) && /\bgzip\b/.test(req.headers['accept-encoding'] ?? '');
    res.writeHead(hit ? 200 : 404, {
      'content-type': types[extname(found.full)] ?? 'application/octet-stream',
      ...(packed ? { 'content-encoding': 'gzip' } : {}),
    });
    res.end(packed ? gzipSync(found.body) : found.body);
  });
  await new Promise((resolve) => server.listen(port, '127.0.0.1', resolve));
  const url = `http://localhost:${server.address().port}${prefix}`;
  return { url, close: () => new Promise((resolve) => server.close(resolve)) };
}

/** The browser to drive: the system Edge locally on Windows, the runner's Chrome elsewhere (CI). */
export const channel = process.env.BROWSER_CHANNEL ?? (process.platform === 'win32' ? 'msedge' : 'chrome');
