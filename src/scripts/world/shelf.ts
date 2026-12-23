// The hero's things (src/components/Hero.astro): the three projects stand on the name. Click one and the arm fetches it:
// the claw comes over, shuts on its hook and lifts, and its window opens. It swings from the claw while the arm carries
// it, and a click anywhere puts it down there, from however high that is. A hand can throw them too; the letters are
// solid, and the floor is in front of them.
import type { Arm, Frame, Vec } from '../arm/rig';
import { World, type Body } from './bodies';
import { hookOf, nums, scaleOf, shape, things } from './mount';
import { openWindow } from './windows';

export interface Shelf {
  /** Each frame of the arm: where its claw is. */
  claw(f: Frame): void;
}
const ROPE = 3;

export function startShelf(root: HTMLElement, arm: Arm, input: () => void, still: boolean): Shelf {
  let tip: Vec = { x: 0, y: 0 };
  let held: Body | null = null;
  /** Clicked, and the arm on its way: it stands still for it. */
  let due: Body | null = null;
  const world = new World(root, {
    g: 2600,
    brush: 0.03,
    before: () => {
      if (due) due.vx = due.vy = due.w = 0;
      if (!held) return;
      held.ropes[0]!.nx = tip.x;
      held.ropes[0]!.ny = tip.y;
    },
    took: (b) => {
      if (b === held) arm.drop();
      if (b === due) due = null;
    },
    click: (b, e) => fetch(b, e),
  });
  const all = things(world);
  const open = (b: Body): void => void openWindow(b.id, b.el);
  const letGo = (): void => {
    if (!held) return;
    held.ropes = [];
    held = null;
    world.wake();
  };
  function fetch(b: Body, e: MouseEvent): void {
    // From the keyboard, or with no arm to do it: at once.
    if (still || !e.detail || !arm.ready || b === held) return open(b);
    due = b;
    const [hx, hy] = hookOf(b);
    const [x, y] = world.at(b, hx, hy);
    const took = arm.click({ x, y }, () => {
      const [nx, ny] = world.at(b, hx, hy);
      if (due === b) due = null;
      // Moved off while the arm was on its way: it shuts on nothing, and the window opens all the same.
      if (Math.hypot(nx - tip.x, ny - tip.y) > Math.max(60, b.hh * 1.2)) {
        open(b);
        return null;
      }
      held = b;
      b.ropes = [{ nx: tip.x, ny: tip.y, hx, hy, len: ROPE, on: true, p: 0 }];
      world.wake();
      setTimeout(() => open(b), 260);
      return letGo;
    });
    if (took) return input();
    due = null;
    open(b);
  }

  function lay(): void {
    const W = root.clientWidth;
    const H = root.clientHeight;
    if (!W) return;
    arm.drop();
    due = null;
    world.w = W;
    world.floor = H - 6;
    const box = root.getBoundingClientRect();
    const letters = [...root.querySelectorAll('.title svg')].map((e) => e.getBoundingClientRect()).filter((r) => r.width);
    world.solids = letters.map((r) => ({ x0: r.left - box.left, y0: r.top - box.top, x1: r.right - box.left, y1: r.bottom - box.top }));
    const slim = W < 768;
    const K = slim ? 0.62 : scaleOf(W, H);
    for (const b of all) {
      shape(world, b, Number(b.el.dataset.k) * K);
      const [x] = nums(slim ? b.el.dataset.atSmall : b.el.dataset.at) as [number];
      b.ropes = [];
      b.x = x * W;
      // On top of the letters under it.
      const under = world.solids.filter((s) => s.x1 > b.x - b.hw * 0.7 && s.x0 < b.x + b.hw * 0.7).map((s) => s.y0);
      b.y = Math.min(world.floor, ...under) - b.hh - 2;
      b.a = b.vx = b.vy = b.w = 0;
    }
    world.settle(1.5);
  }
  new ResizeObserver(() => {
    if (!root.closest('[data-off]')) lay();
  }).observe(root);
  void document.fonts?.ready.then(lay);
  lay();
  return {
    claw: (f) => {
      tip = f.tcp;
      if (held) world.wake();
    },
  };
}
