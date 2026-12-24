// Ronsole, the owner's own site of small games: what its home page says, its wordmark, and its cartridges with their own art
// (taken from the live page, 2026-12-24, in its order).
import earth from '../assets/ronsole/earth-is-full.svg?url';
import moveOn from '../assets/ronsole/move-on-meter.svg?url';
import stopAtTen from '../assets/ronsole/stop-at-ten.svg?url';
import thwip from '../assets/ronsole/thwip.svg?url';
import word from '../assets/ronsole/wordmark.svg?raw';

export const ronsole = { name: 'Ronsole', line: 'Small games. Pick a cartridge.', href: 'https://ne-tyr0.github.io/ronsole/' };
/** Its wordmark's shapes, to set in another drawing, and the box they fill. */
export const wordmark = { w: 244.1, h: 67.9, ink: word.replace(/<\/?svg[^>]*>/g, '').trim() };

export interface Cartridge {
  slug: string;
  title: string;
  line: string;
  /** Its drawing's address: fetched when the Lab opens (scripts/bench/player.ts). */
  art: string;
}
export const cartridges: Cartridge[] = [
  { slug: 'earth-is-full', title: 'Earth Is Full', line: 'Launch rockets. Miss your own junk.', art: earth },
  { slug: 'move-on-meter', title: 'Move-On Meter', line: 'Nine nights until Christmas. Help Andoy move on.', art: moveOn },
  { slug: 'stop-at-ten', title: 'Stop at Ten', line: 'Stop the clock at exactly ten seconds. The clock is hidden.', art: stopAtTen },
  { slug: 'thwip', title: 'Thwip', line: 'Swing across the city on a web. The trick is letting go.', art: thwip },
];
