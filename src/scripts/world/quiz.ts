// The question on Abante Minds' phone (src/components/Phone.astro). Type on its keypad or the keyboard and check. Right, and the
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
  const hint = of('hint');
  const nudge = of('nudge');
  const go = of('go');
  const sheet = of('sheet');
  const on = of('on');
  const line = el.querySelector<SVGElement>('[data-way]')!;
  let n = 0;
  let got = 0;
  let typed = '';
  /** Enter presses the key the focus was moved to by keyboard; anything typed since, or a click, and it checks. */
  let onKey = false;

  const write = (): void => {
    entry.textContent = typed;
    el.toggleAttribute('data-empty', !/\d/.test(typed));
  };
  /** The answer's sheet, up or down. */
  const up = (how?: 'yes' | 'no'): void => {
    if (how) el.dataset.up = how;
    else delete el.dataset.up;
    const held = sheet.contains(document.activeElement);
    sheet.inert = !how;
    if (how && el.contains(document.activeElement)) on.focus({ preventScroll: true });
    else if (!how && held) go.focus({ preventScroll: true });
  };
  const draw = (q: Question): void => {
    line.innerHTML = way(q);
    line.setAttribute('aria-label', `On a number line: ${tidy(q.from)} up to ${tidy(q.stop)} is ${tidy(q.stop - q.from)}, and ${tidy(q.stop)} up to ${tidy(q.to)} is ${tidy(q.to - q.stop)}.`);
    show(line, 'drawn');
  };
  const ask = (): void => {
    const q = all[n]!;
    typed = '';
    of('ask').textContent = q.ask;
    of('unit').textContent = q.unit ?? '';
    show(nudge);
    show(line);
    hint.hidden = false;
    write();
  };
  const type = (k: string): void => {
    // A new try, on a clean field; the way there stays to look at.
    if (el.dataset.up === 'yes') return;
    if (el.dataset.up) next();
    if (k === 'Delete') typed = typed.slice(0, -1);
    else if (typed.length < 7 && !(k === '.' && typed.includes('.'))) typed += k;
    write();
  };
  const next = (): void => {
    if (el.dataset.up === 'yes') {
      n = (n + 1) % all.length;
      if (!n) got = 0;
      ask();
    }
    typed = '';
    write();
    score();
    up();
  };
  const score = (): void => {
    of('count').textContent = String(got);
    el.style.setProperty('--got', String(got / all.length));
  };
  const check = (): void => {
    const q = all[n]!;
    if (el.dataset.up) return next();
    if (!/\d/.test(typed)) return;
    const right = Number(typed) === Number(q.answer);
    hint.hidden = true;
    show(nudge);
    if (right) {
      got = n + 1;
      score();
    }
    of('verdict').textContent = right ? 'Tama!' : 'Not yet';
    of('say').textContent = right ? `Correct. ${tidy(q.stop - q.from)} + ${tidy(q.to - q.stop)} = ${q.answer}${q.unit ? ` ${q.unit}` : ''}` : (q.slips?.[tidy(Number(typed))] ?? q.about);
    on.textContent = !right ? 'Try again' : n + 1 < all.length ? 'Next question' : 'Start again';
    draw(q);
    up(right ? 'yes' : 'no');
  };

  el.addEventListener('click', (e) => {
    const b = (e.target as Element).closest<HTMLElement>('button');
    if (!b) return;
    if (b.dataset.key) type(b.dataset.key);
    else if (b === go || b === on) check();
    else if (b === hint) {
      // The hint takes its button's place, so the focus goes on to Check.
      show(nudge, all[n]!.hint);
      hint.hidden = true;
      go.focus({ preventScroll: true });
    }
  });
  el.addEventListener('focusin', (e) => void (onKey = (e.target as Element).matches(':focus-visible')));
  // The keyboard types too, while the app is up, wherever the focus is in its window.
  const win = el.closest<HTMLElement>('[data-win]')!;
  win.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || !('app' in win.dataset)) return;
    const at = (e.target as HTMLElement).closest<HTMLElement>('button, a');
    const k = /^[0-9.]$/.test(e.key) ? e.key : e.key === ',' ? '.' : e.key === 'Backspace' || e.key === 'Delete' ? 'Delete' : null;
    if (k) {
      type(k);
      onKey = false;
    } else if (e.key === 'Enter' && (!at || (at.dataset.key && !onKey))) check();
    else return;
    e.preventDefault();
    const b = el.querySelector<HTMLElement>(k ? `[data-key="${k}"]` : el.dataset.up ? '[data-on]' : '[data-go]')!;
    b.dataset.down = '';
    setTimeout(() => delete b.dataset.down, 110);
  });
  ask();
}
