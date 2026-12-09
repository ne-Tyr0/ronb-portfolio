// The page's grid as Night remaster draft A draws it: both edges of every column (as the footer's field draws
// them) and a row every --space-8 from the top of the page. Measured from the footer's guides, which every
// page has and which span the full width. CSS px; x from the viewport's left.
import { token } from '../tokens';

export type Lattice = { x0: number; pitch: number; col: number; n: number; row: number };

export function lattice(): Lattice | null {
  const grid = document.querySelector<HTMLElement>('[data-guides]');
  if (!grid) return null;
  const gs = getComputedStyle(grid);
  const tracks = gs.gridTemplateColumns.split(' ').map(parseFloat).filter((n) => !Number.isNaN(n));
  const col = tracks[0] ?? 0;
  if (!col) return null;
  const rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
  return {
    x0: grid.getBoundingClientRect().left + (parseFloat(gs.paddingLeft) || 0),
    pitch: col + (parseFloat(gs.columnGap) || 0),
    col,
    n: tracks.length,
    row: parseFloat(token('--space-8')) * rem,
  };
}
