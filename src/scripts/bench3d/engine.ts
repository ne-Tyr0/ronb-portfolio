// The bench's machine, in Rust (engine/, built by `npm run engine`): the pass on its sling, the beads in their jars, and the
// way back for the 3x3. The page tells it what is pulled and turned, and reads the answers out of its one buffer. The arm and
// Cael are in there too, for when they come back (design/put-away/robots).
import wasm from './engine.wasm?url';
import { packSling } from './layout.js';

export interface Engine {
  lay(which: 'wide' | 'tall'): void;
  step(dt: number): void;
  cube: Turns;
  pass: Pass;
  jars: Jars;
}
/** The 3x3 (engine/src/cube.rs). A move: which face (U R F D L B) times three, and how many quarters clockwise, less one. */
export interface Turns {
  turn(move: number): void;
  solved(): boolean;
  /** The way back, worked out on a thread of its own. */
  way(): Promise<number[]>;
  /** Gets that thread ready. */
  ready(): void;
}
/** The two jars of beads (engine/src/beads.rs). */
export interface Jars {
  /** How many beads; how wide it is inside (half), its floor, its stopper, half its foot. */
  fill(i: number, n: number, r: number, floor: number, top: number, foot: number): void;
  shake(i: number): void;
  /** Whether it moved. */
  step(i: number, dt: number): boolean;
  /** The jar, then its beads, from where it stands: three for the place, four for the turn. */
  out(i: number, n: number): Float32Array;
}
/** The pass on its sling (engine/src/sling.rs). */
export interface Pass {
  /** Whether it moves; the card's place and turn; then the loop, from the hook round. */
  out(): Float32Array;
  /** Taken by the hook (-1), or by a point of the loop. */
  take(k: number): void;
  /** Where the hand is, and which way is right for whoever looks. */
  pull(x: number, y: number, z: number, rx: number, rz: number): void;
  drop(): void;
}
/** How many points the loop has, the hook not counted (engine/src/sling.rs, N). */
export const LOOP = 28;
interface Raw {
  memory: WebAssembly.Memory;
  buffer(): number;
  step(dt: number): void;
  cael_cube(): void;
  cube_turn(m: number): void;
  cube_solved(): number;
  sling_setup(): void;
  sling_take(k: number): void;
  sling_pull(x: number, y: number, z: number, rx: number, rz: number): void;
  sling_drop(): void;
  jar_setup(i: number, n: number, r: number, floor: number, top: number, foot: number): void;
  jar_shake(i: number): void;
  jar_step(i: number, dt: number): number;
  jar_out(i: number): number;
}
/** Where the cube's part of the buffer starts, and the pass' (engine/src/lib.rs). */
const THEIRS = 200;
const PASS = 400;

export async function engine(): Promise<Engine> {
  // Read whole, not streamed: at this size nothing is lost, and a server that labels .wasm wrongly does not matter.
  const { instance } = await WebAssembly.instantiate(await (await fetch(wasm)).arrayBuffer());
  const x = instance.exports as unknown as Raw;
  const at = x.buffer();
  // The memory can grow, and then its old views are dead.
  let io = new Float32Array(x.memory.buffer, at, 512);
  const view = (): Float32Array => (io.byteLength ? io : (io = new Float32Array(x.memory.buffer, at, 512)));
  let mind: Worker | null = null;
  const cube: Turns = {
    turn: (m) => x.cube_turn(m),
    solved: () => x.cube_solved() > 0,
    ready() {
      mind ??= new Worker(new URL('./solver.ts', import.meta.url), { type: 'module' });
    },
    way() {
      cube.ready();
      x.cael_cube();
      const now = view().slice(THEIRS, THEIRS + 40);
      return new Promise((done) => {
        mind!.onmessage = (ev: MessageEvent<number[]>) => done(ev.data);
        mind!.postMessage([wasm, now]);
      });
    },
  };
  return {
    lay(w) {
      view().set(packSling(w));
      x.sling_setup();
    },
    step: (dt) => x.step(dt),
    cube,
    pass: {
      out: () => view().subarray(PASS, 512),
      take: (k) => x.sling_take(k),
      pull: (a, b, c, u, v) => x.sling_pull(a, b, c, u, v),
      drop: () => x.sling_drop(),
    },
    jars: {
      fill: (...a) => x.jar_setup(...a),
      shake: (i) => x.jar_shake(i),
      step: (i, dt) => x.jar_step(i, dt) > 0,
      out: (i, n) => new Float32Array(x.memory.buffer, x.jar_out(i), (n + 1) * 7),
    },
  };
}
