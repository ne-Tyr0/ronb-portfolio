// How the crash screen goes from one screen to the next (DESIGN.md "Crash screen", "Crash cuts", "Tear into the bugs"):
// a cut. Into the game, the blue screen's signal tears (cuts/tear.ts) and the bugs eat through what it left (the site:
// cuts/bugs.ts; drafts of other ways on /drafts/crash/, scripts/drafts/cuts); after the game they patch the blue
// screen back (cuts/back.ts). Out, the repair's screen switches off like a CRT (cuts/crt.ts), to the page's dark,
// where the logo intro starts.
import type { Dots } from './dots';
import type { Game } from './scene';
import type { Torn } from './cuts/tear';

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
  /** A canvas over the picture, for a cut to draw on. Hidden until a cut shows it. */
  fx: HTMLCanvasElement;
  /** The game's dot screen and its state: set for into, and for out once a game was played. */
  dots: Dots | null;
  state: Game | null;
  /** Run the game a step, with the player's input, and draw it (the bugs leave their frame). */
  step(dt: number): void;
  /** The game drawn without its bugs (a cut flies them itself), or with the entry over and the bugs in their places
   *  in the formation, where the cut's own left them. */
  bugs(show: 'hidden' | 'home'): void;
  /** Still the same run? Skip ends it: a cut stops where it is, and the crash screen puts everything back. */
  live(): boolean;
}

export interface Cut {
  /** Called while the screen before the cut holds still (the repair at "restarting"), so a cut can get ready without
   *  holding up its first frame. */
  ready?(s: Stage, part: 'into' | 'out'): void;
  /** Into the game, from the torn blue screen the tear froze on (or the blue screen as it is). */
  into(s: Stage, from?: Torn): Promise<void>;
  /** May end on something for the logo intro to take on (a Hand). */
  out(s: Stage): Promise<Hand | void>;
}

/** What the crash screen hands the logo intro as the site restarts: a dot of light where the intro's pen starts,
 *  which the pen takes and draws the mark with. The intro adopts the element, as it is. */
export interface Hand {
  spark: HTMLElement;
}
