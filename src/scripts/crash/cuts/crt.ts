// A, the CRT power cycle (DESIGN.md "Crash cuts"; the site's cut out of the repair): the screen switches off as an
// old monitor does. Out: the repair's screen flares, collapses to a bright line, the line to a dot, and the dot's
// afterglow fades; the dot sits where the logo intro's pen starts, and as the site restarts the intro takes it (a
// Hand): the pen draws the mark with it. Into (drafts only, /drafts/crash/): the blue screen switches off the same way
// and the dot screen switches on, a speck of light, a line, and it opens out of it, bright at first, dim for a moment
// as it warms, then itself. Every move is a transform or an opacity, the light a pane of the text colour over the
// picture (a filter would build a layer mid-cut and drop frames), so the compositor runs it all.
import { time, token } from '../../tokens';
import type { Cut, Hand, Stage } from '../cut';

/** Where each step ends, as a share of the cut: the flare, the collapse to a line, the line holding, the line to a
 *  dot, the afterglow; into, the dot screen's speck, its line and its opening. */
interface Steps {
  flare: number;
  line: number;
  hold: number;
  dot: number;
  glow: number;
}
const INTO: Steps & { on: number; spread: number; open: number } = {
  flare: 0.05,
  line: 0.18,
  hold: 0.23,
  dot: 0.3,
  glow: 0.47,
  on: 0.52,
  spread: 0.62,
  open: 0.86,
};
/** Out, the dot is still alight at the end, for the intro's pen. */
const OUT: Steps = { flare: 0.06, line: 0.29, hold: 0.38, dot: 0.5, glow: 1 };
/** The afterglow: the dot drops fast to this much of its light and size, this far into its glow, then dies slowly:
 *  to nothing, or (out) to the light the pen takes it at. */
const TAIL = { at: 0.3, light: 0.4, size: 0.55 };
const HAND = { at: 0.35, light: 0.55, size: 0.7, end: 0.4, endSize: 0.55 };
/** How thin the line gets; how much light the picture gathers as it flares and as it is a line; how dim the dot
 *  screen is for a moment as it warms. */
const THIN = 0.004;
const FLARE = 0.22;
const HOT = 0.85;
const WARM = 0.3;
/** The layers a cut moves, made while the screen before it holds still. */
const LAYER = 'transform, opacity';

/** What a run before left behind goes. */
const clear = (s: Stage): void => {
  for (const el of s.root.querySelectorAll('.crt-beam, .crt-spot, .crt-glass, .crt-dim')) el.remove();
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

/** A light over the screen: the line or the dot, glowing blue off the blue screen, grey off the others; at the
 *  pen's start (pen), or in the middle. */
function light(s: Stage, kind: 'beam' | 'spot', grey = false, pen = false): HTMLElement {
  const el = document.createElement('i');
  el.className = `crt-${kind}${grey ? ' crt-grey' : ''}${pen ? ' crt-pen' : ''}`;
  el.setAttribute('aria-hidden', 'true');
  el.dataset.cutPart = '';
  s.root.insertBefore(el, s.fx);
  return el;
}

/** A pane over a picture, moving with it: light (the text colour) or dim (the page's dark). */
function pane(on: HTMLElement, kind: 'glass' | 'dim'): HTMLElement {
  const el = document.createElement('i');
  el.className = `crt-${kind}`;
  el.setAttribute('aria-hidden', 'true');
  el.dataset.cutPart = '';
  on.append(el);
  return el;
}

/** The picture switches off: flare, line, dot, afterglow. pen: it all gathers at the pen's start, in grey, and the
 *  dot is still alight at the end (it is returned, for the intro). */
function off(s: Stage, pic: HTMLElement, T: number, f: Steps, pen?: { x: number; y: number }): { a: Animation[]; spot: HTMLElement } {
  const ease = token('--ease-in-out');
  const out = token('--ease-out');
  const at = { duration: T, fill: 'forwards' as const };
  const glass = pane(pic, 'glass');
  const beam = light(s, 'beam', !!pen, !!pen);
  const spot = light(s, 'spot', !!pen, !!pen);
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
        { offset: glow + (f.glow - glow) * TAIL.at, transform: `scale(${TAIL.size})`, opacity: TAIL.light },
        { offset: f.glow, transform: 'scale(0.3)', opacity: 0 },
        { offset: 1, transform: 'scale(0.3)', opacity: 0 },
      ];
  const a = [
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
        { offset: glow, transform: 'scale(1)', opacity: 1, easing: out },
        ...tail,
      ],
      at,
    ),
  ];
  return { a, spot };
}

const settle = async (a: Animation[]): Promise<void> => {
  await Promise.all(a.map((x) => x.finished.catch(() => void 0)));
};

export const cut: Cut = {
  ready(s, part) {
    (part === 'into' ? s.bsod : s.tube).style.willChange = LAYER;
  },
  async into(s) {
    const T = time('--crash-cut');
    const f = INTO;
    const ease = token('--ease-in-out');
    const out = token('--ease-out');
    clear(s);
    s.game.style.willChange = LAYER;
    // The blue screen switches off on its own over the dark, so the dot screen can come on behind it.
    s.tube.style.background = 'none';
    s.bsod.style.background = token('--crash-blue');
    const { a } = off(s, s.bsod, T, f);
    const beam = light(s, 'beam', true);
    const glass = pane(s.game, 'glass');
    const dim = pane(s.game, 'dim');
    const speck = `scale(${THIN}, ${THIN})`;
    const line = `scale(1, ${THIN})`;
    const at = { duration: T, fill: 'forwards' as const };
    a.push(
      s.game.animate(
        [
          { offset: 0, transform: speck, opacity: 0 },
          { offset: f.on, transform: speck, opacity: 0 },
          { offset: f.on + 0.01, transform: speck, opacity: 1, easing: ease },
          { offset: f.spread, transform: line, opacity: 1, easing: out },
          { offset: f.open, transform: 'scale(1, 1)', opacity: 1 },
          { offset: 1, transform: 'scale(1, 1)', opacity: 1 },
        ],
        at,
      ),
      glass.animate(
        [
          { offset: 0, opacity: HOT },
          { offset: f.spread, opacity: HOT, easing: out },
          { offset: f.open, opacity: 0 },
          { offset: 1, opacity: 0 },
        ],
        at,
      ),
      dim.animate(
        [
          { offset: 0, opacity: 0 },
          { offset: f.spread, opacity: 0, easing: ease },
          { offset: f.open, opacity: WARM, easing: ease },
          { offset: 1, opacity: 0 },
        ],
        at,
      ),
      beam.animate(
        [
          { offset: 0, transform: `scaleX(${THIN})`, opacity: 0 },
          { offset: f.on, transform: `scaleX(${THIN})`, opacity: 0 },
          { offset: f.on + 0.01, transform: `scaleX(${THIN})`, opacity: 1, easing: ease },
          { offset: f.spread, transform: 'scaleX(1)', opacity: 1, easing: out },
          { offset: f.spread + (f.open - f.spread) * 0.5, transform: 'scaleX(1)', opacity: 0 },
          { offset: 1, transform: 'scaleX(1)', opacity: 0 },
        ],
        at,
      ),
    );
    await settle(a);
    if (!s.live()) return;
    // The game is the dot screen as it stands; the blue screen goes back as it was, for the repair.
    for (const x of a) x.cancel();
    clear(s);
    for (const el of [s.tube, s.bsod, s.game]) el.style.cssText = '';
  },
  async out(s): Promise<Hand | void> {
    clear(s);
    const at = penStart();
    const { a, spot } = off(s, s.tube, time('--crash-cut-out'), at ? OUT : { ...OUT, glow: 0.8 }, at ?? undefined);
    await settle(a);
    if (at && s.live()) return { spark: spot };
  },
};
