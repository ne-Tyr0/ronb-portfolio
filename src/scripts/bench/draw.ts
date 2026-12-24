// The Lab's drawings (ink.ts, console.ts), drawn into the page here and not at build time: they are the same every time, from
// their seeds, and written out they were a third of the page everyone waits for, whether they open the Lab or not.
import { handheld } from './console';
import { mat, piece, plate, type Kind } from './ink';

export function drawBench(world: HTMLElement): void {
  for (const svg of world.querySelectorAll<SVGElement>('[data-ink]')) {
    const [what, a, b, id] = svg.dataset.ink!.split(' ') as [string, string, string, string];
    if (what === 'console') svg.innerHTML = handheld().ink;
    else if (what === 'plate') svg.innerHTML = plate(Number(a), Number(b), Number(id));
    else if (what === 'mat') svg.innerHTML = mat(Number(a), Number(b), Number(id));
    else svg.innerHTML = piece(what as Kind, Number(a), id)[b as 'body' | 'shadow'];
    delete svg.dataset.ink;
  }
}
