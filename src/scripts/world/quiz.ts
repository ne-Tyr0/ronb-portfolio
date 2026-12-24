// The question in Abante Minds' window (src/components/Quiz.astro). Type on its keypad or the keyboard and check. Right, and the
// way there is drawn on a line; a miss is told what slipped, sees the jumps, and tries again; then the next question.
import type { Question } from '../../data/questions';

const show = (el: HTMLElement | SVGElement, s?: string): void => {
  el.toggleAttribute('hidden', !s);
  if (s && el instanceof HTMLElement) el.textContent = s;
};
/** Decimals without the noise of adding them up. */
const tidy = (n: number): string => String(Number(n.toFixed(3)));

/** From what is taken away up to the whole number after it, then on to the end: the app's way of working it. */
function way(q: Question): string {
  const at = (n: number): number => 14 + ((n - q.from) / (q.to - q.from)) * 272;
  // The first jump is short: given room to read, the line is not to scale.
  const mid = Math.max(at(q.stop), 104);
  const jump = (a: number, b: number): string => `<path class="jump" pathLength="1" d="M${a} 56Q${(a + b) / 2} 14 ${b} 56"/>`;
  const word = (x: number, y: number, s: string): string => `<text x="${x}" y="${y}" text-anchor="middle">${s}</text>`;
  const ends = [14, mid, 286];
  return (
    `<path d="M14 56H286${ends.map((x) => `M${x} 51v10`).join('')}"/>${jump(14, mid)}${jump(mid, 286)}` +
    word((14 + mid) / 2, 24, `+${tidy(q.stop - q.from)}`) +
    word((mid + 286) / 2, 24, `+${tidy(q.to - q.stop)}`) +
    word(18, 80, tidy(q.from)) +
    word(mid, 80, tidy(q.stop)) +
    word(286, 80, tidy(q.to))
  );
}

export function startQuiz(el: HTMLElement): void {
  const all = JSON.parse(el.dataset.quiz!) as Question[];
  const of = <T extends HTMLElement>(s: string): T => el.querySelector<T>(`[data-${s}]`)!;
  const entry = of('entry');
  const verdict = of('verdict');
  const say = of('say');
  const hint = of('hint');
  const go = of('go');
  const line = el.querySelector<SVGElement>('[data-way]')!;
  let n = 0;
  let typed = '';
  let done = false;
  let missed = false;
  /** Enter presses the key the focus was moved to by keyboard; anything typed since, or a click, and it checks. */
  let onKey = false;

  const write = (): void => void (entry.textContent = typed);
  const draw = (q: Question): void => {
    line.innerHTML = way(q);
    line.setAttribute('aria-label', `On a number line: ${tidy(q.from)} up to ${tidy(q.stop)} is ${tidy(q.stop - q.from)}, and ${tidy(q.stop)} up to ${tidy(q.to)} is ${tidy(q.to - q.stop)}.`);
    show(line, 'drawn');
  };
  const ask = (): void => {
    const q = all[n]!;
    typed = '';
    done = missed = false;
    el.dataset.n = String(n);
    delete el.dataset.done;
    of('ask').textContent = q.ask;
    of('unit').textContent = q.unit ?? '';
    for (const x of [verdict, say, line]) show(x);
    show(hint, 'Show a hint');
    go.textContent = 'Check';
    write();
  };
  const type = (k: string): void => {
    if (done) return;
    if (missed) {
      // A new try, on a clean field; what slipped stays to look at.
      typed = '';
      missed = false;
    }
    if (k === 'Delete') typed = typed.slice(0, -1);
    else if (typed.length < 7 && !(k === '.' && typed.includes('.'))) typed += k;
    write();
  };
  const check = (): void => {
    const q = all[n]!;
    if (done) {
      n = (n + 1) % all.length;
      return ask();
    }
    if (!/\d/.test(typed)) {
      show(verdict);
      return show(say, 'Type your answer first.');
    }
    const right = Number(typed) === Number(q.answer);
    show(hint);
    if (right) {
      done = true;
      el.dataset.done = '';
      show(verdict, 'Correct.');
      show(say, `${tidy(q.stop - q.from)} + ${tidy(q.to - q.stop)} = ${q.answer}${q.unit ? ` ${q.unit}` : ''}`);
      go.textContent = 'Next question';
    } else {
      missed = true;
      show(verdict, 'Not yet.');
      show(say, q.slips?.[tidy(Number(typed))] ?? q.about);
    }
    draw(q);
  };

  el.addEventListener('click', (e) => {
    const b = (e.target as Element).closest<HTMLElement>('button');
    if (!b) return;
    if (b.dataset.key) type(b.dataset.key);
    else if (b === go) check();
    else {
      // The hint takes its button's place, so the focus goes on to Check.
      show(say, all[n]!.hint);
      show(hint);
      go.focus({ preventScroll: true });
    }
  });
  el.addEventListener('focusin', (e) => void (onKey = (e.target as Element).matches(':focus-visible')));
  // The keyboard types too, wherever the focus is in the window.
  el.closest<HTMLElement>('[data-win]')!.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const on = (e.target as HTMLElement).closest<HTMLElement>('button, a');
    const k = /^[0-9.]$/.test(e.key) ? e.key : e.key === ',' ? '.' : e.key === 'Backspace' || e.key === 'Delete' ? 'Delete' : null;
    if (k) {
      type(k);
      onKey = false;
    } else if (e.key === 'Enter' && (!on || (on.dataset.key && !onKey))) check();
    else return;
    e.preventDefault();
    const b = el.querySelector<HTMLElement>(k ? `[data-key="${k}"]` : '[data-go]')!;
    b.dataset.down = '';
    setTimeout(() => delete b.dataset.down, 110);
  });
  ask();
}
