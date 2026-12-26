// The bench's machine, in Rust (engine/, built by `npm run engine`): the arm's joints, its work, and where each thing is. The
// page tells it what was pointed at and clicked, and reads the answers out of its one buffer.
import wasm from './engine.wasm?url';
import { pack, packSling } from './layout.js';

export const FREE = 0;
export const HOLD = 6;
export interface Engine {
  /** Six joints, and half the jaws' opening. */
  joints: Float32Array;
  jaw: number;
  /** What is going on (engine/src/work.rs, Phase), about which thing (or -1), and the seconds from the click to it shown. */
  phase: number;
  about: number;
  took: number;
  moved: boolean;
  /** Where each thing is: three for its place, four for its turn. */
  thing(i: number): Float32Array;
  lay(which: 'wide' | 'tall'): void;
  /** Where the pointer is in the room, and the thing under it (or -1; -2: stand aside there, further round than it goes for a pointer). */
  point(x: number, y: number, z: number, over: number): void;
  tilt(x: number, y: number): void;
  pick(i: number): void;
  back(): void;
  step(dt: number): void;
  cael: Cael;
  pass: Pass;
  jars: Jars;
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
/** What Cael is doing: engine/src/cael.rs, Mode. */
export const IDLE = 0;
export const OFFER = 1;
export const WORK = 2;
export const SHOW = 3;
export interface Cael {
  /** What it tells the page (engine/src/cael.rs, write). */
  out(): Float32Array;
  /** All of these in its own place. */
  look(x: number, y: number, z: number): void;
  play(on: boolean): void;
  twist(axis: number, side: number, by: number): void;
  scramble(seed: number, n: number): number;
  /** Worked out on a thread of its own, then done; how many moves. */
  solve(): Promise<number>;
  /** Gets that thread ready. */
  ready(): void;
  stop(): void;
  fiddle(seed: number): void;
}
interface Raw {
  memory: WebAssembly.Memory;
  buffer(): number;
  setup(): void;
  point(x: number, y: number, z: number, over: number): void;
  tilt(x: number, y: number): void;
  pick(i: number): void;
  back(): void;
  step(dt: number): void;
  cael_setup(): void;
  cael_look(x: number, y: number, z: number): void;
  cael_play(on: number): void;
  cael_twist(axis: number, side: number, by: number): void;
  cael_scramble(seed: number, n: number): number;
  cael_cube(): void;
  cael_run(n: number): number;
  cael_stop(): void;
  cael_fiddle(seed: number): void;
  cael_step(dt: number): void;
  sling_setup(): void;
  sling_take(k: number): void;
  sling_pull(x: number, y: number, z: number, rx: number, rz: number): void;
  sling_drop(): void;
  jar_setup(i: number, n: number, r: number, floor: number, top: number, foot: number): void;
  jar_shake(i: number): void;
  jar_step(i: number, dt: number): number;
  jar_out(i: number): number;
}
/** Where Cael's part of the buffer starts (engine/src/lib.rs, THEIRS). */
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
  const cael: Cael = {
    out: () => view().subarray(THEIRS, PASS),
    look: (a, b, c) => x.cael_look(a, b, c),
    play: (on) => x.cael_play(on ? 1 : 0),
    twist: (a, s, by) => x.cael_twist(a, s, by),
    scramble: (seed, n) => x.cael_scramble(seed, n),
    ready() {
      mind ??= new Worker(new URL('./solver.ts', import.meta.url), { type: 'module' });
    },
    solve() {
      cael.ready();
      x.cael_cube();
      const cube = view().slice(THEIRS, THEIRS + 40);
      x.cael_step(0);
      return new Promise((done) => {
        mind!.onmessage = (ev: MessageEvent<number[]>) => {
          view().set(ev.data, THEIRS);
          done(x.cael_run(ev.data.length));
        };
        mind!.postMessage([wasm, cube]);
      });
    },
    stop: () => x.cael_stop(),
    fiddle: (seed) => x.cael_fiddle(seed),
  };
  const e: Engine = {
    joints: io.subarray(0, 6),
    jaw: 0,
    phase: 0,
    about: -1,
    took: 0,
    moved: true,
    thing: (i) => view().subarray(11 + i * 7, 18 + i * 7),
    lay(w) {
      // Nothing lies before Cael: only the cube, in its hands.
      view()[0] = 0;
      x.cael_setup();
      view().set(packSling(w));
      x.sling_setup();
      view().set(pack(w));
      x.setup();
      x.cael_step(0);
      read();
    },
    point: (a, b, c, over) => x.point(a, b, c, over),
    tilt: (a, b) => x.tilt(a, b),
    pick: (i) => x.pick(i),
    back: () => x.back(),
    step(dt) {
      x.step(dt);
      x.cael_step(dt);
      read();
    },
    cael,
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
  const read = (): void => {
    const v = view();
    e.joints = v.subarray(0, 6);
    e.jaw = v[6]!;
    e.phase = v[7]!;
    e.about = v[8]!;
    e.took = v[9]!;
    e.moved = v[10]! > 0;
  };
  return e;
}
