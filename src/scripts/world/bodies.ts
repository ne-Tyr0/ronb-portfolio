// Things with weight (DESIGN.md "The machine on the bench"): rigid bodies made of circles, for what hangs on Work's wall,
// stands on the hero's name, sits in About's sentence, lies on the Lab's mat and lands on the bench. Strings pull and never
// push; a hand is a spring at the point it took hold; the claw is a string whose nail moves. Sequential impulses, four
// steps a frame, and nothing runs once all is still.
import type { Pt } from '../pen';

export interface Rope {
  /** The nail, and where on the thing (from its middle, unturned) it is tied. */
  nx: number;
  ny: number;
  hx: number;
  hy: number;
  len: number;
  on: boolean;
  p: number;
}
export interface Body {
  el: HTMLElement;
  id: string;
  k: number;
  x: number;
  y: number;
  a: number;
  vx: number;
  vy: number;
  w: number;
  m: number;
  j: number;
  c: { x: number; y: number; r: number }[];
  ropes: Rope[];
  hw: number;
  hh: number;
  /** A sign: things knock it only once they are down. */
  sign: boolean;
  /** Its name, kept level. */
  tag: HTMLElement | null;
  tagW: number;
  down: boolean;
  /** Out of play: not moved, drawn or hit. */
  off: boolean;
  /** Pulled back to a place (a slot in a sentence, an angle its words read at), with this much of a spring. */
  home: { x: number; y: number; a: number; k: number; turn: number } | null;
}
export interface Solid {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}
export interface Rules {
  /** px/s². 0 is a table seen from above, where things slide to a stop. */
  g: number;
  /** Lines and nails are drawn into this. */
  strings?: SVGSVGElement | null;
  /** Each frame, before it moves. */
  before?(dt: number): void;
  /** Something hit something this hard (px/s), here. b is null for the floor, a wall or a solid. */
  hit?(a: Body, b: Body | null, speed: number, x: number, y: number): void;
  /** Taken hold of, moved while held, and let go; far: it was dragged, not clicked. */
  took?(b: Body): void;
  pull?(b: Body, x: number, y: number): void;
  freed?(b: Body, far: boolean): void;
  click?(b: Body, e: MouseEvent): void;
  /** What the pointer brushes past, it nudges, this much. */
  brush?: number;
}
interface Hit {
  a: Body;
  b: Body | null;
  x: number;
  y: number;
  nx: number;
  ny: number;
  d: number;
  p: number;
  q: number;
}

const SVG = 'http://www.w3.org/2000/svg';
const FAR = 7; // px of drag that make it no click
const DRAG = { hung: 0.55, hungTurn: 1.1, free: 0.25, freeTurn: 0.9, table: 3.4, tableTurn: 4.2 };
export const isStill = (): boolean => document.documentElement.dataset.motion === 'still' || matchMedia('(prefers-reduced-motion: reduce)').matches;
const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));

export class World {
  readonly bodies: Body[] = [];
  solids: Solid[] = [];
  w = 0;
  floor = 0;
  /** The floor is open: what falls is gone. */
  open = false;
  /** Signs are passed by, not knocked. */
  apart = false;
  private lines = new Map<Body, SVGGElement>();
  private hand = { b: null as Body | null, x: 0, y: 0, hx: 0, hy: 0, sx: 0, sy: 0, far: false, id: -1 };
  private mouse = { x: -1e4, y: -1e4, vx: 0, vy: 0, t: 0 };
  private raf = 0;
  private last = 0;
  private calm = 0;
  readonly still = isStill();

  constructor(
    readonly root: HTMLElement,
    private rules: Rules,
  ) {
    root.addEventListener('pointermove', (e) => this.moved(e));
  }

  /** Add an element: its circles, unscaled. It is drawn by its middle. */
  add(el: HTMLElement, circles: readonly (readonly [number, number, number])[], size: Pt, k = 1, sign = false): Body {
    const b: Body = {
      el, id: el.dataset.thing ?? '', k, x: 0, y: 0, a: 0, vx: 0, vy: 0, w: 0, m: 1, j: 1, c: [], ropes: [], hw: 0, hh: 0, sign, tag: el.classList.contains('loose') ? el.querySelector<HTMLElement>('.tag') : null, tagW: 0, down: false, off: false, home: null,
    };
    this.size(b, circles, size, k);
    this.bodies.push(b);
    if (this.rules.strings) {
      const g = document.createElementNS(SVG, 'g');
      this.rules.strings.append(g);
      this.lines.set(b, g);
    }
    this.hold(b);
    return b;
  }
  size(b: Body, circles: readonly (readonly [number, number, number])[], [w, h]: Pt, k: number): void {
    b.k = k;
    b.tagW = b.tag?.offsetWidth ?? 0;
    b.hw = (w / 2) * k;
    b.hh = (h / 2) * k;
    b.c = circles.map(([x, y, r]) => ({ x: x * k, y: y * k, r: r * k }));
    b.m = Math.max(0.3, (b.hw * b.hh) / 14000);
    b.j = (b.m * (b.hw * b.hw + b.hh * b.hh)) / 2.6;
  }
  /** A point of the thing, from its middle, on the page. */
  at(b: Body, x: number, y: number): Pt {
    const c = Math.cos(b.a);
    const s = Math.sin(b.a);
    return [b.x + x * c - y * s, b.y + x * s + y * c];
  }
  /** The pointer, in the world's own px, however it is scaled. */
  local(e: { clientX: number; clientY: number }): Pt {
    const r = this.root.getBoundingClientRect();
    const k = r.width / (this.root.offsetWidth || 1) || 1;
    return [(e.clientX - r.left) / k, (e.clientY - r.top) / k];
  }
  get held(): Body | null {
    return this.hand.b;
  }

  private moved(e: PointerEvent): void {
    const [x, y] = this.local(e);
    const { mouse, hand } = this;
    const dt = Math.max(0.004, (e.timeStamp - mouse.t) / 1000);
    const fresh = e.timeStamp - mouse.t < 120;
    mouse.vx = fresh ? mouse.vx * 0.5 + clamp((x - mouse.x) / dt, -3000, 3000) * 0.5 : 0;
    mouse.vy = fresh ? mouse.vy * 0.5 + clamp((y - mouse.y) / dt, -3000, 3000) * 0.5 : 0;
    mouse.x = x;
    mouse.y = y;
    mouse.t = e.timeStamp;
    if (hand.b && hand.id === e.pointerId) {
      hand.x = x;
      hand.y = y;
      if (!hand.far && Math.hypot(x - hand.sx, y - hand.sy) > FAR) hand.far = true;
      if (hand.far) this.rules.pull?.(hand.b, x, y);
      return this.wake();
    }
    // Brushed past, it moves.
    const much = this.rules.brush;
    if (!much || e.pointerType !== 'mouse' || this.still) return;
    for (const b of this.bodies) {
      if (b.off || !this.over(b, x, y)) continue;
      this.push(b, x, y, mouse.vx * b.m * much, mouse.vy * b.m * much * 0.35);
      this.wake();
    }
  }
  over(b: Body, x: number, y: number): boolean {
    return b.c.some((c) => {
      const [cx, cy] = this.at(b, c.x, c.y);
      return Math.hypot(cx - x, cy - y) < c.r;
    });
  }
  private hold(b: Body): void {
    const { hand } = this;
    b.el.addEventListener('pointerdown', (e) => {
      if (e.button || this.still) return;
      const [x, y] = this.local(e);
      const dx = x - b.x;
      const dy = y - b.y;
      const c = Math.cos(b.a);
      const s = Math.sin(b.a);
      Object.assign(hand, { b, x, y, sx: x, sy: y, far: false, id: e.pointerId, hx: dx * c + dy * s, hy: -dx * s + dy * c });
      b.el.setPointerCapture(e.pointerId);
      b.el.dataset.held = '';
      this.rules.took?.(b);
      this.wake();
    });
    const off = (): void => {
      if (hand.b !== b) return;
      hand.b = null;
      delete b.el.dataset.held;
      this.rules.freed?.(b, hand.far);
      this.wake();
    };
    b.el.addEventListener('pointerup', off);
    b.el.addEventListener('pointercancel', off);
    b.el.addEventListener('dragstart', (e) => e.preventDefault());
    b.el.addEventListener('click', (e) => {
      if (hand.far) {
        hand.far = false;
        e.preventDefault();
        e.stopPropagation();
        return;
      }
      this.rules.click?.(b, e);
    });
  }

  push(b: Body, x: number, y: number, px: number, py: number): void {
    b.vx += px / b.m;
    b.vy += py / b.m;
    b.w += ((x - b.x) * py - (y - b.y) * px) / b.j;
  }
  private speed(b: Body, x: number, y: number): Pt {
    return [b.vx - b.w * (y - b.y), b.vy + b.w * (x - b.x)];
  }
  private heft(b: Body, x: number, y: number, nx: number, ny: number): number {
    const c = (x - b.x) * ny - (y - b.y) * nx;
    return 1 / b.m + (c * c) / b.j;
  }
  hung(b: Body): boolean {
    return b.ropes.some((r) => r.on);
  }

  private hits(): Hit[] {
    const out: Hit[] = [];
    const { w, floor, solids } = this;
    const table = !this.rules.g;
    const wall = (a: Body, x: number, y: number, nx: number, ny: number, d: number): void => void out.push({ a, b: null, x, y, nx, ny, d, p: 0, q: 0 });
    const spots = this.bodies.map((b) =>
      b.off ? [] : b.c.map((c) => {
        const [x, y] = this.at(b, c.x, c.y);
        return { x, y, r: c.r };
      }),
    );
    this.bodies.forEach((a, i) => {
      if (a.off || (a.home?.k && this.hand.b !== a)) return;
      const ac = spots[i]!;
      const hung = this.hung(a);
      for (const c of ac) {
        if (!this.open && c.y + c.r > floor) {
          a.down = true;
          wall(a, c.x, floor, 0, -1, c.y + c.r - floor);
        }
        if (table && c.y - c.r < 0) wall(a, c.x, 0, 0, 1, c.r - c.y);
        if (!hung && c.x - c.r < 0) wall(a, 0, c.y, 1, 0, c.r - c.x);
        if (!hung && c.x + c.r > w) wall(a, w, c.y, -1, 0, c.x + c.r - w);
        for (const s of solids) {
          const px = clamp(c.x, s.x0, s.x1);
          const py = clamp(c.y, s.y0, s.y1);
          const dx = c.x - px;
          const dy = c.y - py;
          const d = Math.hypot(dx, dy);
          if (d >= c.r) continue;
          // Its middle inside: out by the top.
          if (d < 1e-6) wall(a, c.x, s.y0, 0, -1, Math.min(40, c.y - s.y0 + c.r));
          else wall(a, px, py, dx / d, dy / d, c.r - d);
          if (dy < 0) a.down = true;
        }
      }
      for (let k = i + 1; k < this.bodies.length; k++) {
        const b = this.bodies[k]!;
        const reach = a.hw + b.hw + a.hh + b.hh;
        if (b.off || (b.home?.k && this.hand.b !== b) || Math.abs(a.x - b.x) > reach || Math.abs(a.y - b.y) > reach) continue;
        // Things on their strings hang one in front of another, and a falling one passes in front of the signs.
        if ((hung || this.hung(b)) && a.sign === b.sign) continue;
        if (a.sign !== b.sign && (this.apart || !(a.sign ? b : a).down)) continue;
        for (const c of ac)
          for (const e of spots[k]!) {
            const dx = c.x - e.x;
            const dy = c.y - e.y;
            const d = Math.hypot(dx, dy) || 1e-6;
            if (d >= c.r + e.r) continue;
            if (a.sign === b.sign && (a.down || b.down)) a.down = b.down = true;
            out.push({ a, b, x: e.x + (dx / d) * e.r, y: e.y + (dy / d) * e.r, nx: dx / d, ny: dy / d, d: c.r + e.r - d, p: 0, q: 0 });
          }
      }
    });
    return out;
  }

  private step(dt: number): void {
    const { g } = this.rules;
    const { hand } = this;
    for (const b of this.bodies) {
      if (b.off) continue;
      const slot = b.home?.k && hand.b !== b;
      if (!slot) b.vy += g * dt;
      const hung = this.hung(b);
      const lin = g ? (hung ? DRAG.hung : DRAG.free) : DRAG.table;
      const turn = g ? (hung ? DRAG.hungTurn : DRAG.freeTurn) : DRAG.tableTurn;
      if (b.home) {
        const h = b.home;
        if (slot) {
          b.vx += ((h.x - b.x) * h.k - b.vx * 9) * dt;
          b.vy += ((h.y - b.y) * h.k - b.vy * 9) * dt;
        }
        if (hand.b !== b || !g) b.w += ((h.a - b.a) * h.turn - b.w * 5) * dt;
      }
      b.vx *= Math.exp(-dt * lin);
      b.vy *= Math.exp(-dt * lin);
      b.w *= Math.exp(-dt * turn);
    }
    if (hand.b) {
      const b = hand.b;
      const [x, y] = this.at(b, hand.hx, hand.hy);
      const [vx, vy] = this.speed(b, x, y);
      const k = 420;
      const c = 34;
      this.push(b, x, y, b.m * ((hand.x - x) * k - vx * c) * dt * 0.5, b.m * ((hand.y - y) * k - vy * c - g) * dt * 0.5 - b.m * g * dt * 0.5);
      b.w *= Math.exp(-dt * 5);
    }
    const list = this.hits();
    for (const b of this.bodies) for (const r of b.ropes) r.p = 0;
    for (let it = 0; it < 7; it++) {
      for (const b of this.bodies)
        for (const r of b.ropes) {
          if (!r.on || b.off) continue;
          const [x, y] = this.at(b, r.hx, r.hy);
          const dx = x - r.nx;
          const dy = y - r.ny;
          const d = Math.hypot(dx, dy) || 1e-6;
          if (d < r.len) continue;
          const nx = dx / d;
          const ny = dy / d;
          const [vx, vy] = this.speed(b, x, y);
          const p = Math.min(0, r.p - (vx * nx + vy * ny + ((d - r.len) * 0.12) / dt) / this.heft(b, x, y, nx, ny));
          this.push(b, x, y, nx * (p - r.p), ny * (p - r.p));
          r.p = p;
        }
      for (const h of list) {
        const { a, b, x, y, nx, ny } = h;
        const va = this.speed(a, x, y);
        const vb = b ? this.speed(b, x, y) : [0, 0];
        const vn = (va[0] - vb[0]!) * nx + (va[1] - vb[1]!) * ny;
        const e = it === 0 && vn < -260 ? -0.22 * vn : 0;
        if (it === 0 && vn < -200) this.rules.hit?.(a, b, -vn, x, y);
        const p = Math.max(0, h.p + (-vn + e + (Math.max(0, h.d - 0.8) * 0.14) / dt) / (this.heft(a, x, y, nx, ny) + (b ? this.heft(b, x, y, nx, ny) : 0)));
        this.push(a, x, y, nx * (p - h.p), ny * (p - h.p));
        if (b) this.push(b, x, y, -nx * (p - h.p), -ny * (p - h.p));
        h.p = p;
        const ta = this.speed(a, x, y);
        const tb = b ? this.speed(b, x, y) : [0, 0];
        const vt = -(ta[0] - tb[0]!) * ny + (ta[1] - tb[1]!) * nx;
        const q = clamp(h.q - vt / (this.heft(a, x, y, -ny, nx) + (b ? this.heft(b, x, y, -ny, nx) : 0)), -0.5 * p, 0.5 * p);
        this.push(a, x, y, -ny * (q - h.q), nx * (q - h.q));
        if (b) this.push(b, x, y, ny * (q - h.q), -nx * (q - h.q));
        h.q = q;
      }
    }
    for (const b of this.bodies) {
      if (b.off) continue;
      b.w = clamp(b.w, -14, 14);
      b.vx = clamp(b.vx, -4200, 4200);
      b.vy = clamp(b.vy, -4200, 4200);
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.a += b.w * dt;
      // Never lost: past an edge, back in.
      if (!this.hung(b)) b.x = clamp(b.x, 8, this.w - 8);
      if (!g) b.y = clamp(b.y, 8, this.floor - 8);
      if (this.open && b.y - b.hh - b.hw > this.floor) b.off = true;
    }
  }
  /** Let it all come to rest at once, unseen. */
  settle(seconds = 4): void {
    for (let i = 0; i < seconds * 240; i++) this.step(1 / 240);
    for (const b of this.bodies) b.vx = b.vy = b.w = 0;
    this.draw();
  }

  draw(): void {
    for (const b of this.bodies) {
      b.el.style.visibility = b.off ? 'hidden' : '';
      if (!b.off) b.el.style.transform = `translate(${b.x.toFixed(2)}px, ${b.y.toFixed(2)}px) rotate(${b.a.toFixed(4)}rad)`;
      if (b.tag) {
        // Level, and whole at the screen's edge.
        const edge = b.tagW / 2 + 8;
        const by = clamp(b.x, edge, Math.max(edge, this.w - edge)) - b.x;
        b.tag.style.translate = `calc(-50% + ${(by * Math.cos(b.a)).toFixed(1)}px) ${(-by * Math.sin(b.a)).toFixed(1)}px`;
        b.tag.style.rotate = `${(-b.a).toFixed(3)}rad`;
      }
      const g = this.lines.get(b);
      if (!g) continue;
      let d = '';
      let n = '';
      for (const r of b.ropes) {
        const [x, y] = this.at(b, r.hx, r.hy);
        const f = (v: number): string => v.toFixed(1);
        if (r.on) {
          const slack = Math.max(0, r.len - Math.hypot(x - r.nx, y - r.ny));
          d += `M${f(r.nx)} ${f(r.ny)}Q${f((r.nx + x) / 2)} ${f((r.ny + y) / 2 + slack * 0.8)} ${f(x)} ${f(y)}`;
        } else {
          // What is left of a cut string: a short end on the nail, a longer one trailing from the thing.
          d += `M${f(r.nx)} ${f(r.ny)}q3 9 -2 18`;
          const l = Math.min(46, r.len * 0.4);
          if (!b.off) d += `M${f(x)} ${f(y)}q${f(-b.vx * 0.012)} ${f(-l * 0.5)} ${f(-b.vx * 0.03 + 8)} ${f(b.vy > 200 ? -l : l * 0.5)}`;
        }
        n += `<circle cx="${f(r.nx)}" cy="${f(r.ny)}" r="4.5"/>`;
      }
      const html = d && `<path d="${d}"/>${n}`;
      if (g.innerHTML !== html) g.innerHTML = html;
    }
  }

  private frame = (now: number): void => {
    this.raf = 0;
    // Two frames can come with one time: never no time at all, which the strings would divide by.
    const dt = clamp(this.last ? (now - this.last) / 1000 : 1 / 60, 1 / 480, 1 / 30);
    this.last = now;
    this.rules.before?.(dt);
    for (let i = 0; i < 4; i++) this.step(dt / 4);
    this.draw();
    const busy = this.hand.b || this.bodies.some((b) => !b.off && (Math.abs(b.vx) + Math.abs(b.vy) > 9 || Math.abs(b.w) > 0.03));
    this.calm = busy ? 0 : this.calm + dt;
    if (this.calm < 0.6 && this.root.offsetParent !== null) this.raf = requestAnimationFrame(this.frame);
    else this.last = 0;
  };
  wake(): void {
    this.calm = 0;
    if (!this.raf && !this.still) this.raf = requestAnimationFrame(this.frame);
  }
  stop(): void {
    cancelAnimationFrame(this.raf);
    this.raf = this.last = 0;
  }
}
