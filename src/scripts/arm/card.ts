// The SIM card as a rigid body: a flat plate with mass and spin that falls, lands on a corner, tips over, slides and
// settles. It collides with the bench, the wall, the sheet's edges, the base block and every part of the arm, which
// moves it by contact alone: the arm is a kinematic body, so a passing claw shoves the card along the bench.
// Sequential impulses with friction and restitution, a position pass for overlap, and sleep once it rests.
import { cardOutline, CARD, type Circle } from './parts';
import { clamp, type Vec } from './math';

/** Free space is where nx * x + ny * y >= d. */
export interface Plane {
  nx: number;
  ny: number;
  d: number;
}
/** A static box, px. */
export interface Box {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}
/** An arm circle with its velocity, px and px/s. */
export interface Mover extends Circle {
  vx: number;
  vy: number;
}
interface Edge {
  p: Vec;
  q: Vec;
  /** Outward normal. */
  nx: number;
  ny: number;
  len: number;
  /** Along the edge. */
  tx: number;
  ty: number;
}
interface Contact {
  /** The contact point, relative to the card's centre. */
  rx: number;
  ry: number;
  /** The way the card must move to get clear. */
  nx: number;
  ny: number;
  depth: number;
  /** The obstacle's velocity at the point. */
  vx: number;
  vy: number;
  /** A part of the arm, not the bench or the walls. */
  arm: boolean;
  pn: number;
  pt: number;
  kn: number;
  kt: number;
  bias: number;
}

const GRAVITY = 26; // u/s²
const FRICTION = 0.5;
const BOUNCE = 0.18;
const BOUNCE_ABOVE = 2; // u/s: slower impacts do not bounce
// A plate is no wheel: on the bench its spin bleeds away, so a hard landing tips it over once or twice, not along the
// bench like a coin.
const ROLL_DRAG = 5; // 1/s
const ITERATIONS = 10;
const SLOP = 0.004; // u of overlap left alone, so resting contacts do not chatter
const SLEEP_V = 0.05; // u/s
const SLEEP_W = 0.15; // rad/s
const SLEEP_AFTER = 0.35; // s
const VMAX = 14; // u/s
const WMAX = 40; // rad/s
// The arm pushes; it does not bat. A part moving faster than this counts as this fast, and a card it shoves never
// leaves much faster than the part that shoved it.
const PUSH_V = 4; // u/s
const PUSH_W = 10; // rad/s

export class Card {
  x = 0;
  y = 0;
  a = 0;
  vx = 0;
  vy = 0;
  w = 0;
  asleep = true;
  private still = 0;
  private u = 1;
  private local = cardOutline();
  private inertia = 1;

  size(u: number): void {
    this.u = u;
    const w = CARD.w * u;
    const h = CARD.h * u;
    this.inertia = (w * w + h * h) / 12;
  }

  place(x: number, y: number, a: number): void {
    Object.assign(this, { x, y, a, vx: 0, vy: 0, w: 0, asleep: true, still: 0 });
  }

  /** Let it fly from where it is. */
  throw(vx: number, vy: number, w: number): void {
    const cap = VMAX * this.u;
    const s = Math.hypot(vx, vy);
    const k = s > cap ? cap / s : 1;
    this.vx = vx * k;
    this.vy = vy * k;
    this.w = clamp(w, -WMAX, WMAX);
    this.asleep = false;
    this.still = 0;
  }

  /** The card's corners on the sheet, px. */
  corners(): Vec[] {
    const c = Math.cos(this.a);
    const s = Math.sin(this.a);
    return this.local.map((p) => ({ x: this.x + (p.x * c - p.y * s) * this.u, y: this.y + (p.x * s + p.y * c) * this.u }));
  }

  /** How far the deepest of these circles is into the card, px (0 when none touches it). */
  depth(circles: readonly Circle[]): number {
    const edges = this.edges();
    let most = 0;
    for (const m of circles) most = Math.max(most, this.hit(m, edges)?.depth ?? 0);
    return most;
  }

  /** fixed: solid circles (the arm's base housing), as solid as the bench. */
  step(dt: number, planes: readonly Plane[], boxes: readonly Box[], movers: readonly Mover[], fixed: readonly Circle[] = []): void {
    if (this.asleep) {
      // Only something moving can wake it: a part of the arm pressing in.
      const pushing = movers.filter((m) => Math.abs(m.vx) + Math.abs(m.vy) > 0.02 * this.u);
      if (!pushing.length || !this.contacts([], [], pushing).length) return;
      this.asleep = false;
      this.still = 0;
    }
    const u = this.u;
    this.vy += GRAVITY * u * dt;
    const contacts = this.contacts(planes, boxes, movers, fixed);
    for (const c of contacts) {
      const rn = c.rx * c.ny - c.ry * c.nx;
      c.kn = 1 / (1 + (rn * rn) / this.inertia);
      const rt = c.rx * -c.nx - c.ry * c.ny;
      c.kt = 1 / (1 + (rt * rt) / this.inertia);
      // Restitution only for real impacts on the bench and walls, so a resting card does not buzz and the arm pushes.
      const vn = this.relN(c);
      c.bias = !c.arm && vn < -BOUNCE_ABOVE * u ? -BOUNCE * vn : 0;
    }
    for (let it = 0; it < ITERATIONS; it++) {
      for (const c of contacts) {
        const vn = this.relN(c);
        const pn = Math.max(c.pn + (c.bias - vn) * c.kn, 0);
        const dn = pn - c.pn;
        c.pn = pn;
        this.push(c, dn * c.nx, dn * c.ny);
        // Friction along the surface, no stronger than the normal push allows.
        const tx = -c.ny;
        const ty = c.nx;
        const vt = this.relT(c, tx, ty);
        const lim = FRICTION * c.pn;
        const pt = clamp(c.pt - vt * c.kt, -lim, lim);
        const dt2 = pt - c.pt;
        c.pt = pt;
        this.push(c, dt2 * tx, dt2 * ty);
      }
    }
    // Squeezed between a claw and the bench, the solver can pile up a big push; the card still only goes about as
    // fast as what pushed it.
    const pushers = contacts.filter((c) => c.arm);
    const cap = pushers.length ? Math.max(...pushers.map((c) => Math.hypot(c.vx, c.vy))) * 1.15 + 0.5 * u : VMAX * u;
    const s = Math.hypot(this.vx, this.vy);
    if (s > cap) {
      this.vx *= cap / s;
      this.vy *= cap / s;
    }
    this.w = clamp(this.w, -(pushers.length ? PUSH_W : WMAX), pushers.length ? PUSH_W : WMAX);
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    this.a += this.w * dt;
    // Push out of what it still overlaps, without adding speed: a few passes, each against fresh contacts.
    for (let pass = 0; pass < 3; pass++) {
      const over = this.contacts(planes, boxes, movers, fixed).filter((c) => c.depth > SLOP * u);
      if (!over.length) break;
      for (const c of over) {
        const rn = c.rx * c.ny - c.ry * c.nx;
        const k = 1 / (1 + (rn * rn) / this.inertia);
        const p = Math.min(c.depth - SLOP * u, 0.2 * u) * 0.6 * k;
        this.x += p * c.nx;
        this.y += p * c.ny;
        this.a += (rn * p) / this.inertia;
      }
    }
    // The bench, the walls and the base are solid. Whatever the arm pushed, the card ends no deeper in them than
    // it rests (SLOP, so it still touches and its friction holds), moved straight out, never into the bench however
    // hard a claw presses it into a corner, and loses its speed into them.
    for (let pass = 0; pass < 3; pass++) {
      const solid = this.contacts(planes, boxes, [], fixed).filter((c) => c.depth > SLOP * u);
      if (!solid.length) break;
      let dx = 0;
      let dy = 0;
      for (const c of solid) {
        const need = c.depth - SLOP * u - (dx * c.nx + dy * c.ny);
        if (need > 0) {
          dx += need * c.nx;
          dy += need * c.ny;
        }
      }
      this.x += dx;
      this.y += dy;
      for (const c of solid) {
        const vn = this.vx * c.nx + this.vy * c.ny;
        if (vn < 0) {
          this.vx -= vn * c.nx;
          this.vy -= vn * c.ny;
        }
      }
    }
    // Air drag, a little, then sleep once it has stayed still on something.
    this.vx *= 1 - 0.15 * dt;
    this.vy *= 1 - 0.15 * dt;
    this.w *= 1 - (contacts.some((c) => !c.arm) ? ROLL_DRAG : 0.6) * dt;
    const slow = Math.hypot(this.vx, this.vy) < SLEEP_V * u && Math.abs(this.w) < SLEEP_W;
    this.still = slow && contacts.length ? this.still + dt : 0;
    if (this.still > SLEEP_AFTER) {
      this.vx = this.vy = this.w = 0;
      this.asleep = true;
    }
  }

  private relN(c: Contact): number {
    return (this.vx - this.w * c.ry - c.vx) * c.nx + (this.vy + this.w * c.rx - c.vy) * c.ny;
  }
  private relT(c: Contact, tx: number, ty: number): number {
    return (this.vx - this.w * c.ry - c.vx) * tx + (this.vy + this.w * c.rx - c.vy) * ty;
  }
  private push(c: Contact, px: number, py: number): void {
    this.vx += px;
    this.vy += py;
    this.w += (c.rx * py - c.ry * px) / this.inertia;
  }

  /** The card's edges with their outward normals. */
  private edges(): Edge[] {
    const pts = this.corners();
    return pts.map((p, i) => {
      const q = pts[(i + 1) % pts.length];
      const ex = q.x - p.x;
      const ey = q.y - p.y;
      const el = Math.hypot(ex, ey) || 1;
      // The outline runs clockwise on screen, so the outward normal is (ey, -ex).
      return { p, q, nx: ey / el, ny: -ex / el, len: el, tx: ex / el, ty: ey / el };
    });
  }

  /** Where a circle overlaps the card: the point on the card, the way the card must move to get clear, and how far. */
  private hit(m: Circle, edges: readonly Edge[]): { p: Vec; nx: number; ny: number; depth: number } | null {
    const reach = Math.hypot(CARD.w, CARD.h) * 0.5 * this.u;
    if (Math.hypot(m.x - this.x, m.y - this.y) > reach + m.r) return null;
    // The circle's centre inside the card: out through the nearest edge.
    let inside: { s: number; e: Edge } | null = null;
    for (const e of edges) {
      const s = (m.x - e.p.x) * e.nx + (m.y - e.p.y) * e.ny;
      if (s > 0) {
        inside = null;
        break;
      }
      if (!inside || s > inside.s) inside = { s, e };
    }
    if (inside) {
      const { s, e } = inside;
      return { p: { x: m.x - e.nx * s, y: m.y - e.ny * s }, nx: -e.nx, ny: -e.ny, depth: -s + m.r };
    }
    let best: Vec | null = null;
    let bd = Infinity;
    for (const e of edges) {
      const t = clamp((m.x - e.p.x) * e.tx + (m.y - e.p.y) * e.ty, 0, e.len);
      const c = { x: e.p.x + e.tx * t, y: e.p.y + e.ty * t };
      const d = Math.hypot(m.x - c.x, m.y - c.y);
      if (d < bd) {
        bd = d;
        best = c;
      }
    }
    if (!best || bd >= m.r || bd <= 1e-6) return null;
    return { p: best, nx: (best.x - m.x) / bd, ny: (best.y - m.y) / bd, depth: m.r - bd };
  }

  private contacts(planes: readonly Plane[], boxes: readonly Box[], movers: readonly Mover[], fixed: readonly Circle[] = []): Contact[] {
    const out: Contact[] = [];
    const pts = this.corners();
    const at = (p: Vec, nx: number, ny: number, depth: number, vx = 0, vy = 0): void => {
      out.push({ rx: p.x - this.x, ry: p.y - this.y, nx, ny, depth, vx, vy, arm: false, pn: 0, pt: 0, kn: 0, kt: 0, bias: 0 });
    };
    // Lying on the bench, a card the claw presses down on has nowhere to go but out to the side, so that is the way
    // it is pushed: it squirts out from under the talon instead of sinking into the bench.
    const floor = planes.find((pl) => pl.ny < -0.5);
    const resting = !!floor && pts.some((p) => floor.nx * p.x + floor.ny * p.y - floor.d < 0.03 * this.u);
    const armAt = (p: Vec, nx: number, ny: number, depth: number, m: Mover): void => {
      const s = Math.hypot(m.vx, m.vy);
      const k = s > PUSH_V * this.u ? (PUSH_V * this.u) / s : 1;
      if (resting && ny > 0.2) {
        const side = Math.sign(this.x - m.x) || 1;
        const sx = side * Math.max(Math.abs(nx), 0.8);
        const sy = ny * 0.25;
        const l = Math.hypot(sx, sy);
        nx = sx / l;
        ny = sy / l;
      }
      at(p, nx, ny, depth, m.vx * k, m.vy * k);
      out[out.length - 1].arm = true;
    };
    const edges = this.edges();
    const inside = (v: Vec): { s: number; e: Edge } | null => {
      let best: { s: number; e: Edge } | null = null;
      for (const e of edges) {
        const s = (v.x - e.p.x) * e.nx + (v.y - e.p.y) * e.ny;
        if (s > 0) return null;
        if (!best || s > best.s) best = { s, e };
      }
      return best;
    };
    // The arm first and the bench, walls and base last: each pass ends on the fixed things, so a claw pressing down can
    // squeeze the card out sideways but never through the bench.
    for (const m of movers) {
      const h = this.hit(m, edges);
      if (h) armAt(h.p, h.nx, h.ny, h.depth, m);
    }
    for (const m of fixed) {
      const h = this.hit(m, edges);
      if (h) at(h.p, h.nx, h.ny, h.depth);
    }
    for (const pl of planes) {
      for (const p of pts) {
        const s = pl.nx * p.x + pl.ny * p.y - pl.d;
        if (s < 0) at(p, pl.nx, pl.ny, -s);
      }
    }
    for (const b of boxes) {
      for (const p of pts) {
        const dl = p.x - b.x0;
        const dr = b.x1 - p.x;
        const dt = p.y - b.y0;
        const db = b.y1 - p.y;
        if (dl <= 0 || dr <= 0 || dt <= 0 || db <= 0) continue;
        const m = Math.min(dl, dr, dt, db);
        if (m === dt) at(p, 0, -1, dt);
        else if (m === dl) at(p, -1, 0, dl);
        else if (m === dr) at(p, 1, 0, dr);
        else at(p, 0, 1, db);
      }
      for (const v of [
        { x: b.x0, y: b.y0 },
        { x: b.x1, y: b.y0 },
        { x: b.x1, y: b.y1 },
        { x: b.x0, y: b.y1 },
      ]) {
        const hit = inside(v);
        if (hit) at({ x: v.x - hit.e.nx * hit.s, y: v.y - hit.e.ny * hit.s }, -hit.e.nx, -hit.e.ny, -hit.s);
      }
    }
    return out;
  }
}
