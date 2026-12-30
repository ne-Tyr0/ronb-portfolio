// Sculpts the two robots (engine/models, in Rust) into one packed file of meshes, design/put-away/robots/robots.bin. Needs Rust
// with the wasm32-unknown-unknown target; the file is committed, so nothing else does.
//   npm run models                every part
//   npm run models -- upper jaw   only parts whose names hold these words; the rest are kept from the last time
//   --rough=2                     larger first cubes, for a quick look
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { gzipSync } from 'node:zlib';

const root = fileURLToPath(new URL('../', import.meta.url));
const wasm = join(root, 'engine/models/target/wasm32-unknown-unknown/release/models.wasm');
const load = async () => (await WebAssembly.instantiate(readFileSync(wasm), {})).instance.exports;
const read = (x, n) => Buffer.from(new Uint8Array(x.memory.buffer, x.at(), n));

if (!isMainThread) {
  parentPort.on('message', async (i) => {
    const x = await load();
    const name = read(x, x.name(i)).toString();
    const t = Date.now();
    const b = read(x, x.make(i, workerData.rough));
    parentPort.postMessage({ i, name, b, ms: Date.now() - t });
  });
} else {
  const args = process.argv.slice(2);
  const rough = Number(args.find((a) => a.startsWith('--rough='))?.slice(8) ?? 1);
  const only = args.filter((a) => !a.startsWith('--'));
  const own = join(homedir(), '.cargo', 'bin', process.platform === 'win32' ? 'cargo.exe' : 'cargo');
  execFileSync(existsSync(own) ? own : 'cargo', ['build', '--release', '--target', 'wasm32-unknown-unknown'], { cwd: join(root, 'engine/models'), stdio: 'inherit' });
  const keep = join(root, 'engine/models/target/parts');
  mkdirSync(keep, { recursive: true });
  const x = await load();
  const names = Array.from({ length: x.many() }, (_, i) => read(x, x.name(i)).toString());
  const file = (n) => join(keep, `${n.replaceAll(' ', '_')}.bin`);
  const todo = names.map((n, i) => ({ n, i })).filter(({ n }) => !existsSync(file(n)) || !only.length || only.some((o) => n.includes(o)));
  // The slowest first, a few at a time.
  let next = 0;
  await Promise.all(Array.from({ length: Math.min(6, todo.length) }, () => new Promise((done, fail) => {
    const w = new Worker(fileURLToPath(import.meta.url), { workerData: { rough } });
    const go = () => (next < todo.length ? w.postMessage(todo[next++].i) : (w.terminate(), done()));
    w.on('error', fail);
    w.on('message', ({ name, b: raw, ms }) => {
      const b = Buffer.from(raw);
      writeFileSync(file(name), b);
      console.log(`${name.padEnd(16)} ${String(b.readUInt32LE(0)).padStart(6)} points ${String(b.readUInt32LE(4)).padStart(6)} triangles ${(ms / 1000).toFixed(1)} s`);
      go();
    });
    go();
  })));
  // One file: for each part its name's length, its name, its size, itself.
  const out = names.flatMap((n) => {
    const b = readFileSync(file(n));
    const head = Buffer.alloc(5 + n.length);
    head.writeUInt8(n.length, 0);
    head.write(n, 1);
    head.writeUInt32LE(b.length, 1 + n.length);
    return [head, b];
  });
  const packed = gzipSync(Buffer.concat(out), { level: 9 });
  writeFileSync(join(root, 'design/put-away/robots/robots.bin'), packed);
  const sum = (k) => names.reduce((s, n) => s + readFileSync(file(n)).readUInt32LE(k), 0);
  console.log(`robots.bin ${(packed.length / 1024).toFixed(0)} KB, ${names.length} parts, ${sum(0)} points, ${sum(4)} triangles`);
}
