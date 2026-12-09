// The footer's moving parts, loaded only as the footer comes near (Footer.astro): the lit grid behind it
// (field.ts) and the rolling orbit dial (dial.ts). Each marks the footer when it runs, so the hints only
// show for what actually moves.
import { field } from './field';
import { dial } from './dial';

export function start(root: HTMLElement): void {
  const canvas = root.querySelector<HTMLCanvasElement>('[data-field]');
  const guides = root.querySelector<HTMLElement>('[data-guides]');
  const floor = root.querySelector<HTMLElement>('[data-floor]');
  const el = floor?.querySelector<HTMLElement>('[data-dial]');
  if (canvas && guides) field(root, canvas, guides);
  if (floor && el && dial(floor, el)) root.toggleAttribute('data-rolling', true);
}
