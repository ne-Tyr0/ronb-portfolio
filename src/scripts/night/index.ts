// Night remaster drafts: each draft's moving parts load only when it is the one picked. Day never runs them;
// each draft pauses itself while the page is in Day.
const drafts: Record<string, () => Promise<{ start: () => void }>> = {
  a: () => import('./a'),
  b: () => import('./b'),
  c: () => import('./c'),
};
drafts[document.documentElement.dataset.night ?? '']?.().then((m) => m.start());
