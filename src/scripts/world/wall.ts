// Work's wall (src/components/Work.astro): what hangs there. Backed out of the screen (desk.ts), the strings go one after
// another and it all falls out of the picture; back in, each goes up to its nail on a line.
import { World, type Body } from './bodies';
import { hookOf, nums, scaleOf, shape, things } from './mount';
import { onBack } from './desk';
import { openWindow } from './windows';

const CUT = 0.05;
const HANG = 0.02;

export function startWall(root: HTMLElement): void {
  const world = new World(root, {
    g: 2600,
    strings: root.querySelector<SVGSVGElement>('[data-strings]'),
    brush: 0.035,
    // Pulled well past its string, it comes off the nail.
    pull: (b, x, y) => {
      for (const r of b.ropes) if (r.on && Math.hypot(x - r.nx, y - r.ny) > r.len + b.hh * 2 + 70) r.on = false;
    },
    click: (b) => {
      if (b.el.dataset.opens) openWindow(b.el.dataset.opens, b.el);
    },
  });
  const all = things(world);
  let H = 0;
  let home = 0;
  let from: { x: number; y: number; a: number }[] = [];
  let fallen = false;

  const over = (b: Body): number => (b.ropes[0]!.hy > 0 ? Math.PI : 0); // a tool hung by its handle's end hangs head down
  const nail = (b: Body): [number, number] => {
    const r = b.ropes[0]!;
    return [r.nx - r.hx, r.ny + r.len + Math.abs(r.hy)];
  };
  const hang = (b: Body): void => {
    [b.x, b.y] = nail(b);
    b.a = over(b);
    b.vx = b.vy = b.w = 0;
    b.down = b.off = false;
    for (const r of b.ropes) r.on = true;
  };
  function lay(): void {
    const W = root.clientWidth;
    H = root.clientHeight;
    if (!W) return;
    world.w = W;
    world.floor = H;
    const rail = root.querySelector<HTMLElement>('.rail')!;
    const y = rail.offsetTop + rail.offsetHeight / 2;
    const slim = W < 768;
    for (const b of all) {
      shape(world, b, Number(b.el.dataset.k) * scaleOf(W, H) * (slim ? 1.02 : 1));
      const spot = slim ? b.el.dataset.atSmall : b.el.dataset.at;
      b.el.hidden = !spot;
      if (!spot) {
        b.ropes = [];
        b.off = true;
        continue;
      }
      const [x, len] = nums(spot) as [number, number];
      const [hx, hy] = hookOf(b);
      b.ropes = [{ nx: x * W, ny: y, hx, hy, len: len * H, on: true, p: 0 }];
      hang(b);
    }
    fallen = world.open = false;
    world.draw();
  }

  /** Everything goes back up to its nail on a line, then hangs. */
  function up(): void {
    if (home) return;
    from = all.map((b) => ({ x: b.x, y: Math.min(b.y, H + b.hh * 2), a: Math.atan2(Math.sin(b.a), Math.cos(b.a)) }));
    home = performance.now();
    fallen = world.open = false;
    const run = (now: number): void => {
      if (!home) return;
      let done = true;
      all.forEach((b, i) => {
        if (!b.ropes.length || b.ropes.every((r) => r.on)) return;
        const t = Math.max(0, Math.min(1, (now - home - i * 45) / 900));
        if (t < 1) done = false;
        const e = t < 0.5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2;
        const f = from[i]!;
        const [nx, ny] = nail(b);
        b.off = false;
        b.x = f.x + (nx - f.x) * e;
        b.y = f.y + (ny - f.y) * e;
        b.a = f.a + (over(b) - f.a) * e;
        b.vx = b.vy = b.w = 0;
      });
      world.draw();
      if (!done) return void requestAnimationFrame(run);
      home = 0;
      for (const b of all) if (b.ropes.length) hang(b);
      world.wake();
    };
    requestAnimationFrame(run);
  }
  function fall(): void {
    if (fallen) return;
    fallen = world.open = true;
    home = 0;
    [...all]
      .filter((b) => b.ropes.length && !b.off)
      .sort((a, b) => a.x - b.x)
      .forEach((b, i) =>
        setTimeout(() => {
          if (!fallen) return;
          for (const r of b.ropes) r.on = false;
          b.w += (Math.random() - 0.5) * 3;
          world.wake();
        }, i * 55),
      );
  }
  onBack((at) => {
    if (world.still || !root.clientWidth) return;
    world.w = root.clientWidth;
    if (at > CUT) fall();
    else if (at < HANG && fallen) up();
  });

  new ResizeObserver(() => {
    home = 0;
    lay();
    if (root.clientWidth) world.wake();
  }).observe(root);
  lay();
}
