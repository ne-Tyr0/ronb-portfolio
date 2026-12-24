// The letters of RON that are off the front page (DESIGN.md "RON as a puzzle"): the arm pulled them off and let them fall,
// and they lie on the Lab's mat until the word is put together there. The arm's page code (arm/index.ts) says when one goes;
// the Lab (bench/plan.ts) says when they are back. Kept for the visit's page only: a reload has the name whole.
export type Cut = 'R' | 'O' | 'N';
const out = new Set<Cut>();
const calls = new Set<() => void>();
const tell = (): void => calls.forEach((f) => f());

export const lost = (): readonly Cut[] => [...out];
export function lose(c: Cut): void {
  if (out.has(c)) return;
  out.add(c);
  tell();
}
/** All back on the front page. */
export function restore(): void {
  out.clear();
  tell();
}
/** Run on every change. */
export const onLoose = (f: () => void): void => void calls.add(f);
