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
/** One thing rubbing along another: noise between two heights (Hz), uneven, swelling and dying away. */
interface Rub { low: number; high: number; long: number; peak: number; /** How many times a second it catches. */ grain: number }
function rub(rate: number, k: Rub, seed: number): Float32Array<ArrayBuffer> {
  const chance = dice(seed);
  const out = new Float32Array(Math.ceil(k.long * rate));
  const [top, floor] = [k.high, k.low].map((hz) => 1 - Math.exp((-2 * Math.PI * hz) / rate)) as [number, number];
  const every = Math.round(rate / k.grain);
  let [a, b, c, from, to] = [0, 0, 0, 0.6, 1];
  for (let i = 0; i < out.length; i++) {
    a += (chance() * 2 - 1 - a) * top;
    b += (a - b) * top;
    c += (b - c) * floor;
    if (i % every === 0) [from, to] = [to, 0.35 + chance() * 0.65];
    out[i] = (b - c) * Math.sin((Math.PI * i) / (out.length - 1)) ** 1.5 * (from + ((to - from) * (i % every)) / every);
  }
  const most = out.reduce((m, v) => Math.max(m, Math.abs(v)), 0);
  for (let i = 0; i < out.length; i++) out[i]! *= k.peak / most;
  return out;
}
/** Some of these, each this much later than the first (seconds), heard as one. */
function together(rate: number, all: readonly (readonly [at: number, s: Float32Array])[]): Float32Array<ArrayBuffer> {
  const out = new Float32Array(Math.max(...all.map(([at, s]) => Math.round(at * rate) + s.length)));
  for (const [at, s] of all) {
    const n = Math.round(at * rate);
    for (let i = 0; i < s.length; i++) out[n + i]! += s[i]!;
  }
  return out;
}

/** How high each key is beside the others: its own, always the same, and not in the order of the keys. */
const own = (i: number): number => 1 + (((i * 5) % 9) / 8 - 0.5) * 0.12;
export const press = (rate: number, key: number, take: number): Float32Array<ArrayBuffer> => knock(rate, DOWN, own(key), key * 31 + take);
export const lift = (rate: number, key: number, take: number): Float32Array<ArrayBuffer> => knock(rate, UP, own(key), key * 31 + take + 977);
export const stop = (rate: number, take: number): Float32Array<ArrayBuffer> => knock(rate, STOP, 1, take + 3001);
export function slid(rate: number, take: number): Float32Array<ArrayBuffer> {
  const [off, home] = [knock(rate, { ...SLID, peak: 0.05 }, 1.3, take + 4001), knock(rate, SLID, 1, take + 5003)];
  return together(rate, [[0, off], [0.034, home]]);
}

// The cube: a light magnetic one (the owner's word: a GAN). Hollow thin plastic, so high and dry with little body under it; a
// layer glides, then its magnets pull it home, and its pieces land a few thousandths of a second apart.
const SNAP: Knock = { tones: [[430, 0.008, 0.4], [1180, 0.0055, 0.8], [2080, 0.0038, 0.6], [3350, 0.0022, 0.28]], knock: [1.5, 0.0016, 4300], drop: 0, long: 0.06, soft: 7000, peak: 0.13 };
export const snap = (rate: number, take: number): Float32Array<ArrayBuffer> => together(rate, [
  [0, knock(rate, { ...SNAP, peak: 0.055 }, 1.17, take + 6007)],
  [0.0045 + (take % 3) * 0.0011, knock(rate, SNAP, 1 + ((take * 3) % 8) * 0.008, take + 6101)],
  [0.011 + (take % 4) * 0.0012, knock(rate, { ...SNAP, peak: 0.04 }, 1.31, take + 6203)],
]);
export const glide = (rate: number, take: number): Float32Array<ArrayBuffer> => rub(rate, { low: 1100, high: 4200, long: 0.15, peak: 0.032, grain: 95 }, take + 7001);

// A jar of beads, touched: it rocks on its foot as the engine has it (engine/src/beads.rs: how often, how soon over), and each
// time it comes down the beads go over to the other side and knock on the glass and on one another.
const [OFTEN, FADE, ROCKS] = [3.3, 2.1, 10];
const FOOT: Knock = { tones: [[190, 0.014, 0.8], [1460, 0.01, 0.3], [3900, 0.012, 0.1]], knock: [1.2, 0.003, 1500], drop: 0.1, long: 0.07, soft: 5000, peak: 0.05 };
const BEAD: Knock = { tones: [[1750, 0.0028, 0.7], [3100, 0.0022, 0.6], [5200, 0.003, 0.22]], knock: [0.8, 0.0008, 5000], drop: 0, long: 0.016, soft: 7500, peak: 1 };
export function rattle(rate: number, take: number): Float32Array<ArrayBuffer> {
  const chance = dice(take + 8101);
  // A few beads, each heard many times.
  const beads = Array.from({ length: 8 }, (_, i) => knock(rate, BEAD, 0.8 + chance() * 0.5, take * 20 + i + 8200));
  const all: [number, Float32Array][] = [];
  for (let n = 0; n < ROCKS; n++) {
    const at = n / (OFTEN * 2);
    const loud = Math.exp(-FADE * at) * (n ? 1 : 0.55);
    if (n) all.push([at, knock(rate, { ...FOOT, peak: FOOT.peak * loud }, 1, take * 20 + n + 8500)]);
    for (let i = Math.round(26 * loud); i; i--) {
      const hard = loud * (0.02 + 0.062 * chance() ** 2);
      // Most of them soon after it tips, the last ones late.
      all.push([at + 0.02 + 0.13 * chance() ** 1.6, beads[Math.floor(chance() * beads.length)]!.map((v) => v * hard)]);
    }
  }
  return together(rate, all);
}

// The journal: its elastic let go or put back, its stiff clear cover down on the cloth or shut on the pages, a page turned over,
// and the rubber stamp.
const BAND: Knock = { tones: [[310, 0.011, 0.7], [820, 0.006, 0.5], [1500, 0.003, 0.25]], knock: [1.6, 0.0022, 2600], drop: 0.5, long: 0.08, peak: 0.07 };
const BOARD: Knock = { tones: [[135, 0.024, 0.7], [330, 0.016, 0.8], [760, 0.008, 0.35]], knock: [2.6, 0.009, 1800], drop: 0.15, long: 0.18, peak: 0.13 };
const STAMP: Knock = { tones: [[150, 0.02, 0.9], [345, 0.013, 0.7], [610, 0.007, 0.3]], knock: [2, 0.005, 1300], drop: 0.25, long: 0.14, peak: 0.15 };
export const band = (rate: number, take: number): Float32Array<ArrayBuffer> => knock(rate, BAND, 1, take + 9001);
export const board = (rate: number, take: number): Float32Array<ArrayBuffer> => knock(rate, BOARD, 1, take + 9101);
export const stamp = (rate: number, take: number): Float32Array<ArrayBuffer> => knock(rate, STAMP, 1, take + 9201);
/** Lifted, over, and laid down flat. */
export const leaf = (rate: number, take: number): Float32Array<ArrayBuffer> => together(rate, [
  [0, rub(rate, { low: 900, high: 3800, long: 0.34, peak: 0.03, grain: 60 }, take + 9301)],
  [0.3, rub(rate, { low: 500, high: 2600, long: 0.42, peak: 0.045, grain: 38 }, take + 9401)],
]);

// The laptop's lid: off the rubber it lay on, and shut on it again.
const LID: Knock = { tones: [[122, 0.022, 0.8], [285, 0.014, 0.8], [540, 0.008, 0.35]], knock: [1.5, 0.005, 1300], drop: 0.2, long: 0.16, soft: 2800, peak: 0.16 };
export const shut = (rate: number, take: number): Float32Array<ArrayBuffer> => knock(rate, LID, 1, take + 9501);
export const ajar = (rate: number, take: number): Float32Array<ArrayBuffer> => knock(rate, { ...LID, peak: 0.05 }, 1.7, take + 9601);
