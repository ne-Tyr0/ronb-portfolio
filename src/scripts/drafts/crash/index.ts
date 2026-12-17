// The crash screen's script (DESIGN.md "Crash screen"). This stage shows each beat as a still, for the owner to pick
// the look before the game is built: ?crash=crash, ?crash=game or ?crash=repair on the nav strip's page opens the
// crash screen at that beat, as it would look mid-way.
import { Dots } from './dots';
import { draw, sample } from './scene';

const root = document.querySelector<HTMLElement>('[data-crash]');
const canvas = root?.querySelector<HTMLCanvasElement>('[data-dots]');
const pct = root?.querySelector<HTMLElement>('[data-pct]');
const term = root?.querySelector<HTMLElement>('[data-term]');
const termText = root?.querySelector<HTMLElement>('[data-term-text]');

/** The repair's log: what the terminal writes, with what it found in bold. */
const LOG: readonly (readonly [string, string])[] = [
  ['ron@site ~ % repair --from kill_switch.dmp', ''],
  ['reading the dump ............', 'ok'],
  ['bugs fixed ..................', '24 of 24'],
  ['patching hero.arm ...........', 'ok'],
  ['patching hero.arm.rod .......', 'ok'],
  ['patching nav.strip ..........', 'ok'],
  ['resetting the kill switch ...', 'safe'],
  ['clearing the screen .........', 'ok'],
  ['redrawing the ink ...........', 'ok'],
  ['reloading the type ..........', 'ok'],
  ['rebuilding the page .........', 'ok'],
  ['restarting', '▍'],
];
/** How many of its lines the repair still shows. */
const STILL_LINES = 8;

const beat = new URLSearchParams(location.search).get('crash');
if (root && canvas && (beat === 'crash' || beat === 'game' || beat === 'repair')) {
  root.dataset.beat = beat;
  root.hidden = false;
  document.documentElement.style.overflow = 'hidden';
  if (pct) pct.textContent = beat === 'repair' ? '100' : '62';
  if (beat === 'game') {
    const dots = new Dots(canvas);
    const paint = (): void => {
      dots.fit();
      draw(dots, sample(dots));
      dots.paint();
    };
    paint();
    addEventListener('resize', paint);
  }
  if (beat === 'repair' && term && termText) {
    const esc = (s: string): string => s.replace(/[&<>]/g, (c) => `&${{ '&': 'amp', '<': 'lt', '>': 'gt' }[c]};`);
    const lines = LOG.slice(0, STILL_LINES).map(([a, b]) => `${esc(a)}${b ? ` <b>${esc(b)}</b>` : ''}`);
    termText.innerHTML = `${lines.join('\n')}\n<b>▍</b>`;
    // The dark comes down with the writing: its edge just under the newest line.
    term.style.blockSize = `${termText.offsetTop + termText.offsetHeight}px`;
  }
  root.querySelector<HTMLElement>('[data-crash-skip]')?.focus();
}
