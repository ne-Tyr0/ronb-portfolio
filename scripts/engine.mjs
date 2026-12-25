// Builds the bench's machine (engine/, in Rust) into the page's scripts. Needs Rust with the wasm32-unknown-unknown target;
// the built file is committed, so nothing else does.
import { execFileSync } from 'node:child_process';
import { copyFileSync, existsSync, statSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const own = join(homedir(), '.cargo', 'bin', process.platform === 'win32' ? 'cargo.exe' : 'cargo');
const cargo = existsSync(own) ? own : 'cargo';
const run = (...args) => execFileSync(cargo, args, { cwd: join(root, 'engine'), stdio: 'inherit' });
run('rustc', '--release', '--lib', '--target', 'wasm32-unknown-unknown', '--crate-type', 'cdylib');
const to = join(root, 'src/scripts/bench3d/engine.wasm');
copyFileSync(join(root, 'engine/target/wasm32-unknown-unknown/release/engine.wasm'), to);
console.log(`engine.wasm ${(statSync(to).size / 1024).toFixed(1)} KB`);
