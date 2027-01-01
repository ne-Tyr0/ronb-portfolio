// What the bench sounds like, worked out as numbers: no recording is fetched. A key is a cap landing on foam, a few low tones
// that die away at once and a soft knock of noise, with nothing bright in it; let go, the same, smaller and higher. No two
// takes of a key are alike, as no two presses are: one sound over and over is what gives a made one away.

/** A tone: how high (Hz), how long it takes to die away (seconds), how loud beside the others. */
type Tone = readonly [hz: number, dies: number, loud: number];
interface Knock {
  tones: readonly Tone[];
  /** The noise of the two things meeting: how loud, how long, and how bright it may be (Hz). */
  knock: readonly [loud: number, dies: number, hz: number];
  /** How much higher the tones start than they end, and how fast they come down. */
  drop: number;
  long: number;
  /** The stem sliding in its switch before it lands, seconds. */
  slides?: number;
  /** Little above this (Hz): what makes a key creamy and not clicky. */
  soft?: number;
  peak: number;
}
// Deep, as the owner wants it; the second and third tones carry it where a laptop's speakers or a phone's lose the lowest.
const DOWN: Knock = { tones: [[114, 0.034, 0.8], [240, 0.027, 1], [428, 0.016, 0.62], [690, 0.008, 0.2]], knock: [1.9, 0.005, 1400], drop: 0.34, long: 0.24, slides: 0.004, soft: 2400, peak: 0.38 };
const UP: Knock = { tones: [[178, 0.016, 0.6], [352, 0.013, 0.7], [610, 0.008, 0.26]], knock: [1.5, 0.0035, 1700], drop: 0.14, long: 0.12, soft: 2400, peak: 0.1 };
/** One stop of a knob; the slide switch leaving one end, and home at the other. */
const STOP: Knock = { tones: [[260, 0.007, 0.5], [1180, 0.0035, 0.5], [2150, 0.002, 0.25]], knock: [0.6, 0.0015, 3400], drop: 0, long: 0.05, peak: 0.09 };
const SLID: Knock = { tones: [[205, 0.012, 0.8], [690, 0.007, 0.5], [1420, 0.003, 0.25]], knock: [0.9, 0.0025, 3000], drop: 0.1, long: 0.08, peak: 0.16 };

/** Chance that comes out the same each time for the same number. */
const dice = (seed: number): (() => number) => {
  let s = Math.imul(seed + 1, 0x9e3779b1) >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

function knock(rate: number, k: Knock, high: number, seed: number): Float32Array<ArrayBuffer> {
  const chance = dice(seed);
  const near = (by: number): number => 1 + (chance() * 2 - 1) * by;
  const out = new Float32Array(Math.ceil(k.long * rate));
  const tones = k.tones.map(([hz, dies, loud], i) => ({ hz: hz * high * near(i ? 0.025 : 0.008), dies: dies * near(0.1), loud: loud * near(0.16), at: 0 }));
  const [hiss, fades, bright] = k.knock;
  const pass = 1 - Math.exp((-2 * Math.PI * bright * near(0.12)) / rate);
  const all = 1 - Math.exp((-2 * Math.PI * (k.soft ?? 3600)) / rate);
  let [a, b, y] = [0, 0, 0];
  const lands = k.slides ?? 0;
  for (let i = 0; i < out.length; i++) {
    const t = i / rate - lands;
    // Twice through the same filter: the noise falls off steeply above its edge.
    a += (chance() * 2 - 1 - a) * pass;
    b += (a - b) * pass;
    let s = t < 0 ? b * 0.12 * (1 + t / lands) : 0;
    if (t >= 0) {
      const meets = 1 - Math.exp(-t / 0.0006);
      for (const q of tones) {
        q.at += (2 * Math.PI * q.hz * (1 + k.drop * Math.exp(-t / 0.011))) / rate;
        s += Math.sin(q.at) * q.loud * Math.exp(-t / q.dies) * meets;
      }
      s += b * hiss * 2.2 * Math.exp(-t / fades);
    }
    // Pressed a little flat, as a case of a certain weight does: small speakers cannot give the lowest tone, but can this.
    y += (Math.tanh(s * 1.3) - y) * all;
    out[i] = y;
  }
  // Out of the case and off the cloth, a moment later and duller.
  for (const [late, loud] of [[0.0031, 0.2], [0.0067, 0.13], [0.0113, 0.08]] as const) {
    const n = Math.round(late * near(0.05) * rate);
    for (let i = out.length - 1; i >= n; i--) out[i]! += out[i - n]! * loud;
  }
  const most = out.reduce((m, v) => Math.max(m, Math.abs(v)), 0);
  const tail = Math.round(0.012 * rate);
  for (let i = 0; i < out.length; i++) out[i]! *= (k.peak / most) * Math.min(1, (out.length - 1 - i) / tail);
  return out;
}

/** How high each key is beside the others: its own, always the same, and not in the order of the keys. */
const own = (i: number): number => 1 + (((i * 5) % 9) / 8 - 0.5) * 0.12;
export const press = (rate: number, key: number, take: number): Float32Array<ArrayBuffer> => knock(rate, DOWN, own(key), key * 31 + take);
export const lift = (rate: number, key: number, take: number): Float32Array<ArrayBuffer> => knock(rate, UP, own(key), key * 31 + take + 977);
export const stop = (rate: number, take: number): Float32Array<ArrayBuffer> => knock(rate, STOP, 1, take + 3001);
export function slid(rate: number, take: number): Float32Array<ArrayBuffer> {
  const [off, home] = [knock(rate, { ...SLID, peak: 0.05 }, 1.3, take + 4001), knock(rate, SLID, 1, take + 5003)];
  const late = Math.round(0.034 * rate);
  const out = new Float32Array(late + home.length);
  out.set(off.subarray(0, out.length));
  home.forEach((v, i) => (out[late + i]! += v));
  return out;
}
