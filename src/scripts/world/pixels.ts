// How the page on the screen becomes the message (DESIGN.md "The screen, simpler"): part mosaic, part dissolve. Block by
// block, from the bottom up and in the scattered order an old screen dithers in, the page coarsens to one flat square,
// the square turns to the message's colour, and the message comes back up in finer and finer squares out of it. It runs on
// the scroll, so it stops where you stop and plays back the way it came. Only squares that change are drawn.
import { picture } from './picture';

const DITHER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
const FINE = 5; // how many times a square can halve: 64, 32, 16, 8, 4
const STEPS = FINE * 2 + 1; // down the page's sizes, the turn, up the message's
const LAST = 0.44; // the share of the whole that one square takes
const SCATTER = 0.34; // how much of its turn is the dither's, the rest its height

/** One picture at every size of square, finest first, each a pixel to the square. */
function sizes(from: HTMLCanvasElement): HTMLCanvasElement[] {
  const all = [from];
  while (all.length < FINE) {
    const a = all.at(-1)!;
    const b = document.createElement('canvas');
    b.width = a.width / 2;
    b.height = a.height / 2;
    b.getContext('2d')!.drawImage(a, 0, 0, b.width, b.height);
    all.push(b);
  }
  return all;
}

export class Pixels {
  private c: CanvasRenderingContext2D;
  private page: HTMLCanvasElement[] = [];
  private next: HTMLCanvasElement[] = [];
  private was = new Int8Array();
  private cols = 0;
  private rows = 0;
  private light = '';

  constructor(
    private canvas: HTMLCanvasElement,
    private glass: HTMLElement,
    private from: HTMLElement,
    private to: HTMLElement,
  ) {
    this.c = canvas.getContext('2d')!;
  }
  private start(): void {
    const w = this.glass.offsetWidth;
    const h = this.glass.offsetHeight;
    const block = innerWidth < 768 ? 32 : 64;
    const n = 2 ** (FINE - 1);
    this.cols = Math.ceil(w / block);
    this.rows = Math.ceil(h / block);
    const [pw, ph] = [this.cols * n, this.rows * n];
    this.page = sizes(picture(this.from, this.glass, pw, ph, block / n));
    this.next = sizes(picture(this.to, this.glass, pw, ph, block / n));
    this.light = getComputedStyle(this.to).color;
    this.canvas.width = pw * 2;
    this.canvas.height = ph * 2;
    this.canvas.style.inlineSize = `${this.cols * block}px`;
    this.canvas.style.blockSize = `${this.rows * block}px`;
    this.c.imageSmoothingEnabled = false;
    this.was = new Int8Array(this.cols * this.rows).fill(-1);
  }
  /** The pictures are out of date. */
  stale(): void {
    this.page = [];
  }
  /** t: 0 the page, 1 the message. */
  at(t: number): void {
    const on = t > 0 && t < 1;
    this.canvas.hidden = !on;
    if (!on) return this.stale();
    if (!this.page.length) this.start();
    const { c, cols, rows, was } = this;
    const s = this.canvas.width / cols;
    for (let y = 0; y < rows; y++)
      for (let x = 0; x < cols; x++) {
        const turn = (DITHER[(y % 4) * 4 + (x % 4)]! / 15) * SCATTER + (1 - (y + 0.5) / rows) * (1 - SCATTER);
        const p = (t - turn * (1 - LAST)) / LAST;
        const step = p <= 0 ? -1 : Math.min(STEPS - 1, Math.floor(p * STEPS));
        const i = y * cols + x;
        if (was[i] === step) continue;
        was[i] = step;
        c.clearRect(x * s, y * s, s, s);
        if (step < 0) continue;
        const pic = step < FINE ? this.page[step]! : this.next[Math.min(FINE - 1, STEPS - 1 - step)]!;
        const q = pic.width / cols;
        c.drawImage(pic, x * q, y * q, q, q, x * s, y * s, s, s);
        // It turns lit, as a tube's dot does.
        if (step === FINE) {
          c.globalAlpha = 0.3;
          c.fillStyle = this.light;
          c.fillRect(x * s, y * s, s, s);
          c.globalAlpha = 1;
        }
      }
  }
}
