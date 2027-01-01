// The bench's sound: only what a visitor does makes any, nothing plays by itself, and there is no music. What each thing sounds
// like is in thock.ts. Nothing is made, and the sound card is not asked for, before the first thing that has a sound is
// taken up; it is given back a few seconds after the last. On or off is the visitor's, and is remembered.
import { lift, press, slid, stop } from './thock';

export interface Sound {
  readonly on: boolean;
  want(on: boolean): void;
  /** Something that sounds is in front of the visitor, or no longer: made ready, so the first touch is not late. */
  near(on: boolean): void;
  /** A key down, or up again; `late`, so many seconds from now. */
  key(i: number, down: boolean, late?: number): void;
  knob(): void;
  slide(): void;
}
const KEPT = 'bench-sound';
/** How many of each there are, one after another; how long it stays awake with nothing to play, seconds. */
const [TAKES, IDLE] = [4, 4];
type Made = Float32Array<ArrayBuffer>;

export function buildSound(keys: number): Sound {
  let on = true;
  // A browser that keeps nothing: on, as for anyone new.
  try { on = localStorage.getItem(KEPT) !== 'off'; } catch { /* as it is */ }
  let card: AudioContext | null = null;
  let by = false;
  let rest = 0;
  const made = new Map<string, AudioBuffer>();
  const turn = new Map<string, number>();

  const sleep = (): void => {
    clearTimeout(rest);
    if (!by) rest = window.setTimeout(() => void card?.suspend().catch(() => {}), IDLE * 1000);
  };
  const awake = (): AudioContext => {
    card ??= new AudioContext({ latencyHint: 'interactive' });
    if (card.state !== 'running') void card.resume().catch(() => {});
    sleep();
    return card;
  };
  const take = (name: string, n: number, make: (rate: number, n: number) => Made): AudioBuffer => {
    const id = `${name} ${n}`;
    let b = made.get(id);
    if (!b) {
      const c = awake();
      const s = make(c.sampleRate, n);
      b = new AudioBuffer({ length: s.length, sampleRate: c.sampleRate });
      b.copyToChannel(s, 0);
      made.set(id, b);
    }
    return b;
  };
  const play = (name: string, make: (rate: number, n: number) => Made, late = 0): void => {
    if (!on) return;
    const c = awake();
    const n = turn.get(name) ?? 0;
    turn.set(name, (n + 1) % TAKES);
    const b = take(name, n, make);
    const start = (): void => {
      const [s, loud] = [c.createBufferSource(), c.createGain()];
      s.buffer = b;
      // Never quite as hard as the last time.
      s.playbackRate.value = 0.98 + Math.random() * 0.04;
      loud.gain.value = 0.84 + Math.random() * 0.32;
      s.connect(loud).connect(c.destination);
      s.start(late ? c.currentTime + late : 0);
    };
    if (c.state === 'running') return start();
    // Still waking: a moment late is well, later than that it would belong to nothing.
    const asked = performance.now();
    void c.resume().then(() => { if (performance.now() - asked < 150) start(); }).catch(() => {});
  };
  const down = (i: number) => (rate: number, n: number): Made => press(rate, i, n);
  const up = (i: number) => (rate: number, n: number): Made => lift(rate, i, n);
  /** All the keys' sounds, a few at a time between pictures. */
  const ready = (i = 0): void => {
    if (!by || !on || i >= keys * TAKES) return;
    const [key, n] = [Math.floor(i / TAKES), i % TAKES];
    take(`down ${key}`, n, down(key));
    take(`up ${key}`, n, up(key));
    setTimeout(ready, 8, i + 1);
  };
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) void card?.suspend().catch(() => {});
    else if (by && on) awake();
  });
  return {
    get on() { return on; },
    want(to) {
      on = to;
      try { localStorage.setItem(KEPT, on ? 'on' : 'off'); } catch { /* until the page is left */ }
      if (!on) return void card?.suspend().catch(() => {});
      if (by) ready();
      // So it is heard what was switched on.
      play('down 4', down(4));
      play('up 4', up(4), 0.1);
    },
    near(to) {
      if (by === to) return;
      by = to;
      if (!on) return;
      if (by) {
        awake();
        ready();
      } else sleep();
    },
    key: (i, d, late) => (d ? play(`down ${i}`, down(i), late) : play(`up ${i}`, up(i), late)),
    knob: () => play('knob', stop),
    slide: () => play('slide', slid),
  };
}
