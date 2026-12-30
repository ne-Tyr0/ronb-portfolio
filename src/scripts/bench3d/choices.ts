// What can be tried another way on the bench draft, side by side: the row of each, and what it can be, first as it is now. The
// page's Compare panel (Compare.astro) sets them; so does the address, as in ?drink=bowl.
export const CHOICES = {
  direction: { name: 'Idea', of: { on: 'Switched on', drawn: 'Drawn', both: 'Both' } },
  drink: { name: 'Drink', of: { glass: 'Glass, coaster', bare: 'Glass alone', bowl: 'Bowl, whisk', off: 'Nothing' } },
  pass: { name: 'About', of: { sling: 'Pass on a sling', plate: 'Nameplate' } },
  folder: { name: 'Portfolio', of: { folder: 'Folder', set: 'Drawing set' } },
  pad: { name: 'Keys', of: { mix: 'Mix of all three', plate: 'Black plate', tall: 'Tall, a window', toy: 'Colour toy' } },
  caps: { name: 'On the keys', of: { logos: 'Logos', names: 'Names' } },
  ink: { name: 'Logo colours', of: { press: 'Lit when pressed', brand: 'Always their own', pale: 'One pale colour' } },
  screens: { name: 'Screens', of: { dark: 'Dark until used', on: 'Always on' } },
} as const;
type All = typeof CHOICES;
export type Choices = { [K in keyof All]: keyof All[K]['of'] };
const first = <K extends keyof All>(k: K): Choices[K] => Object.keys(CHOICES[k].of)[0] as Choices[K];
/** What the address asks for; the rest as it is now. */
export function asked(q: URLSearchParams): Choices {
  return Object.fromEntries((Object.keys(CHOICES) as (keyof All)[]).map((k) => { const v = q.get(k); return [k, v && v in CHOICES[k].of ? v : first(k)]; })) as Choices;
}
/** The address that asks for these. */
export function asking(c: Choices, q: URLSearchParams): string {
  for (const k of Object.keys(c) as (keyof All)[]) c[k] === first(k) ? q.delete(k) : q.set(k, c[k]);
  return q.size ? `?${q}` : location.pathname;
}
