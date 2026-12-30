// Who opens when: the laptop, the folder, the phone, the list and the handheld, each by itself, one at a time. One waits until
// the last is back where it lay and nothing is left lying on it. Where each is comes from moves.js.
import type { Object3D } from 'three';
import type { Desktop } from './desktop';
import type { Folder } from './folder';
import type { Handset } from './handset';
import type { Laptop } from './laptop';
import { LAYOUTS } from './layout.js';
import { handheld, lid, phone, slid, tools } from './moves.js';
import type { Which } from './room';
import type { Thing3 } from './things';

export type Opens = 'laptop' | 'folder' | 'phone' | 'tools' | 'console';
export const OPENS: readonly string[] = ['laptop', 'folder', 'phone', 'tools', 'console'];
/** One part of it: how far along (0 to 1), how fast, how long it takes. */
export class Part {
  at = 0;
  private v = 0;
  constructor(private long: number) {}
  /** On to there, gathering speed and slowing again, also when it is sent back halfway. */
  to(goal: number, dt: number, still: boolean): boolean {
    if (this.at === goal) return false;
    if (still) {
      this.at = goal;
      return true;
    }
    this.v += ((goal > this.at ? 1 : -1) / this.long - this.v) * (1 - Math.exp(-dt * 13));
    this.at = Math.max(0, Math.min(1, this.at + this.v * dt));
    if (this.at === 0 || this.at === 1) this.v = 0;
    return true;
  }
}
export interface Desk {
  /** What is wanted open, or nothing. */
  want(what: Opens | null): void;
  /** Everything lies where it belongs. */
  calm(): boolean;
  /** That is open all the way. */
  open(what: Opens): boolean;
  /** The other shape of screen: all of it shut at once. */
  lay(which: Which): void;
  tick(dt: number): boolean;
}
export function desks(on: { laptop: Laptop; browser: Desktop; folder: Folder; handset: Handset; tools: Object3D; console: Thing3; /** What rolls open once it is up, if the tools are that. */ roll: () => ((t: number) => void) | null }, still: boolean): Desk {
  const [slip, cover, up, off, list, game, wide] = [new Part(0.95), new Part(1.25), new Part(0.85), new Part(0.6), new Part(0.85), new Part(1), new Part(1.3)];
  const all = [slip, cover, up, off, list, game, wide];
  let played = false;
  let which: Which = 'wide';
  let want: Opens | null = null;
  const put = (o: Object3D, at: { p: number[]; q: number[] }): void => {
    o.position.set(at.p[0]!, at.p[1]!, at.p[2]!);
    o.quaternion.set(at.q[0]!, at.q[1]!, at.q[2]!, at.q[3]!);
  };
  const pose = (): void => {
    put(on.folder.root, slid(which, slip.at));
    put(on.handset.root, phone(which, up.at, off.at));
    put(on.tools, tools(which, list.at));
    on.roll()?.(wide.at);
    put(on.console.root, handheld(which, game.at));
    on.laptop.lid.rotation.x = lid(cover.at);
    // The screens come on as they are opened, and are out before they are shut.
    on.browser.lit(Math.max(0, Math.min(1, (cover.at - 0.45) / 0.35)));
    on.handset.lit(Math.max(0, Math.min(1, (up.at - 0.12) / 0.35)));
  };
  let folded = true;
  return {
    want(what) {
      want = what;
      if (what === 'phone') on.handset.wake();
    },
    calm: () => folded && all.every((p) => p.at < 0.02),
    open: (what) => (what === 'laptop' ? cover.at > 0.97 : what === 'folder' ? slip.at === 1 : what === 'phone' ? up.at > 0.96 : what === 'console' ? game.at > 0.96 : list.at > 0.96 && (!on.roll() || wide.at > 0.96)),
    lay(w) {
      which = w;
      want = null;
      for (const p of all) p.at = 0;
      on.folder.held(false);
      pose();
    },
    tick(dt) {
      const f = on.folder.at();
      folded = f.shut;
      const others = up.at === 0 && off.at === 0 && list.at === 0 && game.at === 0;
      let moved = false;
      const go = (p: Part, yes: boolean, back = true): void => {
        if (yes ? p.to(1, dt, still) : back && p.to(0, dt, still)) moved = true;
      };
      go(slip, (want === 'laptop' || want === 'folder') && (slip.at > 0 || others), cover.at === 0 && folded);
      go(cover, want === 'laptop' && slip.at > 0.86 && folded);
      go(up, want === 'phone' && (up.at > 0 || (cover.at === 0 && list.at === 0 && off.at === 0 && game.at === 0)));
      go(off, want === 'tools' && (off.at > 0 || (cover.at === 0 && slip.at === 0 && up.at === 0 && game.at === 0)), list.at === 0);
      // Nothing on the list: it is up at once.
      const { stay, off: aside } = LAYOUTS[which];
      if (off.at > 0 && stay.some((p) => p.kind === 'phone' && p.x === aside.x)) off.at = want === 'tools' || list.at > 0 ? 1 : 0;
      // The roll opens once it is up, and is rolled up before it goes down.
      go(list, want === 'tools' && off.at > 0.7, wide.at === 0);
      if (on.roll()) go(wide, want === 'tools' && list.at > 0.9);
      go(game, want === 'console' && (game.at > 0 || (cover.at === 0 && slip.at === 0 && up.at === 0 && off.at === 0 && list.at === 0)));
      // It plays while it is up in front of the visitor.
      const plays = want === 'console' && game.at > 0.7;
      if (plays !== played) on.console.held?.((played = plays));
      on.folder.held(want === 'folder' && slip.at === 1 && cover.at === 0);
      on.browser.on(cover.at > 0.3);
      if (moved) pose();
      // Still waiting for its turn: ask again.
      return moved || (want !== null && !this.open(want));
    },
  };
}
