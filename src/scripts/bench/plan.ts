// RON as a puzzle, on the Lab's mat (DESIGN.md "RON as a puzzle"): a plate with three empty places, drawn beside the rest of the
// bench's work. The letters the arm let fall from the front page lie over it, out of order (src/scripts/loose.ts). Dragged
// near a place, or clicked, a letter drops into it; clicked there, or dragged off, it comes out; dropped on another, they change places.
// With R, O and N in order the plate locks, a slip of paper slides out from under it with what Ron has to say, and the front page
// has its letters back once the door has shut over the Lab.
import type { Body, World } from '../world/bodies';
import { isStill } from '../world/bodies';
import { lost, onLoose, restore, type Cut } from '../loose';
import { LIES, PLACE, PLATE, TALL, wide } from './plate';
import { time } from '../tokens';
import { thud } from '../weight';

const WORD: readonly Cut[] = ['R', 'O', 'N'];
/** Near enough to a place to drop into it. */
const NEAR = 84;
const SPRING = 62;

export interface Plan {
  /** It is one of the letters, and was clicked. */
  click(b: Body): boolean;
  /** Let go of, on its way to `to`. */
  freed(b: Body, far: boolean, to: { x: number; y: number }): void;
  before(): void;
  /** Letters have come since the Lab was last looked at: it opens on them. */
  readonly news: boolean;
  seen(): void;
}
interface Piece {
  c: Cut;
  b: Body;
  slot: number | null;
  /** On its way back to where it fell. */
  back: boolean;
}

/** show: the slip comes out, down to y on the mat: let it be seen. */
export function startPlan(mat: HTMLElement, table: () => World, show: (y: number) => void): Plan {
  const el = mat.querySelector<HTMLElement>('[data-plan]')!;
  const count = el.querySelector<HTMLElement>('[data-plan-left]')!;
  const said = el.querySelector<HTMLElement>('[data-plan-said]')!;
  const slip = el.querySelector<HTMLElement>('[data-plan-slip]')!;
  const spots = [...el.querySelectorAll<HTMLElement>('[data-plan-place]')];
  const still = isStill();
  let solved = false;
  let news = false;
  const at = (i: number): { x: number; y: number } => ({ x: PLATE.x + PLATE.w / 2 + (i - 1) * PLACE.gap, y: PLATE.y + PLACE.y });
  const lie = (c: Cut): { x: number; y: number; a: number } => ({ x: PLATE.x + PLATE.w / 2 + LIES[c][0], y: PLATE.y + LIES[c][1], a: LIES[c][2] });

  const pieces: Piece[] = [...mat.querySelectorAll<HTMLElement>('[data-cut]')].map((e) => {
    const c = e.dataset.cut as Cut;
    const [w, h] = [wide(c), TALL];
    const r = w / 4;
    const b = table().add(e, [-1, 1].flatMap((x) => [-1, 0, 1].map((y) => [x * (w / 2 - r), y * (h / 2 - r), r] as const)), [w, h]);
    b.off = true;
    return { c, b, slot: null, back: false };
  });
  const of = (b: Body): Piece | undefined => pieces.find((p) => p.b === b);
  const inPlace = (i: number): Piece | undefined => pieces.find((p) => p.slot === i);

  /** Off to a place (0 to 2), or back to where it fell. */
  const send = (p: Piece, i: number | null): void => {
    p.slot = i;
    p.back = i === null;
    p.b.home = { ...(i === null ? lie(p.c) : { ...at(i), a: 0 }), k: SPRING, turn: 44 };
    if (still) {
      Object.assign(p.b, { x: p.b.home.x, y: p.b.home.y, a: p.b.home.a });
      p.back = false;
      table().draw();
      check();
    } else table().wake();
  };
  const left = (): void => {
    const n = pieces.filter((p) => p.b.off).length;
    count.textContent = String(n);
    el.toggleAttribute('data-all', !n);
  };
  const check = (): void => {
    if (solved || !pieces.every((p) => p.slot !== null && WORD[p.slot] === p.c && Math.hypot(p.b.x - p.b.home!.x, p.b.y - p.b.home!.y) < 1.5)) return;
    solved = true;
    el.dataset.done = '';
    slip.inert = false;
    const words = slip.querySelector('[data-plan-words]')!;
    said.textContent = words.textContent;
    // Done from the keyboard, it goes on from there.
    if (pieces.some((p) => p.b.el.matches(':focus-visible'))) setTimeout(() => solved && slip.querySelector('a')!.focus({ preventScroll: true }), time('--plan-wait') + time('--plan-out') + 60);
    for (const p of pieces) (p.b.el as HTMLButtonElement).disabled = true;
    thud();
    show(PLATE.y + PLATE.h + slip.offsetHeight);
  };
  /** What the front page is missing, on the mat; what it is not, off it. */
  const sync = (): void => {
    const gone = lost();
    for (const p of pieces) {
      const here = gone.includes(p.c);
      if (here === !p.b.off) continue;
      p.b.off = !here;
      p.slot = null;
      p.back = false;
      const l = lie(p.c);
      Object.assign(p.b, { ...l, vx: 0, vy: 0, w: 0, home: { ...l, k: 0, turn: 16 } });
      if (here) news = true;
    }
    if (!gone.length) {
      solved = news = false;
      delete el.dataset.done;
      slip.inert = true;
      said.textContent = '';
      for (const p of pieces) (p.b.el as HTMLButtonElement).disabled = false;
    }
    left();
    table().draw();
  };
  onLoose(sync);
  sync();
  // Put together, the letters go back up once the Lab is out of sight.
  new MutationObserver(() => solved && document.documentElement.dataset.view !== 'lab' && restore()).observe(document.documentElement, { attributes: true, attributeFilter: ['data-view'] });

  return {
    click(b) {
      const p = of(b);
      if (!p) return false;
      if (solved) return true;
      const free = spots.findIndex((_, i) => !inPlace(i));
      send(p, p.slot === null ? free : null);
      return true;
    },
    freed(b, far, to) {
      const p = of(b);
      if (!p || !far || solved) return;
      const near = spots.map((_, i) => Math.hypot(to.x - at(i).x, to.y - at(i).y));
      const i = near.indexOf(Math.min(...near));
      if (near[i]! > NEAR) {
        p.slot = null;
        p.back = false;
        b.home = { ...lie(p.c), k: 0, turn: 16 };
        return;
      }
      const there = inPlace(i);
      const from = p.slot;
      send(p, i);
      if (there && there !== p) send(there, from);
    },
    before() {
      const held = table().held;
      const to = held && of(held) ? table().bound(held) : null;
      const over = to ? spots.findIndex((_, i) => Math.hypot(to.x - at(i).x, to.y - at(i).y) < NEAR) : -1;
      spots.forEach((s, i) => s.toggleAttribute('data-over', i === over));
      for (const p of pieces)
        if (p.back && Math.hypot(p.b.x - p.b.home!.x, p.b.y - p.b.home!.y) < 4) {
          p.back = false;
          p.b.home!.k = 0;
        }
      if (!held) check();
    },
    get news() {
      return news;
    },
    seen: () => void (news = false),
  };
}
