// A hose: a chain of points with a fixed length and some stiffness, pinned at both ends along set directions (Verlet
// integration). It lags, swings and settles as the arm moves, like the cables in the owner's sketch.
import type { Vec } from './math';

export interface End {
  p: Vec;
  /** The hose's direction at this end, pointing from the start toward the end (unit). */
  t: Vec;
}

const DAMP = 0.985; // velocity kept per step
const ITERATIONS = 6;

export class Rope {
  pts: Vec[] = [];
  private prev: Vec[] = [];
  private seg = 0;
  private bend = 0;
  /** px per u, so gravity scales with the drawing. */
  private u = 1;
  /** How far the points moved in the last step, px. */
  motion = 0;

  /** n points; gravity in u/s²; stiff 0..1 limits how sharply it can bend. */
  constructor(
    private readonly n: number,
    private readonly gravity: number,
    private readonly stiff: number,
  ) {}

  /** Lay it out along the straight line between its ends: length px, u px. */
  reset(a: End, b: End, length: number, u: number): void {
    this.u = u;
    this.seg = length / (this.n - 1);
    this.bend = 2 * this.seg * Math.cos(((1 - this.stiff) * Math.PI) / 2 / 2 + 0.05);
    this.pts = [];
    for (let i = 0; i < this.n; i++) {
      const t = i / (this.n - 1);
      this.pts.push({ x: a.p.x + (b.p.x - a.p.x) * t, y: a.p.y + (b.p.y - a.p.y) * t });
    }
    this.prev = this.pts.map((p) => ({ ...p }));
    this.pin(a, b);
  }

  /** floor: a y it cannot hang below (the bench), px. */
  step(dt: number, a: End, b: End, floor = Infinity): void {
    const g = this.gravity * this.u * dt * dt;
    let motion = 0;
    for (let i = 2; i < this.n - 2; i++) {
      const p = this.pts[i];
      const q = this.prev[i];
      const vx = (p.x - q.x) * DAMP;
      const vy = (p.y - q.y) * DAMP;
      q.x = p.x;
      q.y = p.y;
      p.x += vx;
      p.y += vy + g;
      motion = Math.max(motion, Math.abs(vx) + Math.abs(vy));
    }
    for (let it = 0; it < ITERATIONS; it++) {
      this.pin(a, b);
      for (let i = 0; i < this.n - 1; i++) this.keep(i, i + 1, this.seg, 0);
      for (let i = 0; i < this.n - 2; i++) this.keep(i, i + 2, this.bend, 1);
      for (let i = 2; i < this.n - 2; i++) this.pts[i].y = Math.min(this.pts[i].y, floor);
    }
    this.pin(a, b);
    this.motion = motion;
  }

  /** The ends and the points next to them follow the arm, so the hose leaves each end along its direction. */
  private pin(a: End, b: End): void {
    const n = this.n;
    const set = (i: number, x: number, y: number): void => {
      this.pts[i].x = this.prev[i].x = x;
      this.pts[i].y = this.prev[i].y = y;
    };
    set(0, a.p.x, a.p.y);
    set(1, a.p.x + a.t.x * this.seg, a.p.y + a.t.y * this.seg);
    set(n - 1, b.p.x, b.p.y);
    set(n - 2, b.p.x - b.t.x * this.seg, b.p.y - b.t.y * this.seg);
  }

  /** Hold two points at a distance (mode 0), or at least that far apart (mode 1, the stiffness). */
  private keep(i: number, j: number, len: number, mode: 0 | 1): void {
    const p = this.pts[i];
    const q = this.pts[j];
    const dx = q.x - p.x;
    const dy = q.y - p.y;
    const d = Math.hypot(dx, dy) || 1e-6;
    if (mode === 1 && d >= len) return;
    const fixedP = i < 2 || i > this.n - 3;
    const fixedQ = j < 2 || j > this.n - 3;
    if (fixedP && fixedQ) return;
    const k = (d - len) / d;
    const wp = fixedP ? 0 : fixedQ ? 1 : 0.5;
    const wq = fixedQ ? 0 : fixedP ? 1 : 0.5;
    p.x += dx * k * wp;
    p.y += dy * k * wp;
    q.x -= dx * k * wq;
    q.y -= dy * k * wq;
  }
}
