// The CRT switches off (DESIGN.md "Crash cuts"; the site's cut out of the repair): the repair's screen flares,
// collapses to a bright line, the line to a dot, and the dot's afterglow fades; the dot sits where the logo intro's pen
// starts, and as the site restarts the intro takes it (a Hand): the pen draws the mark with it. Every move is a
// transform or an opacity, the light a pane of the text colour over the picture (a filter would build a layer mid-cut
// and drop frames), so the compositor runs it all.
import { time, token } from '../../tokens';
import type { Hand, Stage } from '../cut';

/** Where each step ends, as a share of the cut: the flare, the collapse to a line, the line holding, the line to a dot;
 *  then the afterglow. With no pen to take the dot, the glow ends sooner, at nothing. */
const STEP = { flare: 0.06, line: 0.29, hold: 0.38, dot: 0.5 };
const FADE = 0.8;
/** The afterglow: the dot drops fast to this much of its light and size, this far into its glow, then dies slowly: to
 *  the light the pen takes it at, or (no pen) to nothing. */
const HAND = { at: 0.35, light: 0.55, size: 0.7, end: 0.4, endSize: 0.55 };
const TAIL = { at: 0.3, light: 0.4, size: 0.55 };
/** How thin the line gets; how much light the picture gathers as it flares and as it is a line. */
const THIN = 0.004;
const FLARE = 0.22;
const HOT = 0.85;

/** What a run before left behind goes. */
const clear = (s: Stage): void => {
  for (const el of s.root.querySelectorAll('.crt-beam, .crt-spot, .crt-glass')) el.remove();
};

/** Where the logo intro's pen starts, from the middle of the screen in widths of the mark (--intro-mark): the first
 *  point of the mark's path, in its drawing's box. Null with no intro on the page. */
function penStart(): { x: number; y: number } | null {
  const path = document.querySelector<SVGPathElement>('[data-intro-root] path');
  const box = path?.ownerSVGElement?.viewBox.baseVal;
  const m = path?.getAttribute('d')?.match(/^\s*M\s*(-?[\d.]+)[\s,]+(-?[\d.]+)/i);
  if (!box?.width || !m) return null;
  return { x: (Number(m[1]) - box.width / 2) / box.width, y: (Number(m[2]) - box.height / 2) / box.width };
}

/** A light over the screen, the line or the dot, at the pen's start (pen) or in the middle; or the pane of light over
 *  the picture, moving with it. */
function light(on: HTMLElement, kind: 'beam' | 'spot' | 'glass', pen: boolean, before: Element | null = null): HTMLElement {
  const el = document.createElement('i');
  el.className = `crt-${kind}${pen ? ' crt-pen' : ''}`;
  el.setAttribute('aria-hidden', 'true');
  el.dataset.cutPart = '';
  on.insertBefore(el, before);
  return el;
}

/** The repair's screen switches off: flare, line, dot, afterglow, all gathered at the pen's start, the dot still alight
 *  at the end, for the intro (null if there is no pen, or the run was skipped). */
export async function switchOff(s: Stage): Promise<Hand | void> {
  clear(s);
  const pen = penStart();
  const pic = s.tube;
  const T = time('--crash-cut-out');
  const f = STEP;
  const ease = token('--ease-in-out');
  const at = { duration: T, fill: 'forwards' as const };
  const glass = light(pic, 'glass', false);
  const beam = light(s.root, 'beam', !!pen, s.fx);
  const spot = light(s.root, 'spot', !!pen, s.fx);
  if (pen) {
    // On the picture and the lights themselves, which go as the crash screen does, so nothing stays behind.
    for (const el of [pic, beam, spot]) {
      el.style.setProperty('--pen-x', String(pen.x));
      el.style.setProperty('--pen-y', String(pen.y));
    }
    pic.style.transformOrigin = 'calc(50% + var(--pen-x) * var(--intro-mark)) calc(50% + var(--pen-y) * var(--intro-mark))';
  }
  const line = `scale(1.03, ${THIN})`;
  const glow = f.dot + 0.02;
  const tail = pen
    ? [
        { offset: glow + (1 - glow) * HAND.at, transform: `scale(${HAND.size})`, opacity: HAND.light },
        { offset: 1, transform: `scale(${HAND.endSize})`, opacity: HAND.end },
      ]
    : [
        { offset: glow + (FADE - glow) * TAIL.at, transform: `scale(${TAIL.size})`, opacity: TAIL.light },
        { offset: FADE, transform: 'scale(0.3)', opacity: 0 },
        { offset: 1, transform: 'scale(0.3)', opacity: 0 },
      ];
  const run = [
    pic.animate(
      [
        { offset: 0, transform: 'scale(1, 1)', opacity: 1 },
        { offset: f.flare, transform: 'scale(1, 1)', opacity: 1, easing: ease },
        { offset: f.line, transform: line, opacity: 1 },
        { offset: f.line + 0.01, transform: line, opacity: 0 },
        { offset: 1, transform: line, opacity: 0 },
      ],
      at,
    ),
    glass.animate(
      [
        { offset: 0, opacity: 0 },
        { offset: f.flare, opacity: FLARE, easing: ease },
        { offset: f.line, opacity: HOT },
        { offset: 1, opacity: HOT },
      ],
      at,
    ),
    beam.animate(
      [
        { offset: 0, transform: 'scaleX(1.03)', opacity: 0 },
        { offset: f.line - 0.04, transform: 'scaleX(1.03)', opacity: 0 },
        { offset: f.line, transform: 'scaleX(1.03)', opacity: 1 },
        { offset: f.hold, transform: 'scaleX(1)', opacity: 1, easing: ease },
        { offset: f.dot, transform: `scaleX(${THIN})`, opacity: 1 },
        { offset: f.dot + 0.01, transform: `scaleX(${THIN})`, opacity: 0 },
        { offset: 1, transform: `scaleX(${THIN})`, opacity: 0 },
      ],
      at,
    ),
    spot.animate(
      [
        { offset: 0, transform: 'scale(0.6)', opacity: 0 },
        { offset: f.dot - 0.01, transform: 'scale(0.6)', opacity: 0 },
        { offset: f.dot, transform: 'scale(1.6)', opacity: 1 },
        { offset: glow, transform: 'scale(1)', opacity: 1, easing: token('--ease-out') },
        ...tail,
      ],
      at,
    ),
  ];
  await Promise.all(run.map((x) => x.finished.catch(() => void 0)));
  if (pen && s.live()) return { spark: spot };
}
