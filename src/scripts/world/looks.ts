// How the dish on About's floor stands left alone: up, and a little toward you, so you see into it. Drawn with the page
// (src/components/About.astro), and where the script takes it over (src/scripts/world/antenna.ts).
import type { Turn } from './dish';

export const RESTING: Turn = { look: { x: -0.62, y: -0.5 }, r: 100, w: 1, rings: 6, panels: 16 };
