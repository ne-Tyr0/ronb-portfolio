// The crash game's rules (DESIGN.md "Crash screen", "C, smoother"): one wave. The bugs break out of the frame the crash
// screen showed them in, one behind the other, each in its own direction, and curve up into their places in the
// formation. Then the formation sways across the column
// and steps down, so that whatever is left of it lands on the ship at the end of the wave (--crash-wave); fewer bugs
// sway faster. The front bugs spit down at the ship. The ship moves along the foot and fires up, two shots at a time at
// most; a spit that hits it takes a heart, and it blinks while its shield recovers. The wave ends when the bugs are
// cleared, the third heart goes, or the formation lands. Everything is in dots, and every frame the bugs' places are
// worked out again from the layout, so a resize keeps the game.
import { SHIP, SPIT } from './bitmaps';
import type { Dots } from './dots';
import { FORM_H, FORM_W, HITS, PER, SPRITE, formation, home, layout, sky, slot, type Bug, type Game, type Layout, type Spot } from './scene';

export type End = 'clear' | 'shield' | 'landed';

/** What the player is doing: the keys held, where the pointer aims (a column, dots), and whether the ship fires on
 *  its own (a touch screen). */
export interface Input {
  left: boolean;
  right: boolean;
  fire: boolean;
  aim: number | null;
  auto: boolean;
}

/** The rules' numbers: seconds, or a share of the column or of the way down it. */
const RULE = {
  /** The ship crosses the column in this long, on the keys; following the pointer, faster. */
  cross: 1.1,
  follow: 1.8,
  /** Two shots up at most, this far apart; a shot climbs from the ship to the formation's top in this long. */
  shots: 2,
  cool: 0.22,
  coolAuto: 0.3,
  climb: 0.6,
  /** A spit falls the same way in this long; three down at most, one every so often, more often as fewer are left. */
  fall: 2.2,
  spits: 3,
  spitEvery: [1.7, 0.85] as const,
  /** This share of the spits comes from the bug over the ship. */
  aimed: 0.45,
  /** The formation sways once in this long, full and down to one bug. */
  sway: [5, 2.4] as const,
  /** It steps down this many times in the wave, the last step landing it. */
  steps: 15,
  /** A burst lasts this long; the shield recovers in this long. */
  burst: 0.7,
  shield: 1.6,
} as const;

const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;

/** How wide the bugs fan out of the frame, radians from the steepest to the flattest. */
const FAN = 1.2;

export class Wave {
  readonly g: Game;
  end: End | null = null;
  private L!: Layout;
  /** Seconds since the entry began, and since the wave proper began (negative during the entry). */
  private wave: number;
  private readonly enter: number;
  private readonly stagger: number;
  private readonly length: number;
  /** The sway's phase, the formation's drop so far (dots), and the steps taken. */
  private phase = 0;
  private drop = 0;
  private steps = 0;
  private cool = 0;
  private spitIn: number = RULE.spitEvery[0];
  private hurt = 0;
  /** The ship, as a share of its run along the column. */
  private u = 0.5;
  /** The frame the bugs break out of, as a share of the screen, and in dots. */
  private from: Spot = { x: 0, y: 0 };

  constructor(
    d: Dots,
    /** Where the frame is on the screen, as a share of its width and height. */
    private readonly origin: Spot,
    /** The timing tokens, in seconds. */
    t: { enter: number; stagger: number; wave: number },
  ) {
    this.enter = t.enter;
    this.stagger = t.stagger;
    this.length = t.wave;
    this.wave = -(t.enter + t.stagger * (PER * 4 - 1));
    const bugs = formation(d);
    this.g = { t: 0, shipX: 0, bugs, shots: [], spits: [], bursts: [], stars: [], hits: 0, say: `${bugs.length} BUGS LOOSE`, ship: true, frame: null };
    this.fit(d);
  }

  /** The screen changed size: the layout again; shots and spits in flight are dropped. */
  fit(d: Dots): void {
    this.L = layout(d);
    this.g.stars = sky(d);
    this.g.shots = [];
    this.g.spits = [];
    this.from = { x: Math.round(this.origin.x * d.cols), y: Math.round(this.origin.y * d.rows) };
    this.place();
  }

  /** The entry over at once: every bug in its place in the formation, at rest (a cut flew them there itself). */
  arrive(): void {
    this.wave = Math.max(0, this.wave);
    this.place();
  }

  get alive(): number {
    return this.g.bugs.reduce((n, b) => n + (b.alive ? 1 : 0), 0);
  }

  update(dt: number, k: Input): void {
    const g = this.g;
    g.t += dt;
    this.wave += dt;
    for (const b of g.bursts) b.t += dt / RULE.burst;
    g.bursts = g.bursts.filter((b) => b.t < 1);
    if (this.end) return this.place();
    this.ship(dt, k);
    if (this.wave < 0) return this.place();
    g.frame = null;
    const killed = 1 - this.alive / g.bugs.length;
    this.phase += (dt * Math.PI * 2) / lerp(RULE.sway[0], RULE.sway[1], killed);
    this.descend();
    this.place();
    this.fire(dt, k);
    this.spit(dt, killed);
    this.hits();
    const left = this.alive;
    if (!this.end && left === 0) this.finish('clear');
    if (!this.end) g.say = left === 1 ? '1 BUG LOOSE' : `${left} BUGS LOOSE`;
  }

  private ship(dt: number, k: Input): void {
    const L = this.L;
    if (k.aim !== null) {
      const span = Math.max(1, L.w - SHIP.w - 2);
      const want = Math.max(0, Math.min(1, (k.aim - L.x0 - (SHIP.w >> 1) - 1) / span));
      const step = dt / RULE.cross * RULE.follow;
      this.u += Math.max(-step, Math.min(step, want - this.u));
    } else this.u += ((k.right ? 1 : 0) - (k.left ? 1 : 0)) * (dt / RULE.cross);
    this.u = Math.max(0, Math.min(1, this.u));
    this.g.shipX = Math.round(L.x0 + (SHIP.w >> 1) + 1 + this.u * Math.max(0, L.w - SHIP.w - 2));
    this.hurt = Math.max(0, this.hurt - dt);
    this.g.ship = this.end !== 'shield' && (this.hurt === 0 || Math.floor(this.hurt * 10) % 2 === 0);
  }

  /** Every bug where it should be: in flight to its place during the entry, else in the formation. */
  private place(): void {
    const L = this.L;
    const o = home(L);
    const room = Math.max(0, (L.w - FORM_W) / 2 - 1);
    const fx = o.x + Math.round(room * Math.sin(this.phase));
    const fy = o.y + this.drop;
    const n = this.g.bugs.length;
    let next = true;
    this.g.bugs.forEach((b, order) => {
      const to = slot(b, fx, fy);
      b.wait = false;
      if (this.wave >= 0) return void Object.assign(b, to);
      // In flight: the back rows leave first, one behind the other, each in its own direction, a fan from steep (the
      // left of the formation) to flat (its right), and curve up into their places from under them, so none crosses a
      // row already in place. A bug leaves at its fastest and slows into its place; the way is short, so it moves a
      // few dots a frame at most, never leaps. Only the next to leave shows in the frame.
      const t0 = this.wave + this.enter + this.stagger * (n - 1) - this.stagger * order;
      const p = Math.max(0, Math.min(1, t0 / this.enter));
      if (p === 0) {
        b.wait = !next;
        next = false;
      }
      const e = Math.sin((Math.PI / 2) * p);
      const s = SPRITE[b.kind][0]!;
      const a = { x: this.from.x - (s.w >> 1), y: this.from.y - (s.h >> 1) };
      const far = Math.hypot(to.x - a.x, to.y - a.y);
      const aim = Math.atan2(a.y - to.y, to.x - a.x) + (0.5 - b.i / Math.max(1, PER - 1)) * FAN + (b.j - 1.5) * 0.08;
      const turn = Math.max(0.05, Math.min(Math.PI / 2, aim));
      const c1 = { x: a.x + Math.cos(turn) * far * 0.45, y: a.y - Math.sin(turn) * far * 0.45 };
      const c2 = { x: to.x, y: to.y + Math.max(6, (a.y - to.y) * 0.35) };
      const m = 1 - e;
      b.x = Math.round(m ** 3 * a.x + 3 * m * m * e * c1.x + 3 * m * e * e * c2.x + e ** 3 * to.x);
      b.y = Math.round(m ** 3 * a.y + 3 * m * m * e * c1.y + 3 * m * e * e * c2.y + e ** 3 * to.y);
    });
    // The frame shows while the bugs leave it, and dims once the last is out.
    this.g.frame = this.wave < 0 && !this.end ? { x: this.from.x, y: this.from.y, level: this.wave < -this.enter ? 2 : 1 } : null;
  }

  /** A step down each share of the wave, an even share of what is left of the way, so the last step lands it. */
  private descend(): void {
    const due = Math.min(RULE.steps, Math.floor((this.wave / this.length) * RULE.steps));
    while (this.steps < due) {
      this.steps++;
      const left = this.landY() - this.bottom();
      this.drop += Math.max(0, Math.round(left / (RULE.steps - this.steps + 1)));
    }
    if (this.alive && this.bottom() >= this.landY()) this.finish('landed');
  }

  /** The formation lands when its lowest bug reaches the ship's wings. */
  private landY(): number {
    return this.L.shipY + 11;
  }

  /** The foot of the lowest bug left, as the formation stands now (dots). */
  private bottom(): number {
    let y = 0;
    const o = home(this.L);
    for (const b of this.g.bugs) {
      if (!b.alive) continue;
      const s = SPRITE[b.kind][0]!;
      y = Math.max(y, slot(b, 0, o.y + this.drop).y + s.h);
    }
    return y || this.L.top + FORM_H;
  }

  private fire(dt: number, k: Input): void {
    const g = this.g;
    const L = this.L;
    this.cool -= dt;
    if ((k.fire || k.auto) && this.cool <= 0 && g.shots.length < RULE.shots) {
      g.shots.push({ x: g.shipX, y: L.shipY - 3 });
      this.cool = k.auto && !k.fire ? RULE.coolAuto : RULE.cool;
    }
    const v = ((L.shipY - L.top) / RULE.climb) * dt;
    g.shots = g.shots.filter((s) => {
      const y0 = s.y;
      s.y -= v;
      for (const b of g.bugs) {
        if (!b.alive) continue;
        const sp = SPRITE[b.kind][0]!;
        if (s.x >= b.x && s.x < b.x + sp.w && s.y < b.y + sp.h && y0 + 2 >= b.y) {
          b.alive = false;
          g.bursts.push({ x: b.x + (sp.w >> 1), y: b.y + (sp.h >> 1), t: 0, seed: Math.random() * 100 });
          return false;
        }
      }
      return s.y > L.say;
    });
  }

  private spit(dt: number, killed: number): void {
    const g = this.g;
    const L = this.L;
    this.spitIn -= dt;
    if (this.spitIn <= 0 && g.spits.length < RULE.spits) {
      // The front bug of each column; most often the one over the ship.
      const front = new Map<number, Bug>();
      for (const b of g.bugs) if (b.alive && (front.get(b.i)?.j ?? -1) < b.j) front.set(b.i, b);
      const list = [...front.values()];
      if (list.length) {
        const near = list.reduce((a, b) => (Math.abs(b.x + 5 - g.shipX) < Math.abs(a.x + 5 - g.shipX) ? b : a));
        const b = Math.random() < RULE.aimed ? near : (list[Math.floor(Math.random() * list.length)] as Bug);
        const sp = SPRITE[b.kind][0]!;
        g.spits.push({ x: b.x + (sp.w >> 1) - 1, y: b.y + sp.h });
      }
      this.spitIn = lerp(RULE.spitEvery[0], RULE.spitEvery[1], killed) * (0.7 + Math.random() * 0.6);
    }
    const v = ((L.shipY - L.top) / RULE.fall) * dt;
    for (const s of g.spits) s.y += v;
    g.spits = g.spits.filter((s) => s.y < L.foot + 8);
  }

  /** A spit on the ship: its hull, or the pods either side at the back. */
  private hits(): void {
    const g = this.g;
    if (this.hurt > 0 || !g.ship) return;
    const y = this.L.shipY;
    const x = g.shipX;
    const on = (s: Spot): boolean => {
      const l = s.x;
      const r = s.x + SPIT.w - 1;
      const t = s.y;
      const btm = s.y + SPIT.h - 1;
      const hull = r >= x - 2 && l <= x + 2 && btm >= y && t <= y + SHIP.h - 2;
      const pods = r >= x - 8 && l <= x + 8 && btm >= y + 11 && t <= y + 15;
      return hull || pods;
    };
    const hit = g.spits.find(on);
    if (!hit) return;
    g.hits++;
    g.spits = [];
    g.bursts.push({ x: hit.x + 1, y: hit.y + SPIT.h, t: 0.15, seed: Math.random() * 100 });
    if (g.hits >= HITS) {
      g.bursts.push({ x, y: y + 9, t: 0, seed: 3 }, { x: x - 6, y: y + 13, t: 0.1, seed: 5 }, { x: x + 6, y: y + 13, t: 0.2, seed: 9 });
      this.finish('shield');
    } else this.hurt = RULE.shield;
  }

  private finish(how: End): void {
    this.end = how;
    this.g.shots = [];
    this.g.spits = [];
    this.g.say = how === 'clear' ? 'ALL CLEAR' : how === 'shield' ? 'SHIELD DOWN' : 'BUGS LANDED';
    this.g.ship = how !== 'shield';
  }
}
