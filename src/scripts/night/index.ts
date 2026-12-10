// Night: the Flight director's moving parts (src/scripts/night/console.ts), loaded after the page.
// Day never runs them; they pause themselves while the page is in Day.
import('./console').then((m) => m.start());
// Seam drafts (DESIGN.md "Night seams drafts"), review only.
import('./seams').then((m) => m.start());
