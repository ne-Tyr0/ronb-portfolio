// How the crash screen goes from one screen to the next (DESIGN.md "Crash screen", "Crash cuts"): a cut. There are
// two: into, where the blue screen gives way to the game's dot screen, and out, where the repair's screen gives way to
// the page's dark, where the logo intro starts. The site has the bugs eating through into the game (cuts/bugs.ts) and
// the CRT switching off out of the repair (cuts/crt.ts); /drafts/crash/ tries the drafts (scripts/drafts/cuts).
import type { Dots } from './dots';
import type { Game } from './scene';

export interface Stage {
  /** The crash screen. Behind everything it is the page's dark. */
  root: HTMLElement;
  /** The picture: the blue screen, the game and the repair, which a cut can move as one. */
  tube: HTMLElement;
  bsod: HTMLElement;
  game: HTMLElement;
  /** The repair's terminal, its text and its writing head (a hairline just under the newest line). */
  term: HTMLElement;
  text: HTMLElement;
  edge: HTMLElement;
  /** A canvas over the picture, under Skip, for a cut to draw on. Hidden until a cut shows it. */
  fx: HTMLCanvasElement;
  /** The game's dot screen and its state: set for into, and for out once a game was played. */
  dots: Dots | null;
  state: Game | null;
  /** Run the game a step, with the player's input, and draw it (the bugs leave their frame). */
  step(dt: number): void;
  /** Still the same run? Skip ends it: a cut stops where it is, and the crash screen puts everything back. */
  live(): boolean;
}

export interface Cut {
  /** Called while the screen before the cut holds still (the dump at 100%; the repair at "restarting"), so a cut can
   *  get ready (a picture of the screen) without holding up its first frame. */
  ready?(s: Stage, part: 'into' | 'out'): void;
  into(s: Stage): Promise<void>;
  /** May end on something for the logo intro to take on (a Hand). */
  out(s: Stage): Promise<Hand | void>;
}

/** What the crash screen hands the logo intro as the site restarts: a dot of light where the intro's pen starts,
 *  which the pen takes and draws the mark with. The intro adopts the element, as it is. */
export interface Hand {
  spark: HTMLElement;
}
