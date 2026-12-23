// The things in About's sentence (src/components/About.astro). Each sits in its slot on a spring and trembles as the
// pointer goes by. Pulled out, it is loose: it falls, bounces, lies on the facts' window or the floor, and leaves a hole
// in the line. Let go near the hole, or clicked, it goes back in. Backed out of the screen, they all drop out of it.
import { World, type Body } from './bodies';
import { onBack } from './desk';

const SPRING = 150;
const NEAR = 1.4; // of its size: let go this close to its hole, it goes in

export function startBits(root: HTMLElement): void {
  const sheet = root.querySelector<HTMLElement>('[data-win="facts"]')!;
  const slots = new Map([...root.querySelectorAll<HTMLElement>('[data-slot]')].map((s) => [s.dataset.slot!, s]));
  const back = (b: Body): void => {
    b.a = Math.atan2(Math.sin(b.a), Math.cos(b.a));
    b.off = b.down = false;
    Object.assign(b.home!, { k: SPRING, turn: 70 });
    world.wake();
  };
  const loose = (b: Body): void => void Object.assign(b.home!, { k: 0, turn: 0 });
  const spot = (el: HTMLElement): { x: number; y: number; w: number; h: number } => {
    const r = el.getBoundingClientRect();
    const o = root.getBoundingClientRect();
    return { x: r.left - o.left, y: r.top - o.top, w: r.width, h: r.height };
  };
  const world = new World(root, {
    g: 2600,
    brush: 0.05,
    before: () => {
      const r = spot(sheet);
      world.solids = [{ x0: r.x, y0: r.y, x1: r.x + r.w, y1: r.y + r.h }];
    },
    pull: (b) => {
      if (b.home!.k) loose(b);
    },
    freed: (b, far) => {
      if (far && Math.hypot(b.x - b.home!.x, b.y - b.home!.y) < b.hw * 2 * NEAR) back(b);
    },
    // In its slot, it hops out; out of it, it goes back.
    click: (b) => {
      if (!b.home!.k) return back(b);
      loose(b);
      b.vy = -820;
      b.vx = (Math.random() - 0.5) * 420;
      b.w = (Math.random() - 0.5) * 9;
      world.wake();
    },
  });
  const all = [...root.querySelectorAll<HTMLElement>('.bit')].map((el) => world.add(el, [], [0, 0]));

  function lay(): void {
    if (!root.clientWidth) return;
    world.w = root.clientWidth;
    world.floor = root.clientHeight - 4;
    world.open = false;
    const em = parseFloat(getComputedStyle(slots.get(all[0]!.id)!).fontSize);
    for (const b of all) {
      const s = slots.get(b.id)!;
      // The slot's place in its line, not where the word's entrance has it now.
      const box = spot(s);
      const word = spot(s.closest<HTMLElement>('.word')!);
      const line = spot(s.closest<HTMLElement>('.mask')!);
      const x = line.x + box.x - word.x + box.w / 2;
      const y = line.y + em * 0.06 + box.y - word.y + box.h / 2;
      const k = (em * 1.24) / 100;
      world.size(b, [[0, 0, 44]], [100, 100], k);
      b.el.querySelector('svg')!.style.scale = String(k);
      Object.assign(b, { x, y, a: 0, vx: 0, vy: 0, w: 0, off: false, down: false, home: { x, y, a: 0, k: SPRING, turn: 70 } });
    }
    world.draw();
  }
  let out = false;
  onBack((at) => {
    if (world.still || !root.clientWidth) return;
    if (at > 0.08 && !out) {
      out = world.open = true;
      all.forEach((b, i) =>
        setTimeout(() => {
          if (!out) return;
          loose(b);
          b.vy = -260;
          b.w = (i % 2 ? 1 : -1) * 4;
          world.wake();
        }, i * 90),
      );
    } else if (at < 0.03 && out) {
      out = world.open = false;
      all.forEach(back);
    }
  });
  new ResizeObserver(lay).observe(root);
  void document.fonts?.ready.then(lay);
  lay();
}
